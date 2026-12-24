'use client'

// Administração de Saldos — mesmo padrão premium da Administração Geral.
// Ajuste de saldo com motivo, registrado no extrato e no BID.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'
import toast from 'react-hot-toast'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  RefreshCw,
  Save,
  Search,
  Undo2,
  Wallet,
} from 'lucide-react'
import { registrarMovimentacao } from '@/utils/registrarMovimentacao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

interface Time {
  id: string
  nome: string
  saldo: number
  divisao?: number | null
  logo_url?: string | null
  tecnico?: string | null
}

type SortKey = 'nome' | 'saldo' | 'divisao'
type SortDir = 'asc' | 'desc'

const inputCls =
  'w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-emerald-400/60'
const botaoNeutro =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-bold text-white transition active:scale-[0.98] hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-50'

export default function AdminTimesPage() {
  const [times, setTimes] = useState<Time[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [saldosEditados, setSaldosEditados] = useState<Record<string, number>>({})
  const [motivos, setMotivos] = useState<Record<string, string>>({})
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({})
  const [savingAll, setSavingAll] = useState(false)
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('nome')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)

  useEffect(() => {
    buscarTimes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function buscarTimes() {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('times')
        .select('id, nome, saldo, divisao, logo_url, tecnico')
        .order('nome', { ascending: true })
      if (error) {
        toast.error('Erro ao buscar times')
        setTimes([])
      } else {
        setTimes(data || [])
      }
    } finally {
      setLoading(false)
    }
  }

  async function refresh() {
    setRefreshing(true)
    await buscarTimes()
    setRefreshing(false)
    toast.success('Lista atualizada')
  }

  function formatar(valor: number) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }).format(Number.isFinite(valor) ? valor : 0)
  }

  function handleSaldoChange(id: string, valorStr: string) {
    const parsed = Number(valorStr.replace(/\s+/g, ''))
    if (!Number.isFinite(parsed)) return
    setSaldosEditados((prev) => ({ ...prev, [id]: parsed }))
  }

  const alteradosCount = useMemo(
    () =>
      times.reduce((acc, t) => {
        const novo = saldosEditados[t.id]
        return acc + (novo !== undefined && novo !== t.saldo ? 1 : 0)
      }, 0),
    [times, saldosEditados]
  )

  const deltaTotal = useMemo(
    () =>
      times.reduce((acc, t) => {
        const novo = saldosEditados[t.id]
        return novo !== undefined && novo !== t.saldo ? acc + (novo - t.saldo) : acc
      }, 0),
    [times, saldosEditados]
  )

  function aplicarAjusteRapido(id: string, delta: number) {
    const base = saldosEditados[id] ?? times.find((t) => t.id === id)?.saldo ?? 0
    setSaldosEditados((prev) => ({ ...prev, [id]: Math.max(0, base + delta) }))
  }

  function limparEdicao(id: string) {
    setSaldosEditados((prev) => {
      const clone = { ...prev }
      delete clone[id]
      return clone
    })
  }

  async function registrarAjuste(time: Time, novoSaldo: number, lote = false) {
    const delta = novoSaldo - time.saldo
    const motivo = (motivos[time.id] || '').trim()
    const descricao = `Ajuste de saldo do ADM: ${formatar(time.saldo)} → ${formatar(novoSaldo)}${motivo ? ` · Motivo: ${motivo}` : ''}`
    await registrarMovimentacao({
      id_time: time.id,
      tipo: delta >= 0 ? 'entrada' : 'saida',
      descricao,
      valor: Math.abs(delta),
      origem: 'admin_saldo',
      saldo_antes: time.saldo,
      saldo_depois: novoSaldo,
    })
    await supabase.from('bid').insert({
      tipo_evento: lote ? 'Atualização de Saldo (lote)' : 'Atualização de Saldo',
      descricao,
      id_time1: time.id,
      valor: novoSaldo,
      data_evento: new Date().toISOString(),
    })
  }

  async function atualizarSaldo(time: Time, novoSaldo: number) {
    if (!Number.isFinite(novoSaldo)) {
      toast.error('Saldo inválido')
      return
    }
    if (time.saldo === novoSaldo) return
    const motivo = (motivos[time.id] || '').trim()
    if (
      !confirm(
        `Atualizar o saldo do ${time.nome} para ${formatar(novoSaldo)}?${motivo ? `\nMotivo: ${motivo}` : ''}`
      )
    )
      return
    setSavingMap((m) => ({ ...m, [time.id]: true }))
    try {
      const { error } = await supabase
        .from('times')
        .update({ saldo: novoSaldo })
        .eq('id', time.id)
      if (error) {
        toast.error('Erro ao atualizar saldo')
        return
      }
      await registrarAjuste(time, novoSaldo)
      toast.success('Saldo atualizado e registrado no extrato/BID!')
      setTimes((prev) =>
        prev.map((t) => (t.id === time.id ? { ...t, saldo: novoSaldo } : t))
      )
      limparEdicao(time.id)
    } finally {
      setSavingMap((m) => ({ ...m, [time.id]: false }))
    }
  }

  async function salvarTodos() {
    if (!alteradosCount) {
      toast('Nenhuma alteração para salvar', { icon: 'ℹ️' })
      return
    }
    if (
      !confirm(
        `Salvar ${alteradosCount} ${alteradosCount === 1 ? 'alteração' : 'alterações'} de saldo?`
      )
    )
      return
    setSavingAll(true)
    let ok = 0
    let fail = 0
    for (const t of times) {
      const novo = saldosEditados[t.id]
      if (novo === undefined || novo === t.saldo) continue
      try {
        const { error } = await supabase.from('times').update({ saldo: novo }).eq('id', t.id)
        if (error) {
          fail++
          continue
        }
        await registrarAjuste(t, novo, true)
        ok++
        setTimes((prev) => prev.map((x) => (x.id === t.id ? { ...x, saldo: novo } : x)))
        setSaldosEditados((prev) => {
          const c = { ...prev }
          delete c[t.id]
          return c
        })
      } catch {
        fail++
      }
    }
    setSavingAll(false)
    if (ok && !fail) toast.success(`Tudo certo! ${ok} saldos atualizados.`)
    else if (ok && fail) toast(`Parcial: ${ok} ok • ${fail} falhas.`, { icon: '⚠️' })
    else toast.error('Não foi possível salvar as alterações.')
  }

  function exportarCSV() {
    const linhas = [
      ['id', 'nome', 'tecnico', 'divisao', 'saldo'],
      ...times.map((t) => [
        t.id,
        t.nome,
        t.tecnico ?? '',
        String(t.divisao ?? ''),
        String(t.saldo),
      ]),
    ]
    const csv = linhas
      .map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'times_saldos.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const filtrados = useMemo(() => {
    const q = query
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
    return times.filter((t) => {
      if (!q) return true
      const alvo = `${t.nome} ${t.tecnico ?? ''} ${t.divisao ?? ''}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
      return alvo.includes(q)
    })
  }, [times, query])

  const ordenados = useMemo(() => {
    const arr = [...filtrados]
    arr.sort((a, b) => {
      let va: any
      let vb: any
      if (sortKey === 'nome') {
        va = a.nome.toLowerCase()
        vb = b.nome.toLowerCase()
      } else if (sortKey === 'saldo') {
        va = a.saldo
        vb = b.saldo
      } else {
        va = a.divisao ?? 999
        vb = b.divisao ?? 999
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return arr
  }, [filtrados, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(ordenados.length / pageSize))
  const pageClamped = Math.min(page, totalPages)
  const start = (pageClamped - 1) * pageSize
  const pageItems = ordenados.slice(start, start + pageSize)

  useEffect(() => {
    setPage(1)
  }, [query, sortKey, sortDir, pageSize])

  const caixaTotal = times.reduce((acc, t) => acc + (t.saldo || 0), 0)

  const paginacao = (
    <div className="flex items-center justify-center gap-3">
      <button
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        disabled={pageClamped <= 1}
        className={botaoNeutro}
        aria-label="Página anterior"
      >
        <ChevronLeft size={18} /> Anterior
      </button>
      <span className="text-sm text-white/60">
        Página <b className="text-white">{pageClamped}</b> de{' '}
        <b className="text-white">{totalPages}</b>
      </span>
      <button
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        disabled={pageClamped >= totalPages}
        className={botaoNeutro}
        aria-label="Próxima página"
      >
        Próxima <ChevronRight size={18} />
      </button>
    </div>
  )

  return (
    <main className="min-h-screen bg-[#060d1a] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(16,185,129,0.18),transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-7xl px-3 pb-14 pt-6 sm:px-5 sm:pt-8">
        <Link
          href="/admin"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-white/55 transition hover:text-white"
        >
          <ArrowLeft size={16} /> Administração Geral
        </Link>

        {/* Hero */}
        <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-emerald-500/[0.14] via-white/[0.05] to-amber-400/[0.08] p-5 shadow-2xl backdrop-blur-md sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300" />
          <p className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">
            ProLiga FC · Administração
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">
            <Wallet className="shrink-0 text-emerald-300" size={34} />
            Saldos <span className="text-emerald-300">dos Clubes</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/60">
            Ajuste o caixa de cada clube com motivo — tudo registrado no extrato e no BID.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white/45">Clubes</p>
              <p className="mt-1 text-xl font-black tabular-nums sm:text-2xl">{times.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white/45">Caixa total</p>
              <p className="mt-1 truncate text-xl font-black tabular-nums text-emerald-300 sm:text-2xl">
                {formatar(caixaTotal)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white/45">Alterados</p>
              <p
                className={`mt-1 text-xl font-black tabular-nums sm:text-2xl ${
                  alteradosCount ? 'text-amber-300' : ''
                }`}
              >
                {alteradosCount}
                {alteradosCount ? (
                  <span
                    className={`ml-2 text-sm ${deltaTotal >= 0 ? 'text-emerald-300' : 'text-red-300'}`}
                  >
                    {deltaTotal >= 0 ? '+' : ''}
                    {formatar(deltaTotal)}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={salvarTodos}
              disabled={!alteradosCount || savingAll}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-lime-300 px-5 py-3 text-sm font-black text-black shadow-lg shadow-emerald-500/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
            >
              <Save size={17} />
              {savingAll ? 'Salvando…' : `Salvar todos${alteradosCount ? ` (${alteradosCount})` : ''}`}
            </button>
            <button onClick={refresh} className={botaoNeutro}>
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} /> Atualizar
            </button>
            <button onClick={exportarCSV} className={botaoNeutro}>
              <Download size={16} /> Exportar CSV
            </button>
          </div>
        </header>

        {/* Ferramentas */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-white/[0.055] p-4 shadow-xl backdrop-blur-md md:grid-cols-3">
          <div className="relative">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar clube ou técnico…"
              className={`${inputCls} pl-11`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className={inputCls}
              aria-label="Ordenar por"
            >
              <option value="nome">Ordenar por Nome</option>
              <option value="saldo">Ordenar por Saldo</option>
              <option value="divisao">Ordenar por Divisão</option>
            </select>
            <select
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value as SortDir)}
              className={inputCls}
              aria-label="Direção da ordenação"
            >
              <option value="asc">Crescente</option>
              <option value="desc">Decrescente</option>
            </select>
          </div>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className={inputCls}
            aria-label="Clubes por página"
          >
            {[6, 12, 24, 48].map((n) => (
              <option key={n} value={n}>
                {n} por página
              </option>
            ))}
          </select>
        </div>

        {/* Clubes */}
        {loading ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-3xl border border-white/10 bg-white/[0.05]"
              />
            ))}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.055] p-10 text-center shadow-xl backdrop-blur-md">
            <Coins size={36} className="mx-auto text-white/30" />
            <p className="mt-3 font-black">Nenhum clube encontrado</p>
            <p className="mt-1 text-sm text-white/50">
              {query ? `Nada para “${query}” — tenta outro nome.` : 'A liga ainda não tem clubes.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pageItems.map((time) => {
              const novoSaldo = saldosEditados[time.id] ?? time.saldo
              const alterado = novoSaldo !== time.saldo
              const saving = !!savingMap[time.id]
              const delta = novoSaldo - time.saldo
              return (
                <article
                  key={time.id}
                  className={`relative overflow-hidden rounded-3xl border p-4 shadow-xl backdrop-blur-md transition sm:p-5 ${
                    alterado
                      ? 'border-amber-300/40 bg-amber-400/[0.07]'
                      : 'border-white/10 bg-white/[0.055]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {time.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={time.logo_url}
                        alt={time.nome}
                        className="h-14 w-14 shrink-0 rounded-2xl object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.5)]"
                      />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/[0.07] text-sm font-black text-white/50 ring-1 ring-white/10">
                        {time.nome.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-lg font-black uppercase italic leading-tight">
                        {time.nome}
                      </h2>
                      <p className="truncate text-[13px] text-white/55">
                        👤 {time.tecnico || 'Sem técnico'}
                        {time.divisao ? ` · Divisão ${time.divisao}` : ''}
                      </p>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm">
                        <Coins size={15} className="text-amber-300" />
                        <span className="text-white/50">Saldo atual</span>
                        <strong className="tabular-nums text-amber-300">
                          {formatar(time.saldo)}
                        </strong>
                      </p>
                    </div>
                    {alterado ? (
                      <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-black text-amber-300 ring-1 ring-amber-300/30">
                        Editado
                      </span>
                    ) : null}
                  </div>

                  <label className="mt-4 block text-[11px] font-black uppercase tracking-[0.16em] text-white/45">
                    Novo saldo
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="number"
                      className={`${inputCls} tabular-nums`}
                      value={String(novoSaldo)}
                      onChange={(e) => handleSaldoChange(time.id, e.target.value)}
                      step={1_000_000}
                      min={0}
                      aria-label={`Novo saldo do ${time.nome}`}
                    />
                    <button
                      type="button"
                      onClick={() => aplicarAjusteRapido(time.id, 10_000_000)}
                      className={`${botaoNeutro} px-3`}
                      title="+ R$ 10 mi"
                    >
                      +10M
                    </button>
                    <button
                      type="button"
                      onClick={() => aplicarAjusteRapido(time.id, -10_000_000)}
                      className={`${botaoNeutro} px-3`}
                      title="− R$ 10 mi"
                    >
                      −10M
                    </button>
                    <button
                      type="button"
                      onClick={() => limparEdicao(time.id)}
                      disabled={saldosEditados[time.id] === undefined}
                      className={`${botaoNeutro} px-3`}
                      title="Reverter edição deste clube"
                      aria-label="Reverter edição"
                    >
                      <Undo2 size={16} />
                    </button>
                  </div>

                  <input
                    value={motivos[time.id] || ''}
                    onChange={(e) =>
                      setMotivos((prev) => ({ ...prev, [time.id]: e.target.value }))
                    }
                    placeholder="Motivo do ajuste (vai pro extrato/BID)…"
                    className={`${inputCls} mt-2`}
                    aria-label={`Motivo do ajuste do ${time.nome}`}
                  />

                  <p className="mt-2.5 min-h-[20px] text-[13px] text-white/55">
                    {alterado ? (
                      <>
                        <b className={delta >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {delta >= 0 ? '+' : ''}
                          {formatar(delta)}
                        </b>{' '}
                        → ficará{' '}
                        <b className="tabular-nums text-white">{formatar(novoSaldo)}</b>
                      </>
                    ) : (
                      'Nenhuma alteração'
                    )}
                  </p>

                  <button
                    disabled={!alterado || saving}
                    onClick={() => atualizarSaldo(time, novoSaldo)}
                    className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-lime-300 px-4 py-3 text-sm font-black text-black shadow-lg shadow-emerald-500/20 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                  >
                    <Save size={17} />
                    {saving ? 'Salvando…' : `Atualizar para ${formatar(novoSaldo)}`}
                  </button>
                </article>
              )
            })}
          </div>
        )}

        {!loading && pageItems.length > 0 ? <div className="mt-6">{paginacao}</div> : null}
      </div>
    </main>
  )
}
