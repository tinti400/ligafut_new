// Tabela única de preço por overall (decisão do Bruno 2026-12-24), vale
// pras DUAS bases (EA FC e eFootball): craque vale muito mais que jogador
// comum, pra acompanhar o leilão. Valores em R$ milhões.
// Salário = 0,75% do valor (salario.ts).
//
// Correção de economia EA FC (teste ponta a ponta 2027-01-01): a base EA FC
// tinha sido semeada com valor = overall × R$ 1 mi (68–91 mi), fora desta
// tabela — mercado mínimo de 68 mi contra saldos de 3–47,5 mi, menor multa
// de 144 mi: ninguém comprava nada. A migração
// scripts/migracao-correcoes-economia-eafc.sql reaplica esta tabela na base/
// mercado/elenco EA FC e compensa o caixa em +R$ 700 mi por clube (o draft
// de 22× ov71 a 71 mi consumiu 1,562 bi do caixa de 1,6 bi e sobrou ~38 mi;
// com a compensação o clube médio fica com ~738 mi, a mesma liquidez dos
// clubes eFootball). eFootball não é tocado.
export const TABELA_PRECO_OVERALL: Record<number, number> = {
  71: 71, 72: 80, 73: 92, 74: 105, 75: 120, 76: 138, 77: 158, 78: 182,
  79: 210, 80: 242, 81: 280, 82: 325, 83: 378, 84: 440, 85: 515, 86: 600,
  87: 700, 88: 820,
}

/** Valor base do jogador pelo overall: ≤70 = R$ 10 mi, 89+ = R$ 960 mi. */
export function precoPorOverall(overall: number | null | undefined): number {
  const ovr = Math.floor(Number(overall || 0))
  if (ovr <= 70) return 10_000_000
  if (ovr >= 89) return 960_000_000
  return (TABELA_PRECO_OVERALL[ovr] ?? ovr) * 1_000_000
}
