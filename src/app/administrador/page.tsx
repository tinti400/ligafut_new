import Link from 'next/link'
import { PLANOS } from '@/utils/plataforma'
import FundadorBanner from '@/components/FundadorBanner'

const DETALHES = {
  basico: {
    icone: '🌱',
    chamada: 'Pra tirar a primeira liga do papel',
    beneficios: [
      '1 liga simultânea',
      'EA FC ou eFootball',
      'Liga publicada na vitrine',
      'Mercado, leilão, roubo e jornal da rodada',
      'Pedidos de moedas validados pelo ADM',
    ],
  },
  medio: {
    icone: '🚀',
    chamada: 'Pra comandar mais de uma resenha',
    beneficios: [
      '3 ligas simultâneas',
      'Tudo do plano Básico',
      'Ligas em regiões e plataformas diferentes',
      'Patrocínios com benefícios por clube',
      'Mais espaço pra crescer a comunidade',
    ],
  },
  premium: {
    icone: '👑',
    chamada: 'Operação completa de Master Liga',
    beneficios: [
      '6 ligas simultâneas',
      'Tudo do plano Médio',
      'Estrutura pra ligas EA FC e eFootball',
      'Prioridade nos recursos de monetização',
      'Espaços de publicidade e apoiadores em breve',
    ],
  },
} as const

const RECURSOS = [
  ['🏟️', 'Vitrine de ligas', 'Sua liga aparece por jogo, região e plataforma pra jogador solicitar acesso direto no site.'],
  ['🪙', 'Moedas da liga', 'O jogador pede moedas, chama o ADM no WhatsApp e você valida o crédito no painel.'],
  ['🤝', 'Patrocínios', 'Master, material e secundário com benefícios diferentes pra cada clube escolher.'],
  ['📣', 'Publicidade e apoiadores', 'Espaços laterais e apoiadores do projeto estão no desenho da plataforma — em breve.'],
] as const

