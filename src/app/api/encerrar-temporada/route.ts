import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseLiga'
import { ligaIdValido, buscarLigaPlataforma, ERRO_LIGA_ID_OBRIGATORIO } from '@/utils/rotaLiga'
import { exigirPodeLiga } from '@/lib/sessaoServidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Virada de temporada da Master Liga (mínimo viável honesto).
 *
 * POST { liga_id, temporada, acao?: 'validar' | 'encerrar' }
 *
 * - liga_id obrigatório e validado: nenhuma leitura/escrita fora da liga
 *   (antes buscava a liga só por temporada e podia encerrar a errada).
 * - 'validar': só confere se a temporada foi jogada (fixtures completas com
 *   placar em rodadas da liga ou em liga_jogos do campeonato). A página
 *   valida ANTES de pagar prêmio por posição — sem temporada jogada, sem
 *   pagamento por ordem alfabética.
 * - 'encerrar': marca o campeonato como finalizada com campeão calculado,
 *   destrava o bloqueio de venda dos renovados da temporada, zera a
 *   classificação e gera as fixtures (rodadas ida/volta por divisão) da
 *   temporada seguinte. Como a temporada atual do app é
 *   max(rodadas.temporada), gerar a nova faz a temporada incrementar,
 *   a contagem de renovações zerar e o bloqueio de renovado destravar.
 *   Também abre a linha do campeonato da temporada seguinte (texto
 *   2025-26 -> 2026-27) copiando os participantes; as páginas /liga e
 *   /copa ainda leem a temporada de NEXT_PUBLIC_TEMPORADA, então o ADM
 *   precisa atualizar essa variável no deploy da virada pra elas
 *   enxergarem o campeonato novo (limitação conhecida, não escondida).
 * - Idempotente: reencerrar não apaga temporada nova já jogada nem
 *   reabre fixtures com placar.
 */

function roundRobin(teamIds: string[]) {
  const ids = [...teamIds]
  if (ids.length % 2 === 1) ids.push('__BYE__')
  const n = ids.length
  const rodadas: { mandante: string; visitante: string }[][] = []
  const arr = ids.slice(1)
  for (let r = 0; r < n - 1; r++) {
    const rodada: { mandante: string; visitante: string }[] = []
    const esquerda = ids[0]
    const direita = arr[arr.length - 1]
    if (esquerda !== '__BYE__' && direita !== '__BYE__') {
      rodada.push({ mandante: esquerda, visitante: direita })
    }
    for (let i = 0; i < n / 2 - 1; i++) {
      const a = arr[i]
      const b = arr[arr.length - 2 - i]
      if (a !== '__BYE__' && b !== '__BYE__') {
        if (r % 2 === 0) rodada.push({ mandante: a, visitante: b })
        else rodada.push({ mandante: b, visitante: a })
      }
    }
    rodadas.push(rodada)
    arr.unshift(arr.pop() as string)
  }
  const volta = rodadas.map((r) =>
    r.map((j) => ({ mandante: j.visitante, visitante: j.mandante }))
  )
  return [...rodadas, ...volta]
}

function proximaTemporadaTexto(temporada: string | null | undefined): string | null {
  const m = String(temporada || '').match(/^(\d{4})-(\d{2})$/)
  if (!m) return null
  const ano = Number(m[1]) + 1
  const fim = String((Number(m[2]) + 1) % 100).padStart(2, '0')
  return `${ano}-${fim}`
}

type JogoPlacar = { m: string; v: string; gm: number; gv: number }

