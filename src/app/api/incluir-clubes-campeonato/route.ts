// Entrada tardia de clubes no campeonato — sempre em dupla, sem rodadas extras.
//
// GET  ?ligaId=<plataforma>&temporada=1&divisao=1
//      -> clubes com usuário que ainda não estão na tabela de jogos
// POST { ligaId, temporada, divisao, clubeIds: [...] }
//      -> inclui os clubes redistribuindo os confrontos não disputados:
//         o campeonato passa a ter o número de rodadas do novo total de
//         clubes (ex.: 8 times/14 rodadas + 2 = 10 times/18 rodadas), com
//         os novos já jogando nas rodadas ainda não disputadas. Jogo com
//         placar nunca é apagado nem alterado.
//
// Os jogos vivem em dois sistemas: `rodadas` (temporada numérica, página
// /jogos) e `liga` + `liga_jogos`/`liga_participantes` (campeonato da página
// /liga). A inclusão vale pros sistemas que já têm jogos na liga; clube que
// já está em qualquer um deles não entra de novo (anti-duplicidade).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  redistribuirJogosEntradaTardia,
  ehDuploTurno,
  ERRO_DUPLA,
  type ConfrontoEntrada,
  type JogoDisputado,
  type ResultadoRedistribuicao,
} from '@/utils/entradaTardia'
import { exigirPodeLiga } from '@/lib/sessaoServidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
)

type SistemaRodadas = {
  confrontos: ConfrontoEntrada[]
  disputados: JogoDisputado[]
  clubes: Set<string>
  /** linhas existentes por número de rodada (jogos disputados preservados) */
  linhas: Array<{ id: string; numero: number; jogos: any[] }>
}

type SistemaLigaJogos = {
  ligaCampeonatoId: string
  confrontos: ConfrontoEntrada[]
  disputados: JogoDisputado[]
  clubes: Set<string>
  /** ids dos jogos não disputados (serão substituídos pela redistribuição) */
  idsNaoDisputados: string[]
}

type EstadoCampeonato = {
  /** clubes que já estão na tabela de jogos (união dos dois sistemas) */
  jaNoCampeonato: Set<string>
  rodadas: SistemaRodadas | null
  ligaJogos: SistemaLigaJogos | null
}

function jogoDisputado(golsA: any, golsB: any, status: any, bonusPago: any) {
  if (golsA != null && golsB != null) return true
  if (status === 'finalizado' || status === 'finalizada') return true
  return bonusPago === true
}

async function estadoCampeonato(ligaId: string, temporada: number, divisao: number): Promise<EstadoCampeonato> {
  const jaNoCampeonato = new Set<string>()

  // Sistema 1: rodadas da temporada/divisão nesta liga da plataforma
  const { data: rodadasData } = await supabase
    .from('rodadas')
    .select('id, numero, jogos')
    .eq('liga_id', ligaId)
    .eq('temporada', temporada)
    .eq('divisao', divisao)
    .order('numero', { ascending: true })

  let rodadas: SistemaRodadas | null = null
  if (rodadasData && rodadasData.length > 0) {
    const confrontos: ConfrontoEntrada[] = []
    const disputados: JogoDisputado[] = []
    const clubes = new Set<string>()
    for (const r of rodadasData) {
      for (const j of (r.jogos || []) as any[]) {
        if (!j?.mandante || !j?.visitante) continue
        const confronto = { mandante: String(j.mandante), visitante: String(j.visitante) }
        confrontos.push(confronto)
        clubes.add(confronto.mandante)
        clubes.add(confronto.visitante)
        if (jogoDisputado(j.gols_mandante, j.gols_visitante, j.status, j.bonus_pago)) {
          disputados.push({ rodada: Number(r.numero) || 1, ...confronto })
        }
      }
    }
    if (confrontos.length > 0) {
      rodadas = {
        confrontos,
        disputados,
        clubes,
        linhas: rodadasData.map((r: any) => ({
          id: String(r.id),
          numero: Number(r.numero) || 1,
          jogos: Array.isArray(r.jogos) ? r.jogos : [],
        })),
      }
      clubes.forEach((c) => jaNoCampeonato.add(c))
    }
  }

  // Sistema 2: campeonato da página /liga (liga.liga_id = liga da plataforma)
  let ligaJogos: SistemaLigaJogos | null = null
  const { data: campeonatos } = await supabase
    .from('liga')
    .select('id, temporada, status, criado_em')
    .eq('liga_id', ligaId)
    .order('criado_em', { ascending: false })
    .limit(1)
  const campeonato = campeonatos?.[0]

  if (campeonato?.id) {
    const [{ data: jogosData }, { data: participantesData }] = await Promise.all([
      supabase
        .from('liga_jogos')
        .select('id, rodada, id_time1, id_time2, gols_time1, gols_time2, status, bonus_pago')
        .eq('liga_id', campeonato.id)
        .order('rodada', { ascending: true }),
      supabase.from('liga_participantes').select('id_time').eq('liga_id', campeonato.id),
    ])

    if (jogosData && jogosData.length > 0) {
      const confrontos: ConfrontoEntrada[] = []
      const disputados: JogoDisputado[] = []
      const idsNaoDisputados: string[] = []
      const clubes = new Set<string>()
      for (const j of jogosData) {
        if (!j.id_time1 || !j.id_time2) continue
        const confronto = { mandante: String(j.id_time1), visitante: String(j.id_time2) }
        confrontos.push(confronto)
        clubes.add(confronto.mandante)
        clubes.add(confronto.visitante)
        if (jogoDisputado(j.gols_time1, j.gols_time2, j.status, j.bonus_pago)) {
          disputados.push({ rodada: Number(j.rodada) || 1, ...confronto })
        } else if (j.id) {
          idsNaoDisputados.push(String(j.id))
        }
      }
      ;(participantesData || []).forEach((p: any) => p.id_time && clubes.add(String(p.id_time)))
      ligaJogos = {
        ligaCampeonatoId: campeonato.id,
        confrontos,
        disputados,
        clubes,
        idsNaoDisputados,
      }
      clubes.forEach((c) => jaNoCampeonato.add(c))
    }
  }

  return { jaNoCampeonato, rodadas, ligaJogos }
}

