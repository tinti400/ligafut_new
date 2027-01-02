'use client'

// Entrada do ProLiga FC: uma tela, três modos, escolha em um toque.
// Arte própria por modo (estádio/bola/troféu) — sem foto de jogador específico.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import BotaoSair from '@/components/BotaoSair'
import { lerSessao, ativarClube, PAGINA_DO_TIME, type ClubeDoUsuario } from '@/utils/sessao'

const MODOS = [
  {
    numero: '01', href: '/sou-jogador', selo: 'Modo clássico', titulo: 'Master Liga',
    texto: 'Sua liga, seu elenco, sua resenha.', arte: '/modo-master-liga.webp', artePos: 'object-[80%_center]',
    jogos: ['EA FC', 'eFootball'],
    cor: 'text-emerald-300', ponto: 'bg-emerald-400', linha: 'from-emerald-400 to-lime-300',
    anel: 'ring-emerald-300/30 hover:ring-emerald-300/80 focus-visible:ring-emerald-300',
    sombra: 'shadow-[0_24px_60px_-24px_rgba(16,185,129,0.55)]',
    seta: 'bg-emerald-400 text-emerald-950',
  },
  {
    numero: '02', href: '/torneios', selo: 'Modo competitivo', titulo: 'Torneios Rápidos',
    texto: 'Clube sorteado, formato do ADM.', arte: '/modo-torneios.webp', artePos: 'object-[82%_center]',
    jogos: [] as string[],
    cor: 'text-fuchsia-300', ponto: 'bg-fuchsia-400', linha: 'from-fuchsia-400 to-violet-400',
    anel: 'ring-fuchsia-300/30 hover:ring-fuchsia-300/80 focus-visible:ring-fuchsia-300',
    sombra: 'shadow-[0_24px_60px_-24px_rgba(217,70,239,0.5)]',
    seta: 'bg-fuchsia-400 text-fuchsia-950',
  },
  {
    numero: '03', href: '/manager', selo: 'Manager clássico', titulo: 'ProLiga Manager',
    texto: 'Estilo Brasfoot clássico: monte o time, escale e simule a rodada.',
    arte: '/modo-manager.webp', artePos: 'object-[76%_center]',
    jogos: [] as string[],
    cor: 'text-sky-300', ponto: 'bg-sky-400', linha: 'from-sky-400 to-cyan-300',
    anel: 'ring-sky-300/30 hover:ring-sky-300/80 focus-visible:ring-sky-300',
    sombra: 'shadow-[0_24px_60px_-24px_rgba(56,189,248,0.5)]',
    seta: 'bg-sky-400 text-sky-950',
  },
]

