import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — teste ponta a ponta 2027-01-01, frente C.
 *
 * Esta rota legada premiava TODOS os times do banco (sem escopo de liga),
 * lia a tabela `resultados` (inexistente) e chamava a RPC `incrementar_saldo`
 * com argumentos errados: estava quebrada e, se "consertada" sem escopo,
 * pagaria prêmio em todas as ligas de uma vez, sem trava de duplicidade.
 * Nenhuma tela chama esta rota. Premiação por jogo acontece nos fluxos de
 * Rodadas/Liga/Copa, escopados pela liga ativa.
 */
export async function POST() {
  return NextResponse.json(
    {
      erro: 'Rota desativada: premiação legada sem escopo de liga. Use os fluxos de Rodadas/Liga/Copa da liga ativa.',
    },
    { status: 410 }
  )
}
