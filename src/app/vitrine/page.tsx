'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import VitrineLigas from '@/components/VitrineLigas'
import type { PlataformaSolicitacao } from '@/utils/plataforma'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type MinhaSolicitacao = PlataformaSolicitacao & { liga_nome?: string }

export default function VitrinePage() {
  const [minhas, setMinhas] = useState<MinhaSolicitacao[]>([])
  const [logado, setLogado] = useState(false)

  useEffect(() => {
    let usuario: string | null = null
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      usuario = ud?.usuario || ud?.nome || ud?.email || null
      setLogado(!!ud)
    } catch {}
    if (!usuario) return
    supabase
      .from('plataforma_solicitacoes')
      .select('*, plataforma_ligas(nome)')
      .eq('usuario', usuario)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setMinhas(
          ((data as any[]) || []).map((s) => ({ ...s, liga_nome: s.plataforma_ligas?.nome }))
        )
      })
  }, [])

  const chipStatus = (status: string) =>
    status === 'aceita'
      ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
      : status === 'recusada'
        ? 'bg-red-400/15 text-red-300 ring-red-400/40'
        : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.2),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(234,179,8,0.12),transparent_40%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center gap-4">
          <img
            src="/escudo-proliga-fc.png"
            alt="ProLiga FC"
            className="h-16 w-16 rounded-3xl object-cover shadow-[0_0_45px_rgba(16,185,129,0.35)] ring-2 ring-emerald-400/40"
          />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-emerald-300">
              Vitrine de ligas
            </p>
            <h1 className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-4xl font-black text-transparent sm:text-5xl">
              Escolha sua liga
            </h1>
            <p className="mt-1 max-w-xl text-sm font-bold text-white/65">
              Filtre pela sua região pra jogar no servidor certo, sem lag — e solicite acesso direto
              pelo site, sem depender de WhatsApp.
            </p>
          </div>
          <div className="ml-auto flex gap-2">
            <Link href="/inicio" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">
              ← Início
            </Link>
            <Link
              href={logado ? '/' : '/login?returnTo=/vitrine'}
              className="rounded-full bg-gradient-to-r from-emerald-400 to-yellow-300 px-4 py-2 text-sm font-black text-black hover:brightness-110"
            >
              {logado ? 'Meu painel' : 'Entrar'}
            </Link>
          </div>
        </header>

        <div className="mt-8">
          <VitrineLigas />
        </div>

        {minhas.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-black">Minhas solicitações</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {minhas.map((s) => (
                <div key={s.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="truncate">{s.liga_nome || 'Liga'}</strong>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${chipStatus(s.status)}`}>
                      {s.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-white/50">
                    {s.created_at ? new Date(s.created_at).toLocaleDateString('pt-BR') : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
