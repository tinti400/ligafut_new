'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Coins, Download, LayoutDashboard, RefreshCw, Search, Users } from 'lucide-react'
import { createClient } from '@/lib/supabaseLiga'

/** ================== Supabase ================== */
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)

/** ================== Tipos ================== */
type Ordenacao = 'nome' | 'saldo' | 'salario_total'

interface TimeRowDB {
  id: string
  nome: string
  logo_url: string | null
  saldo: number
  tecnico?: string | null
  moral_torcida?: number | null
  moral_diretoria?: number | null
}

interface ElencoRowDB {
  id_time: string
  overall: number | null
  salario: number | null
  nacionalidade: string | null
}

interface MovRowDB {
  id_time: string
  valor: number
  tipo: 'compra' | 'venda' | string
}

interface BidRowDB {
  valor: number
  tipo_evento: string
  data_evento: string
  id_time1: string | null
  id_time2: string | null
}

interface WeeklyFlows {
  entradas_premiacao: number
  entradas_gols: number
  entradas_vendas: number
  entradas_outras: number
  entradas_total: number
  saidas_total: number
}

interface TimeInfo {
  id: string
  nome: string
  logo_url: string
  saldo: number
  gasto: number
  recebido: number
  media_overall: number
  qtd_jogadores: number
  salario_total: number
  saldo_anterior: number
  nacionalidades: Record<string, number>
  weekly: WeeklyFlows
  tecnico: string
  moral_torcida: number
  moral_diretoria: number
  propostas_recebidas: number
  propostas_enviadas: number
}

/** ================== Flags ================== */
const bandeiras: Record<string, string> = {
  Brasil: 'br', Argentina: 'ar', Portugal: 'pt', Espanha: 'es', França: 'fr',
  Inglaterra: 'gb', Alemanha: 'de', Itália: 'it', Holanda: 'nl', Bélgica: 'be',
  Uruguai: 'uy', Chile: 'cl', Colômbia: 'co', México: 'mx', Estados_Unidos: 'us',
  Canadá: 'ca', Paraguai: 'py', Peru: 'pe', Equador: 'ec', Bolívia: 'bo',
  Venezuela: 've', Congo: 'cg', Guiana: 'gy', Suriname: 'sr', Honduras: 'hn',
  Nicarágua: 'ni', Guatemala: 'gt', Costa_Rica: 'cr', Panamá: 'pa', Jamaica: 'jm',
  Camarões: 'cm', Senegal: 'sn', Marrocos: 'ma', Egito: 'eg', Argélia: 'dz',
  Croácia: 'hr', Sérvia: 'rs', Suíça: 'ch', Polônia: 'pl', Rússia: 'ru',
  Japão: 'jp', Coreia_do_Sul: 'kr', Austrália: 'au', Outro: 'un'
}

/** ================== Utils ================== */
const brl = (v: number) =>
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

const numberFmt = (v: number) => (v ?? 0).toLocaleString('pt-BR')

const normalizeNacKey = (s: string | null) => (s || 'Outro').replaceAll(' ', '_')

