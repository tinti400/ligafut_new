// Regras puras do Banco ProLiga FC (testáveis sem banco).
export const BANCO = {
  jurosPorParcelas: { 1: 0.08, 2: 0.16, 3: 0.25, 4: 0.35 } as Record<number, number>,
  tetoDivisao: { '1': 1_200_000_000, '2': 900_000_000, '3': 600_000_000 } as Record<string, number>,
  fracaoValorElenco: 0.25, // limite também é no máximo 25% do valor do elenco
  multiploGarantia: 2, // empréstimo no máximo 2x o valor do jogador em garantia
} as const

export function limiteEfetivo(divisao: string, valorElenco: number): number {
  const teto = BANCO.tetoDivisao[String(divisao)] ?? 600_000_000
  return Math.min(teto, Math.round(Number(valorElenco || 0) * BANCO.fracaoValorElenco))
}

export function simularEmprestimo(valor: number, parcelas: number) {
  const juros = BANCO.jurosPorParcelas[parcelas] ?? 0.16
  const total = Math.round(valor * (1 + juros))
  const parcela = Math.round(total / parcelas)
  // última parcela ajusta o arredondamento: soma das parcelas = total exato
  const ultimaParcela = total - parcela * (parcelas - 1)
  return { juros, total, parcela, ultimaParcela }
}

export function valorProximaParcela(total: number, parcela: number, parcelasTotais: number, parcelasRestantes: number) {
  if (parcelasRestantes <= 0) return 0
  if (parcelasRestantes === 1) return total - parcela * (parcelasTotais - 1)
  return parcela
}

export function podeContratar(p: {
  valor: number
  limite: number
  valorGarantia: number
  temEmprestimoAtivo: boolean
}) {
  if (p.temEmprestimoAtivo) return { ok: false, motivo: 'Você já tem um empréstimo ativo. Quite para contratar outro.' }
  if (p.valor <= 0) return { ok: false, motivo: 'Informe um valor válido.' }
  if (p.valor > p.limite) return { ok: false, motivo: 'Valor acima do seu limite (divisão e 25% do valor do elenco).' }
  if (p.valor > p.valorGarantia * BANCO.multiploGarantia)
    return { ok: false, motivo: 'A garantia precisa valer pelo menos metade do empréstimo.' }
  return { ok: true, motivo: '' }
}
