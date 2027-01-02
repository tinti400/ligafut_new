import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — isolamento total de ligas, frente API.
 *
 * Rota legada sem escopo de liga: apagava `copa_fase_liga` inteira (todas as ligas) num GET sem autenticação.
 * Nenhuma tela chama esta rota (conferido por grep em src/ fora de api/).
 * Mesmo destino de /api/premiar-times e /api/liga-copa/gerar.
 */
export async function GET() {
  return NextResponse.json(
    { erro: 'Rota desativada: sorteio legado sem escopo de liga.' },
    { status: 410 }
  )
}
