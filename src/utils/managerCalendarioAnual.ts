// ProLiga Manager — calendário anual pronto.
// O ano inteiro nasce agendado em 01/01: 59 datas (21 dos estaduais,
// jan–mar, + 38 do nacional, abr–dez), cada uma com as competições que
// jogam nela — estaduais, Brasileiro, Copa do Brasil, Libertadores,
// Sul-Americana, ligas sul-americanas e do mundo, continentais,
// Intercontinental e Mundial de Clubes em ano de Mundial. Ninguém
// "ativa" fase: o ADM só dá o start na próxima data, na ordem.
// Fases dependentes (mata-mata) já estão no calendário com vaga a
// definir e preenchem conforme os resultados.

import {
  calendarioDoClube, competicaoRegionalDoClube, divisaoRegionalDoClube,
  ufDoClube, type ClubeCalendario,
} from './managerCalendario'
import { CALENDARIO_CONTINENTAL } from './managerContinental'
import {
  FASES_COPA_BRASIL, NOME_FASE_COPA, RODADAS_ESTADUAL,
  formatoEstadual, faseEstadualDaRodada, ultimaRodadaEstadual,
} from './managerFormatos'
import { nomeEtapaExibicao, tituloCompeticaoFase } from './managerExibicaoFases'
import { LIGAS_SUL_AMERICA } from './managerSulAmerica'
import { LIGAS_MUNDO, rodadasLigaMundo } from './managerMundo'
import { CALENDARIO_MUNDO, CALENDARIO_MUNDIAL_CLUBES, ehAnoMundialClubes } from './managerMundo'

export const RODADAS_NACIONAL = 38
export const RODADAS_ANO = RODADAS_ESTADUAL + RODADAS_NACIONAL // 59

export type FaseCalendarioAnual = 'estadual' | 'nacional'
export type StatusDataCalendario = 'concluido' | 'atual' | 'agendado'

export type DataCalendarioAnual = {
  ordem: number // 1..59 no ano
  fase: FaseCalendarioAnual
  rodada: number // rodada dentro da fase
  data: string // ISO yyyy-mm-dd
  titulo: string
  competicoes: string[]
}

export type ProgressoUniverso = {
  fase_atual?: string | null
  rodada_fase?: number | null
  rodada_atual?: number | null
}

const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Data real de cada rodada do ano, respeitando o período de cada competição. */
export function dataDaRodada(temporada: number, ordem: number): string {
  if (ordem <= RODADAS_ESTADUAL) {
    // Estaduais: 10/01 a 31/03, rodada a cada 4 dias (meio de semana + fim de semana).
    const inicio = Date.UTC(temporada, 0, 10)
    return iso(new Date(inicio + (ordem - 1) * 4 * 86400000))
  }
  // Nacional: 04/04 a 19/12, rodada semanal; Copa/continentais no meio de semana da mesma data.
  const rodada = ordem - RODADAS_ESTADUAL
  const inicio = Date.UTC(temporada, 3, 4)
  return iso(new Date(inicio + (rodada - 1) * 7 * 86400000))
}

export function formatarDataCalendario(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split('-')
  return `${dia}/${mes}/${ano}`
}

const ETAPA_MATA_MATA = /(oitavas|quartas|semi|final|playoff|pre\d|primeira)/
function rotuloEtapa(competicao: string, etapa: string): string {
  const nome = nomeEtapaExibicao(etapa)
  const aDefinir = ETAPA_MATA_MATA.test(etapa) && !etapa.startsWith('grupo')
  return `${competicao} · ${nome}${aDefinir ? ' (vaga a definir)' : ''}`
}