async function clubesComUsuario(ligaId: string) {
  const { data: times, error } = await supabase
    .from('times')
    .select('id, nome, logo_url, logo, divisao')
    .eq('liga_id', ligaId)
    .order('nome', { ascending: true })
  if (error) throw new Error(error.message)

  const { data: vinculos } = await supabase
    .from('usuario_clubes')
    .select('time_id, usuario')
    .eq('liga_id', ligaId)
  const donoPorTime = new Map<string, string>(
    (vinculos || []).map((v: any) => [String(v.time_id), String(v.usuario)]),
  )

  return (times || [])
    .filter((t: any) => donoPorTime.has(String(t.id)))
    .map((t: any) => ({
      id: String(t.id),
      nome: t.nome,
      logo_url: t.logo_url || t.logo || null,
      divisao: t.divisao,
      dono: donoPorTime.get(String(t.id)) || null,
    }))
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const ligaId = searchParams.get('ligaId') || searchParams.get('liga_id')
    const temporada = Number(searchParams.get('temporada') || 1)
    const divisao = Number(searchParams.get('divisao') || 1)
    if (!ligaId) return NextResponse.json({ erro: 'Informe a liga.' }, { status: 400 })
    // Expõe login dos técnicos: só sessão com vínculo na liga.
    const erroAuth = await exigirPodeLiga(req, ligaId)
    if (erroAuth) return erroAuth

    const [estado, comUsuario] = await Promise.all([
      estadoCampeonato(ligaId, temporada, divisao),
      clubesComUsuario(ligaId),
    ])

    const campeonatoComecou = !!(estado.rodadas || estado.ligaJogos)
    const candidatos = comUsuario.filter((c) => !estado.jaNoCampeonato.has(c.id))

    return NextResponse.json({
      ok: true,
      campeonatoComecou,
      clubesNoCampeonato: estado.jaNoCampeonato.size,
      candidatos,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || 'Falha ao listar clubes.' }, { status: 500 })
  }
}

/**
 * Aplica a redistribuição no sistema `rodadas`: cada rodada passa a ter os
 * jogos disputados dela (objetos preservados exatamente) + os confrontos
 * redistribuídos. Linha de rodada que sobra vazia é removida.
 */
