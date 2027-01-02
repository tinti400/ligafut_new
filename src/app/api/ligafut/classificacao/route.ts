import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — isolamento total de ligas, frente API.
 *
 * Rota legada sem escopo de liga: misturava times/rodadas de todas as ligas e, com persist=1, gravava classificação sem liga_id.
 * Nenhuma tela chama esta rota (conferido por grep em src/ fora de api/).
 * Mesmo destino de /api/premiar-times e /api/liga-copa/gerar.
 */
export async function GET() {
  return NextResponse.json(
    { erro: 'Rota desativada: classificação legada sem escopo de liga. Use /api/classificacao-liga com ligaId.' },
    { status: 410 }
  )
}