export default function InicioPage() {
  const [logado, setLogado] = useState(false)
  const [ehAdm, setEhAdm] = useState(false)
  const [temClube, setTemClube] = useState(false)
  const [meusClubes, setMeusClubes] = useState<ClubeDoUsuario[]>([])
  const [clubeAtivoId, setClubeAtivoId] = useState<string | null>(null)
  const [nomeExibicao, setNomeExibicao] = useState('')

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      const sessao = lerSessao()
      setLogado(!!ud)
      setEhAdm(ud?.administrador === true || ud?.isAdmin === true)
      setMeusClubes(sessao?.clubes || [])
      setClubeAtivoId(sessao?.time_id || null)
      setTemClube(!!(sessao?.clubes?.length))
      setNomeExibicao(ud?.nome_exibicao || (ud?.nome || '').split(' ')[0] || '')
    } catch {}
  }, [])

  // Entrar na Master Liga logado e com clube: ativa o clube dele (o
  // ativo, ou o primeiro vinculado) e cai na página do time.
  const entrarNoMeuClube = (e: React.MouseEvent) => {
    if (!logado || meusClubes.length === 0) return
    e.preventDefault()
    const clube = meusClubes.find((c) => String(c.time_id) === String(clubeAtivoId)) || meusClubes[0]
    ativarClube(clube)
    window.location.href = PAGINA_DO_TIME
  }

  // Clicou num modo, login antes: Master Liga e Torneios passam pelo
  // login da liga (com retorno); Manager é universo separado e abre
  // direto na tela de login própria dele.
  const destinoModo = (href: string) => {
    // Já logado e com clube: Master Liga abre direto o painel do clube
    // dele, não a lista de ligas.
    if (href === '/sou-jogador' && logado && temClube) return PAGINA_DO_TIME
    return logado || href === '/manager' ? href : `/login?returnTo=${encodeURIComponent(href)}`
  }

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#030812] text-white antialiased">
      {/* Fundo: estádio noturno + profundidade */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <img src="/hero-proliga.webp" alt=""
          className="h-full w-full scale-105 object-cover object-[76%_top] opacity-70 sm:object-[center_top]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030812]/80 via-[#030812]/45 to-[#030812]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_85%_0%,rgba(250,204,21,0.18),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_10%_35%,rgba(16,185,129,0.12),transparent_65%)]" />
        <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-[#030812] via-[#030812]/90 to-transparent" />
        {/* textura diagonal sutil */}
        <div className="absolute inset-0 opacity-[0.05] [background-image:repeating-linear-gradient(115deg,#fff_0,#fff_1px,transparent_1px,transparent_14px)]" />
      </div>

      <div className="relative mx-auto flex min-h-svh w-full max-w-6xl flex-col px-4 pb-6 pt-4 sm:px-6 sm:pt-5">
        <header className="flex items-center gap-3">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC"
            className="h-11 w-11 rounded-xl object-cover shadow-[0_0_36px_rgba(234,179,8,0.5)] ring-1 ring-yellow-300/70 sm:h-12 sm:w-12" />
          <div className="leading-none">
            <p className="text-xl font-black uppercase italic tracking-tight drop-shadow sm:text-2xl">
              ProLiga <span className="text-yellow-300">FC</span>
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.28em] text-white/60">
              Master Liga online
            </p>
          </div>
          <nav className="ml-auto flex items-center gap-2">
            <Link href="/vitrine"
              className="hidden rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/20 backdrop-blur transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 sm:block">
              Vitrine
            </Link>
            {logado ? <BotaoSair /> : (
              <Link href="/login"
                className="rounded-full bg-white/5 px-5 py-2.5 text-sm font-black ring-1 ring-yellow-300/60 backdrop-blur transition hover:bg-yellow-300 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300">
                Entrar
              </Link>
            )}
          </nav>
        </header>

        <section className="flex flex-1 flex-col justify-center py-8 sm:py-10">
          <p className="flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.32em] text-yellow-200/90">
            <span className="h-px w-9 bg-gradient-to-r from-yellow-300 to-transparent" />
            Três modos · Um universo
          </p>
          <h1 className="mt-3 text-[3.4rem] font-black uppercase italic leading-[0.9] tracking-tight drop-shadow-[0_10px_36px_rgba(0,0,0,0.9)] sm:text-7xl lg:text-8xl">
            Escolha seu<br />
            <span className="bg-gradient-to-r from-yellow-200 via-lime-300 to-emerald-400 bg-clip-text text-transparent">
              jogo.
            </span>
          </h1>
          <p className="mt-4 text-base font-semibold text-white/85 drop-shadow sm:text-lg">
            {logado && nomeExibicao ? (
              <>Bem-vindo, <strong className="font-black text-yellow-300">{nomeExibicao}</strong>! Gestão no site, resenha no grupo.</>
            ) : (
              <>Gestão no site, <strong className="font-black text-yellow-300">resenha no grupo</strong>.</>
            )}
          </p>

          {logado && temClube && (
            <Link href={PAGINA_DO_TIME} onClick={entrarNoMeuClube}
              className="mt-6 w-fit rounded-full bg-white px-5 py-3 text-sm font-black text-black shadow-xl transition hover:bg-yellow-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300">
              Ir pro elenco do meu clube →
            </Link>
          )}

          <div className="mt-8 grid gap-4 sm:mt-10 lg:grid-cols-3">
            {MODOS.map((m) => (
              <Link key={m.href} href={destinoModo(m.href)} aria-label={`Entrar em ${m.titulo}`}
                onClick={m.href === '/sou-jogador' ? entrarNoMeuClube : undefined}
                className={`group relative block overflow-hidden rounded-3xl ring-1 transition duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 active:scale-[0.99] ${m.anel} ${m.sombra}`}>
                <img src={m.arte} alt=""
                  className={`absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.06] ${m.artePos}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/5" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-transparent to-transparent" />
                <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${m.linha}`} aria-hidden />
                <span className="absolute right-4 top-3 text-5xl font-black italic leading-none text-white/15 drop-shadow"
                  aria-hidden>
                  {m.numero}
                </span>

                <div className="relative flex min-h-[12.5rem] flex-col justify-end p-5 sm:min-h-[13.5rem] lg:min-h-[21rem] lg:p-6">
                  <p className={`flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] ${m.cor}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${m.ponto} shadow-[0_0_10px_currentColor]`} />
                    {m.selo}
                  </p>
                  <h2 className="mt-2 text-[2rem] font-black uppercase italic leading-[0.95] tracking-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] lg:text-4xl">
                    {m.titulo}
                  </h2>
                  <p className="mt-2 max-w-[17rem] text-sm font-semibold leading-snug text-white/85 drop-shadow">
                    {m.texto}
                  </p>

                  <div className="mt-4 flex items-center gap-2">
                    {m.jogos.map((jogo) => (
                      <span key={jogo}
                        className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white ring-1 ring-white/25 backdrop-blur">
                        {jogo}
                      </span>
                    ))}
                    <span className={`ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-black shadow-lg transition duration-300 group-hover:translate-x-1 ${m.seta}`}
                      aria-hidden>
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <Link href="/liga-das-ligas"
            className="group mt-6 flex items-center gap-3 rounded-3xl bg-black/45 px-5 py-4 ring-1 ring-yellow-300/50 backdrop-blur transition hover:-translate-y-0.5 hover:ring-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300">
            <span className="text-3xl" aria-hidden>🏆</span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-black uppercase italic leading-tight">
                Liga das <span className="bg-gradient-to-r from-yellow-200 to-[#22ff88] bg-clip-text text-transparent">Ligas</span>
              </span>
              <span className="block truncate text-sm font-semibold text-white/75">
                Ranking nacional de técnicos · seu card, sua posição no Brasil
              </span>
            </span>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-r from-yellow-300 to-[#22ff88] text-lg font-black text-black transition group-hover:translate-x-1" aria-hidden>→</span>
          </Link>

          <div className="mt-6 flex items-center justify-center gap-4">
            <Link href={ehAdm ? '/minhas-ligas' : '/administrador'}
              className="rounded-full bg-black/35 px-4 py-2 text-xs font-black text-yellow-200/90 ring-1 ring-yellow-300/40 backdrop-blur transition hover:bg-yellow-300 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300">
              {ehAdm ? '👑 Minhas ligas (ADM)' : 'Quero virar ADM e criar minhas ligas'}
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] font-semibold text-white/45">
          <Link href="/regras" className="transition hover:text-white">Regras</Link>
          <span aria-hidden>·</span>
          <Link href="/vitrine" className="transition hover:text-white">Vitrine</Link>
          <span aria-hidden>·</span>
          <Link href="/login" className="transition hover:text-white">Entrar</Link>
        </footer>
      </div>
    </main>
  )
}