async function aplicarRodadas(
  sistema: SistemaRodadas,
  redistribuicao: ResultadoRedistribuicao,
  ligaId: string,
  temporada: number,
  divisao: number,
) {
  const disputadosPorRodada = new Map<number, any[]>()
  for (const linha of sistema.linhas) {
    const disputados = linha.jogos.filter(
      (j: any) =>
        j?.mandante &&
        j?.visitante &&
        jogoDisputado(j.gols_mandante, j.gols_visitante, j.status, j.bonus_pago),
    )
    if (disputados.length > 0) {
      disputadosPorRodada.set(linha.numero, [
        ...(disputadosPorRodada.get(linha.numero) || []),
        ...disputados,
      ])
    }
  }

  const linhaPorNumero = new Map<number, SistemaRodadas['linhas'][number]>()
  for (const linha of sistema.linhas) {
    if (!linhaPorNumero.has(linha.numero)) linhaPorNumero.set(linha.numero, linha)
  }

  // Snapshot pra desfazer se algo falhar no meio.
  const snapshot = sistema.linhas.map((l) => ({ ...l, jogos: [...l.jogos] }))
  const desfazer = async () => {
    const idsSnapshot = new Set(snapshot.map((l) => l.id))
    const { data: atuais } = await supabase
      .from('rodadas')
      .select('id')
      .eq('liga_id', ligaId)
      .eq('temporada', temporada)
      .eq('divisao', divisao)
    const extras = (atuais || []).map((r: any) => String(r.id)).filter((id) => !idsSnapshot.has(id))
    if (extras.length > 0) await supabase.from('rodadas').delete().in('id', extras)
    for (const linha of snapshot) {
      await supabase.from('rodadas').upsert({
        id: linha.id,
        numero: linha.numero,
        temporada,
        divisao,
        liga_id: ligaId,
        jogos: linha.jogos,
      })
    }
  }

  try {
    for (let r = 1; r <= redistribuicao.totalRodadas; r++) {
      const jogos = [
        ...(disputadosPorRodada.get(r) || []),
        ...redistribuicao.rodadas[r - 1].map((j) => ({
          mandante: j.mandante,
          visitante: j.visitante,
          gols_mandante: null,
          gols_visitante: null,
          renda: null,
          publico: null,
          bonus_pago: false,
          simulado: false,
          status: 'pendente',
        })),
      ]
      const linha = linhaPorNumero.get(r)
      if (jogos.length === 0) {
        if (linha) {
          const { error } = await supabase.from('rodadas').delete().eq('id', linha.id)
          if (error) throw new Error(error.message)
        }
      } else if (linha) {
        const { error } = await supabase.from('rodadas').update({ jogos }).eq('id', linha.id)
        if (error) throw new Error(error.message)
      } else {
        const { error } = await supabase.from('rodadas').insert({
          id: crypto.randomUUID(),
          numero: r,
          temporada,
          divisao,
          liga_id: ligaId,
          jogos,
        })
        if (error) throw new Error(error.message)
      }
    }
    // Linhas além do novo total (sem placar, senão o total cobriria) e
    // linhas duplicadas do mesmo número saem.
    const manter = new Set(
      Array.from({ length: redistribuicao.totalRodadas }, (_, i) => linhaPorNumero.get(i + 1)?.id).filter(Boolean),
    )
    const remover = sistema.linhas.filter((l) => !manter.has(l.id)).map((l) => l.id)
    if (remover.length > 0) {
      const { error } = await supabase.from('rodadas').delete().in('id', remover)
      if (error) throw new Error(error.message)
    }
  } catch (e) {
    await desfazer().catch(() => {})
    throw e
  }
}

/**
 * Aplica a redistribuição no sistema `liga_jogos`: insere os confrontos
 * redistribuídos e só então remove os não disputados antigos — se algo
 * falhar, os jogos antigos continuam lá. Placar lançado não é tocado.
 */
