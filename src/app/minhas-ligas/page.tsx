'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  REGIOES,
  BASES,
  nomeBase,
  validarNovaLiga,
  type PlataformaLiga,
  type PlataformaSolicitacao,
} from '@/utils/plataforma'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type SolicitacaoComLiga = PlataformaSolicitacao & { liga_nome?: string }

export default function MinhasLigasPage() {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [ligas, setLigas] = useState<PlataformaLiga[]>([])
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoComLiga[]>([])
  const [mensagem, setMensagem] = useState('')
  const [criando, setCriando] = useState(false)

  const [nome, setNome] = useState('')
  const [base, setBase] = useState('ea_fc')
  const [regiao, setRegiao] = useState('Sudeste')
  const [vagas, setVagas] = useState(16)
  const [preco, setPreco] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [whatsapp, setWhatsapp] = useState('')

  const carregar = useCallback(async (dono: string) => {
    const { data: minhasLigas } = await supabase
      .from('plataforma_ligas')
      .select('*')
      .eq('dono_usuario', dono)
      .order('created_at', { ascending: true })
    const lista = (minhasLigas as PlataformaLiga[]) || []
    setLigas(lista)
    if (lista.length) {
      const { data: sols } = await supabase
        .from('plataforma_solicitacoes')
        .select('*, plataforma_ligas(nome)')
        .in('liga_id', lista.map((l) => l.id))
        .order('created_at', { ascending: false })
      setSolicitacoes(
        ((sols as any[]) || []).map((s) => ({ ...s, liga_nome: s.plataforma_ligas?.nome }))
      )
    }
  }, [])

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || 'null')
      const u = ud?.usuario || ud?.nome || null
      setUsuario(u)
      setIsAdmin(ud?.administrador === true || ud?.isAdmin === true)
      if (u) carregar(u)
    } catch {}
  }, [carregar])

  async function criarLiga() {
    setMensagem('')
    const erro = validarNovaLiga({ nome, base, regiao, vagas, preco })
    if (erro) return setMensagem(erro)
    if (!usuario) return setMensagem('Entre na sua conta pra criar uma liga.')
    setCriando(true)
    try {
      const { error } = await supabase.from('plataforma_ligas').insert({
        nome: nome.trim(),
        base,
        regiao,
        dono_usuario: usuario,
        vagas,
        total_clubes: vagas,
        preco,
        descricao: descricao.trim() || null,
        whatsapp_opcional: whatsapp.trim() || null,
        ativa: true,
      })
      if (error) throw error
      setMensagem(
        `Liga "${nome.trim()}" criada e já aparece na vitrine. O motor de jogo isolado dela entra na próxima fase — por enquanto ela fica como "em preparação".`
      )
      setNome('')
      setDescricao('')
      carregar(usuario)
    } catch {
      setMensagem('Não foi possível criar a liga agora. Tente de novo.')
    } finally {
      setCriando(false)
    }
  }

  async function decidir(sol: SolicitacaoComLiga, status: 'aceita' | 'recusada') {
    const { data } = await supabase
      .from('plataforma_solicitacoes')
      .update({ status })
      .eq('id', sol.id)
      .eq('status', 'pendente')
      .select('id')
    if (data && data.length) {
      setSolicitacoes((prev) => prev.map((s) => (s.id === sol.id ? { ...s, status } : s)))
      if (status === 'aceita') {
        const liga = ligas.find((l) => l.id === sol.liga_id)
        if (liga && liga.vagas > 0) {
          await supabase
            .from('plataforma_ligas')
            .update({ vagas: liga.vagas - 1 })
            .eq('id', liga.id)
          setLigas((prev) =>
            prev.map((l) => (l.id === liga.id ? { ...l, vagas: Math.max(0, l.vagas - 1) } : l))
          )
        }
      }
    }
  }

  const input =
    'w-full rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40 focus:ring-emerald-400/60'
  const label = 'text-xs font-black uppercase tracking-widest text-white/50'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(234,179,8,0.18),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.14),transparent_40%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center gap-4">
          <img
            src="/escudo-proliga-fc.png"
            alt="ProLiga FC"
            className="h-16 w-16 rounded-3xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.35)] ring-2 ring-yellow-300/40"
          />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-yellow-300">
              Área do administrador
            </p>
            <h1 className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-4xl font-black text-transparent sm:text-5xl">
              Minhas ligas
            </h1>
          </div>
          <div className="ml-auto flex gap-2">
            <Link href="/inicio" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">
              ← Início
            </Link>
            <Link href="/vitrine" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">
              Vitrine
            </Link>
          </div>
        </header>

        {!usuario ? (
          <div className="mt-10 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
            <div className="text-5xl">👑</div>
            <h2 className="mt-3 text-2xl font-black">Entre pra comandar suas ligas</h2>
            <p className="mx-auto mt-2 max-w-md text-sm font-bold text-white/60">
              Administrador cria liga na base EA FC ou eFootball, escolhe a região e aprova quem entra.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black hover:brightness-110"
            >
              Entrar →
            </Link>
          </div>
        ) : (
          <>
            {mensagem && (
              <div className="mt-6 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                {mensagem}
              </div>
            )}

            <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ligas.map((liga) => (
                <article key={liga.id} className="rounded-3xl bg-white/5 p-5 ring-1 ring-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-black leading-tight">{liga.nome}</h3>
                    <span className="shrink-0 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-black text-emerald-300 ring-1 ring-emerald-400/40">
                      {nomeBase(liga.base)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-white/60">
                    📍 {liga.regiao} · {liga.vagas} vaga(s) ·{' '}
                    {Number(liga.preco) > 0
                      ? Number(liga.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                      : 'Grátis'}
                  </p>
                  {liga.descricao && <p className="mt-2 line-clamp-2 text-sm text-white/55">{liga.descricao}</p>}
                  <p className="mt-3 text-xs font-black text-yellow-300/90">
                    {liga.nome === 'ProLiga FC' && liga.dono_usuario === 'adm'
                      ? 'Liga ativa no painel atual.'
                      : 'Em preparação — motor isolado na próxima fase.'}
                  </p>
                </article>
              ))}
              {ligas.length === 0 && (
                <div className="rounded-3xl bg-white/5 px-6 py-10 text-center ring-1 ring-white/10 sm:col-span-2 lg:col-span-3">
                  <p className="font-black">Você ainda não tem liga na plataforma.</p>
                  <p className="text-sm text-white/60">Crie a primeira no formulário abaixo.</p>
                </div>
              )}
            </section>

            <section className="mt-10 grid gap-6 lg:grid-cols-2">
              <div className="rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
                <h2 className="text-xl font-black">Criar nova liga</h2>
                <div className="mt-4 grid gap-3">
                  <div>
                    <label className={label}>Nome da liga</label>
                    <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Master Liga Zona Leste" className={input} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={label}>Base</label>
                      <select value={base} onChange={(e) => setBase(e.target.value)} className={input}>
                        {BASES.map((b) => (
                          <option key={b.id} value={b.id} className="bg-[#07111f]">{b.nome}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={label}>Região</label>
                      <select value={regiao} onChange={(e) => setRegiao(e.target.value)} className={input}>
                        {REGIOES.map((r) => (
                          <option key={r} value={r} className="bg-[#07111f]">{r}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={label}>Vagas</label>
                      <input type="number" min={0} max={64} value={vagas} onChange={(e) => setVagas(Number(e.target.value))} className={input} />
                    </div>
                    <div>
                      <label className={label}>Preço (R$)</label>
                      <input type="number" min={0} step="0.01" value={preco} onChange={(e) => setPreco(Number(e.target.value))} className={input} />
                    </div>
                  </div>
                  <div>
                    <label className={label}>Descrição</label>
                    <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} placeholder="Regras resumidas, dias de jogo, nível da resenha…" className={input} />
                  </div>
                  <div>
                    <label className={label}>WhatsApp (opcional)</label>
                    <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Só se quiser contato direto" className={input} />
                  </div>
                  <button
                    type="button"
                    disabled={criando}
                    onClick={criarLiga}
                    className="rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-60"
                  >
                    {criando ? 'Criando…' : 'Criar liga e publicar na vitrine'}
                  </button>
                  <p className="text-xs font-bold text-white/45">
                    Nesta fase a liga entra na vitrine e recebe solicitações. O motor de jogo isolado
                    de cada liga é a próxima fase.
                  </p>
                </div>
              </div>

              <div className="rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
                <h2 className="text-xl font-black">Solicitações recebidas</h2>
                <div className="mt-4 grid gap-3">
                  {solicitacoes.length === 0 && (
                    <p className="text-sm font-bold text-white/55">
                      Nenhuma solicitação ainda. Quando um jogador pedir acesso na vitrine, aparece aqui.
                    </p>
                  )}
                  {solicitacoes.map((sol) => (
                    <div key={sol.id} className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{sol.nome}</strong>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${
                            sol.status === 'aceita'
                              ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
                              : sol.status === 'recusada'
                                ? 'bg-red-400/15 text-red-300 ring-red-400/40'
                                : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'
                          }`}
                        >
                          {sol.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-white/55">
                        {sol.liga_nome || 'Liga'}
                        {sol.contato ? ` · ${sol.contato}` : ''}
                        {sol.created_at ? ` · ${new Date(sol.created_at).toLocaleDateString('pt-BR')}` : ''}
                      </p>
                      {sol.status === 'pendente' && (
                        <div className="mt-3 flex gap-2">
                          <button type="button" onClick={() => decidir(sol, 'aceita')} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">
                            Aceitar
                          </button>
                          <button type="button" onClick={() => decidir(sol, 'recusada')} className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">
                            Recusar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {isAdmin && (
                  <p className="mt-4 text-xs font-bold text-white/45">
                    Você é administrador da plataforma. Painel do jogo atual continua no menu do clube.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
