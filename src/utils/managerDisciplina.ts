// ProLiga Manager — disciplina e lesões (Bruno, 2026-12-29).
// Suspensão: 3 cartões amarelos acumulados na competição = suspenso
// do próximo jogo dela; cartão vermelho = suspenso do próximo jogo.
// Suspenso não pode iniciar a partida (nem entrar): a escalação avisa
// e a simulação tira o jogador antes do apito.
// Lesões pelo calendário: vários tipos com aleatoriedade — leve
// (~1 semana), média (2–4 semanas), grave (2–3 meses) e gravíssima
// (6/8/10 meses, perdeu o ano). Lesionado fica fora até a data de
// retorno e não escala. Tudo derivado dos eventos gravados em
// manager_jogos.eventos_partida, sem tabela nova. Funções puras.
// O sorteio da lesão mora em managerRegras (motor) e é reexportado.
import { sortearLesao, type TipoLesao, type LesaoSorteada } from './managerRegras'
export { sortearLesao, type TipoLesao, type LesaoSorteada }

/** Data ISO + dias (calendário do universo), sem fuso. */
export function adicionarDias(dataIso: string, dias: number): string {
  const [ano, mes, dia] = dataIso.split('-').map(Number)
  const data = new Date(Date.UTC(ano || 2026, (mes || 1) - 1, dia || 1))
  data.setUTCDate(data.getUTCDate() + dias)
  return data.toISOString().slice(0, 10)
}

export type EventoDisciplina = {
  tipo: string
  clube_id: string
  jogador_id: string
  nome?: string
  minuto?: number
  segundo_amarelo?: boolean
  lesao_tipo?: string
  lesao_rotulo?: string
  dias_fora?: number
  retorno_data?: string
  narracao?: string
}

export type JogoDisciplina = {
  competicao: string
  temporada?: number
  rodada: number
  mandante_id: string
  visitante_id: string
  gols_mandante?: number | null
  gols_visitante?: number | null
  eventos_partida?: EventoDisciplina[] | null
}

export type Indisponivel = {
  jogador_id: string
  nome: string
  motivo: 'suspenso' | 'lesionado'
  detalhe: string
  retorno_data?: string
}

/**
 * Suspensos pendentes do clube numa competição: percorre os jogos já
 * disputados em ordem, acumula amarelos e, ao bater 3 ou sair um
 * vermelho, o jogador cumpre suspensão no jogo seguinte do clube na
 * competição (amarelos zeram depois de cumprir). Se o jogo seguinte
 * ainda não aconteceu, ele está suspenso agora.
 */
export function suspensosPendentes(
  jogos: JogoDisciplina[],
  clubeId: string,
  competicao: string
): Map<string, Indisponivel> {
  const doClube = jogos
    .filter((j) => j.competicao === competicao &&
      (j.mandante_id === clubeId || j.visitante_id === clubeId) &&
      j.gols_mandante != null && j.gols_visitante != null)
    .sort((a, b) => (a.temporada || 0) - (b.temporada || 0) || a.rodada - b.rodada)
  const amarelos = new Map<string, number>()
  const pendentes = new Map<string, Indisponivel>()
  for (const jogo of doClube) {
    // Quem estava pendente cumpriu a suspensão neste jogo.
    for (const [jogadorId, ind] of [...pendentes]) {
      pendentes.delete(jogadorId)
      if (ind.detalhe.includes('3 amarelos')) amarelos.set(jogadorId, 0)
    }
    for (const evento of jogo.eventos_partida || []) {
      if (evento.clube_id !== clubeId) continue
      if (evento.tipo === 'cartao_amarelo') {
        // Amarelo que virou vermelho no mesmo lance não acumula:
        // o vermelho já suspende sozinho.
        const virouVermelho = (jogo.eventos_partida || []).some((e) =>
          e.tipo === 'cartao_vermelho' && e.segundo_amarelo &&
          e.jogador_id === evento.jogador_id && e.minuto === evento.minuto)
        if (virouVermelho) continue
        const total = (amarelos.get(evento.jogador_id) || 0) + 1
        amarelos.set(evento.jogador_id, total)
        if (total >= 3) {
          pendentes.set(evento.jogador_id, {
            jogador_id: evento.jogador_id,
            nome: evento.nome || 'Jogador',
            motivo: 'suspenso',
            detalhe: `suspenso por 3 amarelos (${competicao})`,
          })
        }
      } else if (evento.tipo === 'cartao_vermelho') {
        pendentes.set(evento.jogador_id, {
          jogador_id: evento.jogador_id,
          nome: evento.nome || 'Jogador',
          motivo: 'suspenso',
          detalhe: `suspenso por cartão vermelho (${competicao})`,
        })
      }
    }
  }
  return pendentes
}

/**
 * Lesionados ativos do clube em qualquer competição: lesão vale pelo
 * calendário, não por competição. Ativo enquanto a data atual do
 * universo for anterior à data de retorno gravada no evento.
 */
export function lesionadosAtivos(
  jogos: JogoDisciplina[],
  clubeId: string,
  dataAtualIso: string
): Map<string, Indisponivel> {
  const ativos = new Map<string, Indisponivel>()
  for (const jogo of jogos) {
    for (const evento of jogo.eventos_partida || []) {
      if (evento.tipo !== 'lesao' || evento.clube_id !== clubeId) continue
      if (!evento.retorno_data || evento.retorno_data <= dataAtualIso) continue
      const atual = ativos.get(evento.jogador_id)
      if (atual?.retorno_data && atual.retorno_data >= evento.retorno_data) continue
      ativos.set(evento.jogador_id, {
        jogador_id: evento.jogador_id,
        nome: evento.nome || 'Jogador',
        motivo: 'lesionado',
        detalhe: `lesionado (${evento.lesao_rotulo || 'lesão'}) até ${evento.retorno_data.split('-').reverse().join('/')}`,
        retorno_data: evento.retorno_data,
      })
    }
  }
  return ativos
}

/**
 * Indisponíveis pra uma partida: suspensos da competição + lesionados
 * pelo calendário. É o conjunto que não pode iniciar nem entrar.
 */
export function indisponiveisParaPartida(
  jogos: JogoDisciplina[],
  clubeId: string,
  competicao: string,
  dataAtualIso: string
): Map<string, Indisponivel> {
  const mapa = suspensosPendentes(jogos, clubeId, competicao)
  for (const [id, ind] of lesionadosAtivos(jogos, clubeId, dataAtualIso)) {
    mapa.set(id, ind)
  }
  return mapa
}

/** Todas as suspensões pendentes do clube (todas as competições), pra tela. */
export function suspensoesDoClube(
  jogos: JogoDisciplina[],
  clubeId: string
): Indisponivel[] {
  const competicoes = [...new Set(jogos.map((j) => j.competicao))]
  return competicoes.flatMap((c) => [...suspensosPendentes(jogos, clubeId, c).values()])
}