export default function AdministradorPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050d18] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px]">
        <img
          src="/hero-proliga.webp"
          alt=""
          className="h-full w-full object-cover object-[68%_center] opacity-90 sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050d18] via-[#050d18]/78 to-[#050d18]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-transparent to-[#050d18]/35" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(234,179,8,0.12),transparent_42%)]" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-5 sm:px-6">
        <header className="flex items-center gap-3">
          <Link href="/inicio" className="flex items-center gap-3">
            <img
              src="/escudo-proliga-fc.png"
              alt="ProLiga FC"
              className="h-14 w-14 rounded-2xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/60"
            />
            <span className="leading-none">
              <span className="block text-xl font-black italic tracking-tight">
                ProLiga <span className="text-emerald-300">FC</span>
              </span>
              <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">
                Área do administrador
              </span>
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            <Link
              href="/vitrine"
              className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block"
            >
              Vitrine
            </Link>
            <Link
              href="/login?returnTo=/minhas-ligas"
              className="rounded-full bg-white px-4 py-2 text-sm font-black text-black transition hover:bg-yellow-200"
            >
              Entrar
            </Link>
          </nav>
        </header>

        <section className="flex min-h-[520px] flex-col justify-center py-14 sm:min-h-[580px]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-yellow-300/15 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-[0.25em] text-yellow-200 ring-1 ring-yellow-300/40 backdrop-blur">
            👑 Sou Administrador
          </p>
          <h1 className="mt-5 max-w-3xl text-[3.2rem] font-black italic leading-[0.92] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-7xl">
            Sua liga.
            <br />
            Suas regras.
            <br />
            <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">
              Sua resenha.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-base font-bold leading-relaxed text-white/85 drop-shadow sm:text-xl">
            Crie ligas de EA FC ou eFootball, abra vagas na vitrine e comande mercado,
            leilão, roubo, patrocínios e moedas num painel só.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/login?returnTo=/minhas-ligas"
              className="rounded-full bg-yellow-300 px-6 py-3.5 text-center text-sm font-black text-black shadow-[0_14px_35px_rgba(234,179,8,0.35)] transition hover:-translate-y-0.5 hover:bg-yellow-200"
            >
              Já sou administrador →
            </Link>
            <a
              href="#planos"
              className="rounded-full bg-black/45 px-6 py-3.5 text-center text-sm font-black ring-1 ring-white/25 backdrop-blur transition hover:bg-black/65"
            >
              Ver planos
            </a>
          </div>
          <p className="mt-4 max-w-xl text-sm font-bold text-white/65">
            Valores de referência de R$ 19,90 a R$ 99,90. Período e cobrança ainda serão definidos —
            nesta fase, nenhum plano é cobrado por aqui.
          </p>
        </section>

        <section id="planos" className="scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.35em] text-yellow-300">Planos de administrador</p>
              <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-5xl">
                Escolha o tamanho da operação
              </h2>
              <p className="mt-2 max-w-2xl text-sm font-bold leading-relaxed text-white/60">
                O limite que vale hoje continua o mesmo: Básico 1 liga, Médio 3 e Premium 6 ligas simultâneas.
              </p>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-200 ring-1 ring-emerald-300/35">
              Cobrança em breve
            </span>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {PLANOS.map((plano) => {
              const detalhe = DETALHES[plano.id]
              const destaque = plano.id === 'medio'
              return (
                <article
                  key={plano.id}
                  className={`relative overflow-hidden rounded-[2rem] p-6 backdrop-blur-md transition hover:-translate-y-1 ${
                    destaque
                      ? 'bg-gradient-to-b from-yellow-300/20 to-emerald-400/10 ring-2 ring-yellow-300/70 shadow-[0_24px_70px_rgba(234,179,8,0.18)]'
                      : 'bg-white/[0.055] ring-1 ring-white/12'
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-yellow-300 to-emerald-400" />
                  {destaque && (
                    <span className="absolute right-5 top-5 rounded-full bg-yellow-300 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-black">
                      Mais completo
                    </span>
                  )}
                  <div className="flex items-center gap-3">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-black/40 text-3xl ring-1 ring-white/15">
                      {detalhe.icone}
                    </span>
                    <div>
                      <h3 className="text-2xl font-black italic leading-none">{plano.nome}</h3>
                      <p className="mt-1 text-sm font-bold text-white/60">{detalhe.chamada}</p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-end gap-2">
                    <span className="pb-2 text-sm font-black text-white/55">R$</span>
                    <span className="text-6xl font-black italic leading-none tracking-tight">{plano.precoBRL.toFixed(2).replace('.', ',')}</span>
                  </div>
                  <p className="mt-2 text-xs font-black uppercase tracking-[0.18em] text-yellow-200/80">
                    Período a definir · em breve
                  </p>
                  <p className="mt-4 rounded-2xl bg-black/30 px-4 py-3 text-sm font-black ring-1 ring-white/10">
                    {plano.limiteLigas} {plano.limiteLigas === 1 ? 'liga simultânea' : 'ligas simultâneas'}
                  </p>

                  <ul className="mt-5 space-y-3 text-sm font-bold leading-relaxed text-white/75">
                    {detalhe.beneficios.map((beneficio) => (
                      <li key={beneficio} className="flex gap-2.5">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400 text-[11px] font-black text-black">
                          ✓
                        </span>
                        <span>{beneficio}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/login?returnTo=/minhas-ligas"
                    className={`mt-6 block rounded-full px-5 py-3.5 text-center text-sm font-black transition hover:-translate-y-0.5 ${
                      destaque
                        ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                        : 'bg-white/10 ring-1 ring-white/20 hover:bg-white/15'
                    }`}
                  >
                    Já sou administrador →
                  </Link>
                </article>
              )
            })}
          </div>

          <p className="mt-4 rounded-3xl bg-white/[0.045] px-5 py-4 text-sm font-bold leading-relaxed text-white/60 ring-1 ring-white/10">
            Nesta fase o upgrade continua liberado pelo administrador master da plataforma.
            Quando a cobrança entrar, o ADM gera o pedido em Meu Plano, paga via Pix, manda o
            comprovante no WhatsApp do adm criador e ele valida — período e condições aparecem
            aqui antes de qualquer compra.
          </p>

          <FundadorBanner />
        </section>

        <section className="mt-14">
          <p className="text-xs font-black uppercase tracking-[0.35em] text-emerald-300">Por que administrar aqui</p>
          <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">Ferramenta de liga, não planilha solta</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {RECURSOS.map(([icone, titulo, texto]) => (
              <article key={titulo} className="rounded-[1.75rem] bg-white/[0.055] p-5 ring-1 ring-white/10 backdrop-blur transition hover:-translate-y-1 hover:bg-white/[0.08]">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-black/40 text-2xl ring-1 ring-white/15">
                    {icone}
                  </span>
                  <div>
                    <h3 className="text-lg font-black">{titulo}</h3>
                    <p className="mt-1 text-sm font-bold leading-relaxed text-white/65">{texto}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="relative mt-14 overflow-hidden rounded-[2rem] bg-gradient-to-r from-yellow-300/20 via-emerald-400/15 to-transparent p-6 ring-1 ring-yellow-300/35 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-yellow-200">Pronto pra comandar?</p>
              <h2 className="mt-1 text-3xl font-black italic tracking-tight">Entre e abra sua próxima liga</h2>
              <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                Quem já administra entra direto no painel de ligas. Gestão no site, resenha no grupo de WhatsApp.
              </p>
            </div>
            <Link
              href="/login?returnTo=/minhas-ligas"
              className="shrink-0 rounded-full bg-yellow-300 px-6 py-3.5 text-center text-sm font-black text-black transition hover:-translate-y-0.5 hover:bg-yellow-200 sm:ml-auto"
            >
              Já sou administrador →
            </Link>
          </div>
        </section>

        <footer className="mt-14 flex flex-col items-center gap-3 border-t border-white/10 pt-8 text-center">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-xl object-cover ring-1 ring-yellow-300/40" />
          <p className="text-sm font-black italic">ProLiga FC — gestão no site, resenha no grupo de WhatsApp.</p>
          <div className="flex flex-wrap justify-center gap-3 text-sm font-bold text-white/55">
            <Link href="/inicio" className="hover:text-white">Início</Link>
            <span>·</span>
            <Link href="/vitrine" className="hover:text-white">Vitrine</Link>
            <span>·</span>
            <Link href="/regras" className="hover:text-white">Regras</Link>
            <span>·</span>
            <Link href="/login?returnTo=/minhas-ligas" className="hover:text-white">Entrar</Link>
          </div>
        </footer>
      </div>
    </main>
  )
}
