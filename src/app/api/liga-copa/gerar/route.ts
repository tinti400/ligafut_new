import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — teste ponta a ponta 2027-01-01, frente C.
 *
 * Esta rota legada gerava confrontos com TODOS os times das divisões 1–3 do
 * banco (sem escopo de liga), apagava a tabela inteira `liga_copa_rodadas`
 * (que nem existe no schema atual) e reinseria sem liga_id: uma chamada
 * mexeria em todas as ligas. Nenhuma tela chama esta rota. Fixtures da liga
 * são geradas na página /liga (campeonato) e nas rotas de temporada
 * escopadas por liga_id.
 */
export async function POST() {
  return NextResponse.json(
    {
      erro: 'Rota desativada: geração legada sem escopo de liga. Gere os jogos pela página da Liga ou pelas rotas de temporada com liga_id.',
    },
    { status: 410 }
  )
}
