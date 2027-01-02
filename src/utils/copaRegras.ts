// Regras puras da Copa ProLiga FC (grupos + mata-mata).
// Formatos: (16 clubes) 4 grupos de 4, ida e volta; top 2 vão às quartas
// (A1×B2, B1×A2, C1×D2, D1×C2), quartas e semi ida e volta, final única.
// (8 clubes, formato "2grupos_semi_unica") 2 grupos de 4, ida e volta;
// top 2 de cada grupo vão à semifinal em jogo único (A1×B2, B1×A2) e a
// final também é jogo único. Empate no agregado ou em jogo único decide
// nos pênaltis simulados — nunca trava a copa nem exige ajustar placar.

export const COPA_PREMIOS = {
  participacaoPorJogo: 3_000_000,
  vitoria: 8_000_000,
  empate: 4_000_000,
  derrota: 2_500_000,
  golMarcado: 400_000,
  golSofrido: 40_000,
} as const

/**
 * Prêmios finais da copa, pagos uma única vez ao definir o campeão.
 * Para mudar os valores, edite só aqui — /regras lê desta constante.
 */
export const COPA_PREMIOS_FINAIS = {
  campeao: 50_000_000,
  vice: 25_000_000,
  semifinalista: 10_000_000,
} as const

export type PremioFinalCopa = {
  id_time: string
  colocacao: 'campeao' | 'vice' | 'semifinalista'
  valor: number
}

/**
 * Lista de prêmios finais a partir dos confrontos de semi e da final.
 * Semifinais incompletas/sem vencedor: semifinalistas não entram (não
 * inventa classificado). Campeão e vice vêm da final decidida.
 */
export function premiosFinaisCopa(
  jogosSemi: PartidaConfronto[],
  final: PartidaConfronto | null | undefined,
): PremioFinalCopa[] {
  const premios: PremioFinalCopa[] = []
  if (!final) return premios

  const campeaoId = vencedorConfronto([final])
  if (!campeaoId) return premios

  const viceId = [final.id_time1, final.id_time2].find(
    (id) => id && id !== campeaoId,
  )
  premios.push({ id_time: campeaoId, colocacao: 'campeao', valor: COPA_PREMIOS_FINAIS.campeao })
  if (viceId) {
    premios.push({ id_time: viceId, colocacao: 'vice', valor: COPA_PREMIOS_FINAIS.vice })
  }

  // Semifinalistas eliminados: participantes das semis que não foram à final.
  const finalistas = new Set([final.id_time1, final.id_time2].filter(Boolean))
  const participantesSemi = Array.from(
    new Set(jogosSemi.flatMap((j) => [j.id_time1, j.id_time2]).filter(Boolean)),
  ) as string[]
  const vencedoresSemi = vencedoresDaFase(jogosSemi)
  const semisDecididas =
    vencedoresSemi.length === 2 && vencedoresSemi.every(Boolean)
  if (semisDecididas) {
    participantesSemi
      .filter((id) => !finalistas.has(id))
      .forEach((id) =>
        premios.push({
          id_time: id,
          colocacao: 'semifinalista',
          valor: COPA_PREMIOS_FINAIS.semifinalista,
        }),
      )
  }

  return premios
}

export type LinhaGrupo = {
  id: string
  pts: number
  j: number
  v: number
  e: number
  d: number
  gp: number
  gc: number
  sg: number
}

/** Critério padrão BR: pontos → vitórias → saldo → gols pró. */
export function ordenarGrupo<T extends LinhaGrupo>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => b.pts - a.pts || b.v - a.v || b.sg - a.sg || b.gp - a.gp,
  )
}

export type PartidaConfronto = {
  id_time1: string | null
  id_time2: string | null
  gols_time1: number | null
  gols_time2: number | null
  vencedor_id?: string | null
  jogo_tipo?: string | null
  ordem?: number | null
  confronto_id?: string | null
}

/**
 * Vencedor de um confronto mata-mata.
 * - Agregado maior vence.
 * - Agregado empatado: vale o vencedor_id gravado no jogo decisivo
 *   (volta ou único) — é onde os pênaltis simulados registram o vencedor.
 * - Confronto incompleto ou sem decisão: null.
 */
