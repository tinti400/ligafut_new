'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import CardJogador from '@/components/CardJogador'
import toast from 'react-hot-toast'
import {
  Database, Search, RefreshCw, ShoppingCart, Gavel, Undo2,
  ChevronLeft, ChevronRight, Eraser, ShieldCheck,
} from 'lucide-react'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Estado = 'base' | 'mercado' | 'leilao'
type Jogador = {
  id: string; nome: string; posicao: string | null; overall: number
  valor: number | null; salario: number | null; time_origem: string | null
  nacionalidade: string | null; foto: string | null; imagem_url: string | null
  estado: Estado
  pac: number | null; sho: number | null; pas: number | null
  dri: number | null; def: number | null; phy: number | null
}

const POR_PAGINA = 40
const POSICOES = ['GOL','LD','LE','ZAG','VOL','MC','MEI','MD','ME','PD','PE','ATA']

function semAcento(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

const ROTULO: Record<Estado, string> = {
  base: 'Na base', mercado: 'No mercado', leilao: 'No leilão',
}
const COR: Record<Estado, string> = {
  base: 'bg-zinc-500/20 text-zinc-200 ring-zinc-400/40',
  mercado: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40',
  leilao: 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40',
}

export default function BaseJogadoresPage() {
  const ligaId = getLigaAtivaId()
  const [jogadores, setJogadores] = useState<Jogador[]>([])
  const [total, setTotal] = useState(0)
  const [contagens, setContagens] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [agindo, setAgindo] = useState(false)
  const [busca, setBusca] = useState('')
  const [clube, setClube] = useState('')
  const [posicao, setPosicao] = useState('')
  const [overallMin, setOverallMin] = useState('')
  const [overallMax, setOverallMax] = useState('')
  const [estado, setEstado] = useState<'' | Estado>('')
  const [pagina, setPagina] = useState(1)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [duracao, setDuracao] = useState('90')

  // Busca/paginação no servidor: a base inteira (13 mil+) sem limite de 1.000.
  // Quem está em elenco (draftado) nunca aparece aqui.
  const carregar = useCallback(async () => {
    if (!ligaId) { setLoading(false); return }
    setLoading(true)
    let q = supabase
      .from('jogadores_base_estado')
      .select('id,nome,posicao,overall,valor,salario,time_origem,nacionalidade,foto,imagem_url,estado,pac,sho,pas,dri,def,phy', { count: 'exact' })
      .eq('liga_id', ligaId)
      .neq('estado', 'elenco')
    if (estado) q = q.eq('estado', estado)
    if (posicao) q = q.eq('posicao', posicao)
    if (overallMin) q = q.gte('overall', Number(overallMin))
    if (overallMax) q = q.lte('overall', Number(overallMax))
    const termo = semAcento(busca)
    if (termo) q = q.ilike('nome_norm', `%${termo}%`)
    const clubeNorm = semAcento(clube)
    if (clubeNorm) q = q.ilike('clube_norm', `%${clubeNorm}%`)
    const inicio = (pagina - 1) * POR_PAGINA
    const { data, count, error } = await q
      .order('overall', { ascending: false })
      .order('nome', { ascending: true })
      .range(inicio, inicio + POR_PAGINA - 1)
    if (error) {
      toast.error(error.message || 'Erro ao carregar a base.')
    } else {
      setJogadores((data || []) as Jogador[])
      setTotal(count || 0)
    }
    setLoading(false)
  }, [ligaId, estado, posicao, overallMin, overallMax, busca, clube, pagina])

  const carregarContagens = useCallback(async () => {
    if (!ligaId) return
    const { data } = await supabase.rpc('adm_contagens_base', { p_liga: ligaId })
    if (data) setContagens(data as Record<string, number>)
  }, [ligaId])

  useEffect(() => { carregar() }, [carregar])
  useEffect(() => { carregarContagens() }, [carregarContagens])
  useEffect(() => { setPagina(1) }, [busca, clube, posicao, overallMin, overallMax, estado])

  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA))

  async function mover(ids: string[], destino: Estado) {
    if (!ligaId || ids.length === 0) return
    if (destino === 'leilao' &&
      !window.confirm(`Enviar ${ids.length} jogador(es) para o leilão por ${duracao}s?`)) return
    setAgindo(true)
    const { data, error } = await supabase.rpc('adm_mover_jogadores_base', {
      p_liga: ligaId, p_ids: ids, p_destino: destino,
      p_duracao: Math.max(10, Number(duracao) || 90),
    })
    setAgindo(false)
    if (error) { toast.error(error.message); return }
    const r = data as { movidos: number; bloqueados_elenco: number }
    toast.success(
      destino === 'base'
        ? `${r.movidos} jogador(es) retirado(s), de volta à base.`
        : `${r.movidos} jogador(es) enviado(s) para ${destino === 'mercado' ? 'o mercado' : 'o leilão'}.`
    )
    if (r.bloqueados_elenco > 0)
      toast.error(`${r.bloqueados_elenco} bloqueado(s): já está em elenco.`)
    setSelecionados([])
    await Promise.all([carregar(), carregarContagens()])
  }

  async function limparMercado() {
    if (!ligaId) return
    if (!window.confirm(
      'Tirar TODOS os jogadores do mercado? Eles voltam pra base e você libera quem quiser. Elencos não são mexidos.'
    )) return
    setAgindo(true)
    const { data, error } = await supabase.rpc('adm_limpar_mercado', { p_liga: ligaId })
    setAgindo(false)
    if (error) { toast.error(error.message); return }
    toast.success(`Mercado esvaziado: ${(data as any)?.removidos ?? 0} jogador(es) de volta à base.`)
    setSelecionados([])
    await Promise.all([carregar(), carregarContagens()])
  }

  const toggle = (id: string) =>
    setSelecionados((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const abas = useMemo(() => ([
    { id: '' as const, rotulo: 'Todos livres', n: (contagens.base || 0) + (contagens.mercado || 0) + (contagens.leilao || 0) },
    { id: 'base' as const, rotulo: 'Na base', n: contagens.base || 0 },
    { id: 'mercado' as const, rotulo: 'No mercado', n: contagens.mercado || 0 },
    { id: 'leilao' as const, rotulo: 'No leilão', n: contagens.leilao || 0 },
  ]), [contagens])

  const inputCls = 'h-11 rounded-xl bg-black/60 border border-white/10 px-3 text-sm outline-none focus:border-emerald-400/60 w-full'

  return (
    <main className="min-h-screen text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-5">
        <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-950/50 via-zinc-950 to-black p-5 md:p-6 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-400 mb-1">
                <Database size={20} />
                <span className="text-xs font-black uppercase tracking-[0.25em]">Administração</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-black">Jogadores Base</h1>
              <p className="text-zinc-400 mt-2 max-w-2xl text-sm">
                Toda a base da liga. Você decide quem vai pro <b className="text-emerald-300">mercado</b> ou
                pro <b className="text-yellow-300">leilão</b>. Quem está em elenco não aparece aqui —
                jogador nunca se repete.
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { carregar(); carregarContagens() }}
                className="h-11 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 flex items-center gap-2 text-sm font-bold">
                <RefreshCw size={16} /> Atualizar
              </button>
              <button onClick={limparMercado} disabled={agindo}
                className="h-11 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 ring-1 ring-red-400/40 disabled:opacity-50 flex items-center gap-2 text-sm font-black">
                <Eraser size={16} /> Esvaziar mercado
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            {abas.map((a) => (
              <button key={a.id || 'todos'} onClick={() => setEstado(a.id)}
                className={`h-10 px-4 rounded-full text-sm font-black ring-1 transition ${
                  estado === a.id
                    ? 'bg-emerald-400 text-black ring-emerald-300'
                    : 'bg-white/5 text-zinc-300 ring-white/15 hover:bg-white/10'}`}>
                {a.rotulo} <span className="opacity-70">{a.n.toLocaleString('pt-BR')}</span>
              </button>
            ))}
            <span className="ml-auto hidden md:flex items-center gap-1.5 text-xs text-zinc-500">
              <ShieldCheck size={14} className="text-emerald-400" />
              {(contagens.elenco || 0).toLocaleString('pt-BR')} em elenco (ocultos)
            </span>
          </div>
        </section>

        <section className="rounded-3xl bg-zinc-950/80 border border-white/10 p-4 space-y-3 backdrop-blur">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <div className="relative col-span-2">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar jogador (sem acento ok)" className={`${inputCls} pl-9`} />
            </div>
            <input value={clube} onChange={(e) => setClube(e.target.value)}
              placeholder="Clube real" className={inputCls} />
            <select value={posicao} onChange={(e) => setPosicao(e.target.value)} className={inputCls}>
              <option value="">Posição</option>
              {POSICOES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <input type="number" value={overallMin} onChange={(e) => setOverallMin(e.target.value)}
              placeholder="Overall mín." className={inputCls} />
            <input type="number" value={overallMax} onChange={(e) => setOverallMax(e.target.value)}
              placeholder="Overall máx." className={inputCls} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setSelecionados((p) => Array.from(new Set([...p, ...jogadores.map((j) => j.id)])))}
              className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-bold">
              Selecionar página
            </button>
            <span className="text-sm text-zinc-400">{selecionados.length} selecionado(s)</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button disabled={agindo || selecionados.length === 0} onClick={() => mover(selecionados, 'mercado')}
                className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-black text-sm flex items-center gap-2">
                <ShoppingCart size={16} /> Mercado
              </button>
              <div className="flex items-center gap-1 h-10 px-2 rounded-xl bg-black/60 border border-yellow-400/30">
                <input type="number" min="10" value={duracao} onChange={(e) => setDuracao(e.target.value)}
                  className="w-14 bg-transparent outline-none text-yellow-300 font-black text-sm text-center" />
                <span className="text-xs text-zinc-500">seg</span>
              </div>
              <button disabled={agindo || selecionados.length === 0} onClick={() => mover(selecionados, 'leilao')}
                className="h-10 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black disabled:opacity-40 font-black text-sm flex items-center gap-2">
                <Gavel size={16} /> Leilão
              </button>
              <button disabled={agindo || selecionados.length === 0} onClick={() => mover(selecionados, 'base')}
                className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 font-black text-sm flex items-center gap-2">
                <Undo2 size={16} /> Retirar
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-zinc-950/80 border border-white/10 p-4 backdrop-blur">
          {!ligaId ? (
            <p className="p-8 text-center text-zinc-400">Selecione uma liga em Minhas Ligas primeiro.</p>
          ) : loading ? (
            <p className="p-8 text-center text-zinc-400">Carregando a base…</p>
          ) : jogadores.length === 0 ? (
            <p className="p-8 text-center text-zinc-400">Nenhum jogador livre com esses filtros.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {jogadores.map((j) => {
                  const sel = selecionados.includes(j.id)
                  return (
                    <div key={j.id} className={`relative rounded-2xl transition ${sel ? 'ring-2 ring-emerald-400 scale-[1.01]' : ''}`}>
                      <span className={`absolute left-2 top-2 z-10 rounded-full px-2 py-0.5 text-[10px] font-black ring-1 ${COR[j.estado]}`}>
                        {ROTULO[j.estado]}
                      </span>
                      <input type="checkbox" checked={sel} onChange={() => toggle(j.id)}
                        className="absolute right-2 top-2 z-10 w-5 h-5 accent-emerald-500 cursor-pointer" />
                      <div onClick={() => toggle(j.id)} className="cursor-pointer">
                        <CardJogador jogador={{ ...j, posicao: j.posicao || '' }} compacta />
                      </div>
                      <div className="grid grid-cols-3 gap-1 mt-1">
                        <button disabled={agindo || j.estado === 'mercado'} onClick={() => mover([j.id], 'mercado')}
                          className="h-8 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-30 text-[11px] font-black">
                          Mercado
                        </button>
                        <button disabled={agindo || j.estado === 'leilao'} onClick={() => mover([j.id], 'leilao')}
                          className="h-8 rounded-lg bg-yellow-400/90 hover:bg-yellow-300 text-black disabled:opacity-30 text-[11px] font-black">
                          Leilão
                        </button>
                        <button disabled={agindo || j.estado === 'base'} onClick={() => mover([j.id], 'base')}
                          className="h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-[11px] font-black">
                          Retirar
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center justify-between gap-3 mt-5">
                <button disabled={pagina <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  className="h-11 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 disabled:opacity-40 flex items-center gap-1 text-sm font-bold">
                  <ChevronLeft size={16} /> Anterior
                </button>
                <span className="text-sm text-zinc-400 text-center">
                  Página <b className="text-white">{pagina}</b> de <b className="text-white">{totalPaginas.toLocaleString('pt-BR')}</b>
                  {' · '}{total.toLocaleString('pt-BR')} jogador(es)
                </span>
                <button disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                  className="h-11 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 disabled:opacity-40 flex items-center gap-1 text-sm font-bold">
                  Próxima <ChevronRight size={16} />
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
