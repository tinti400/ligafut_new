'use client'

import Link from 'next/link'

const PASSOS = [
  {
    n: '01',
    emoji: '👤',
    titulo: 'Crie sua conta',
    texto: 'Login único no site. É ele que vai ficar linkado ao seu clube em cada liga.',
    cor: 'from-emerald-400/25 to-emerald-400/5 ring-emerald-400/40 text-emerald-300',
  },
  {
    n: '02',
    emoji: '🏟️',
    titulo: 'Entre numa liga',
    texto: 'Escolha EA FC ou eFootball, sua região e plataforma. Solicite acesso direto na vitrine — sem depender de ninguém.',
    cor: 'from-sky-400/25 to-sky-400/5 ring-sky-400/40 text-sky-300',
  },
  {
    n: '03',
    emoji: '🧩',
    titulo: 'Monte seu elenco',
    texto: 'Draft, mercado e leilão com caixa de verdade: compre, venda, pague multa e proteja seus craques no roubo.',
    cor: 'from-yellow-400/25 to-yellow-400/5 ring-yellow-400/40 text-yellow-300',
  },
  {
    n: '04',
    emoji: '🎮',
    titulo: 'Jogue a partida',
    texto: 'Console contra console, PC no mesmo grupo, mobile só mobile. Monte no Dream Team ou Ultimate Team o time do painel.',
    cor: 'from-fuchsia-400/25 to-fuchsia-400/5 ring-fuchsia-400/40 text-fuchsia-300',
  },
  {
    n: '05',
    emoji: '📋',
    titulo: 'Lance o resultado',
    texto: 'Placar e súmula entram no site: premiação, valorização, moral, jornal da rodada e seleção da rodada nascem sozinhos.',
    cor: 'from-orange-400/25 to-orange-400/5 ring-orange-400/40 text-orange-300',
  },
  {
    n: '06',
    emoji: '🤝',
    titulo: 'Negocie e resenhe',
    texto: 'Proposta, contraproposta, leilão de 90s e o evento roubo. Gestão no site, resenha no grupo de WhatsApp.',
    cor: 'from-red-400/25 to-red-400/5 ring-red-400/40 text-red-300',
  },
]

export default function ComoFunciona({ compacto = false }: { compacto?: boolean }) {
  return (
    <section id="como-funciona" className="scroll-mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.35em] text-emerald-300">Como funciona</p>
          <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">
            Do cadastro ao <span className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-transparent">título</span>
          </h2>
          <p className="mt-2 max-w-2xl text-sm font-bold leading-relaxed text-white/65">
            Você comanda o clube no painel, joga a partida no seu jogo e o site cuida do resto:
            dinheiro, moral, jornal, premiação e resenha.
          </p>
        </div>
        {!compacto && (
          <Link
            href="/regras"
            className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 transition hover:bg-white/10"
          >
            Regras completas →
          </Link>
        )}
      </div>

      <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PASSOS.map((p) => (
          <article
            key={p.n}
            className={`group relative overflow-hidden rounded-[1.75rem] bg-gradient-to-b p-5 ring-1 backdrop-blur transition hover:-translate-y-1 ${p.cor}`}
          >
            <span className="pointer-events-none absolute -right-2 -top-4 text-7xl font-black italic text-white/[0.07]">
              {p.n}
            </span>
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-black/40 text-2xl ring-1 ring-white/15">
                  {p.emoji}
                </span>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.25em] opacity-80">Passo {p.n}</p>
                  <h3 className="text-lg font-black leading-tight text-white">{p.titulo}</h3>
                </div>
              </div>
              <p className="mt-3 text-sm font-bold leading-relaxed text-white/70">{p.texto}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs font-black text-white/75">
        {['⚽ EA FC e eFootball', '📍 Ligas por região', '🎮 Console/PC ou mobile', '💸 Multa rescisória', '🥷 Evento roubo', '📰 Jornal da rodada', '📣 Moral da torcida'].map((chip) => (
          <span key={chip} className="rounded-full bg-white/5 px-3 py-1.5 ring-1 ring-white/12">
            {chip}
          </span>
        ))}
      </div>
    </section>
  )
}