/** Competições que jogam em cada data do ano (resumo do universo inteiro). */
export function competicoesDaData(temporada: number, ordem: number): string[] {
  const lista: string[] = []
  if (ordem <= RODADAS_ESTADUAL) {
    // Nome da fase de cada estadual principal na contagem dele
    // (Bruno, 2026-12-29): rodada 9 é Quartas de final no Paulistão
    // A1 e Semifinal (ida) no Mineiro — nada de contador genérico.
    const principais: [string, string, number, number][] = [
      ['Paulistão Série A1', 'SP', 1, 16], ['Paulistão Série A2', 'SP', 2, 16],
      ['Carioca Série A', 'RJ', 1, 12], ['Mineiro Módulo I', 'MG', 1, 12],
      ['Gauchão Série A', 'RS', 1, 12],
    ]
    for (const [nome, uf, nivel, total] of principais) {
      const formato = formatoEstadual(uf, nivel, total)
      if (ordem > ultimaRodadaEstadual(formato)) continue
      lista.push(tituloCompeticaoFase(nome,
        { competicao: nome, rodada: ordem },
        { etapaEstadual: faseEstadualDaRodada(formato, ordem) }))
    }
    lista.push('Estaduais (demais divisões regionais)')
    const cont = CALENDARIO_CONTINENTAL[`estadual:${ordem}`]
    if (cont?.libertadores) lista.push(rotuloEtapa('Libertadores', cont.libertadores))
    if (cont?.sulAmericana) lista.push(rotuloEtapa('Sul-Americana', cont.sulAmericana))
  } else {
    const rodada = ordem - RODADAS_ESTADUAL
    lista.push('Brasileirão Séries A, B, C e D')
    const copa = FASES_COPA_BRASIL[rodada]
    if (copa) lista.push(`${NOME_FASE_COPA[copa.fase]}${copa.fase !== 'copa-1a-fase' ? ' (vaga a definir)' : ''}`)
    const cont = CALENDARIO_CONTINENTAL[`nacional:${rodada}`]
    if (cont?.libertadores) lista.push(rotuloEtapa('Libertadores', cont.libertadores))
    if (cont?.sulAmericana) lista.push(rotuloEtapa('Sul-Americana', cont.sulAmericana))
  }
  for (const [competicao, etapa] of CALENDARIO_MUNDO[ordem] || []) {
    lista.push(rotuloEtapa(competicao, etapa))
  }
  if (ehAnoMundialClubes(temporada)) {
    for (const [competicao, etapa] of CALENDARIO_MUNDIAL_CLUBES[ordem] || []) {
      lista.push(rotuloEtapa(competicao, etapa))
    }
  }
  lista.push('Ligas sul-americanas e do mundo (rodada da liga de cada país)')
  return lista
}

/** O calendário do ano inteiro, pronto desde 01/01. */
export function gerarCalendarioAnual(temporada: number): DataCalendarioAnual[] {
  return Array.from({ length: RODADAS_ANO }, (_, i) => {
    const ordem = i + 1
    const fase: FaseCalendarioAnual = ordem <= RODADAS_ESTADUAL ? 'estadual' : 'nacional'
    const rodada = fase === 'estadual' ? ordem : ordem - RODADAS_ESTADUAL
    return {
      ordem,
      fase,
      rodada,
      data: dataDaRodada(temporada, ordem),
      // Título da data sem contador global vazando: estadual mostra
      // a fase (cada divisão na sua), Brasileiro conta a rodada dele
      // do zero quando o Paulistão acaba (Bruno, 2026-12-29).
      titulo: fase === 'estadual'
        ? (rodada <= 6
          ? `Estaduais · fase classificatória · rodada ${rodada}`
          : 'Estaduais · mata-mata')
        : `Brasileiro · rodada ${rodada}`,
      competicoes: competicoesDaData(temporada, ordem),
    }
  })
}

/** Quantas datas do ano já foram jogadas, pelo estado do universo. */
export function datasJogadas(progresso: ProgressoUniverso): number {
  if ((progresso.fase_atual || 'estadual') === 'estadual') {
    return Math.min(RODADAS_ESTADUAL, Math.max(0, progresso.rodada_fase || 0))
  }
  return RODADAS_ESTADUAL +
    Math.min(RODADAS_NACIONAL, Math.max(0, progresso.rodada_atual || 0))
}

