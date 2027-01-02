'use client'

// Tela do ADM: meu plano / status / pedido (componente reutilizado em
// Minhas Ligas). Quem autoriza é o servidor (RLS + RPCs).
import Link from 'next/link'
import { useEffect, useState } from 'react'
import MeuPlano from '@/components/MeuPlano'
import BotaoSair from '@/components/BotaoSair'

export default function MeuPlanoPage() {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [carregado, setCarregado] = useState(false)

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      setUsuario(ud?.usuario || ud?.nome || ud?.email || null)
    } catch {}
    setCarregado(true)
  }, [])

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[320px]">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-45 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-transparent to-[#07111f]/40" />
      </div>
      <div className="relative mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <header className="flex items-center gap-3">
          <Link href="/inicio" className="flex items-center gap-3">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-2xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/50" />
            <span className="leading-none">
              <span className="block text-xl font-black italic tracking-tight">ProLiga <span className="text-yellow-300">FC</span></span>
              <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">👑 Meu plano</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/minhas-ligas" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">← Minhas ligas</Link>
            {usuario && <BotaoSair />}
          </div>
        </header>

        {!carregado ? (
          <p className="mt-14 text-center text-sm font-bold text-white/55">Carregando…</p>
        ) : !usuario ? (
          <div className="mt-14 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
            <h1 className="text-3xl font-black italic tracking-tight">Meu plano</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm font-bold text-white/60">Entre na sua conta de administrador pra ver seu plano.</p>
            <Link href="/login?returnTo=/meu-plano" className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black hover:brightness-110">Entrar →</Link>
          </div>
        ) : (
          <div className="mt-8">
            <MeuPlano usuario={usuario} />
          </div>
        )}
      </div>
    </main>
  )
}
