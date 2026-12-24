// utils/estadioRegras.ts
// Métrica enxuta do estádio: UM preço de ingresso, público atrelado à fase
// do clube (moral da torcida + posição na tabela + forma recente) e
// elasticidade forte — ingresso caro esvazia e rende MENOS no total.
//
// Economia de referência: vitória na liga paga R$ 9 mi. A bilheteria de um
// jogo em casa fica entre ~R$ 0,5 mi (clube em crise, estádio inicial) e o
// teto duro de R$ 8 mi (estádio máximo, fase perfeita, preço ideal).

export const NIVEL_MAXIMO_ESTADIO = 10
export const CAPACIDADE_BASE = 18_000
export const CRESCIMENTO_CAPACIDADE = 1.12 // +12% de lugares por nível
export const RENDA_MAXIMA_JOGO = 8_000_000 // teto duro da bilheteria por jogo
export const PRECO_MINIMO = 20
export const PRECO_MAXIMO = 300
export const PRECO_PADRAO = 80

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export function capacidadeDoNivel(nivel: number): number {
  const n = clamp(Math.round(nivel || 1), 1, NIVEL_MAXIMO_ESTADIO)
  return Math.round(CAPACIDADE_BASE * Math.pow(CRESCIMENTO_CAPACIDADE, n - 1))
}

/** Custo do upgrade nível -> nível+1. Começa em R$ 45 mi e sobe 32%/nível. */
export function custoUpgradeEstadio(nivelAtual: number): number {
  const n = clamp(Math.round(nivelAtual || 1), 1, NIVEL_MAXIMO_ESTADIO)
  return Math.round((45_000_000 * Math.pow(1.32, n - 1)) / 1_000_000) * 1_000_000
}

/** Preço de referência do nível: estádio melhor, torcida tolera ingresso maior. */
export function precoReferenciaEstadio(nivel: number): number {
  const n = clamp(Math.round(nivel || 1), 1, NIVEL_MAXIMO_ESTADIO)
  return 80 + (n - 1) * 10 // nível 1 = R$ 80 ... nível 10 = R$ 170
}

export type FaseClube = {
  /** 0..1 — 0 crise total, 1 fase perfeita */
  fase: number
  moralTorcida: number // 0..100
  posicao: number | null // 1 = líder; null = sem tabela ainda
  totalClubes: number
  /** pontos nos últimos 5 jogos / 15 (0..1); 0.5 = neutro/sem jogos */
  forma: number
}

/**
 * Fase do clube a partir do que já existe no jogo — nada manual:
 * moral da torcida (45%) + posição na tabela (30%) + forma recente (25%).
 */
export function calcularFaseClube(input: {
  moralTorcida?: number | null
  posicao?: number | null
  totalClubes?: number | null
  /** resultados recentes, mais recente primeiro: 'V' | 'E' | 'D' */
  resultadosRecentes?: Array<'V' | 'E' | 'D'> | null
}): FaseClube {
  const moral = clamp(Number(input.moralTorcida ?? 50) || 50, 0, 100)
  const total = Math.max(2, Math.round(Number(input.totalClubes || 8)) || 8)
  const posicao =
    input.posicao != null && Number.isFinite(Number(input.posicao))
      ? clamp(Math.round(Number(input.posicao)), 1, total)
      : null

  const recentes = (input.resultadosRecentes || []).slice(0, 5)
  const forma = recentes.length
    ? recentes.reduce((acc, r) => acc + (r === 'V' ? 3 : r === 'E' ? 1 : 0), 0) /
      (recentes.length * 3)
    : 0.5

  const notaPosicao = posicao == null ? 0.5 : 1 - (posicao - 1) / (total - 1)
  const fase = clamp(0.45 * (moral / 100) + 0.3 * notaPosicao + 0.25 * forma, 0, 1)

  return { fase, moralTorcida: moral, posicao, totalClubes: total, forma }
}

export type SimulacaoEstadio = {
  capacidade: number
  nivel: number
  preco: number
  precoReferencia: number
  fase: number
  /** ocupação máxima que a fase permite (crise não lota nem de graça) */
  ocupacaoMaxima: number
  ocupacao: number // 0..1
  publico: number
  renda: number
  /** preço que maximiza a renda nesta fase */
  precoIdeal: number
  faixaIdeal: { min: number; max: number }
  rendaNoIdeal: number
  publicoNoIdeal: number
}

const ELASTICIDADE = 1.6 // >1: subir preço derruba a renda total, não só o público

export function simularEstadio(input: {
  nivel: number
  capacidade?: number | null
  preco: number
  fase: number
}): SimulacaoEstadio {
  const nivel = clamp(Math.round(input.nivel || 1), 1, NIVEL_MAXIMO_ESTADIO)
  const capacidade = Math.max(
    1000,
    Math.round(Number(input.capacidade || 0)) || capacidadeDoNivel(nivel)
  )
  const preco = clamp(Math.round(Number(input.preco) || PRECO_PADRAO), PRECO_MINIMO, PRECO_MAXIMO)
  const fase = clamp(Number(input.fase ?? 0.5) || 0, 0, 1)
  const ref = precoReferenciaEstadio(nivel)

  // Demanda no preço de referência e teto de ocupação da fase.
  const demandaBase = 0.25 + 0.7 * fase // crise ~0,32 · neutro 0,60 · topo ~0,92
  const ocupacaoMaxima = 0.45 + 0.53 * fase // crise ~0,50 · neutro ~0,72 · topo ~0,95

  const ocupacaoEm = (p: number) =>
    clamp(demandaBase * Math.pow(ref / p, ELASTICIDADE), 0.03, ocupacaoMaxima)
  const rendaEm = (p: number) =>
    Math.min(RENDA_MAXIMA_JOGO, Math.round(capacidade * ocupacaoEm(p) * p))

  // Preço ideal: o maior preço que ainda atinge a ocupação máxima da fase.
  // Abaixo dele lota igual e rende menos; acima, a elasticidade derruba a renda.
  const precoIdealBruto = ref * Math.pow(demandaBase / ocupacaoMaxima, 1 / ELASTICIDADE)
  const precoIdeal = clamp(Math.round(precoIdealBruto / 5) * 5, PRECO_MINIMO, PRECO_MAXIMO)

  const ocupacao = ocupacaoEm(preco)
  return {
    capacidade,
    nivel,
    preco,
    precoReferencia: ref,
    fase,
    ocupacaoMaxima,
    ocupacao,
    publico: Math.round(capacidade * ocupacao),
    renda: rendaEm(preco),
    precoIdeal,
    faixaIdeal: {
      min: clamp(Math.round((precoIdeal * 0.85) / 5) * 5, PRECO_MINIMO, PRECO_MAXIMO),
      max: clamp(Math.round((precoIdeal * 1.15) / 5) * 5, PRECO_MINIMO, PRECO_MAXIMO),
    },
    rendaNoIdeal: rendaEm(precoIdeal),
    publicoNoIdeal: Math.round(capacidade * ocupacaoEm(precoIdeal)),
  }
}

/** Rótulo curto da fase pra tela. */
export function rotuloFase(fase: number): string {
  if (fase >= 0.8) return '🔥 Fase perfeita — torcida empurrando'
  if (fase >= 0.62) return '📈 Em alta — procura forte'
  if (fase >= 0.42) return '⚖️ Fase normal'
  if (fase >= 0.25) return '📉 Em baixa — preço justo ajuda a encher'
  return '🧊 Crise — arquibancada vazia, segure o preço'
}