async function aplicarLigaJogos(
  sistema: SistemaLigaJogos,
  redistribuicao: ResultadoRedistribuicao,
  duploTurno: boolean,
  clubeIds: string[],
) {
  const metade = duploTurno ? redistribuicao.totalRodadas / 2 : redistribuicao.totalRodadas
  const rows = redistribuicao.rodadas.flatMap((jogos, i) =>
    jogos.map((j, ordem) => ({
      liga_id: sistema.ligaCampeonatoId,
      rodada: i + 1,
      ordem: ordem + 1,
      id_time1: j.mandante,
      id_time2: j.visitante,
      gols_time1: null,
      gols_time2: null,
      vencedor_id: null,
      status: 'pendente',
      bonus_pago: false,
      jogo_tipo: i < metade ? 'ida' : 'volta',
      publico: null,
      renda: 0,
      receita_time1: 0,
      receita_time2: 0,
      participacao_time1: 0,
      participacao_time2: 0,
      premiacao_time1: 0,
      premiacao_time2: 0,
      salarios_time1: 0,
      salarios_time2: 0,
      simulado: false,
      simulando: false,
      eventos_simulacao: [],
      ficha_tecnica: null,
      notas_jogadores: [],
      metodo_resultado: null,
      play_time1: false,
      play_time2: false,
      play_solicitado_por: null,
    })),
  )

  let inseridos: string[] = []
  if (rows.length > 0) {
    const { data, error } = await supabase.from('liga_jogos').insert(rows).select('id')
    if (error) throw new Error(error.message)
    inseridos = (data || []).map((r: any) => String(r.id))
  }

  try {
    if (sistema.idsNaoDisputados.length > 0) {
      const { error } = await supabase
        .from('liga_jogos')
        .delete()
        .in('id', sistema.idsNaoDisputados)
      if (error) throw new Error(error.message)
    }

    // Participantes: só quem ainda não está (anti-duplicidade)
    const { data: jaParticipantes } = await supabase
      .from('liga_participantes')
      .select('id_time')
      .eq('liga_id', sistema.ligaCampeonatoId)
    const jaTem = new Set((jaParticipantes || []).map((p: any) => String(p.id_time)))
    const novosParticipantes = clubeIds
      .filter((id) => !jaTem.has(id))
      .map((id) => ({ liga_id: sistema.ligaCampeonatoId, id_time: id }))
    if (novosParticipantes.length > 0) {
      const { error } = await supabase.from('liga_participantes').insert(novosParticipantes)
      if (error) throw new Error(error.message)
    }
  } catch (e) {
    // Desfaz os inseridos; os antigos não disputados ainda estão lá se a
    // remoção foi o passo que falhou.
    if (inseridos.length > 0) {
      await supabase.from('liga_jogos').delete().in('id', inseridos).then(
        () => {},
        () => {},
      )
    }
    throw e
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const ligaId = body.ligaId || body.liga_id
    const temporada = Number(body.temporada || 1)
    const divisao = Number(body.divisao || 1)
    const clubeIds: string[] = Array.from(new Set((body.clubeIds || []).map(String).filter(Boolean)))

    if (!ligaId) return NextResponse.json({ erro: 'Informe a liga.' }, { status: 400 })
    const erroAuth = await exigirPodeLiga(req, ligaId)
    if (erroAuth) return erroAuth
    if (clubeIds.length < 2 || clubeIds.length % 2 !== 0) {
      return NextResponse.json({ erro: ERRO_DUPLA }, { status: 400 })
    }

    const [estado, comUsuario] = await Promise.all([
      estadoCampeonato(ligaId, temporada, divisao),
      clubesComUsuario(ligaId),
    ])

    if (!estado.rodadas && !estado.ligaJogos) {
      return NextResponse.json(
        { erro: 'O campeonato ainda não começou: dê start com os clubes atuais antes de incluir novos.' },
        { status: 400 },
      )
    }

    const porId = new Map(comUsuario.map((c) => [c.id, c]))
    const semUsuario = clubeIds.filter((id) => !porId.has(id))
    if (semUsuario.length > 0) {
      return NextResponse.json(
        { erro: 'Só clube com usuário vinculado pode entrar no campeonato.' },
        { status: 400 },
      )
    }

    const repetidos = clubeIds.filter((id) => estado.jaNoCampeonato.has(id))
    if (repetidos.length > 0) {
      const nomes = repetidos.map((id) => porId.get(id)?.nome || id).join(', ')
      return NextResponse.json(
        { erro: `Clube já incluído no campeonato não entra de novo: ${nomes}.` },
        { status: 400 },
      )
    }

    // Calcula as duas redistribuições antes de gravar qualquer coisa.
    const planoRodadas = estado.rodadas
      ? redistribuirJogosEntradaTardia(
          Array.from(estado.rodadas.clubes),
          clubeIds,
          ehDuploTurno(estado.rodadas.confrontos),
          estado.rodadas.disputados,
        )
      : null
    const duploLigaJogos = estado.ligaJogos ? ehDuploTurno(estado.ligaJogos.confrontos) : false
    const planoLigaJogos = estado.ligaJogos
      ? redistribuirJogosEntradaTardia(
          Array.from(estado.ligaJogos.clubes),
          clubeIds,
          duploLigaJogos,
          estado.ligaJogos.disputados,
        )
      : null

    const resumo: Record<
      string,
      { totalRodadas: number; jogosRedistribuidos: number; jogosDisputadosPreservados: number }
    > = {}

    if (estado.rodadas && planoRodadas) {
      await aplicarRodadas(estado.rodadas, planoRodadas, ligaId, temporada, divisao)
      resumo.rodadas = {
        totalRodadas: planoRodadas.totalRodadas,
        jogosRedistribuidos: planoRodadas.jogosGerados,
        jogosDisputadosPreservados: estado.rodadas.disputados.length,
      }
    }

    if (estado.ligaJogos && planoLigaJogos) {
      await aplicarLigaJogos(estado.ligaJogos, planoLigaJogos, duploLigaJogos, clubeIds)
      resumo.ligaJogos = {
        totalRodadas: planoLigaJogos.totalRodadas,
        jogosRedistribuidos: planoLigaJogos.jogosGerados,
        jogosDisputadosPreservados: estado.ligaJogos.disputados.length,
      }
    }

    return NextResponse.json({
      ok: true,
      clubesIncluidos: clubeIds.map((id) => porId.get(id)?.nome || id),
      ...resumo,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || 'Falha ao incluir clubes.' }, { status: 500 })
  }
}
