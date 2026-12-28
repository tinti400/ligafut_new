'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import VitrineLigas from '@/components/VitrineLigas'
import CarrosselLigasAbertas from '@/components/CarrosselLigasAbertas'
import BotaoSair from '@/components/BotaoSair'
import { BASES, nomeBase, type PlataformaSolicitacao } from '@/utils/plataforma'
import { lerSessao, ativarClube, entrarNaLiga, PAGINA_DO_TIME, type ClubeDoUsuario, type Sessao } from '@/utils/sessao'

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
  { id: 'ea_fc', nome: 'EA FC', selo: 'bg-emerald-400 text-black', anel: 'ring-emerald-400/80' },
  { id: 'efootball', nome: 'eFootball', selo: 'bg-yellow-300 text-black', anel: 'ring-yellow-300/80' },
] as const

function Fundo() {
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px]">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-80 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050d18] via-[#050d18]/80 to-[#050d18]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-transparent to-[#050d18]/40" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.12),transparent_42%)]" />
    </>
  )
}

function Cabecalho({ logado }: { logado: boolean }) {
  return (
    <header className="flex items-center gap-3">
      <Link href="/inicio" className="flex items-center gap-3">
        <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-2xl object-cover shadow-[0_0_45px_rgba(16,185,129,0.45)] ring-2 ring-emerald-300/60" />
        <span className="leading-none">
          <span className="block text-xl font-black italic tracking-tight">ProLiga <span className="text-emerald-300">FC</span></span>
          <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">Área do jogador</span>
        </span>
      </Link>
      {logado && <div className="ml-auto"><BotaoSair /></div>}
    </header>
  )
}

