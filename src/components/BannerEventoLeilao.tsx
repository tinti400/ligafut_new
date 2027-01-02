'use client'

// Banner do Evento de Leilão ao vivo na tela do leilão normal.
// Some em silêncio se não houver evento agendado/ao vivo na liga — e também
// antes da migração do evento ser aplicada (tabela ainda não existe).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'
import { faseEvento, formatarContagem, msAteInicio, type EventoLeilao } from '@/utils/leilaoEventoRegras'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function BannerEventoLeilao() {
  const [evento, setEvento] = useState<EventoLeilao | null>(null)
  const [agora, setAgora] = useState(Date.now())

  useEffect(() => {
    let vivo = true
    async function carregar() {
      const { data, error } = await supabase
        .from('leilao_eventos')
        .select('id, liga_id, titulo, inicio, status')
        .in('status', ['agendado', 'ao_vivo'])
        .order('inicio', { ascending: true })
        .limit(1)
      if (!vivo || error) return
      setEvento(((data || [])[0] as EventoLeilao) || null)
    }
    carregar()
    const poll = setInterval(carregar, 15_000)
    const tick = setInterval(() => setAgora(Date.now()), 1000)
    return () => {
      vivo = false
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [])

  if (!evento) return null
  const fase = faseEvento(evento, agora)
  if (fase !== 'contagem' && fase !== 'ao_vivo') return null

  return (
    <Link
      href="/leilao/evento"
      className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-yellow-500/30 bg-gradient-to-r from-yellow-500/15 via-amber-500/10 to-emerald-500/15 px-4 py-3 transition hover:border-yellow-400/60"
    >
      <span className="font-black">
        {fase === 'ao_vivo' ? (
          <>
            <span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 align-middle" />
            🎙️ {evento.titulo} está AO VIVO
          </>
        ) : (
          <>🎙️ {evento.titulo} — começa em {formatarContagem(msAteInicio(evento.inicio, agora))}</>
        )}
      </span>
      <span className="rounded-xl bg-yellow-400 px-3 py-1.5 text-sm font-black text-yellow-950">
        Entrar na sala →
      </span>
    </Link>
  )
}
