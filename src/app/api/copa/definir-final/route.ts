import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — isolamento total de ligas, frente API.
 *
 * Rota legada sem escopo de liga: lia copa_semi/classificacao de todas as ligas e inseria em copa_final sem liga_id, com service_role e sem autenticação.
 * Nenhuma tela chama esta rota (conferido por grep em src/ fora de api/).
 * Mesmo destino de /api/premiar-times e /api/liga-copa/gerar.
 */
export async function POST() {
  return NextResponse.json(
    { erro: 'Rota desativada: definição de final legada sem escopo de liga.' },
    { status: 410 }
  )
}
