import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Encerra a temporada da liga atual.
 *
 * Antes esta rota não existia: a página /classificacao pagava os prêmios e
 * chamava POST /api/encerrar-temporada ignorando o 404, então a temporada
 * nunca era marcada como encerrada no servidor.
 *
 * Comportamento (idempotente): localiza a liga da temporada informada ou,
 * para temporada numérica legada (1, 2, ...), a liga vigente
 * (NEXT_PUBLIC_TEMPORADA, padrão "2025-26"); calcula o campeão pelos
 * pontos em liga_jogos e grava status="finalizada" + campeao_id, mesmo
 * padrão usado pela página /liga ao finalizar.
 *
 * Não paga prêmio nenhum: pagamento continua no fluxo da /classificacao,
 * protegido pela checagem de premiação já registrada.
 */
export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supaKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !supaKey) {
    return NextResponse.json({ erro: 'Configuração do servidor incompleta.' }, { status: 500 })
  }
  const supabase = createClient(url, supaKey, { auth: { persistSession: false } })

  try {
    const body = await req.json().catch(() => ({}))
    const temporadaParam = String(body?.temporada ?? '').trim()
    const vigente = process.env.NEXT_PUBLIC_TEMPORADA || '2025-26'
    const candidatas = Array.from(new Set([temporadaParam, vigente].filter(Boolean)))

    let liga: { id: string; temporada: string; status?: string | null } | null = null
    for (const temporada of candidatas) {
      const { data } = await supabase
        .from('liga')
        .select('id, temporada, status')
        .eq('temporada', temporada)
        .maybeSingle()
      if (data?.id) {
        liga = data as any
        break
      }
    }

    if (!liga) {
      return NextResponse.json(
        { erro: 'Liga da temporada não encontrada.' },
        { status: 404 }
      )
    }

    if (liga.status === 'finalizada') {
      return NextResponse.json({ ok: true, jaEncerrada: true, temporada: liga.temporada })
    }

    // Campeão = mais pontos (desempate: saldo de gols, depois gols pró).
    const { data: jogos, error: errJogos } = await supabase
      .from('liga_jogos')
      .select('id_time1, id_time2, gols_time1, gols_time2')
      .eq('liga_id', liga.id)

    if (errJogos) {
      console.error('encerrar-temporada: erro ao buscar jogos', errJogos)
      return NextResponse.json({ erro: 'Erro ao buscar os jogos da liga.' }, { status: 500 })
    }

    const tabela = new Map<string, { pontos: number; saldo: number; golsPro: number }>()
    const linha = (id: string) => {
      if (!tabela.has(id)) tabela.set(id, { pontos: 0, saldo: 0, golsPro: 0 })
      return tabela.get(id)!
    }

    for (const jogo of jogos || []) {
      if (jogo.gols_time1 == null || jogo.gols_time2 == null) continue
      const gm = Number(jogo.gols_time1)
      const gv = Number(jogo.gols_time2)
      const mandante = linha(jogo.id_time1)
      const visitante = linha(jogo.id_time2)
      mandante.golsPro += gm
      mandante.saldo += gm - gv
      visitante.golsPro += gv
      visitante.saldo += gv - gm
      if (gm > gv) mandante.pontos += 3
      else if (gm < gv) visitante.pontos += 3
      else {
        mandante.pontos += 1
        visitante.pontos += 1
      }
    }

    const campeaoId =
      Array.from(tabela.entries()).sort(
        (a, b) =>
          b[1].pontos - a[1].pontos || b[1].saldo - a[1].saldo || b[1].golsPro - a[1].golsPro
      )[0]?.[0] ?? null

    const { error: errUpdate } = await supabase
      .from('liga')
      .update({ status: 'finalizada', campeao_id: campeaoId })
      .eq('id', liga.id)

    if (errUpdate) {
      console.error('encerrar-temporada: erro ao finalizar liga', errUpdate)
      return NextResponse.json({ erro: 'Erro ao encerrar a temporada.' }, { status: 500 })
    }

    return NextResponse.json({
      ok: true,
      temporada: liga.temporada,
      campeao_id: campeaoId,
    })
  } catch (e) {
    console.error('encerrar-temporada: falha inesperada', e)
    return NextResponse.json({ erro: 'Erro ao encerrar a temporada.' }, { status: 500 })
  }
}
