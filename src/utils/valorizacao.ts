// Valorização de jogadores do ProLiga FC — regra única pra Liga e Copa.
//
// Antes era +0,05% por gol e +0,025% por assistência: num jogador de
// R$ 71 mi, um gol valia R$ 35 mil — invisível. Agora os percentuais são
// percebidos no valor de mercado, sem explodir a economia:
//   gol de linha ......... +1,00% por gol
//   assistência de linha . +0,50% por assistência
//   gol de goleiro ....... +3,00% por gol (raríssimo, vira manchete)
//   assistência goleiro .. +1,50% por assistência
//   defesa sem sofrer gol  +0,50% (goleiro e defensores)
//   sofrer 1-2 gols ...... +0,10% (goleiro e defensores)
//   sofrer 6+ gols ....... -0,50% (goleiro e defensores)
// Aplicado quando o placar é salvo; apagar o placar estorna (divide).

export const VALORIZACAO = {
  gol: 0.01,
  assistencia: 0.005,
  golGoleiro: 0.03,
  assistenciaGoleiro: 0.015,
  cleanSheet: 0.005,
  poucosGolsSofridos: 0.001,
  goleadaSofrida: -0.005,
} as const

export function normalizarPosicao(pos?: string | null): string {
  return String(pos || '').toUpperCase().trim()
}

export function ehGoleiro(posicao?: string | null): boolean {
  const pos = normalizarPosicao(posicao)
  return pos === 'GOL' || pos === 'GL' || pos.includes('GOLEIRO')
}

export function ehDefensorOuGoleiro(posicao?: string | null): boolean {
  const pos = normalizarPosicao(posicao)
  return (
    ehGoleiro(pos) ||
    pos.includes('ZAG') ||
    pos.includes('ZAGUEIRO') ||
    pos === 'LD' ||
    pos === 'LE' ||
    pos.includes('LATERAL')
  )
}

/** Fator multiplicativo de gols + assistências num jogo. */
export function fatorGolsAssistencias(
  posicao: string | null | undefined,
  gols: number,
  assistencias: number,
): number {
  const goleiro = ehGoleiro(posicao)
  const pctGol = goleiro ? VALORIZACAO.golGoleiro : VALORIZACAO.gol
  const pctAss = goleiro ? VALORIZACAO.assistenciaGoleiro : VALORIZACAO.assistencia
  return Math.pow(1 + pctGol, Math.max(0, gols)) * Math.pow(1 + pctAss, Math.max(0, assistencias))
}

/** Fator defensivo (goleiro/defensores) pelos gols sofridos no jogo. */
export function fatorDefensivo(golsSofridos: number): number {
  const g = Number(golsSofridos || 0)
  if (g === 0) return 1 + VALORIZACAO.cleanSheet
  if (g <= 2) return 1 + VALORIZACAO.poucosGolsSofridos
  if (g > 5) return 1 + VALORIZACAO.goleadaSofrida
  return 1
}

/** Novo valor após aplicar (ou estornar) um fator. */
export function aplicarFator(
  valorAtual: number,
  fator: number,
  direcao: 'valorizar' | 'estornar' = 'valorizar',
): number {
  const v = Number(valorAtual || 0)
  if (!v || v <= 0 || !fator || fator === 1) return v
  return Math.max(0, Math.round(direcao === 'valorizar' ? v * fator : v / fator))
}
