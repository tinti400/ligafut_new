'use client'

// Entrada premium do ProLiga FC: hero de estádio, 3 modos em cards com arte
// própria, escolha em um toque e pouco texto.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import BotaoSair from '@/components/BotaoSair'

// Capas dos jogos: foto pública da base do site (via proxy /api/foto),
// arte própria ProLiga — nenhuma capa oficial da EA/Konami.
const CAPAS = [
  {
    jogo: 'EA FC', nome: 'Mbappé', overall: 91, posicao: 'CA',
    foto: '/api/foto?url=' + encodeURIComponent('https://cdn.sofifa.net/players/231/747/25_120.png'),
    cor: 'from-emerald-400/70', anel: 'ring-emerald-300/70', selo: 'bg-emerald-400 text-emerald-950',
  },
  {
    jogo: 'eFootball', nome: 'Neymar Jr', overall: 82, posicao: 'ATA',
    foto: '/api/foto?url=' + encodeURIComponent('https://www.pesmaster.com/efootball-2022/graphics/players/40352_.png'),
    cor: 'from-yellow-400/70', anel: 'ring-yellow-300/70', selo: 'bg-yellow-300 text-yellow-950',
  },
]

const MODOS = [
  {
    href: '/sou-jogador', selo: '🏆 Modo clássico', titulo: 'Master Liga',
    texto: 'EA FC e eFootball', arte: '/modo-master-liga.webp', capas: true,
    anel: 'ring-emerald-300/50 hover:ring-emerald-300 hover:shadow-[0_18px_60px_-12px_rgba(16,185,129,0.65)]',
    seloCor: 'bg-emerald-950/70 text-emerald-200 ring-emerald-300/40',
    botao: 'bg-emerald-500', veu: 'from-emerald-950/95 via-emerald-950/55',
  },
  {
    href: '/torneios', selo: '👥 Modo competitivo', titulo: 'Torneios Rápidos',
    texto: 'Clube sorteado, formato do ADM', arte: '/modo-torneios.webp',
    anel: 'ring-violet-300/50 hover:ring-violet-300 hover:shadow-[0_18px_60px_-12px_rgba(167,139,250,0.65)]',
    seloCor: 'bg-violet-950/70 text-violet-200 ring-violet-300/40',
    botao: 'bg-fuchsia-500', veu: 'from-violet-950/95 via-violet-950/55',
  },
  {
    href: '/manager', selo: '🕹️ Manager clássico', titulo: 'ProLiga Manager',
    texto: 'Estilo Brasfoot clássico: monte o time, escale e simule a rodada', arte: '/modo-manager.webp',
    anel: 'ring-sky-300/50 hover:ring-sky-300 hover:shadow-[0_18px_60px_-12px_rgba(56,189,248,0.65)]',
    seloCor: 'bg-sky-950/70 text-sky-200 ring-sky-300/40',
    botao: 'bg-sky-500', veu: 'from-sky-950/95 via-sky-950/55',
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
    <main className="relative min-h-screen overflow-hidden bg-[#040b16] text-white">
      {/* Hero: estádio noturno */}
      <div className="pointer-events-none absolute inset-0">
        <img src="/hero-proliga.webp" alt=""
          className="h-full w-full scale-105 object-cover object-[72%_top] opacity-80 sm:object-[center_top]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040b16]/70 via-[#040b16]/35 to-[#040b16]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(250,204,21,0.16),transparent_55%)]" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#040b16] via-[#040b16]/85 to-transparent" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-8 pt-5 sm:px-6">
        <header className="flex items-center gap-3">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC"
            className="h-14 w-14 rounded-2xl object-cover shadow-[0_0_50px_rgba(234,179,8,0.55)] ring-2 ring-yellow-300/70" />
          <p className="text-2xl font-black italic tracking-tight drop-shadow">
            ProLiga <span className="text-yellow-300">FC</span>
          </p>
          <nav className="ml-auto flex items-center gap-2">
            <Link href="/vitrine"
              className="hidden rounded-full bg-black/40 px-4 py-2 text-sm font-black ring-1 ring-white/25 backdrop-blur transition hover:bg-black/60 sm:block">
              Vitrine
            </Link>
            {logado ? <BotaoSair /> : (
              <Link href="/login"
                className="rounded-full bg-black/40 px-5 py-2.5 text-sm font-black ring-1 ring-yellow-300/60 backdrop-blur transition hover:bg-yellow-300 hover:text-black">
                👤 Entrar
              </Link>
            )}
          </nav>
        </header>

        <section className="flex flex-1 flex-col justify-center py-10">
          <h1 className="text-6xl font-black italic leading-[0.92] tracking-tight drop-shadow-[0_8px_36px_rgba(0,0,0,0.85)] sm:text-8xl">
            Escolha seu<br />
            <span className="bg-gradient-to-r from-yellow-300 via-lime-300 to-emerald-500 bg-clip-text text-transparent">jogo.</span>
          </h1>
          <p className="mt-4 flex items-center gap-3 text-base font-bold text-white/90 drop-shadow sm:text-lg">
            <span className="h-px w-10 bg-yellow-300/80" />
            Gestão no site, <strong className="text-yellow-300">resenha no grupo</strong>
          </p>

          {logado && temClube && (
            <Link href="/"
              className="mt-6 w-fit rounded-full bg-white px-5 py-3 text-sm font-black text-black shadow-xl transition hover:bg-yellow-200">
              Ir pro painel do meu clube →
            </Link>
          )}

          <div className="mt-9 grid gap-4 lg:grid-cols-3">
            {MODOS.map((m) => (
              <Link key={m.href} href={m.href}
                className={`group relative block overflow-hidden rounded-[1.6rem] ring-1 transition duration-300 hover:-translate-y-1 ${m.anel}`}>
                <img src={m.arte} alt=""
                  className="absolute inset-0 h-full w-full object-cover object-right transition duration-500 group-hover:scale-105" />
                <div className={`absolute inset-0 bg-gradient-to-r ${m.veu} to-transparent`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <div className="relative flex min-h-[11.5rem] flex-col justify-center p-6 lg:min-h-[19rem] lg:justify-end">
                  <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest ring-1 backdrop-blur ${m.seloCor}`}>
                    {m.selo}
                  </span>
                  <h2 className="mt-3 text-4xl font-black italic leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] lg:text-[2.6rem]">
                    {m.titulo}
                  </h2>
                  {'capas' in m && m.capas ? (
                    <div className="mt-3 flex items-end gap-3">
                      {CAPAS.map((c) => (
                        <figure key={c.jogo} className="relative w-[6.2rem] shrink-0">
                          <div className={`relative overflow-hidden rounded-t-[2.6rem] rounded-b-2xl bg-gradient-to-b ${c.cor} to-black/70 ring-2 ${c.anel} shadow-[0_14px_34px_rgba(0,0,0,0.6)]`}>
                            <img src={c.foto} alt={c.nome}
                              className="aspect-[4/5] w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                            <span className={`absolute left-1.5 top-1.5 rounded-lg px-1.5 py-0.5 text-sm font-black italic leading-none shadow ${c.selo}`}>
                              {c.overall}
                            </span>
                            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-5 text-center">
                              <span className="block text-[10px] font-black uppercase tracking-widest text-white/75">{c.jogo}</span>
                              <span className="block truncate text-xs font-black italic">{c.nome}</span>
                            </figcaption>
                          </div>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 max-w-[16rem] text-sm font-bold text-white/85 drop-shadow">{m.texto}</p>
                  )}
                  <span className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-black/45 py-1 pl-4 pr-1 text-sm font-black ring-1 ring-white/30 backdrop-blur transition group-hover:bg-black/65">
                    Entrar
                    <span className={`grid h-8 w-8 place-items-center rounded-full text-base shadow-lg transition group-hover:translate-x-0.5 ${m.botao}`}>→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href={logado ? '/minhas-ligas' : '/administrador'}
              className="rounded-full bg-black/45 px-7 py-3.5 text-base font-black text-yellow-200 ring-1 ring-yellow-300/70 backdrop-blur transition hover:bg-yellow-300 hover:text-black">
              👑 {logado ? 'Minhas ligas (ADM)' : 'Sou Administrador'}
            </Link>
            <Link href="/vitrine"
              className="rounded-full bg-black/35 px-6 py-3.5 text-sm font-black text-white/85 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 hover:text-white sm:hidden">
              Ver ligas com vaga
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-bold text-white/50">
          <Link href="/regras" className="transition hover:text-white">Regras</Link>
          <span>·</span>
          <Link href="/vitrine" className="transition hover:text-white">Vitrine</Link>
          <span>·</span>
          <Link href="/login" className="transition hover:text-white">Entrar</Link>
        </footer>
      </div>
    </main>
  )
}