export default function SouJogadorPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [meusClubes, setMeusClubes] = useState<ClubeDoUsuario[]>([])
  const [minhas, setMinhas] = useState<MinhaSolicitacao[]>([])
  const [jogo, setJogo] = useState<string>('ea_fc')
  const [aba, setAba] = useState<'abertas' | 'participo' | 'inscrevi'>('abertas')
  const [mostrarLista, setMostrarLista] = useState(false)

  const carregarMinhas = (usuario: string) => {
    supabase
      .from('plataforma_solicitacoes')
      .select('*, plataforma_ligas(nome, base)')
      .eq('usuario', usuario)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setMinhas(((data as any[]) || []).map((x) => ({
          ...x, liga_nome: x.plataforma_ligas?.nome, liga_base: x.plataforma_ligas?.base,
        })))
      })
  }

  useEffect(() => {
    // Link direto da liga (?liga=<id>): logado e com clube nela, cai
    // direto na página do time; sem clube, vê a liga normalmente abaixo.
    try {
      const ligaParam = new URLSearchParams(window.location.search).get('liga')
      if (ligaParam && entrarNaLiga(ligaParam)) return
      if (ligaParam) { setAba('abertas'); setMostrarLista(true) }
    } catch {}
    const s = lerSessao()
    setSessao(s)
    setCarregando(false)
    if (!s) return
    const clubes = s.clubes || []
    setMeusClubes(clubes)
    // Quem já tem clube abre direto em "Ligas que participo" (painel do
    // clube a um toque), não no carrossel de ligas abertas. Link direto
    // de liga sem clube dele mantém a lista aberta (acima).
    const veioDeLinkDeLiga = (() => {
      try { return !!new URLSearchParams(window.location.search).get('liga') } catch { return false }
    })()
    if (clubes.length && !veioDeLinkDeLiga) setAba('participo')
    const baseDoClube = clubes.find((c) => c.base)?.base
    if (baseDoClube) setJogo(baseDoClube)
    if (!s.usuario) return
    carregarMinhas(s.usuario)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const verTodas = () => {
    setMostrarLista(true)
    requestAnimationFrame(() =>
      document.getElementById('lista-ligas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    )
  }

  const nomeExibicao =
    (sessao as any)?.nome_exibicao || sessao?.nome?.trim().split(/\s+/)[0] || sessao?.usuario || ''
  const jogoAtual = JOGOS.find((j) => j.id === jogo) || JOGOS[0]

  const chipStatus = (status: string) =>
    status === 'aceita'
      ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
      : status === 'recusada'
        ? 'bg-red-400/15 text-red-300 ring-red-400/40'
        : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'

  if (carregando) return <main className="min-h-screen bg-[#050d18]" />

  // Sem sessão: só boas-vindas + login.
  if (!sessao) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050d18] text-white">
        <Fundo />
        <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-10 pt-5 sm:px-6">
          <Cabecalho logado={false} />
          <section className="flex flex-1 flex-col justify-center py-14">
            <p className="text-[11px] font-black uppercase tracking-[0.35em] text-emerald-300">Sou Jogador</p>
            <h1 className="mt-3 max-w-2xl text-5xl font-black italic uppercase leading-[0.92] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-7xl">
              Sua liga<br />
              <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-emerald-500 bg-clip-text text-transparent">te espera.</span>
            </h1>
            <p className="mt-4 max-w-md text-base font-bold text-white/80">Entre para ver suas ligas e disputar.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/login?returnTo=/sou-jogador" className="rounded-full bg-emerald-400 px-8 py-3.5 text-center text-sm font-black uppercase text-black shadow-[0_14px_35px_rgba(16,185,129,0.35)] transition hover:-translate-y-0.5 hover:bg-emerald-300">
                Entrar
              </Link>
              <Link href="/administrador" className="text-center text-xs font-black text-white/60 underline-offset-4 transition hover:text-white hover:underline">
                Quero virar ADM e criar minhas ligas
              </Link>
            </div>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050d18] text-white">
      <Fundo />
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-5 sm:px-6">
        <Cabecalho logado />

        <section className="py-10 sm:py-12">
          <p className="text-sm font-black text-emerald-300">Bem-vindo, {nomeExibicao}!</p>
          <h1 className="mt-2 text-4xl font-black italic uppercase leading-[0.95] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] sm:text-6xl">
            {meusClubes.length > 0 ? 'De volta ao seu clube.' : 'Escolha sua liga.'}
          </h1>
          {sessao.administrador ? (
            <Link href="/minhas-ligas" className="mt-5 inline-block rounded-full bg-black/40 px-4 py-2 text-xs font-black text-yellow-200 ring-1 ring-yellow-300/40 backdrop-blur transition hover:bg-black/60">
              👑 Minhas ligas (ADM) →
            </Link>
          ) : (
            <Link href="/administrador" className="mt-5 inline-block rounded-full bg-black/40 px-4 py-2 text-xs font-black text-white/75 ring-1 ring-white/20 backdrop-blur transition hover:bg-black/60 hover:text-white">
              Quero virar ADM e criar minhas ligas →
            </Link>
          )}
        </section>

        <nav className="flex flex-wrap gap-2" role="tablist" aria-label="Minhas ligas">
          {([
            { id: 'abertas', nome: 'Ligas abertas', contador: null },
            { id: 'participo', nome: 'Ligas que participo', contador: meusClubes.length },
            { id: 'inscrevi', nome: 'Ligas que me inscrevi', contador: minhas.filter((s) => s.status === 'pendente').length },
          ] as const).map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={aba === t.id} onClick={() => setAba(t.id)}
              className={`rounded-full px-4 py-2.5 text-sm font-black ring-1 transition ${
                aba === t.id
                  ? 'bg-emerald-400 text-black ring-emerald-300'
                  : 'bg-white/5 text-white/80 ring-white/15 backdrop-blur hover:bg-white/10'
              }`}>
              {t.nome}
              {t.contador != null && t.contador > 0 && (
                <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-black ${aba === t.id ? 'bg-black/20' : 'bg-emerald-400/20 text-emerald-300'}`}>
                  {t.contador}
                </span>
              )}
            </button>
          ))}
        </nav>

        {aba === 'participo' && (
          <section className="mt-8">
            {meusClubes.length === 0 ? (
              <div className="rounded-[1.75rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
                <p className="font-black">Você ainda não participa de nenhuma liga.</p>
                <button type="button" onClick={() => setAba('abertas')}
                  className="mt-4 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black transition hover:bg-emerald-300">
                  Ver ligas abertas
                </button>
              </div>
            ) : BASES.map((base) => {
              const clubesDaBase = meusClubes.filter((c) => (c.base || 'ea_fc') === base.id)
              if (clubesDaBase.length === 0) return null
              const info = JOGOS.find((j) => j.id === base.id)!
              return (
                <div key={base.id} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {clubesDaBase.map((c) => (
                    <article key={c.time_id} onClick={() => { ativarClube(c); window.location.href = PAGINA_DO_TIME }}
                      className="group cursor-pointer overflow-hidden rounded-[1.75rem] bg-white/[0.05] shadow-[0_22px_55px_rgba(0,0,0,0.55)] ring-1 ring-emerald-400/40 transition hover:-translate-y-1 hover:ring-emerald-300/70">
                      <div className="relative h-24 overflow-hidden">
                        <img src={CAPA[base.id]} alt={base.nome} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-black/35 to-transparent" />
                        <span className={`absolute left-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black ${info.selo}`}>{base.nome}</span>
                        <div className="absolute inset-x-0 bottom-0 p-4 pb-1">
                          <h3 className="text-2xl font-black italic leading-none tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)]">{c.clube}</h3>
                          <p className="mt-1 text-xs font-black text-yellow-200/90">{c.liga || 'Liga'}</p>
                        </div>
                      </div>
                      <div className="p-4">
                        <button type="button" onClick={() => { ativarClube(c); window.location.href = PAGINA_DO_TIME }} className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-3 text-sm font-black text-black transition hover:brightness-110">
                          Entrar no meu elenco →
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )
            })}
          </section>
        )}

        {aba === 'inscrevi' && (
          <section className="mt-8">
            {minhas.length === 0 ? (
              <div className="rounded-[1.75rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
                <p className="font-black">Nenhuma inscrição ainda.</p>
                <p className="mt-1 text-sm font-bold text-white/60">Quando você solicitar acesso ou manifestar interesse numa liga, aparece aqui.</p>
                <button type="button" onClick={() => setAba('abertas')}
                  className="mt-4 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black transition hover:bg-emerald-300">
                  Ver ligas abertas
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {minhas.map((s) => (
                  <div key={s.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="truncate">{s.liga_nome || 'Liga'}</strong>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${chipStatus(s.status)}`}>{s.status}</span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-white/50">
                      {s.tipo === 'interesse' ? '💬 Interesse (liga lotada)' : '📩 Solicitação de acesso'}
                      {s.liga_base ? ` · ${nomeBase(s.liga_base)}` : ''}
                      {s.created_at ? ` · ${new Date(s.created_at).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                    {s.status === 'pendente' && (
                      <p className="mt-2 text-xs font-bold text-yellow-200/80">Aguardando o ADM da liga responder.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {aba === 'abertas' && (
          <section id="ligas-abertas" className="mt-8 scroll-mt-6">
            <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Jogo da liga">
              {JOGOS.map((j) => {
                const ativo = jogo === j.id
                return (
                  <button key={j.id} type="button" role="tab" aria-selected={ativo}
                    onClick={() => { setJogo(j.id); setMostrarLista(false) }}
                    className={`group relative overflow-hidden rounded-[1.75rem] text-left transition hover:-translate-y-1 ${ativo ? `ring-2 ${j.anel}` : 'opacity-70 ring-1 ring-white/15 hover:opacity-100'}`}>
                    <img src={CAPA[j.id]} alt={j.nome} className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/50 to-transparent" />
                    <div className="relative flex items-center gap-3 p-5">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${j.selo}`}>{j.nome}</span>
                      <span className="text-xl font-black italic uppercase leading-none drop-shadow">Ligas de {j.nome}</span>
                      {ativo && <span className="ml-auto text-sm font-black text-white">✓</span>}
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="mt-6">
              <CarrosselLigasAbertas key={jogo} base={jogo} onVerTodas={verTodas} meusClubes={meusClubes} />
            </div>

            {mostrarLista ? (
              <div id="lista-ligas" className="mt-8 scroll-mt-6">
                <h2 className="text-2xl font-black italic uppercase tracking-tight">
                  Todas as ligas de {jogoAtual.nome}
                </h2>
                <p className="mt-1 text-sm font-bold text-white/60">
                  Com vagas primeiro. Liga lotada? Fale com o ADM e manifeste interesse.
                </p>
                <div className="mt-5">
                  {/* A liga onde ele já tem clube também aparece: entrar
                      nela redireciona pra página do time dele. */}
                  <VitrineLigas key={jogo} baseFixa={jogo}
                    returnTo="/sou-jogador" onSolicitou={() => sessao.usuario && carregarMinhas(sessao.usuario)} />
                </div>
              </div>
            ) : (
              <div className="mt-6 text-center">
                <button type="button" onClick={verTodas}
                  className="rounded-full bg-white/5 px-6 py-3 text-sm font-black text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/10">
                  Ver todas as ligas de {jogoAtual.nome} ↓
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
