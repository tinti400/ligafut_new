'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import VitrineLigas from '@/components/VitrineLigas'
import BotaoSair from '@/components/BotaoSair'
import { nomeBase, type PlataformaSolicitacao } from '@/utils/plataforma'
import { lerSessao, ativarClube, entrarNaLiga, PAGINA_DO_TIME, type ClubeDoUsuario } from '@/utils/sessao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type MinhaSolicitacao = PlataformaSolicitacao & { liga_nome?: string }

export default function VitrinePage() {
  const [minhas, setMinhas] = useState<MinhaSolicitacao[]>([])
  const [logado, setLogado] = useState(false)
  const [meusClubes, setMeusClubes] = useState<ClubeDoUsuario[]>([])

  useEffect(() => {
    // Link direto da liga (?liga=<id>): com clube nela, página do time.
    try {
      const ligaParam = new URLSearchParams(window.location.search).get('liga')
      if (ligaParam && entrarNaLiga(ligaParam)) return
    } catch {}
    const sessao = lerSessao()
    const usuario = sessao?.usuario || null
    setLogado(!!sessao)
    setMeusClubes(sessao?.clubes || [])
    if (!usuario) return
    supabase
      .from('plataforma_solicitacoes')
      .select('*, plataforma_ligas(nome)')
      .eq('usuario', usuario)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setMinhas(
          ((data as any[]) || []).map((s) => ({ ...s, liga_nome: s.plataforma_ligas?.nome }))
        )
      })
  }, [])

  const chipStatus = (status: string) =>
    status === 'aceita'
      ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
      : status === 'recusada'
        ? 'bg-red-400/15 text-red-300 ring-red-400/40'
        : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px]">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-50 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-transparent to-[#07111f]/40" />
      </div>
      <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center gap-4">
          <img
            src="/escudo-proliga-fc.png"
            alt="ProLiga FC"
            className="h-16 w-16 rounded-3xl object-cover shadow-[0_0_45px_rgba(16,185,129,0.35)] ring-2 ring-emerald-400/40"
          />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-emerald-300">
              Vitrine de ligas
            </p>
            <h1 className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-4xl font-black italic tracking-tight text-transparent drop-shadow sm:text-6xl">
              Escolha sua liga
            </h1>
            <p className="mt-1 max-w-xl text-sm font-bold text-white/65">
              Filtre pela sua região pra jogar no servidor certo, sem lag — e solicite acesso direto
              pelo site, sem depender de WhatsApp.
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/inicio" className="rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur hover:bg-black/55">
              ← Início
            </Link>
            <Link href="/inicio#como-funciona" className="rounded-full bg-black/35 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur hover:bg-black/55">
              Como funciona
            </Link>
            <Link
              href={logado ? (meusClubes.length ? '/' : '/vitrine') : '/login?modo=cadastro&returnTo=/vitrine'}
              className="rounded-full bg-gradient-to-r from-emerald-400 to-yellow-300 px-4 py-2 text-sm font-black text-black hover:brightness-110"
            >
              {logado ? (meusClubes.length ? 'Meu painel' : 'Logado ✓') : 'Criar login'}
            </Link>
            {logado && <BotaoSair />}
          </div>
        </header>

        <div className="mt-8">
          <VitrineLigas />
        </div>

        {meusClubes.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-black">Meus clubes</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {meusClubes.map((c) => (
                <div key={c.time_id} className="rounded-3xl bg-emerald-400/10 p-4 ring-1 ring-emerald-400/30">
                  <strong className="block truncate">⚽ {c.clube}</strong>
                  <p className="mt-1 text-xs font-bold text-white/55">
                    {c.liga || 'Liga'}{c.base ? ` · ${nomeBase(c.base)}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => { ativarClube(c); window.location.href = PAGINA_DO_TIME }}
                    className="mt-3 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-2 text-sm font-black text-black hover:brightness-110"
                  >
                    Entrar no meu elenco →
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {logado && meusClubes.length === 0 && minhas.length === 0 && (
          <section className="mt-10 rounded-3xl bg-white/5 px-6 py-6 text-center ring-1 ring-white/10">
            <p className="font-black">Você está logado, mas ainda não tem clube.</p>
            <p className="mt-1 text-sm text-white/60">
              Solicite acesso numa liga acima — quando o administrador aceitar, ele linka seu login a um clube
              e você cai direto no painel dele.
            </p>
          </section>
        )}

        {minhas.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-black">Minhas solicitações</h2>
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
                    {s.created_at ? new Date(s.created_at).toLocaleDateString('pt-BR') : ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
