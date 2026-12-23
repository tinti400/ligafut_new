// Regras puras de patrocínios (testáveis).
// Assinatura inicial credita o valor fixo total uma vez.
// Troca de patrocinador NÃO credita de novo (fecha o farm de delta):
// trocar só muda os bônus futuros; downgrade não devolve nem cobra.
export function deltaAssinatura(args: { totalNovo: number; jaTinhaPatrocinio: boolean }): number {
  if (args.jaTinhaPatrocinio) return 0
  return Math.max(0, Math.round(args.totalNovo))
}
export function bonusPorPosicao(posicao: number, tipo?: string | null): number {
  if (tipo === 'lider' && posicao === 1) return 10_000_000
  if (tipo === 'g4' && posicao >= 1 && posicao <= 4) return 6_000_000
  if (tipo === 'z4' && posicao >= 17) return 3_000_000
  return 0
}
export function bonusDesempenho(args: {
  beneficio?: string | null
  valorFixo: number
  golsPro: number
  golsContra: number
  posicao: number
  bonusPosicao?: string | null
}): number {
  const tipo = args.golsPro > args.golsContra ? 'vitoria' : args.golsPro === args.golsContra ? 'empate' : 'derrota'
  let valor = 0
  if (args.beneficio === tipo) valor += Number(args.valorFixo || 0)
  valor += bonusPorPosicao(args.posicao, args.bonusPosicao)
  return valor
}
