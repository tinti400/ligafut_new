import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * DESATIVADA (410) — isolamento total de ligas, frente API.
 *
 * Rota legada sem escopo de liga: criava competição a partir de times de qualquer liga com service_role, repetível sem autenticação.
 * Nenhuma tela chama esta rota (conferido por grep em src/ fora de api/).
 * Mesmo destino de /api/premiar-times e /api/liga-copa/gerar.
 */
export async function POST() {
  return NextResponse.json(
    { erro: 'Rota desativada: setup legado sem escopo de liga.' },
    { status: 410 }
  )
}
