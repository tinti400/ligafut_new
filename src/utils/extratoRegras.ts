// Sinal das movimentações no extrato financeiro.
// Vários débitos são gravados com valor POSITIVO e o tipo diz que é saída
// (salario, salario_liga, salario_copa). Antes a tela só negava 'saida',
// então salário aparecia como entrada e o extrato não fechava com o saldo.

const TIPOS_SAIDA = new Set(['saida', 'saída', 'despesa', 'despesas'])

/** true se a movimentação é débito (valor gravado pode vir positivo). */
export function ehSaida(tipo: string | null | undefined): boolean {
  const t = String(tipo || '').toLowerCase().trim()
  if (!t) return false
  if (TIPOS_SAIDA.has(t)) return true
  // salario, salario_liga, salario_copa, ...
  if (t.startsWith('salario') || t.startsWith('salário')) return true
  return false
}

/** Valor com sinal pra exibir/somar no extrato. */
export function valorComSinal(
  tipo: string | null | undefined,
  valor: number | null | undefined,
): number {
  const v = Math.abs(Number(valor || 0))
  return ehSaida(tipo) ? -v : v
}
