'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import VitrineLigas from '@/components/VitrineLigas'
import BotaoSair from '@/components/BotaoSair'
import { BASES, nomeBase, type PlataformaSolicitacao } from '@/utils/plataforma'
import { lerSessao, ativarClube, type ClubeDoUsuario } from '@/utils/sessao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type MinhaSolicitacao = PlataformaSolicitacao & { liga_nome?: string; liga_base?: string }

const CAPA: Record<string, string> = {
  ea_fc: '/capa-ea-fc.webp',
  efootball: '/capa-efootball.webp',
}

const JOGOS = [
  {
    id: 'ea_fc',
    nome: 'EA FC',
    chamada: 'Ligas de EA FC',
    texto: 'Console e PC, elenco com a base do EA FC e mercado próprio.',
    selo: 'bg-emerald-400 text-black',
    anel: 'ring-emerald-400/70',
  },
  {
    id: 'efootball',
    nome: 'eFootball',
    chamada: 'Ligas de eFootball',
    texto: 'Console/PC ou mobile, elenco com a base do eFootball e mercado próprio.',
    selo: 'bg-yellow-300 text-black',
    anel: 'ring-yellow-300/70',
  },
] as const

export default function SouJogadorPage() {
  const [logado, setLogado] = useState(false)
  const [usuario, setUsuario] = useState<string | null>(null)
  const [meusClubes, setMeusClubes] = useState<ClubeDoUsuario[]>([])
  const [minhas, setMinhas] = useState<MinhaSolicitacao[]>([])
  const [jogo, setJogo] = useState<string>('ea_fc')

  useEffect(() => {
    const sessao = lerSessao()
    setLogado(!!sessao)
    setUsuario(sessao?.usuario || null)
    const clubes = sessao?.clubes || []
    setMeusClubes(clubes)
    // Abre na aba do jogo em que o jogador já está inscrito.
    const baseDoClube = clubes.find((c) => c.base)?.base
    if (baseDoClube) setJogo(baseDoClube)
    if (!sessao?.usuario) return
    supabase
      .from('plataforma_solicitacoes')
      .select('*, plataforma_ligas(nome, base)')
      .eq('usuario', sessao.usuario)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setMinhas(
          ((data as any[]) || []).map((s) => ({
            ...s,
            liga_nome: s.plataforma_ligas?.nome,
            liga_base: s.plataforma_ligas?.base,
          }))
        )
      })
  }, [])

  const minhasLigaIds = meusClubes.map((c) => c.liga_id)
  const jogoAtual = JOGOS.find((j) => j.id === jogo) || JOGOS[0]

  const chipStatus = (status: string) =>
    status === 'aceita'
      ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
      : status === 'recusada'
        ? 'bg-red-400/15 text-red-300 ring-red-400/40'
        : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'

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
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.12),transparent_42%)]" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-5 sm:px-6">
        <header className="flex items-center gap-3">
          <Link href="/inicio" className="flex items-center gap-3">
            <img
              src="/escudo-proliga-fc.png"
              alt="ProLiga FC"
              className="h-14 w-14 rounded-2xl object-cover shadow-[0_0_45px_rgba(16,185,129,0.45)] ring-2 ring-emerald-300/60"
            />
            <span className="leading-none">
              <span className="block text-xl font-black italic tracking-tight">
                ProLiga <span className="text-emerald-300">FC</span>
              </span>
              <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">
                Área do jogador
              </span>
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            <Link
              href="/inicio#como-funciona"
              className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block"
            >
              Como funciona
            </Link>
            <Link
              href="/administrador"
              className="hidden rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55 sm:block"
            >
              Sou Administrador
            </Link>
            {logado ? (
              <BotaoSair />
            ) : (
              <Link
                href="/login?returnTo=/sou-jogador"
                className="rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-black/55"
              >
                Já tenho conta
              </Link>
            )}
          </nav>
        </header>

        <section className="flex min-h-[440px] flex-col justify-center py-12 sm:min-h-[500px]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-400/15 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-[0.25em] text-emerald-200 ring-1 ring-emerald-300/40 backdrop-blur">
            🎮 Sou Jogador
          </p>
          <h1 className="mt-5 max-w-3xl text-[3.2rem] font-black italic leading-[0.92] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-7xl">
            {meusClubes.length > 0 ? (
              <>
                De volta
                <br />
                <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">
                  ao seu clube.
                </span>
              </>
            ) : (
              <>
                Sua liga
                <br />
                <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">
                  te espera.
                </span>
              </>
            )}
          </h1>
          <p className="mt-5 max-w-2xl text-base font-bold leading-relaxed text-white/85 drop-shadow sm:text-xl">
            {meusClubes.length > 0
              ? 'Entre direto no painel do seu clube ou encontre outra liga do seu jogo pra disputar também.'
              : 'Veja as ligas abertas do seu jogo — EA FC e eFootball separados, sem misturar. Conta você só cria na hora de solicitar acesso.'}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {meusClubes.length > 0 ? (
              <a
                href="#minhas-ligas"
                className="rounded-full bg-emerald-400 px-6 py-3.5 text-center text-sm font-black text-black shadow-[0_14px_35px_rgba(16,185,129,0.35)] transition hover:-translate-y-0.5 hover:bg-emerald-300"
              >
                Minhas ligas ↓
              </a>
            ) : (
              <a
                href="#ligas-abertas"
                className="rounded-full bg-emerald-400 px-6 py-3.5 text-center text-sm font-black text-black shadow-[0_14px_35px_rgba(16,185,129,0.35)] transition hover:-translate-y-0.5 hover:bg-emerald-300"
              >
                Ver ligas abertas ↓
              </a>
            )}
            <a
              href="#ligas-abertas"
              className="rounded-full bg-black/45 px-6 py-3.5 text-center text-sm font-black ring-1 ring-white/25 backdrop-blur transition hover:bg-black/65"
            >
              {meusClubes.length > 0 ? 'Outras ligas' : 'EA FC ou eFootball?'}
            </a>
          </div>
        </section>

        {/* 1) Ligas em que o jogador já está inscrito */}
        <section id="minhas-ligas" className="scroll-mt-6">
          <p className="text-xs font-black uppercase tracking-[0.35em] text-emerald-300">Minhas ligas</p>
          <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">
            {meusClubes.length > 0 ? 'Você já está inscrito aqui' : 'Suas ligas aparecem aqui'}
          </h2>

          {meusClubes.length > 0 ? (
            BASES.map((base) => {
              const clubesDaBase = meusClubes.filter((c) => (c.base || 'ea_fc') === base.id)
              if (clubesDaBase.length === 0) return null
              const info = JOGOS.find((j) => j.id === base.id)!
              return (
                <div key={base.id} className="mt-6">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${info.selo}`}>
                      {base.nome}
                    </span>
                    <h3 className="text-lg font-black italic">{info.chamada}</h3>
                  </div>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {clubesDaBase.map((c) => (
                      <article
                        key={c.time_id}
                        className="group flex flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-white/10 to-white/[0.03] shadow-[0_22px_55px_rgba(0,0,0,0.55)] ring-1 ring-emerald-400/40 transition hover:-translate-y-1 hover:ring-emerald-300/70"
                      >
                        <div className="relative h-28 overflow-hidden">
                          <img
                            src={CAPA[base.id]}
                            alt={base.nome}
                            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-black/35 to-transparent" />
                          <span className={`absolute left-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black ${info.selo}`}>
                            {base.nome}
                          </span>
                          <span className="absolute right-4 top-4 rounded-full bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-black">
                            ✓ Inscrito
                          </span>
                          <div className="absolute inset-x-0 bottom-0 p-4 pb-2">
                            <h4 className="text-2xl font-black italic leading-none tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)]">
                              {c.clube}
                            </h4>
                            <p className="mt-1 text-xs font-black text-yellow-200/90">
                              🏆 {c.liga || 'Liga'}
                            </p>
                          </div>
                        </div>
                        <div className="p-5 pt-4">
                          <button
                            type="button"
                            onClick={() => { ativarClube(c); window.location.href = '/' }}
                            className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-3 text-sm font-black text-black transition hover:brightness-110"
                          >
                            Entrar no painel do clube →
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )
            })
          ) : logado ? (
            <div className="mt-5 rounded-[1.75rem] bg-white/[0.055] px-6 py-6 ring-1 ring-white/10 backdrop-blur">
              <p className="font-black">
                Você está logado{usuario ? ` como @${usuario}` : ''}, mas ainda não tem clube.
              </p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-white/60">
                Solicite acesso numa liga aberta abaixo — quando o administrador aceitar, ele linka
                seu login a um clube e a liga passa a aparecer aqui, com entrada direta no painel.
              </p>
            </div>
          ) : (
            <div className="mt-5 rounded-[1.75rem] bg-white/[0.055] px-6 py-6 ring-1 ring-white/10 backdrop-blur">
              <p className="font-black">Ainda não tem conta? Sem problema.</p>
              <p className="mt-1 text-sm font-bold leading-relaxed text-white/60">
                Navegue pelas ligas abertas abaixo à vontade. Você só cria seu login na hora de
                solicitar acesso à liga que escolher — nada de cair direto numa tela de login.
              </p>
              <Link
                href="/login?returnTo=/sou-jogador"
                className="mt-4 inline-block rounded-full bg-white/10 px-5 py-2.5 text-sm font-black ring-1 ring-white/20 transition hover:bg-white/15"
              >
                Já tenho conta, entrar →
              </Link>
            </div>
          )}

          {minhas.length > 0 && (
            <div className="mt-8">
              <h3 className="text-xl font-black">Minhas solicitações</h3>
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
                      {s.liga_base ? `${nomeBase(s.liga_base)} · ` : ''}
                      {s.created_at ? new Date(s.created_at).toLocaleDateString('pt-BR') : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 2) Outras ligas, separadas por jogo */}
        <section id="ligas-abertas" className="mt-14 scroll-mt-6">
          <p className="text-xs font-black uppercase tracking-[0.35em] text-yellow-300">
            {meusClubes.length > 0 ? 'Outras ligas' : 'Ligas abertas'}
          </p>
          <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">
            Escolha pelo seu jogo
          </h2>
          <p className="mt-2 max-w-2xl text-sm font-bold leading-relaxed text-white/60">
            EA FC e eFootball são mundos separados: base de jogadores, mercado e plataforma
            próprios. Escolha a aba do jogo que você joga.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Jogo da liga">
            {JOGOS.map((j) => {
              const ativo = jogo === j.id
              return (
                <button
                  key={j.id}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  onClick={() => setJogo(j.id)}
                  className={`group relative overflow-hidden rounded-[1.75rem] text-left transition hover:-translate-y-1 ${
                    ativo ? `ring-2 ${j.anel}` : 'opacity-75 ring-1 ring-white/15 hover:opacity-100'
                  }`}
                >
                  <img
                    src={CAPA[j.id]}
                    alt={j.nome}
                    className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent" />
                  <div className="relative p-5">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${j.selo}`}>
                      {j.nome}
                    </span>
                    <span className="mt-3 block text-2xl font-black italic leading-none drop-shadow">
                      {j.chamada}
                    </span>
                    <span className="mt-2 block max-w-xs text-sm font-bold leading-relaxed text-white/75">
                      {j.texto}
                    </span>
                    <span
                      className={`mt-4 inline-block rounded-full px-4 py-2 text-sm font-black ${
                        ativo ? 'bg-white text-black' : 'bg-black/50 text-white ring-1 ring-white/30'
                      }`}
                    >
                      {ativo ? `Mostrando ${j.nome} ✓` : `Ver ligas de ${j.nome} →`}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="mt-6">
            <div className="mb-4 flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${jogoAtual.selo}`}>
                {jogoAtual.nome}
              </span>
              <h3 className="text-xl font-black italic">
                {meusClubes.length > 0 ? `Outras ${jogoAtual.chamada.toLowerCase()}` : jogoAtual.chamada}
              </h3>
            </div>
            <VitrineLigas
              key={jogo}
              baseFixa={jogo}
              ocultarLigaIds={minhasLigaIds}
              returnTo="/sou-jogador"
            />
          </div>
        </section>

        <footer className="mt-14 flex flex-col items-center gap-3 border-t border-white/10 pt-8 text-center">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-xl object-cover ring-1 ring-emerald-300/40" />
          <p className="text-sm font-black italic">ProLiga FC — gestão no site, resenha no grupo de WhatsApp.</p>
          <div className="flex flex-wrap justify-center gap-3 text-sm font-bold text-white/55">
            <Link href="/inicio" className="hover:text-white">Início</Link>
            <span>·</span>
            <Link href="/inicio#como-funciona" className="hover:text-white">Como funciona</Link>
            <span>·</span>
            <Link href="/regras" className="hover:text-white">Regras</Link>
            <span>·</span>
            <Link href="/administrador" className="hover:text-white">Sou Administrador</Link>
          </div>
        </footer>
      </div>
    </main>
  )
}
