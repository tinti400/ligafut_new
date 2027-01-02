import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabaseLiga'
import {
  moralJogador,
  pensamentoJogador,
  moralTorcida,
  moralDiretoria,
  PEDIDO_IGNORADO_DIAS,
  PEDIDO_IGNORADO_VALOR_FATOR,
  type ResultadoTime,
} from '@/utils/moral'
import { beneficiosPatrocinio } from '@/utils/patrocinioRegras'
import { exigirSessao, ehCriador, extrairTokenSessao, clienteAnonComSessao } from '@/lib/sessaoServidor'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function buscarTudo(cliente: any, tabela: string, colunas: string): Promise<any[]> {
  const linhas: any[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await cliente.from(tabela).select(colunas).range(de, de + 999)
    if (error) throw new Error(`${tabela}: ${error.message}`)
    linhas.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return linhas
}

type JogoBruto = {
  liga_id: string | null
  ordem: number
  time1: string
  time2: string
  gols1: number
  gols2: number
  eventos?: any[] | null
}

/**
 * Recalcula a moral de todo mundo do zero a partir dos resultados:
 * jogador (súmula + forma + salário), torcida (vitórias/títulos) e
 * diretoria (posição na tabela + contratações recentes).
 * Como é determinístico, apagar um resultado reverte a moral junto.
 */
export async function GET(req: Request) {
  try {
    // Isolamento: sessão obrigatória e moral só das ligas do chamador
    // (telas chamam sem liga_id — deriva da sessão; criador recalcula todas).
    // ?liga_id= opcional estreita pra uma liga, se o chamador tiver vínculo.
    const { sessao, erro: erroAuth } = await exigirSessao(req)
    if (erroAuth) return erroAuth
    const criador = await ehCriador(req, sessao)
    const ligaPedida = new URL(req.url).searchParams.get('liga_id')
    let ligasPermitidas: Set<string> | null = null // null = todas (criador)
    if (!criador) {
      ligasPermitidas = new Set(sessao.ligaIds)
      if (ligaPedida) {
        if (!ligasPermitidas.has(ligaPedida)) {
          return NextResponse.json({ erro: 'Você não tem acesso a esta liga.' }, { status: 403 })
        }
        ligasPermitidas = new Set([ligaPedida])
      }
      if (!ligasPermitidas.size) {
        return NextResponse.json({ erro: 'Sessão sem liga vinculada.' }, { status: 403 })
      }
    } else if (ligaPedida) {
      ligasPermitidas = new Set([ligaPedida])
    }
    // Repassa o header da sessão pro PostgREST (RLS enxerga o chamador).
    const token = extrairTokenSessao(req)
    const cliente = (token && clienteAnonComSessao(token)) || supabase
    // Frente 5: escrita em clube rival é travada no RLS; a moral recalcula
    // todos os clubes das ligas AUTORIZADAS acima, então escreve com
    // service_role só sobre linhas já filtradas por ligasPermitidas.
    const clienteEscrita = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY)
      : cliente
    const buscar = (tabela: string, colunas: string) => buscarTudo(cliente, tabela, colunas)

    let [times, elenco, ligaJogos, copaJogos, rodadas, historico, patsEscolhidos, patsCatalogo, campeonatos] = await Promise.all([
      buscar('times', 'id,nome,liga_id,moral_torcida,moral_diretoria'),
      buscar(
        'elenco',
        'id,id_time,liga_id,nome,posicao,valor,salario,created_at,moral,pensamento_tipo,moral_bonus,pedido_desde,pedido_penalizado'
      ),
      buscar('liga_jogos', 'id,liga_id,rodada,ordem,id_time1,id_time2,gols_time1,gols_time2,eventos_simulacao,criado_em'),
      buscar('copa_jogos', 'id,liga_id,rodada,ordem,id_time1,id_time2,gols_time1,gols_time2,eventos_simulacao,criado_em'),
      buscar('rodadas', 'id,liga_id,numero,jogos,created_at'),
      buscar('historico_copa', 'time_id,liga_id').catch(() => []),
      buscar('patrocinios_escolhidos', 'id_time,id_patrocinio_master,id_patrocinio_fornecedor,id_patrocinio_secundario').catch(() => []),
      buscar('patrocinios', 'id,regra').catch(() => []),
      buscar('liga', 'id,liga_id').catch(() => []),
    ])

    if (ligasPermitidas) {
      const permitidas = ligasPermitidas
      const daLiga = (linha: any) => linha?.liga_id && permitidas.has(String(linha.liga_id))
      // liga_jogos.liga_id aponta pra linha `liga` (campeonato), não pra
      // plataforma: traduz campeonato -> liga da plataforma antes de filtrar.
      const campeonatosPermitidos = new Set(
        (campeonatos || []).filter(daLiga).map((c: any) => String(c.id))
      )
      times = times.filter(daLiga)
      elenco = elenco.filter(daLiga)
      rodadas = rodadas.filter(daLiga)
      copaJogos = copaJogos.filter(daLiga)
      historico = historico.filter(daLiga)
      ligaJogos = ligaJogos.filter(
        (j: any) => daLiga(j) || campeonatosPermitidos.has(String(j.liga_id))
      )
      const timesPermitidos = new Set(times.map((t: any) => String(t.id)))
      patsEscolhidos = (patsEscolhidos || []).filter(
        (esc: any) => esc.id_time && timesPermitidos.has(String(esc.id_time))
      )
    }

    const nomeTime = new Map(times.map((t) => [t.id, t.nome]))
    // Benefícios de patrocínio: moral da torcida + (secundário) e moral do elenco + (material)
    const regraPorPat = new Map((patsCatalogo || []).map((x: any) => [x.id, x.regra]))
    const beneficiosPorTime = new Map<string, ReturnType<typeof beneficiosPatrocinio>>()
    for (const esc of patsEscolhidos || []) {
      const regras = [esc.id_patrocinio_master, esc.id_patrocinio_fornecedor, esc.id_patrocinio_secundario]
        .filter(Boolean).map((id: string) => regraPorPat.get(id))
      if (esc.id_time) beneficiosPorTime.set(esc.id_time, beneficiosPatrocinio(regras))
    }
    const titulosPorTime = new Map<string, number>()
    for (const h of historico) {
      if (h.time_id) titulosPorTime.set(h.time_id, (titulosPorTime.get(h.time_id) || 0) + 1)
    }

    // Jogos com placar. Liga: liga_jogos manda; rodadas só entra se a liga
    // ainda não tem placar em liga_jogos (evita contar o mesmo jogo 2x).
    const jogosLiga: JogoBruto[] = ligaJogos
      .filter((j) => j.gols_time1 !== null && j.gols_time2 !== null && j.id_time1 && j.id_time2)
      .map((j) => ({
        liga_id: j.liga_id,
        ordem: (j.rodada ?? 0) * 100 + (j.ordem ?? 0),
        time1: j.id_time1, time2: j.id_time2,
        gols1: j.gols_time1, gols2: j.gols_time2,
        eventos: j.eventos_simulacao,
      }))
    const ligasComPlacar = new Set(jogosLiga.map((j) => j.liga_id))
    const jogosRodadas: JogoBruto[] = []
    for (const r of rodadas) {
      if (ligasComPlacar.has(r.liga_id)) continue
      for (const [i, j] of (Array.isArray(r.jogos) ? r.jogos : []).entries()) {
        if (j?.gols_mandante == null || j?.gols_visitante == null || !j.mandante || !j.visitante) continue
        jogosRodadas.push({
          liga_id: r.liga_id,
          ordem: (r.numero ?? 0) * 100 + i,
          time1: j.mandante, time2: j.visitante,
          gols1: j.gols_mandante, gols2: j.gols_visitante,
          eventos: j.eventos_simulacao,
        })
      }
    }
    const jogosCopa: JogoBruto[] = copaJogos
      .filter((j) => j.gols_time1 !== null && j.gols_time2 !== null && j.id_time1 && j.id_time2)
      .map((j) => ({
        liga_id: j.liga_id,
        ordem: 100000 + (j.rodada ?? 0) * 100 + (j.ordem ?? 0),
        time1: j.id_time1, time2: j.id_time2,
        gols1: j.gols_time1, gols2: j.gols_time2,
        eventos: j.eventos_simulacao,
      }))

    const jogosCampeonato = [...jogosLiga, ...jogosRodadas].sort((a, b) => a.ordem - b.ordem)
    const todosJogos = [...jogosCampeonato, ...jogosCopa].sort((a, b) => a.ordem - b.ordem)

    // Resultados por time (cronológico) e pontos do campeonato p/ posição
    const resultadosPorTime = new Map<string, ResultadoTime[]>()
    const pontosPorTime = new Map<string, { pts: number; sg: number; gp: number; liga_id: string | null }>()
    const empurrar = (timeId: string, r: ResultadoTime) => {
      const lista = resultadosPorTime.get(timeId) || []
      lista.push(r)
      resultadosPorTime.set(timeId, lista)
    }
    for (const j of todosJogos) {
      empurrar(j.time1, { golsPro: j.gols1, golsContra: j.gols2 })
      empurrar(j.time2, { golsPro: j.gols2, golsContra: j.gols1 })
    }
    for (const j of jogosCampeonato) {
      for (const [timeId, gp, gc] of [[j.time1, j.gols1, j.gols2], [j.time2, j.gols2, j.gols1]] as const) {
        const atual = pontosPorTime.get(timeId) || { pts: 0, sg: 0, gp: 0, liga_id: j.liga_id }
        atual.pts += gp > gc ? 3 : gp === gc ? 1 : 0
        atual.sg += gp - gc
        atual.gp += gp
        pontosPorTime.set(timeId, atual)
      }
    }
    // Posição dentro da liga (só clubes com jogo no campeonato)
    const posicaoPorTime = new Map<string, { posicao: number; total: number }>()
    const ligasPontos = new Map<string, [string, { pts: number; sg: number; gp: number }] []>()
    for (const [timeId, p] of pontosPorTime) {
      const chave = String(p.liga_id)
      const lista = ligasPontos.get(chave) || []
      lista.push([timeId, p])
      ligasPontos.set(chave, lista)
    }
    for (const lista of ligasPontos.values()) {
      lista.sort((a, b) => b[1].pts - a[1].pts || b[1].sg - a[1].sg || b[1].gp - a[1].gp)
      lista.forEach(([timeId], i) => posicaoPorTime.set(timeId, { posicao: i + 1, total: lista.length }))
    }

    // Gols/assistências da súmula por jogador
    const statsPorJogador = new Map<string, { gols: number; assistencias: number }>()
    const somar = (id: any, campo: 'gols' | 'assistencias') => {
      if (!id) return
      const s = statsPorJogador.get(String(id)) || { gols: 0, assistencias: 0 }
      s[campo]++
      statsPorJogador.set(String(id), s)
    }
    for (const j of todosJogos) {
      for (const ev of Array.isArray(j.eventos) ? j.eventos : []) {
        if (ev?.tipo !== 'gol') continue
        const autor = ev.jogador_id || ev.id_jogador || ev.jogadorId
        const assistente = ev.assistencia_id || ev.id_assistencia || ev.assistenciaId || ev.id_assistente || ev.assistente_id
        somar(autor, 'gols')
        if (assistente && String(assistente) !== String(autor)) somar(assistente, 'assistencias')
      }
    }

    const agora = Date.now()
    const limiteRecente = agora - 60 * 24 * 60 * 60 * 1000
    const elencoPorTime = new Map<string, any[]>()
    for (const j of elenco) {
      const lista = elencoPorTime.get(j.id_time) || []
      lista.push(j)
      elencoPorTime.set(j.id_time, lista)
    }

    // ---- Jogadores ----
    const updatesElenco: PromiseLike<any>[] = []
    const bidNovos: any[] = []
    let pedidosNovos = 0
    for (const jogador of elenco) {
      const resultados = resultadosPorTime.get(jogador.id_time) || []
      const stats = statsPorJogador.get(String(jogador.id)) || { gols: 0, assistencias: 0 }
      const entrada = {
        posicao: jogador.posicao,
        gols: stats.gols,
        assistencias: stats.assistencias,
        jogosTime: resultados.length,
        resultados,
        salario: Number(jogador.salario || 0),
        valor: Number(jogador.valor || 0),
        moralBonus: Number(jogador.moral_bonus || 0) + (beneficiosPorTime.get(jogador.id_time)?.moralElencoBonus || 0),
      }
      // Primeira passada pra saber se há pedido; ignorado há 7+ dias derruba mais
      let pensamento = pensamentoJogador(entrada, moralJogador(entrada))
      const pedidoAtivo = pensamento.tipo === 'pedido_aumento'
      const pedidoDesde = pedidoAtivo
        ? jogador.pedido_desde || new Date(agora).toISOString()
        : null
      const ignorado =
        pedidoAtivo &&
        !!jogador.pedido_desde &&
        agora - new Date(jogador.pedido_desde).getTime() > PEDIDO_IGNORADO_DIAS * 86400000
      const moral = moralJogador({ ...entrada, pedidoIgnorado: ignorado })
      pensamento = pensamentoJogador(entrada, moral)

      const patch: any = {
        moral,
        pensamento: pensamento.texto,
        pensamento_tipo: pensamento.tipo,
        pedido_desde: pedidoDesde,
      }
      // Pedido ignorado: valor cai 3% uma única vez
      if (ignorado && !jogador.pedido_penalizado && Number(jogador.valor) > 0) {
        patch.valor = Math.round(Number(jogador.valor) * PEDIDO_IGNORADO_VALOR_FATOR)
        patch.pedido_penalizado = true
      }
      if (!pedidoAtivo && jogador.pedido_penalizado) patch.pedido_penalizado = false

      // BID só na transição pra pedido/sair (sem repetir a cada recálculo)
      const tipoNovo = pensamento.tipo
      if (
        (tipoNovo === 'pedido_aumento' || tipoNovo === 'quero_sair') &&
        jogador.pensamento_tipo !== tipoNovo
      ) {
        pedidosNovos++
        bidNovos.push({
          tipo_evento: 'moral_jogador',
          descricao:
            tipoNovo === 'pedido_aumento'
              ? `😤 ${jogador.nome} pediu aumento no ${nomeTime.get(jogador.id_time) || 'clube'} (${stats.gols} gols na temporada)`
              : `🚪 ${jogador.nome} quer ser negociado no ${nomeTime.get(jogador.id_time) || 'clube'} — moral em ${moral}%`,
          id_time1: jogador.id_time,
          valor: 0,
          data_evento: new Date(agora).toISOString(),
          liga_id: jogador.liga_id,
        })
      }
      updatesElenco.push(clienteEscrita.from('elenco').update(patch).eq('id', jogador.id))
    }

    // ---- Clubes: torcida + diretoria ----
    const updatesTimes: PromiseLike<any>[] = []
    for (const time of times) {
      const resultados = resultadosPorTime.get(time.id) || []
      const pos = posicaoPorTime.get(time.id)
      const recentes = (elencoPorTime.get(time.id) || [])
        .filter((j) => j.created_at && new Date(j.created_at).getTime() >= limiteRecente)
        .map((j) => {
          const s = statsPorJogador.get(String(j.id)) || { gols: 0, assistencias: 0 }
          return { posicao: j.posicao, gols: s.gols, assistencias: s.assistencias }
        })
      const torcida = Math.min(100, moralTorcida(resultados, titulosPorTime.get(time.id) || 0) + (beneficiosPorTime.get(time.id)?.moralTorcidaBonus || 0))
      const diretoria = moralDiretoria({
        posicao: pos?.posicao ?? null,
        totalClubes: pos?.total ?? 0,
        jogosTime: resultados.length,
        resultados,
        contratacoesRecentes: recentes,
      })
      updatesTimes.push(
        clienteEscrita
          .from('times')
          .update({ moral_torcida: torcida, moral_diretoria: diretoria })
          .eq('id', time.id)
      )
    }

    // Executa em lotes pra não estourar conexão
    const emLotes = async (promessas: PromiseLike<any>[]) => {
      for (let i = 0; i < promessas.length; i += 50) {
        await Promise.all(promessas.slice(i, i + 50))
      }
    }
    await emLotes(updatesElenco)
    await emLotes(updatesTimes)
    if (bidNovos.length) await clienteEscrita.from('bid').insert(bidNovos)

    return NextResponse.json({
      status: '✅ Moral recalculada (jogador, torcida e diretoria)',
      jogadores: elenco.length,
      clubes: times.length,
      pedidos_novos_bid: pedidosNovos,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || String(e) }, { status: 500 })
  }
}