export function vencedorConfronto(partidas: PartidaConfronto[]): string | null {
  if (!partidas.length) return null
  if (partidas.some((j) => j.gols_time1 === null || j.gols_time2 === null)) return null

  const ids = Array.from(
    new Set(partidas.flatMap((j) => [j.id_time1, j.id_time2]).filter(Boolean)),
  ) as string[]
  if (ids.length !== 2) return null

  const placar: Record<string, number> = { [ids[0]]: 0, [ids[1]]: 0 }
  partidas.forEach((j) => {
    if (!j.id_time1 || !j.id_time2) return
    placar[j.id_time1] += j.gols_time1 || 0
    placar[j.id_time2] += j.gols_time2 || 0
  })

  if (placar[ids[0]] > placar[ids[1]]) return ids[0]
  if (placar[ids[1]] > placar[ids[0]]) return ids[1]

  // Empate no agregado: pênaltis gravados no jogo decisivo.
  const decisivo =
    partidas.find((j) => j.jogo_tipo === 'volta' || j.jogo_tipo === 'unico') ||
    partidas[partidas.length - 1]
  if (decisivo?.vencedor_id && ids.includes(decisivo.vencedor_id)) {
    return decisivo.vencedor_id
  }
  return null
}

/** Vencedores da fase na ordem dos confrontos (ordem 1..n), sem buraco. */
export function vencedoresDaFase(jogosFase: PartidaConfronto[]): (string | null)[] {
  const porConfronto = new Map<string, PartidaConfronto[]>()
  jogosFase.forEach((j) => {
    if (!j.confronto_id) return
    porConfronto.set(j.confronto_id, [...(porConfronto.get(j.confronto_id) || []), j])
  })
  return Array.from(porConfronto.entries())
    .sort((a, b) => (a[1][0]?.ordem ?? 99) - (b[1][0]?.ordem ?? 99))
    .map(([, partidas]) => vencedorConfronto(partidas))
}

/** Disputa de pênaltis simulada: 5 cobranças, depois alternadas. */
export function simularPenaltis(
  rng: () => number = Math.random,
  chanceGol = 0.75,
): { pen1: number; pen2: number; vencedor: 1 | 2 } {
  let pen1 = 0
  let pen2 = 0
  for (let i = 0; i < 5; i++) {
    if (rng() < chanceGol) pen1++
    if (rng() < chanceGol) pen2++
  }
  while (pen1 === pen2) {
    const g1 = rng() < chanceGol
    const g2 = rng() < chanceGol
    if (g1) pen1++
    if (g2) pen2++
  }
  return { pen1, pen2, vencedor: pen1 > pen2 ? 1 : 2 }
}

export type LiquidacaoCopaJogo = {
  credito: number
  salarioCobrado: number
  /** Parte da folha que o caixa não cobriu: vira dívida registrada, não some. */
  salarioPendente: number
  delta: number
  saldoDepois: number
}

/**
 * Liquidação financeira de um jogo da copa, com piso de saldo em zero.
 *
 * A folha por jogo (~R$ 11,7 mi) supera participação+premiação de quem
 * perde, e o saldo ficava negativo sem trava. Regra honesta, sem inventar
 * dinheiro: os créditos do jogo entram primeiro e o salário é cobrado só
 * até onde o caixa alcança (piso zero pra quem estava positivo; quem já
 * estava negativo não afunda mais por salário da copa). O restante NÃO é
 * perdoado em silêncio: volta como `salarioPendente` pra ser registrado
 * como dívida no extrato (tipo divida_salario_copa) e cobrado quando o
 * clube tiver caixa — a tela avisa e o BID mostra o líquido real.
 */
export function liquidacaoCopaJogo(a: {
  saldoAntes: number
  participacao: number
  premiacao: number
  salarios: number
}): LiquidacaoCopaJogo {
  const saldoAntes = Number(a.saldoAntes || 0)
  const credito = Math.max(0, Number(a.participacao || 0)) + Math.max(0, Number(a.premiacao || 0))
  const salarios = Math.max(0, Number(a.salarios || 0))
  const disponivel = Math.max(0, saldoAntes + credito)
  const salarioCobrado = Math.min(salarios, disponivel)
  const salarioPendente = salarios - salarioCobrado
  const delta = credito - salarioCobrado
  return { credito, salarioCobrado, salarioPendente, delta, saldoDepois: saldoAntes + delta }
}

/** Premiação por desempenho de um clube num jogo da copa. */
export function premiacaoCopaJogo(golsPro: number, golsContra: number): number {
  const base =
    golsPro > golsContra
      ? COPA_PREMIOS.vitoria
      : golsPro < golsContra
        ? COPA_PREMIOS.derrota
        : COPA_PREMIOS.empate
  return Math.round(
    base + golsPro * COPA_PREMIOS.golMarcado - golsContra * COPA_PREMIOS.golSofrido,
  )
}
