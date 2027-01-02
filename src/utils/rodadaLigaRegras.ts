// Regras puras do dinheiro de um jogo da Liga (tela /liga).
// Mesma conta do fluxo antigo de Rodadas (jogos/page.tsx):
// bilheteria 95% mandante / 5% visitante, bônus de patrocínio por jogo,
// premiação + participação − folha. O resumo do BID e o estorno ao apagar
// o placar usam ESTAS funções, pra pagamento e reversão nunca divergirem.

export type DinheiroJogoLiga = {
  participacao: number
  premiacao: number
  /** parte da bilheteria que cabe a este clube */
  receita: number
  /** bônus de patrocinadores por jogo */
  bonusPatrocinio: number
  salarios: number
}

/** Divide a renda da bilheteria: 95% mandante, 5% visitante, soma exata. */
export function dividirRendaBilheteria(renda: number): {
  receitaMandante: number
  receitaVisitante: number
} {
  const total = Math.max(0, Math.round(Number(renda || 0)))
  const receitaMandante = Math.round(total * 0.95)
  return { receitaMandante, receitaVisitante: total - receitaMandante }
}

/** Valor líquido do jogo pro clube (o que entra no BID-resumo). */
export function resumoDinheiroJogo(d: DinheiroJogoLiga): number {
  return (
    Number(d.participacao || 0) +
    Number(d.premiacao || 0) +
    Number(d.receita || 0) +
    Number(d.bonusPatrocinio || 0) -
    Number(d.salarios || 0)
  )
}

/** Ajuste de saldo ao apagar o placar: desfaz exatamente o resumo. */
export function estornoDinheiroJogo(d: DinheiroJogoLiga): number {
  return -resumoDinheiroJogo(d)
}