export function statusDaData(ordem: number, progresso: ProgressoUniverso): StatusDataCalendario {
  const jogadas = datasJogadas(progresso)
  if (ordem <= jogadas) return 'concluido'
  if (ordem === jogadas + 1) return 'atual'
  return 'agendado'
}

/** Próxima data a dar start — null quando o ano acabou (encerrar temporada). */
export function proximoStart(
  temporada: number, progresso: ProgressoUniverso
): DataCalendarioAnual | null {
  const jogadas = datasJogadas(progresso)
  if (jogadas >= RODADAS_ANO) return null
  return gerarCalendarioAnual(temporada)[jogadas]
}

export type DataCalendarioClube = DataCalendarioAnual & {
  status: StatusDataCalendario
  doClube: string[] // competições do clube naquela data
}

/**
 * Calendário anual visto pelo clube: todas as datas em que ele tem
 * competição, com mata-mata marcado como vaga a definir até o
 * resultado preencher. Intercontinental/Mundial entram como vaga a
 * definir (só campeão continental / classificado joga).
 */
export function calendarioAnualDoClube(
  clube: ClubeCalendario,
  clubes: ClubeCalendario[],
  temporada: number,
  progresso: ProgressoUniverso,
  competicoesDoClube?: { competicao: string; status: string; fase_entrada?: string | null }[]
): DataCalendarioClube[] {
  const entradas = calendarioDoClube(clube, clubes, { temporada })
  const nomes = new Set(entradas.map((e) => e.competicao))
  const registro = (nome: string) =>
    competicoesDoClube?.find((c) => c.competicao === nome)
  const brasileiro = entradas.find((e) => e.tipo === 'liga' && e.competicao.startsWith('Brasileirão'))
  const ligaPais = entradas.find((e) => e.tipo === 'liga' && !e.competicao.startsWith('Brasileirão'))
  const regional = clube.pais && clube.pais !== 'Brasil'
    ? null : competicaoRegionalDoClube(clube, clubes)
  const temCopa = nomes.has('Copa do Brasil')
  const continental = entradas.find((e) => e.tipo === 'continental')?.competicao
  // Formato do estadual do clube pra nomear a fase na data dele:
  // Paulistão rodada 9 = Quartas de final, 10 = Semifinal,
  // 11/12 = Final ida/volta; depois disso o estadual acabou pra ele.
  const ufClube = regional ? ufDoClube(clube) : null
  const nivelRegional = regional ? divisaoRegionalDoClube(clube, clubes) : 0
  const totalRegional = regional
    ? clubes.filter((c) => ufDoClube(c) === ufClube &&
        divisaoRegionalDoClube(c, clubes) === nivelRegional).length
    : 0
  const formatoRegional = regional && ufClube
    ? formatoEstadual(ufClube, nivelRegional, totalRegional) : null
  // Liga do país (sul-americana/mundo): rodada/fase na contagem dela,
  // mesma fórmula da simulação — playoff vira Quartas/Semi/Final.
  const rotuloLigaPais = (ordem: number): string | null => {
    if (!ligaPais) return null
    const nome = ligaPais.competicao
    const sul = LIGAS_SUL_AMERICA.find((l) => l.competicao === nome)
    const mundo = LIGAS_MUNDO.find((l) => l.nome === nome)
    let rodadaLiga = 0; let rodadasLiga = 0; let total = 0
    if (sul) {
      rodadasLiga = sul.rodadasLiga; total = sul.rodadasLiga + sul.rodadasPlayoff
      rodadaLiga = Math.floor((ordem - 1) * 2 / 3) + 1
      const anterior = Math.floor((ordem - 2) * 2 / 3) + 1
      if (ordem > 1 && rodadaLiga === anterior) return null
    } else if (mundo) {
      const daLiga = clubes.filter((c) => c.liga_pais === nome).length
      const r = rodadasLigaMundo(mundo, daLiga)
      rodadasLiga = r.liga; total = r.liga + r.playoff
      const devidas = Math.floor(ordem * total / 59) - Math.floor((ordem - 1) * total / 59)
      if (!devidas) return null
      rodadaLiga = Math.floor((ordem - 1) * total / 59) + 1
    } else return nome
    if (rodadaLiga > total) return null
    if (rodadaLiga <= rodadasLiga) return `${nome} · rodada ${rodadaLiga}`
    const etapa = ['quartas', 'semifinal', 'final'][rodadaLiga - rodadasLiga - 1]
    return etapa ? `${nome} · ${nomeEtapaExibicao(etapa)}` : nome
  }

  return gerarCalendarioAnual(temporada)
    .map((item) => {
      const doClube: string[] = []
      if (item.fase === 'estadual' && regional && formatoRegional &&
          item.rodada <= ultimaRodadaEstadual(formatoRegional)) {
        doClube.push(tituloCompeticaoFase(regional,
          { competicao: regional, rodada: item.rodada },
          { etapaEstadual: faseEstadualDaRodada(formatoRegional, item.rodada) }))
      }
      if (item.fase === 'nacional' && brasileiro && brasileiro.status === 'classificado') {
        // Brasileirão conta do zero: rodada 1 depois do estadual.
        doClube.push(`${brasileiro.competicao} · rodada ${item.rodada}`)
      }
      const rotuloLiga = rotuloLigaPais(item.ordem)
      if (rotuloLiga) doClube.push(rotuloLiga)
      const cont = CALENDARIO_CONTINENTAL[`${item.fase}:${item.rodada}`]
      if (cont && continental) {
        const etapa = continental === 'Libertadores' ? cont.libertadores : cont.sulAmericana
        if (etapa) {
          const reg = registro(continental)
          // Pré-fase só aparece pra quem entra nela: quem entra nos
          // grupos não vê pré-Libertadores como jogo dele.
          const ordemFase = (e: string) => {
            const base = e.replace(/-(ida|volta)$/, '')
            const ordem = ['pre1', 'pre2', 'pre3', 'primeira', 'grupo', 'playoff',
              'oitavas', 'quartas', 'semi', 'final']
            const i = ordem.findIndex((o) => base === o || base.startsWith(`${o}-`))
            return i === -1 ? 99 : i
          }
          const entrada = reg?.fase_entrada?.replace('-transferido', '')
          if (!entrada || ordemFase(etapa) >= ordemFase(entrada === 'grupos' ? 'grupo-1' : entrada)) {
            doClube.push(reg?.status === 'eliminado'
              ? `${continental} · eliminado`
              : rotuloEtapa(continental, etapa))
          }
        }
      }
      if (item.fase === 'nacional' && temCopa) {
        const copa = FASES_COPA_BRASIL[item.rodada]
        // Série A/B entra na 3ª fase: 1ª/2ª não são jogo dele.
        if (copa && !((clube.divisao === 'A' || clube.divisao === 'B') &&
            (copa.fase === 'copa-1a-fase' || copa.fase === 'copa-2a-fase'))) {
          const reg = registro('Copa do Brasil')
          doClube.push(reg?.status === 'eliminado'
            ? 'Copa do Brasil · eliminado'
            : `${NOME_FASE_COPA[copa.fase]}${copa.fase !== 'copa-1a-fase' ? ' (vaga a definir)' : ''}`)
        }
      }
      for (const [competicao, etapa] of CALENDARIO_MUNDO[item.ordem] || []) {
        if (nomes.has(competicao) || competicao === 'Intercontinental FIFA') {
          doClube.push(competicao === 'Intercontinental FIFA' && !nomes.has(competicao)
            ? `${rotuloEtapa(competicao, etapa)} — só campeão continental`
            : rotuloEtapa(competicao, etapa))
        }
      }
      if (ehAnoMundialClubes(temporada)) {
        for (const [competicao, etapa] of CALENDARIO_MUNDIAL_CLUBES[item.ordem] || []) {
          doClube.push(nomes.has(competicao)
            ? rotuloEtapa(competicao, etapa)
            : `${rotuloEtapa(competicao, etapa)} — vaga a definir`)
        }
      }
      return { ...item, status: statusDaData(item.ordem, progresso), doClube }
    })
    .filter((item) => item.doClube.length > 0)
}
