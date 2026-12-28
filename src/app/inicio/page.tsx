'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import VitrineLigas from '@/components/VitrineLigas'
import BotaoSair from '@/components/BotaoSair'
import ComoFunciona from '@/components/ComoFunciona'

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
    <main className="relative min-h-screen overflow-hidden bg-[#050d18] text-white">
      {/* Fundo de estádio */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[820px]">
        <img
          src="/hero-proliga.webp"
          alt=""
          className="h-full w-full object-cover object-[68%_center] opacity-90 sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050d18] via-[#050d18]/72 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-transparent to-[#050d18]/35" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(234,179,8,0.10),transparent_42%)]" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-12 pt-5 sm:px-6">
        {/* Topo */}
        <header className="flex items-center gap-3">
          <img
            src="/escudo-proliga-fc.png"
            alt="ProLiga FC"
            className="h-14 w-14 rounded-2xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/60"
          />
          <div className="leading-none">
            <p className="text-xl font-black italic tracking-tight">
              ProLiga <span className="text-emerald-300">FC</span>
            </p>
            <p className="mt-1 text-[11px] font-black uppercase tracking-[0.28em] text-white/60">
              Master Liga Online
            </p>
          </div>
          <nav className="ml-auto flex items-center gap-2">
            <a href="#como-funciona" className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block">
              Como funciona
            </a>
            <Link href="/vitrine" className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block">
              Vitrine
            </Link>
            {logado ? (
              <BotaoSair />
            ) : (
              <Link href="/login" className="rounded-full bg-white px-4 py-2 text-sm font-black text-black transition hover:bg-yellow-200">
                Entrar
              </Link>
            )}
          </nav>
        </header>

        {/* Hero */}
        <section className="flex min-h-[560px] flex-col justify-center py-14 sm:min-h-[620px]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-400/15 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-[0.25em] text-emerald-200 ring-1 ring-emerald-300/40 backdrop-blur">
            ⚽ EA FC · eFootball · Master Liga · Torneios · Manager
          </p>
          <h1 className="mt-5 max-w-3xl text-[3.4rem] font-black italic leading-[0.92] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-8xl">
            Sua Master
            <br />
            Liga <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">online.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base font-bold leading-relaxed text-white/85 drop-shadow sm:text-xl">
            Monte o elenco, negocie, roube o craque do rival e levante a taça.
            Gestão no site, <strong className="text-yellow-300">resenha no grupo de WhatsApp</strong>.
          </p>

          {logado && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={temClube ? '/' : '/sou-jogador'}
                className="rounded-full bg-white px-5 py-3 text-sm font-black text-black shadow-xl transition hover:bg-yellow-200"
              >
                {temClube ? 'Ir pro painel do meu clube →' : 'Escolher uma liga do meu jogo →'}
              </Link>
            </div>
          )}

          <div className="mt-8 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href={logado ? '/minhas-ligas' : '/administrador'}
              className="group relative overflow-hidden rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-yellow-300/45 backdrop-blur-md transition hover:-translate-y-1 hover:bg-black/60 hover:ring-yellow-300/80"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-yellow-300 to-emerald-400" />
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-yellow-300 text-3xl shadow-[0_10px_30px_rgba(234,179,8,0.45)]">👑</span>
                <div>
                  <h2 className="text-2xl font-black italic leading-none">Sou Administrador</h2>
                  <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                    Crie sua liga, abra vagas na vitrine e comande mercado, leilão e roubo.
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-yellow-300 px-4 py-2 text-sm font-black text-black transition group-hover:brightness-110">
                    {logado ? 'Minhas ligas →' : 'Ver planos →'}
                  </span>
                </div>
              </div>
            </Link>

            <Link
              href="/sou-jogador"
              className="group relative overflow-hidden rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-emerald-300/45 backdrop-blur-md transition hover:-translate-y-1 hover:bg-black/60 hover:ring-emerald-300/80"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-yellow-300" />
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-400 text-3xl shadow-[0_10px_30px_rgba(16,185,129,0.45)]">🎮</span>
                <div>
                  <h2 className="text-2xl font-black italic leading-none">Sou Jogador</h2>
                  <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                    Suas ligas primeiro, depois as vagas abertas — EA FC e eFootball separados.
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black transition group-hover:brightness-110">
                    {logado ? 'Minhas ligas e vagas →' : 'Ver ligas do meu jogo →'}
                  </span>
                </div>
              </div>
            </Link>
            <Link
              href="/torneios"
              className="group relative overflow-hidden rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-violet-300/45 backdrop-blur-md transition hover:-translate-y-1 hover:bg-black/60 hover:ring-violet-300/80"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-400 to-fuchsia-400" />
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-400 text-3xl shadow-[0_10px_30px_rgba(139,92,246,0.45)]">🏟️</span>
                <div>
                  <h2 className="text-2xl font-black italic leading-none">Torneios</h2>
                  <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                    Competição individual FIFANIACOS: nivelamento, blocos e mata-mata.
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-violet-400 px-4 py-2 text-sm font-black text-black transition group-hover:brightness-110">
                    Ver torneios →
                  </span>
                </div>
              </div>
            </Link>
            <Link
              href="/manager"
              className="group relative overflow-hidden rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-sky-300/45 backdrop-blur-md transition hover:-translate-y-1 hover:bg-black/60 hover:ring-sky-300/80"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 to-emerald-400" />
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sky-400 text-3xl shadow-[0_10px_30px_rgba(56,189,248,0.45)]">🧠</span>
                <div>
                  <h2 className="text-2xl font-black italic leading-none">ProLiga Manager</h2>
                  <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                    Simulação estilo Brasfoot, universo separado com login próprio: assuma um clube do Brasil e comande sem console.
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-sky-400 px-4 py-2 text-sm font-black text-black transition group-hover:brightness-110">
                    Assumir um clube →
                  </span>
                </div>
              </div>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-xs font-black text-white/85">
            {['🏆 Liga + Copa', '💸 Multa rescisória', '🥷 Evento roubo', '🔨 Leilão 90s', '📰 Jornal da rodada', '📣 Moral da torcida'].map((chip) => (
              <span key={chip} className="rounded-full bg-black/40 px-3 py-1.5 ring-1 ring-white/20 backdrop-blur">
                {chip}
              </span>
            ))}
          </div>
        </section>

        {/* Como funciona */}
        <ComoFunciona />

        {/* Vitrine */}
        <section className="mt-14">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.35em] text-yellow-300">Vitrine</p>
              <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">Ligas em destaque</h2>
              <p className="mt-1 text-sm font-bold text-white/60">Vaga aberta, região certa e plataforma definida. É só solicitar.</p>
            </div>
            <Link href="/vitrine" className="shrink-0 rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black transition hover:brightness-110">
              Ver todas →
            </Link>
          </div>
          <VitrineLigas destaque />
        </section>

        <footer className="mt-14 flex flex-col items-center gap-3 border-t border-white/10 pt-8 text-center">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-xl object-cover ring-1 ring-yellow-300/40" />
          <p className="text-sm font-black italic">ProLiga FC — gestão no site, resenha no grupo de WhatsApp.</p>
          <div className="flex flex-wrap justify-center gap-3 text-sm font-bold text-white/55">
            <Link href="/login" className="hover:text-white">Entrar</Link>
            <span>·</span>
            <a href="#como-funciona" className="hover:text-white">Como funciona</a>
            <span>·</span>
            <Link href="/regras" className="hover:text-white">Regras</Link>
            <span>·</span>
            <Link href="/vitrine" className="hover:text-white">Vitrine</Link>
          </div>
        </footer>
      </div>
    </main>
  )
}