function campeaoDosJogos(jogos: JogoPlacar[]): string | null {
  const tabela = new Map<string, { pontos: number; saldo: number; golsPro: number; vitorias: number }>()
  const linha = (id: string) => {
    if (!tabela.has(id)) tabela.set(id, { pontos: 0, saldo: 0, golsPro: 0, vitorias: 0 })
    return tabela.get(id)!
  }
  for (const j of jogos) {
    const mandante = linha(j.m)
    const visitante = linha(j.v)
    mandante.golsPro += j.gm
    mandante.saldo += j.gm - j.gv
    visitante.golsPro += j.gv
    visitante.saldo += j.gv - j.gm
    if (j.gm > j.gv) { mandante.pontos += 3; mandante.vitorias++ }
    else if (j.gm < j.gv) { visitante.pontos += 3; visitante.vitorias++ }
    else { mandante.pontos += 1; visitante.pontos += 1 }
  }
  return (
    Array.from(tabela.entries()).sort(
      (a, b) =>
        b[1].pontos - a[1].pontos ||
        b[1].vitorias - a[1].vitorias ||
        b[1].saldo - a[1].saldo ||
        b[1].golsPro - a[1].golsPro
    )[0]?.[0] ?? null
  )
}

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supaKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !supaKey) {
    return NextResponse.json({ erro: 'Configuração do servidor incompleta.' }, { status: 500 })
  }
  const supabase = createClient(url, supaKey, { auth: { persistSession: false } })

  try {
    const body = await req.json().catch(() => ({}))
    const ligaId = ligaIdValido(body?.liga_id ?? body?.ligaId)
    if (!ligaId) {
      return NextResponse.json({ erro: ERRO_LIGA_ID_OBRIGATORIO }, { status: 400 })
    }
    const erroAuth = await exigirPodeLiga(req, ligaId)
    if (erroAuth) return erroAuth
    const temporada = Number(body?.temporada)
    if (!Number.isInteger(temporada) || temporada <= 0) {
      return NextResponse.json({ erro: 'Informe a temporada numérica a encerrar.' }, { status: 400 })
    }
    const acao = body?.acao === 'validar' ? 'validar' : 'encerrar'

    const ligaPlataforma = await buscarLigaPlataforma(supabase, ligaId)
    if (!ligaPlataforma) {
      return NextResponse.json({ erro: 'Liga não encontrada.' }, { status: 404 })
    }

    // Campeonato (linha `liga`) DESTA liga — nunca busca só por temporada.
    const { data: campeonatos } = await supabase
      .from('liga')
      .select('id, nome, temporada, status, campeao_id, criado_em')
      .eq('liga_id', ligaId)
      .order('criado_em', { ascending: false })
    const campeonato = (campeonatos || [])[0] || null

    // Fixtures jogadas: rodadas da liga (temporada numérica) e/ou
    // liga_jogos do campeonato. Temporada jogada = alguma fonte completa.
    const { data: rodadas } = await supabase
      .from('rodadas')
      .select('numero, divisao, jogos')
      .eq('liga_id', ligaId)
      .eq('temporada', temporada)
    let jogosRodadas = 0
    let placaresRodadas = 0
    const placares: JogoPlacar[] = []
    for (const r of rodadas || []) {
      for (const j of (r.jogos as any[]) || []) {
        jogosRodadas++
        if (j?.gols_mandante != null && j?.gols_visitante != null) {
          placaresRodadas++
          placares.push({ m: String(j.mandante), v: String(j.visitante), gm: Number(j.gols_mandante), gv: Number(j.gols_visitante) })
        }
      }
    }

    let jogosCampeonato = 0
    let placaresCampeonato = 0
    const placaresLiga: JogoPlacar[] = []
    if (campeonato?.id) {
      const { data: lj } = await supabase
        .from('liga_jogos')
        .select('id_time1, id_time2, gols_time1, gols_time2')
        .eq('liga_id', campeonato.id)
      for (const j of lj || []) {
        jogosCampeonato++
        if (j.gols_time1 != null && j.gols_time2 != null) {
          placaresCampeonato++
          placaresLiga.push({ m: String(j.id_time1), v: String(j.id_time2), gm: Number(j.gols_time1), gv: Number(j.gols_time2) })
        }
      }
    }

    const rodadasCompletas = jogosRodadas > 0 && placaresRodadas === jogosRodadas
    const campeonatoCompleto = jogosCampeonato > 0 && placaresCampeonato === jogosCampeonato
    const temporadaJogada = rodadasCompletas || campeonatoCompleto
    const resumo = {
      liga_id: ligaId,
      temporada,
      temporadaJogada,
      rodadas: { jogos: jogosRodadas, comPlacar: placaresRodadas },
      campeonato: { jogos: jogosCampeonato, comPlacar: placaresCampeonato },
    }

    if (!temporadaJogada) {
      return NextResponse.json(
        {
          ...resumo,
          erro:
            jogosRodadas + jogosCampeonato === 0
              ? `Temporada ${temporada} sem fixtures nesta liga: gere os jogos antes de encerrar/pagar premiação.`
              : `Temporada ${temporada} não terminou: faltam placares (rodadas ${placaresRodadas}/${jogosRodadas}, campeonato ${placaresCampeonato}/${jogosCampeonato}). Premiação por posição só com a temporada jogada por completo.`,
        },
        { status: 409 }
      )
    }

    if (acao === 'validar') {
      return NextResponse.json({ ok: true, ...resumo })
    }

    const campeaoId =
      campeaoDosJogos(placaresLiga.length ? placaresLiga : placares) ??
      campeonato?.campeao_id ??
      null

    // 1) Fecha o campeonato desta liga.
    let campeonatoFinalizado = false
    if (campeonato?.id) {
      const { data: fechado, error: errFechar } = await supabase
        .from('liga')
        .update({ status: 'finalizada', campeao_id: campeaoId })
        .eq('id', campeonato.id)
        .eq('liga_id', ligaId)
        .select('id')
      if (errFechar || !fechado?.length) {
        return NextResponse.json({ erro: 'Erro ao finalizar o campeonato da liga.' }, { status: 500 })
      }
      campeonatoFinalizado = true
    }

    // 2) Destrava o bloqueio de venda dos renovados até esta temporada.
    const { data: destravados } = await supabase
      .from('elenco')
      .update({ bloqueado_mercado_ate_temporada: null })
      .eq('liga_id', ligaId)
      .lte('bloqueado_mercado_ate_temporada', temporada)
      .select('id')

    // 3) Abre a temporada seguinte: classificação zerada + fixtures.
    const novaTemporada = temporada + 1
    const { data: rodadasNova } = await supabase
      .from('rodadas')
      .select('jogos')
      .eq('liga_id', ligaId)
      .eq('temporada', novaTemporada)
    const novaJaJogada = (rodadasNova || []).some((r) =>
      ((r.jogos as any[]) || []).some((j) => j?.gols_mandante != null)
    )

    let fixturesGeradas = 0
    let rodadasGeradas = 0
    if (!novaJaJogada) {
      const { data: times, error: errTimes } = await supabase
        .from('times')
        .select('id, divisao')
        .eq('liga_id', ligaId)
        .order('id', { ascending: true })
      if (errTimes || !times?.length) {
        return NextResponse.json({ erro: 'Liga sem clubes para abrir a nova temporada.' }, { status: 409 })
      }

      const porDivisao = new Map<number, string[]>()
      for (const t of times) {
        const div = Number(t.divisao)
        const divisao = Number.isInteger(div) && div > 0 ? div : 1
        porDivisao.set(divisao, [...(porDivisao.get(divisao) || []), t.id])
      }

      // Classificação da nova temporada (só desta liga).
      await supabase.from('classificacao').delete().eq('liga_id', ligaId).eq('temporada', novaTemporada)
      const linhasClassificacao = times.map((t) => {
        const div = Number(t.divisao)
        return {
          id_time: t.id,
          temporada: novaTemporada,
          liga_id: ligaId,
          divisao: Number.isInteger(div) && div > 0 ? div : 1,
          pontos: 0, vitorias: 0, empates: 0, derrotas: 0,
          gols_pro: 0, gols_contra: 0, jogos: 0,
        }
      })
      const { error: errClass } = await supabase.from('classificacao').insert(linhasClassificacao)
      if (errClass) {
        return NextResponse.json({ erro: `Erro ao abrir classificação da nova temporada: ${errClass.message}` }, { status: 500 })
      }

      // Fixtures ida/volta por divisão.
      await supabase.from('rodadas').delete().eq('liga_id', ligaId).eq('temporada', novaTemporada)
      const inserts: any[] = []
      for (const [divisao, ids] of Array.from(porDivisao.entries()).sort((a, b) => a[0] - b[0])) {
        if (ids.length < 2) continue
        const matriz = roundRobin(ids)
        matriz.forEach((jogos, i) => {
          inserts.push({
            id: crypto.randomUUID(),
            numero: i + 1,
            temporada: novaTemporada,
            divisao,
            liga_id: ligaId,
            jogos: jogos.map((j) => ({
              mandante: j.mandante,
              visitante: j.visitante,
              gols_mandante: null,
              gols_visitante: null,
            })),
          })
          fixturesGeradas += jogos.length
        })
        rodadasGeradas += matriz.length
      }
      if (inserts.length) {
        const { error: errRodadas } = await supabase.from('rodadas').insert(inserts)
        if (errRodadas) {
          return NextResponse.json({ erro: `Erro ao gerar fixtures da nova temporada: ${errRodadas.message}` }, { status: 500 })
        }
      }
    }

    // 4) Campeonato da temporada seguinte (linha `liga`), participantes copiados.
    let novoCampeonatoId: string | null = null
    const temporadaTextoNova = proximaTemporadaTexto(campeonato?.temporada)
    if (campeonato?.id && temporadaTextoNova) {
      const existente = (campeonatos || []).find((c: any) => c.temporada === temporadaTextoNova)
      if (existente) {
        novoCampeonatoId = existente.id
      } else {
        const { data: novo } = await supabase
          .from('liga')
          .insert({
            nome: campeonato.nome,
            temporada: temporadaTextoNova,
            status: 'preparacao',
            campeao_id: null,
            liga_id: ligaId,
          })
          .select('id')
          .single()
        if (novo?.id) {
          novoCampeonatoId = novo.id
          const { data: parts } = await supabase
            .from('liga_participantes')
            .select('id_time')
            .eq('liga_id', campeonato.id)
          if (parts?.length) {
            await supabase.from('liga_participantes').insert(
              parts.map((p: any) => ({ liga_id: novo.id, id_time: p.id_time }))
            )
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      ...resumo,
      campeonatoFinalizado,
      campeao_id: campeaoId,
      destravados: destravados?.length ?? 0,
      novaTemporada,
      novaTemporadaJaJogada: novaJaJogada,
      rodadasGeradas,
      fixturesGeradas,
      novoCampeonatoId,
      temporadaTextoNova,
    })
  } catch (e) {
    console.error('encerrar-temporada: falha inesperada', e)
    return NextResponse.json({ erro: 'Erro ao encerrar a temporada.' }, { status: 500 })
  }
}
