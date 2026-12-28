'use client'

// Entrada do ProLiga FC: modos grandes e limpos, um toque pra entrar.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import BotaoSair from '@/components/BotaoSair'

const MODOS = [
  {
    href: '/sou-jogador', icone: '🎮', titulo: 'Master Liga',
    texto: 'EA FC e eFootball: monte o elenco e levante a taça.',
    cor: 'ring-emerald-300/45 hover:ring-emerald-300/80',
    barra: 'from-emerald-400 to-yellow-300', selo: 'bg-emerald-400',
  },
  {
    href: '/torneios', icone: '🏟️', titulo: 'Torneios Rápidos',
    texto: 'Clube sorteado da liga: pontos corridos, mata-mata ou Copa do Mundo.',
    cor: 'ring-violet-300/45 hover:ring-violet-300/80',
    barra: 'from-violet-400 to-fuchsia-400', selo: 'bg-violet-400',
  },
  {
    href: '/manager', icone: '🧠', titulo: 'ProLiga Manager',
    texto: 'Simulação estilo Brasfoot: assuma um clube do Brasil.',
    cor: 'ring-sky-300/45 hover:ring-sky-300/80',
    barra: 'from-sky-400 to-emerald-400', selo: 'bg-sky-400',
  },
]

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
      <div className="pointer-events-none absolute inset-0">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-70 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-[#050d18]/55 to-[#050d18]/30" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 pb-10 pt-5 sm:px-6">
        <header className="flex items-center gap-3">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC"
            className="h-12 w-12 rounded-2xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/60" />
          <p className="text-xl font-black italic tracking-tight">
            ProLiga <span className="text-emerald-300">FC</span>
          </p>
          <nav className="ml-auto flex items-center gap-2">
            <Link href="/vitrine" className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block">
              Vitrine
            </Link>
            {logado ? <BotaoSair /> : (
              <Link href="/login" className="rounded-full bg-white px-4 py-2 text-sm font-black text-black transition hover:bg-yellow-200">
                Entrar
              </Link>
            )}
          </nav>
        </header>

        <section className="flex flex-1 flex-col justify-center py-12">
          <h1 className="max-w-2xl text-5xl font-black italic leading-[0.95] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-7xl">
            Escolha seu <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">jogo.</span>
          </h1>
          <p className="mt-3 text-base font-bold text-white/85 drop-shadow sm:text-lg">
            Gestão no site, <strong className="text-yellow-300">resenha no grupo de WhatsApp</strong>.
          </p>

          {logado && temClube && (
            <Link href="/" className="mt-6 w-fit rounded-full bg-white px-5 py-3 text-sm font-black text-black shadow-xl transition hover:bg-yellow-200">
              Ir pro painel do meu clube →
            </Link>
          )}

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {MODOS.map((m) => (
              <Link key={m.href} href={m.href}
                className={`group relative overflow-hidden rounded-[1.75rem] bg-black/50 p-6 ring-1 backdrop-blur-md transition hover:-translate-y-1 hover:bg-black/65 ${m.cor}`}>
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${m.barra}`} />
                <span className={`grid h-16 w-16 place-items-center rounded-2xl text-4xl shadow-lg ${m.selo}`}>{m.icone}</span>
                <h2 className="mt-4 text-3xl font-black italic leading-none">{m.titulo}</h2>
                <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">{m.texto}</p>
                <span className="mt-4 inline-block text-sm font-black text-yellow-300">Entrar →</span>
              </Link>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm font-black">
            <Link href={logado ? '/minhas-ligas' : '/administrador'}
              className="rounded-full bg-yellow-300 px-5 py-3 text-black shadow-xl transition hover:brightness-110">
              👑 {logado ? 'Minhas ligas (ADM)' : 'Sou Administrador'}
            </Link>
            <Link href="/vitrine" className="rounded-full bg-black/40 px-5 py-3 ring-1 ring-white/25 backdrop-blur transition hover:bg-black/60">
              Ver ligas com vaga
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-center gap-3 text-sm font-bold text-white/55">
          <Link href="/login" className="hover:text-white">Entrar</Link>
          <span>·</span>
          <Link href="/regras" className="hover:text-white">Regras</Link>
          <span>·</span>
          <Link href="/vitrine" className="hover:text-white">Vitrine</Link>
        </footer>
      </div>
    </main>
  )
}