const safeCSV = (value: any) => {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes(';') || str.includes('"') || /\s/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

// janela quinta→quinta (local)
function getThursdayWindow(base = new Date()) {
  const d = new Date(base)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay() // 0 = dom, 4 = qui
  const diffToThu = (day - 4 + 7) % 7 // dias desde a última quinta
  const start = new Date(d)
  start.setDate(d.getDate() - diffToThu) // última quinta 00:00 local
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(start.getDate() + 7) // próxima quinta 00:00 local
  const startISO = start.toISOString()
  const endISO = end.toISOString()
  return { start, end, startISO, endISO }
}

const fmtPeriodo = (start: Date, end: Date) => {
  const f = (dt: Date) =>
    dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
  return `${f(start)} → ${f(new Date(end.getTime() - 1))}`
}

/** ================== Classificação de eventos do BID ================== */
// Ajuste os dicionários abaixo se você tiver mais rótulos.
const INCOME_VENDAS = ['venda','revenda','mais_valia','sell-on']
const INCOME_PREMIACAO = [
  'premiacao','premiação','premio','prêmio','titulo','título','classificacao','classificação',
  'copa','campeonato','fase','oitavas','quartas','semifinal','semi','final'
]
const INCOME_GOLS = [
  'gol','gols','bonus_gol','bônus_gol','bonus_gols','artilharia','gol_marcado'
]
const INCOME_OUTRAS = [
  'receita','renda','bilheteria','patrocinio','patrocínio','tv','cota','participação','participacao',
  'entrada','deposito','depósito'
]

const DEBIT_KEYWORDS_ID1 = ['salario','salário','despesa','juros','multa','saída','saida']
const DEBIT_KEYWORDS_ID2 = ['compra','leilao','leilão','aquisição','contratação']

function includesAny(hay: string, words: string[]) {
  return words.some(w => hay.includes(w))
}

type IncomeCategory = 'vendas' | 'premiacao' | 'gols' | 'outras' | null
function classifyIncome(tipoLower: string): IncomeCategory {
  if (includesAny(tipoLower, INCOME_GOLS)) return 'gols'
  if (includesAny(tipoLower, INCOME_PREMIACAO)) return 'premiacao'
  if (includesAny(tipoLower, INCOME_VENDAS)) return 'vendas'
  if (includesAny(tipoLower, INCOME_OUTRAS)) return 'outras'
  return null
}

/** ================== Componente Principal ================== */
export default function PainelTimesAdmin() {
  const [times, setTimes] = useState<TimeInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const [filtroNome, setFiltroNome] = useState('')
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('nome')
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)

  // paginação
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(12)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // janela atual quinta→quinta (memoriza até recarregar)
  const { start, end, startISO, endISO } = useMemo(() => getThursdayWindow(new Date()), [])

  useEffect(() => {
    carregarDados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!autoRefresh) return
    const id = setInterval(() => carregarDados(false), 15000)
    return () => clearInterval(id)
  }, [autoRefresh])

  async function carregarDados(showSpinner = true) {
    try {
      if (showSpinner) setLoading(true)
      setErro(null)

      // 1) Times
      const { data: timesData, error: eTimes } = await supabase
        .from('times')
        .select('id, nome, saldo, logo_url, tecnico, moral_torcida, moral_diretoria')
        .order('nome', { ascending: true }) as unknown as { data: TimeRowDB[] | null, error: any }

      if (eTimes) throw eTimes
      const timesArr = timesData ?? []
      if (timesArr.length === 0) {
        setTimes([])
        setLoading(false)
        return
      }
      const ids = timesArr.map(t => t.id)

      // 2) Elenco (uma vez, para todos os times)
      const { data: elencoData, error: eElenco } = await supabase
        .from('elenco')
        .select('id_time, overall, salario, nacionalidade')
        .in('id_time', ids) as unknown as { data: ElencoRowDB[] | null, error: any }
      if (eElenco) throw eElenco

      // 3) Movimentações (all-time, agregamos gasto/recebido)
      const { data: movData } = await supabase
        .from('movimentacoes')
        .select('id_time, valor, tipo')
        .in('id_time', ids) as unknown as { data: MovRowDB[] | null }

      // 4) BID da semana (quinta→quinta)
      const { data: bidSemana, error: eBid } = await supabase
        .from('bid')
        .select('valor, tipo_evento, data_evento, id_time1, id_time2')
        .gte('data_evento', startISO)
        .lt('data_evento', endISO) as unknown as { data: BidRowDB[] | null, error: any }
      if (eBid) throw eBid

      // 5) Propostas pendentes (recebidas/enviadas por clube)
      const { data: propostasData } = await supabase
        .from('propostas_app')
        .select('id_time_origem, id_time_alvo')
        .eq('status', 'pendente') as unknown as { data: { id_time_origem: string; id_time_alvo: string }[] | null }
      const propostasByTime: Record<string, { recebidas: number; enviadas: number }> = {}
      for (const pr of (propostasData ?? [])) {
        if (pr.id_time_alvo) (propostasByTime[pr.id_time_alvo] ||= { recebidas: 0, enviadas: 0 }).recebidas++
        if (pr.id_time_origem) (propostasByTime[pr.id_time_origem] ||= { recebidas: 0, enviadas: 0 }).enviadas++
      }

      // === agregações ===

      // Elenco por time
      const elencoByTime: Record<string, ElencoRowDB[]> = {}
      for (const r of (elencoData ?? [])) {
        (elencoByTime[r.id_time] ||= []).push(r)
      }

      // Movimentações por time
      const movByTime: Record<string, { gasto: number, recebido: number }> = {}
      for (const m of (movData ?? [])) {
        const bucket = (movByTime[m.id_time] ||= { gasto: 0, recebido: 0 })
        if (String(m.tipo).toLowerCase() === 'compra') bucket.gasto += (m.valor || 0)
        else if (String(m.tipo).toLowerCase() === 'venda') bucket.recebido += (m.valor || 0)
      }

      // Flows e efeito líquido da semana (quinta→quinta) a partir do BID
      const netSemanaByTime: Record<string, number> = {}
      const flowsByTime: Record<string, WeeklyFlows> = {}
      const ensureFlows = (id: string): WeeklyFlows =>
        (flowsByTime[id] ||= {
          entradas_premiacao: 0,
          entradas_gols: 0,
          entradas_vendas: 0,
          entradas_outras: 0,
          entradas_total: 0,
          saidas_total: 0,
        })

      for (const ev of (bidSemana ?? [])) {
        const tipo = (ev.tipo_evento || '').toLowerCase()
        const valor = ev.valor || 0

        // id_time1: créditos e débitos próprios
        if (ev.id_time1) {
          const f = ensureFlows(ev.id_time1)
          const cat = classifyIncome(tipo)
          if (cat) {
            if (cat === 'premiacao') f.entradas_premiacao += valor
            else if (cat === 'gols') f.entradas_gols += valor
            else if (cat === 'vendas') f.entradas_vendas += valor
            else f.entradas_outras += valor
            f.entradas_total += valor
            netSemanaByTime[ev.id_time1] = (netSemanaByTime[ev.id_time1] || 0) + valor
          }
          if (includesAny(tipo, DEBIT_KEYWORDS_ID1)) {
            f.saidas_total += valor
            netSemanaByTime[ev.id_time1] = (netSemanaByTime[ev.id_time1] || 0) - valor
          }
        }

        // id_time2: débitos como comprador/participante
        if (ev.id_time2) {
          const f2 = ensureFlows(ev.id_time2)
          if (includesAny(tipo, DEBIT_KEYWORDS_ID2)) {
            f2.saidas_total += valor
            netSemanaByTime[ev.id_time2] = (netSemanaByTime[ev.id_time2] || 0) - valor
          }
        }
      }

      // Monta o array final
      const resultados: TimeInfo[] = timesArr.map((t) => {
        const elenco = elencoByTime[t.id] || []
        const qtdJog = elenco.length
        const mediaOverall = qtdJog > 0
          ? Math.round(elenco.reduce((acc, j) => acc + (j.overall || 0), 0) / qtdJog)
          : 0
        const salarioTotal = elenco.reduce((acc, j) => acc + (j.salario || 0), 0)

        const nacionalidades: Record<string, number> = {}
        for (const j of elenco) {
          const nac = normalizeNacKey(j.nacionalidade)
          nacionalidades[nac] = (nacionalidades[nac] || 0) + 1
        }

        const movAgg = movByTime[t.id] || { gasto: 0, recebido: 0 }
        const netSemana = netSemanaByTime[t.id] || 0
        const weekly = flowsByTime[t.id] || {
          entradas_premiacao: 0, entradas_gols: 0, entradas_vendas: 0, entradas_outras: 0, entradas_total: 0, saidas_total: 0
        }

        // Saldo Antes = saldo atual - variação líquida na janela qui→qui
        const saldoAnterior = (t.saldo ?? 0) - netSemana

        return {
          id: t.id,
          nome: t.nome,
          logo_url: t.logo_url || '',
          saldo: t.saldo ?? 0,
          gasto: movAgg.gasto,
          recebido: movAgg.recebido,
          media_overall: mediaOverall,
          qtd_jogadores: qtdJog,
          salario_total: salarioTotal,
          saldo_anterior: saldoAnterior,
          nacionalidades,
          weekly,
          tecnico: t.tecnico || 'Sem técnico',
          moral_torcida: Number(t.moral_torcida ?? 50),
          moral_diretoria: Number(t.moral_diretoria ?? 50),
          propostas_recebidas: propostasByTime[t.id]?.recebidas ?? 0,
          propostas_enviadas: propostasByTime[t.id]?.enviadas ?? 0,
        }
      })

      setTimes(resultados)
    } catch (err: any) {
      console.error(err)
      setErro('Não foi possível carregar os dados.')
    } finally {
      setLoading(false)
    }
  }

  function onChangeFiltro(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setFiltroNome(value)
      setPage(1)
    }, 250)
  }

  function exportarCSV() {
    if (times.length === 0) return

    const header = [
      'ID','Nome','Saldo Antes (qui→qui)','Saldo Atual','Variação (semana)',
      'Entradas Semana (total)','Premiação Semana','Gols Semana','Vendas Semana','Outras Entradas Semana',
      'Gasto (all-time)','Recebido (all-time)','Média OVR','# Jogadores','Salário Total','Top Nacionalidades'
    ]

    const linhas = timesFiltradosOrdenados.map(t => {
      const delta = t.saldo - t.saldo_anterior
      const top = topNacionalidades(t.nacionalidades, 3).map(([n,q]) => `${n}(${q})`).join(' | ')
      const row = [
        t.id,
        t.nome,
        brl(t.saldo_anterior),
        brl(t.saldo),
        brl(delta),
        brl(t.weekly.entradas_total),
        brl(t.weekly.entradas_premiacao),
        brl(t.weekly.entradas_gols),
        brl(t.weekly.entradas_vendas),
        brl(t.weekly.entradas_outras),
        t.gasto ? brl(t.gasto) : brl(0),
        t.recebido ? brl(t.recebido) : brl(0),
        t.media_overall,
        t.qtd_jogadores,
        brl(t.salario_total),
        top
      ]
      return row.map(safeCSV).join(',')
    })

    const csvContent = [header.join(','), ...linhas].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'painel_times.csv'
    link.click()
  }

  const timesFiltradosOrdenados = useMemo(() => {
    const base = times.filter(t => t.nome.toLowerCase().includes(filtroNome.toLowerCase()))
    base.sort((a, b) => {
      if (ordenacao === 'nome') return a.nome.localeCompare(b.nome)
      if (ordenacao === 'saldo') return b.saldo - a.saldo
      if (ordenacao === 'salario_total') return b.salario_total - a.salario_total
      return 0
    })
    return base
  }, [times, filtroNome, ordenacao])

  const totalPages = Math.max(1, Math.ceil(timesFiltradosOrdenados.length / perPage))
  const pageData = useMemo(() => {
    const start = (page - 1) * perPage
    return timesFiltradosOrdenados.slice(start, start + perPage)
  }, [timesFiltradosOrdenados, page, perPage])

  const totais = useMemo(() => {
    const src = timesFiltradosOrdenados
    const soma = (fn: (t: TimeInfo) => number) => src.reduce((acc, t) => acc + fn(t), 0)
    return {
      saldo: soma(t => t.saldo),
      saldo_anterior: soma(t => t.saldo_anterior),
      gasto: soma(t => t.gasto),
      recebido: soma(t => t.recebido),
      salario_total: soma(t => t.salario_total),
      qtd_jogadores: src.reduce((a,t)=>a+t.qtd_jogadores,0),
      entradas_total: soma(t => t.weekly.entradas_total),
      entradas_premiacao: soma(t => t.weekly.entradas_premiacao),
      entradas_gols: soma(t => t.weekly.entradas_gols),
      entradas_vendas: soma(t => t.weekly.entradas_vendas),
      entradas_outras: soma(t => t.weekly.entradas_outras),
    }
  }, [timesFiltradosOrdenados])

  function topNacionalidades(nacs: Record<string, number>, n = 3): [string, number][] {
    return Object.entries(nacs).sort((a,b) => b[1]-a[1]).slice(0, n)
  }

  function Flag({ nac }: { nac: string }) {
    const key = nac.replaceAll('_', ' ')
    const code = bandeiras[nac] || bandeiras[key] || bandeiras['Outro']
    return <img src={`https://flagcdn.com/w20/${code}.png`} alt={key} className="w-5 h-3 rounded-sm" />
  }

  const periodoTexto = useMemo(() => fmtPeriodo(start, end), [start, end])

  const inputCls =
    'w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-emerald-400/60'
  const botaoNeutro =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-bold text-white transition active:scale-[0.98] hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-50'

  function BarraMoral({ rotulo, valor }: { rotulo: string; valor: number }) {
    const v = Math.max(0, Math.min(100, Math.round(valor)))
    return (
      <div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-bold text-white/55">{rotulo}</span>
          <span className="font-black tabular-nums text-white">{v}</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full ${v >= 60 ? 'bg-emerald-400' : v >= 40 ? 'bg-amber-300' : 'bg-red-400'}`}
            style={{ width: `${v}%` }}
          />
        </div>
      </div>
    )
  }

  function LinhaDetalhe({ rotulo, valor, tom }: { rotulo: string; valor: string; tom?: string }) {
    return (
      <div className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
        <span className="text-white/50">{rotulo}</span>
        <b className={`tabular-nums ${tom || 'text-white'}`}>{valor}</b>
      </div>
    )
  }

  const paginacao = (
    <div className="flex items-center justify-center gap-3">
      <button
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        disabled={page <= 1}
        className={botaoNeutro}
        aria-label="Página anterior"
      >
        <ChevronLeft size={18} /> Anterior
      </button>
      <span className="text-sm text-white/60">
        Página <b className="text-white">{page}</b> de <b className="text-white">{totalPages}</b>
      </span>
      <button
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        disabled={page >= totalPages}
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

        <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-emerald-500/[0.14] via-white/[0.05] to-amber-400/[0.08] p-5 shadow-2xl backdrop-blur-md sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300" />
          <p className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">
            ProLiga FC · Administração
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">
            <LayoutDashboard className="shrink-0 text-emerald-300" size={34} />
            Painel <span className="text-emerald-300">de Times</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/60">
            Tudo que cada clube vem movimentando — saldo, elenco, transferências, propostas e
            moral. Resumo limpo, detalhe ao tocar no clube. Janela quinta → quinta ·{' '}
            {periodoTexto}.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { rotulo: 'Clubes', valor: String(timesFiltradosOrdenados.length), tom: 'text-white' },
              { rotulo: 'Caixa total', valor: brl(totais.saldo), tom: 'text-emerald-300' },
              { rotulo: 'Entradas da semana', valor: brl(totais.entradas_total), tom: 'text-emerald-300' },
              { rotulo: 'Folha salarial', valor: brl(totais.salario_total), tom: 'text-amber-300' },
            ].map((c) => (
              <div key={c.rotulo} className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-white/45">
                  {c.rotulo}
                </p>
                <p className={`mt-1 truncate text-xl font-black tabular-nums sm:text-2xl ${c.tom}`}>
                  {c.valor}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => carregarDados()} className={botaoNeutro}>
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Atualizar
            </button>
            <button
              onClick={() => setAutoRefresh((v) => !v)}
              className={`${botaoNeutro} ${autoRefresh ? 'border-emerald-300/40 bg-emerald-400/10 text-emerald-300' : ''}`}
              aria-pressed={autoRefresh}
            >
              Auto-atualizar {autoRefresh ? 'ligado' : 'desligado'}
            </button>
            <button onClick={exportarCSV} className={botaoNeutro}>
              <Download size={16} /> Exportar CSV
            </button>
          </div>
        </header>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-white/[0.055] p-4 shadow-xl backdrop-blur-md md:grid-cols-3">
          <div className="relative">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              onChange={(e) => onChangeFiltro(e.target.value)}
              placeholder="Buscar clube…"
              className={`${inputCls} pl-11`}
            />
          </div>
          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value as Ordenacao)}
            className={inputCls}
            aria-label="Ordenar por"
          >
            <option value="nome">Ordenar por Nome</option>
            <option value="saldo">Ordenar por Saldo</option>
            <option value="salario_total">Ordenar por Folha salarial</option>
          </select>
          <select
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value))
              setPage(1)
            }}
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

        {erro ? (
          <div className="mt-4 rounded-3xl border border-red-400/30 bg-red-500/10 p-6 text-center shadow-xl">
            <p className="font-black text-red-300">{erro}</p>
            <button onClick={() => carregarDados()} className={`${botaoNeutro} mt-3`}>
              <RefreshCw size={16} /> Tentar de novo
            </button>
          </div>
        ) : loading ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-3xl border border-white/10 bg-white/[0.05]" />
            ))}
          </div>
        ) : pageData.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.055] p-10 text-center shadow-xl backdrop-blur-md">
            <Users size={36} className="mx-auto text-white/30" />
            <p className="mt-3 font-black">Nenhum clube encontrado</p>
            <p className="mt-1 text-sm text-white/50">
              {filtroNome ? `Nada para “${filtroNome}” — tenta outro nome.` : 'A liga ainda não tem clubes.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pageData.map((time) => {
              const delta = time.saldo - time.saldo_anterior
              const aberto = expandido === time.id
              return (
                <article
                  key={time.id}
                  className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.055] shadow-xl backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => setExpandido(aberto ? null : time.id)}
                    className="block w-full p-4 text-left transition active:scale-[0.99] sm:p-5"
                    aria-expanded={aberto}
                  >
                    <span className="flex items-start gap-3">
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
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-lg font-black uppercase italic leading-tight">
                          {time.nome}
                        </span>
                        <span className="block truncate text-[13px] text-white/55">
                          👤 {time.tecnico}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                          <span className="inline-flex items-center gap-1.5">
                            <Coins size={14} className="text-amber-300" />
                            <b className="tabular-nums text-amber-300">{brl(time.saldo)}</b>
                          </span>
                          <span className={delta >= 0 ? 'font-bold text-emerald-300' : 'font-bold text-red-300'}>
                            {delta >= 0 ? '▲' : '▼'} {brl(Math.abs(delta))} na semana
                          </span>
                        </span>
                      </span>
                      <ChevronDown
                        size={20}
                        className={`mt-1 shrink-0 text-white/40 transition ${aberto ? 'rotate-180' : ''}`}
                      />
                    </span>
                    <span className="mt-3.5 flex flex-wrap gap-1.5">
                      {[
                        `${time.qtd_jogadores} atletas`,
                        `OVR médio ${time.media_overall || '—'}`,
                        `Folha ${brl(time.salario_total)}`,
                        time.propostas_recebidas
                          ? `${time.propostas_recebidas} proposta${time.propostas_recebidas > 1 ? 's' : ''} recebida${time.propostas_recebidas > 1 ? 's' : ''}`
                          : null,
                      ]
                        .filter(Boolean)
                        .map((selo) => (
                          <span
                            key={selo as string}
                            className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-white/70 ring-1 ring-white/10"
                          >
                            {selo}
                          </span>
                        ))}
                    </span>
                  </button>

                  {aberto ? (
                    <div className="border-t border-white/10 px-4 pb-5 pt-3 sm:px-5">
                      <div className="grid grid-cols-2 gap-3">
                        <BarraMoral rotulo="📣 Torcida" valor={time.moral_torcida} />
                        <BarraMoral rotulo="🏢 Diretoria" valor={time.moral_diretoria} />
                      </div>

                      <h3 className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-300/90">
                        Semana (quinta → quinta)
                      </h3>
                      <LinhaDetalhe rotulo="Saldo antes" valor={brl(time.saldo_anterior)} />
                      <LinhaDetalhe rotulo="Premiação" valor={brl(time.weekly.entradas_premiacao)} tom="text-emerald-300" />
                      <LinhaDetalhe rotulo="Bônus de gols" valor={brl(time.weekly.entradas_gols)} tom="text-emerald-300" />
                      <LinhaDetalhe rotulo="Vendas" valor={brl(time.weekly.entradas_vendas)} tom="text-emerald-300" />
                      <LinhaDetalhe rotulo="Outras entradas" valor={brl(time.weekly.entradas_outras)} tom="text-emerald-300" />
                      <LinhaDetalhe rotulo="Saídas" valor={brl(time.weekly.saidas_total)} tom="text-red-300" />

                      <h3 className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-300/90">
                        Transferências e propostas
                      </h3>
                      <LinhaDetalhe rotulo="Gasto em compras (total)" valor={brl(time.gasto)} tom="text-red-300" />
                      <LinhaDetalhe rotulo="Recebido em vendas (total)" valor={brl(time.recebido)} tom="text-emerald-300" />
                      <LinhaDetalhe rotulo="Propostas recebidas pendentes" valor={String(time.propostas_recebidas)} />
                      <LinhaDetalhe rotulo="Propostas enviadas pendentes" valor={String(time.propostas_enviadas)} />

                      <h3 className="mt-4 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-300/90">
                        Elenco
                      </h3>
                      <LinhaDetalhe rotulo="Atletas" valor={String(time.qtd_jogadores)} />
                      <LinhaDetalhe rotulo="Overall médio" valor={String(time.media_overall || '—')} />
                      <LinhaDetalhe rotulo="Folha salarial" valor={brl(time.salario_total)} tom="text-amber-300" />
                      {topNacionalidades(time.nacionalidades, 4).length ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          <span className="text-[13px] text-white/50">Nacionalidades</span>
                          {topNacionalidades(time.nacionalidades, 4).map(([nac, qtd]) => (
                            <span
                              key={nac}
                              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-bold text-white/70 ring-1 ring-white/10"
                            >
                              <Flag nac={nac} /> {nac.replaceAll('_', ' ')} · {qtd}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        )}

        {!loading && !erro && pageData.length > 0 ? <div className="mt-6">{paginacao}</div> : null}
      </div>
    </main>
  )
}
