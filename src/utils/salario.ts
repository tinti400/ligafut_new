// Regra única de salário do ProLiga FC (decisão do Bruno, 2026-12-23):
// salário = 0,75% do valor de mercado do jogador.
// (7,5% deixava a folha salarial inviável.)
export const SALARIO_FATOR = 0.0075

/** Salário a partir do valor de mercado (ou do valor negociado na transferência). */
export function calcularSalario(valor: number | null | undefined): number {
  return Math.round(Math.max(0, Number(valor || 0)) * SALARIO_FATOR)
}
