'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import VitrineLigas from '@/components/VitrineLigas'
import BotaoSair from '@/components/BotaoSair'

export default function InicioPage() {
  const [logado, setLogado] = useState(false)
  const [temClube, setTemClube] = useState(false)

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      setLogado(!!ud)
      setTemClube(!!(ud?.time_id || ud?.id_time || ud?.clubes?.length))
    } catch {}
  }, [])

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.22),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(234,179,8,0.14),transparent_40%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <header className="flex flex-col items-center text-center">
          <img
            src="/escudo-proliga-fc.png"
            alt="ProLiga FC"
            className="h-28 w-28 rounded-[2rem] object-cover shadow-[0_0_70px_rgba(234,179,8,0.35)] ring-2 ring-yellow-300/50 sm:h-36 sm:w-36"
          />
          <p className="mt-5 text-xs font-black uppercase tracking-[0.35em] text-emerald-300">
            Plataforma de Master Ligas
          </p>
          <h1 className="mt-2 bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-5xl font-black leading-none text-transparent sm:text-7xl">
            ProLiga FC
          </h1>
          <p className="mt-4 max-w-2xl text-base font-bold text-white/75 sm:text-lg">
            Sua Master Liga online, sem WhatsApp no meio. Com resenha de verdade.
          </p>
          {logado && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={temClube ? '/' : '/vitrine'}
              className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-black text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              {temClube
                ? 'Você já está logado — ir pro painel do clube →'
                : 'Você já está logado — escolha uma liga na vitrine →'}
            </Link>
            <BotaoSair />
            </div>
          )}
        </header>

        <section className="mt-10 grid gap-4 sm:grid-cols-2">
          <Link
            href={logado ? "/minhas-ligas" : "/login?returnTo=/minhas-ligas"}
            className="group rounded-[2rem] bg-gradient-to-b from-yellow-400/15 to-white/[0.03] p-6 ring-1 ring-yellow-300/30 shadow-[0_24px_60px_rgba(0,0,0,0.5)] transition hover:-translate-y-1 hover:ring-yellow-300/60 sm:p-8"
          >
            <div className="text-5xl">👑</div>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">Sou Administrador</h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-white/65">
              Crie e comande suas ligas na base <strong className="text-emerald-300">EA FC</strong> ou{' '}
              <strong className="text-yellow-300">eFootball</strong>, defina a região, abra vagas na vitrine e
              aprove quem entra — tudo pelo site.
            </p>
            <span className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-5 py-2.5 text-sm font-black text-black transition group-hover:brightness-110">
              Minhas ligas →
            </span>
          </Link>

          <Link
            href={logado ? '/vitrine' : '/login?modo=cadastro&returnTo=/vitrine'}
            className="group rounded-[2rem] bg-gradient-to-b from-emerald-400/15 to-white/[0.03] p-6 ring-1 ring-emerald-400/30 shadow-[0_24px_60px_rgba(0,0,0,0.5)] transition hover:-translate-y-1 hover:ring-emerald-400/60 sm:p-8"
          >
            <div className="text-5xl">🎮</div>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">Sou Jogador</h2>
            <p className="mt-2 text-sm font-bold leading-relaxed text-white/65">
              Crie seu login, encontre uma liga da <strong className="text-emerald-300">sua região</strong> pra
              jogar sem lag e solicite acesso direto pelo site. O administrador linka seu login a um clube —
              depois é só entrar e cair no painel: mercado, leilão, copa e resenha.
            </p>
            <span className="mt-5 inline-block rounded-full bg-gradient-to-r from-emerald-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-black transition group-hover:brightness-110">
              {logado ? 'Ver ligas →' : 'Criar meu login →'}
            </span>
          </Link>
        </section>

        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.3em] text-white/45">Vitrine</p>
              <h2 className="text-2xl font-black sm:text-3xl">Ligas em destaque</h2>
            </div>
            <Link href="/vitrine" className="shrink-0 text-sm font-black text-emerald-300 hover:text-emerald-200">
              Ver todas →
            </Link>
          </div>
          <VitrineLigas destaque />
        </section>

        <footer className="mt-12 flex flex-wrap items-center justify-center gap-3 text-sm font-bold text-white/55">
          <Link href="/login" className="hover:text-white">Entrar</Link>
          <span>·</span>
          <Link href="/regras" className="hover:text-white">Como funciona</Link>
          <span>·</span>
          <Link href="/" className="hover:text-white">Painel do clube</Link>
        </footer>
      </div>
    </main>
  )
}
