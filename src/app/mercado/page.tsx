'use client'
import Link from 'next/link'

import CardJogador from '@/components/CardJogador'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { limiteElencoLiga } from '@/utils/regrasLigaAtual'
import { createClient } from '@/lib/supabaseLiga'
import { useAdmin } from '@/hooks/useAdmin'
import { registrarMovimentacao } from '@/utils/registrarMovimentacao'
import { precoEfetivo, salarioCompra, podeComprar, validarPercentualProposta, PERCENTUAL_COMPRA_LIVRE } from '@/utils/mercadoRegras'
import { validarEnvio, ehDuplicada } from '@/utils/propostasRegras'
import { multaRescisoria } from '@/utils/multa'
import { proxyFoto } from '@/utils/fotoJogador'
import { clubeRealComLiga } from '@/utils/ligaClubeReal'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import ImagemComFallback from '@/components/ImagemComFallback'
import * as XLSX from 'xlsx'
import toast, { Toaster } from 'react-hot-toast'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const calcularValorComDesgaste = precoEfetivo

// Busca sem acento/caixa: "sao paulo" encontra "São Paulo F.C." e "calleri"
// encontra "Jonathan Calleri".
const normalizarTexto = (valor?: string | null) =>
  (valor || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

// O PostgREST devolve no máximo 1.000 linhas por requisição. Sem paginar,
// o mercado (13 mil+ jogadores) carregava só os primeiros 1.000 e clubes
// inteiros — ex.: São Paulo — sumiam do filtro e da busca.
async function buscarMercadoCompleto() {
  const tamanhoPagina = 1000
  const todos: any[] = []
  for (let inicio = 0; ; inicio += tamanhoPagina) {
    const { data, error } = await supabase
      .from('mercado_transferencias')
      .select(`
        id,
        nome,
        posicao,
        overall,
        valor,
        salario,
        nacionalidade,
        imagem_url,
        foto,
        link_sofifa,
        data_listagem,
        time_origem,
        status,
        pace,
        shooting,
        passing,
        dribbling,
        defending,
        physical
      `)
      .order('id', { ascending: true })
      .range(inicio, inicio + tamanhoPagina - 1)
    if (error) return { data: null, error }
    const lote = data || []
    todos.push(...lote)
    if (lote.length < tamanhoPagina) break
  }
  return { data: todos, error: null }
}

// Jogadores que já têm clube na liga: proposta direta pelo mercado, sem
// precisar ir às Negociações. Paginado pelo mesmo limite de 1.000 linhas.
async function buscarElencosCompletos() {
  const tamanhoPagina = 1000
  const todos: any[] = []
  for (let inicio = 0; ; inicio += tamanhoPagina) {
    const { data, error } = await supabase
      .from('elenco')
      .select('id, id_time, nome, posicao, overall, valor, salario, nacionalidade, imagem_url, foto, time_origem, jogos, percentual')
      .order('id', { ascending: true })
      .range(inicio, inicio + tamanhoPagina - 1)
    if (error) return { data: null, error }
    const lote = data || []
    todos.push(...lote)
    if (lote.length < tamanhoPagina) break
  }
  return { data: todos, error: null }
}

const formatarValor = (valor: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0)

const formatarDataHora = (valor?: string | null) => {
  if (!valor) return 'Não definido'

  const data = new Date(valor)
  if (!Number.isFinite(data.getTime())) return 'Não definido'

  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const converterDatetimeLocalParaISO = (valor: string) => {
  if (!valor) return null
  const data = new Date(valor)
  if (!Number.isFinite(data.getTime())) return null
  return data.toISOString()
}

const converterISOParaDatetimeLocal = (valor?: string | null) => {
  if (!valor) return ''

  const data = new Date(valor)
  if (!Number.isFinite(data.getTime())) return ''

  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  const hora = String(data.getHours()).padStart(2, '0')
  const minuto = String(data.getMinutes()).padStart(2, '0')

  return `${ano}-${mes}-${dia}T${hora}:${minuto}`
}

type StatusMercadoCalculado = {
  abertoManual: boolean
  abertoAgora: boolean
  abreEm: string | null
  fechaEm: string | null
  motivoFechado: string
}

const calcularStatusMercado = (config: any): StatusMercadoCalculado => {
  // Sem linha de estado a janela é fechada: liga nova nasce com a linha
  // semeada aberta e o toggle faz upsert (nada de aberta por omissão).
  const abertoManual = config ? !!config.aberto : false
  const abreEm = config?.abre_em ?? null
  const fechaEm = config?.fecha_em ?? null

  const agora = new Date()
  const dataAbertura = abreEm ? new Date(abreEm) : null
  const dataFechamento = fechaEm ? new Date(fechaEm) : null

  const aberturaValida = dataAbertura && Number.isFinite(dataAbertura.getTime())
  const fechamentoValido = dataFechamento && Number.isFinite(dataFechamento.getTime())

  if (!abertoManual) {
    return {
      abertoManual,
      abertoAgora: false,
      abreEm,
      fechaEm,
      motivoFechado: 'Fechado manualmente pelo administrador',
    }
  }

  if (aberturaValida && agora < dataAbertura) {
    return {
      abertoManual,
      abertoAgora: false,
      abreEm,
      fechaEm,
      motivoFechado: `Mercado abre em ${formatarDataHora(abreEm)}`,
    }
  }

  if (fechamentoValido && agora > dataFechamento) {
    return {
      abertoManual,
      abertoAgora: false,
      abreEm,
      fechaEm,
      motivoFechado: `Mercado fechou em ${formatarDataHora(fechaEm)}`,
    }
  }

  return {
    abertoManual,
    abertoAgora: true,
    abreEm,
    fechaEm,
    motivoFechado: '',
  }
}

function getTimeLogadoLocal(userData?: any) {
  if (typeof window === 'undefined') {
    return {
      id_time: null as string | null,
      nome_time: null as string | null,
    }
  }

  const id_time =
    localStorage.getItem('id_time') ||
    localStorage.getItem('time_id') ||
    userData?.id_time ||
    userData?.time_id ||
    userData?.time?.id ||
    null

  const nome_time =
    localStorage.getItem('nome_time') ||
    localStorage.getItem('time_nome') ||
    userData?.nome_time ||
    userData?.time_nome ||
    userData?.nome ||
    'clube'

  return { id_time, nome_time }
}

function ModalConfirm({
  visible,
  titulo,
  mensagem,
  onConfirm,
  onCancel,
  loading = false,
}: {
  visible: boolean
  titulo: string
  mensagem: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}) {
  if (!visible) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-gray-900 shadow-2xl">
        <div className="p-6">
          <h2 className="text-xl font-bold tracking-tight text-white">{titulo}</h2>
          <p className="mt-2 text-gray-300">{mensagem}</p>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              onClick={onCancel}
              disabled={loading}
              className="rounded-xl border border-white/10 bg-gray-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-70"
            >
              Cancelar
            </button>

            <button
              onClick={onConfirm}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:opacity-70"
            >
              {loading && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              )}
              Confirmar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type Jogador = {
  id: string | number
  nome: string
  posicao: string
  overall: number
  valor: number
  salario?: number | null
  nacionalidade?: string | null
  imagem_url?: string | null
  foto?: string | null
  link_sofifa?: string | null
  data_listagem?: string | null
  time_origem?: string | null
  id_time?: string | null
  clube_atual?: string | null
  jogos?: number | null
  percentual?: number | null

  pace?: number | null
  shooting?: number | null
  passing?: number | null
  dribbling?: number | null
  defending?: number | null
  physical?: number | null

  pac?: number | null
  sho?: number | null
  pas?: number | null
  dri?: number | null
  def?: number | null
  phy?: number | null
  ritmo?: number | null
  finalizacao?: number | null
  passe?: number | null
  drible?: number | null
  defesa?: number | null
  fisico?: number | null
}

function ResumoCard({
  titulo,
  valor,
  subtitulo,
}: {
  titulo: string
  valor: string
  subtitulo: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-xl backdrop-blur-md">
      <div className="text-xs uppercase tracking-[0.18em] text-white/50">{titulo}</div>
      <div className="mt-2 text-2xl font-black text-white">{valor}</div>
      <div className="mt-1 text-xs text-white/60">{subtitulo}</div>
    </div>
  )
}

function Paginacao({
  paginaAtual,
  totalPaginas,
  totalResultados,
  exibindo,
  onChange,
}: {
  paginaAtual: number
  totalPaginas: number
  totalResultados: number
  exibindo: number
  onChange: (page: number) => void
}) {
  if (totalPaginas <= 1) return null

  const paginaSegura = Math.min(Math.max(1, paginaAtual), totalPaginas)

  const paginasVisiveis = Array.from({ length: totalPaginas }, (_, i) => i + 1).filter((page) => {
    return page === 1 || page === totalPaginas || Math.abs(page - paginaSegura) <= 2
  })

  return (
    <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-3 shadow-xl backdrop-blur-md sm:mt-10 sm:p-4">
      <div className="text-center text-sm text-white/60">
        Página <strong className="text-white">{paginaSegura}</strong> de{' '}
        <strong className="text-white">{totalPaginas}</strong> — exibindo{' '}
        <strong className="text-white">{exibindo}</strong> de{' '}
        <strong className="text-white">{totalResultados}</strong> jogador(es)
      </div>

      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <button
          onClick={() => onChange(1)}
          disabled={paginaSegura === 1}
          className="min-w-[44px] rounded-xl border border-white/10 bg-gray-800 px-3 py-2 text-sm font-bold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          «
        </button>

        <button
          onClick={() => onChange(Math.max(1, paginaSegura - 1))}
          disabled={paginaSegura === 1}
          className="min-w-[44px] rounded-xl border border-white/10 bg-gray-800 px-3 py-2 text-sm font-bold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ‹
        </button>

        {paginasVisiveis.map((page, index, array) => {
          const previousPage = array[index - 1]
          const mostrarReticencias = previousPage && page - previousPage > 1

          return (
            <div key={page} className="flex items-center gap-2">
              {mostrarReticencias && <span className="px-1 text-white/40">...</span>}

              <button
                onClick={() => onChange(page)}
                className={[
                  'rounded-xl px-4 py-2 text-sm font-black transition',
                  page === paginaSegura
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'border border-white/10 bg-gray-800 text-white hover:bg-gray-700',
                ].join(' ')}
              >
                {page}
              </button>
            </div>
          )
        })}

        <button
          onClick={() => onChange(Math.min(totalPaginas, paginaSegura + 1))}
          disabled={paginaSegura === totalPaginas}
          className="min-w-[44px] rounded-xl border border-white/10 bg-gray-800 px-3 py-2 text-sm font-bold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ›
        </button>

        <button
          onClick={() => onChange(totalPaginas)}
          disabled={paginaSegura === totalPaginas}
          className="min-w-[44px] rounded-xl border border-white/10 bg-gray-800 px-3 py-2 text-sm font-bold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          »
        </button>
      </div>
    </div>
  )
}

export default function MercadoPage() {
  const router = useRouter()
  const { isAdmin } = useAdmin()

  const [jogadores, setJogadores] = useState<Jogador[]>([])
  const [saldo, setSaldo] = useState(0)
  const [user, setUser] = useState<any>(null)
  const [selecionados, setSelecionados] = useState<(string | number)[]>([])

  const [filtroNome, setFiltroNome] = useState('')
  const [filtroPosicao, setFiltroPosicao] = useState('')
  const [filtroOverallMin, setFiltroOverallMin] = useState<number | ''>('')
  const [filtroOverallMax, setFiltroOverallMax] = useState<number | ''>('')
  const [filtroValorMax, setFiltroValorMax] = useState<number | ''>('')
  const [filtroNacionalidade, setFiltroNacionalidade] = useState('')
  const [filtroClube, setFiltroClube] = useState('')
  const [fonte, setFonte] = useState<'livres' | 'clubes'>('livres')
  const [jogadoresClubes, setJogadoresClubes] = useState<Jogador[]>([])
  const [timesLiga, setTimesLiga] = useState<{ id: string; nome: string }[]>([])
  const [filtroClubeAtual, setFiltroClubeAtual] = useState('')
  const [pendentes, setPendentes] = useState<any[]>([])
  const [propostaAbertaId, setPropostaAbertaId] = useState<string>('')
  const [tipoProposta, setTipoProposta] = useState<Record<string, 'dinheiro' | 'comprar_percentual'>>({})
  const [valorProposta, setValorProposta] = useState<Record<string, string>>({})
  const [percentualProposta, setPercentualProposta] = useState<Record<string, string>>({})
  const [enviandoProposta, setEnviandoProposta] = useState<Record<string, boolean>>({})

  const [excluirOverallMin, setExcluirOverallMin] = useState<number>(79)
  const [excluirOverallMax, setExcluirOverallMax] = useState<number>(80)
  const [modalExcluirFaixaVisivel, setModalExcluirFaixaVisivel] = useState(false)
  const [loadingExcluirFaixa, setLoadingExcluirFaixa] = useState(false)

  const [ordenarPor, setOrdenarPor] = useState('')
  const [itensPorPagina, setItensPorPagina] = useState(40)
  const [paginaAtual, setPaginaAtual] = useState(1)

  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [loadingComprarId, setLoadingComprarId] = useState<string | number | null>(null)
  const [loadingExcluir, setLoadingExcluir] = useState(false)

  const [modalComprarVisivel, setModalComprarVisivel] = useState(false)
  const [modalExcluirVisivel, setModalExcluirVisivel] = useState(false)
  const [jogadorParaComprar, setJogadorParaComprar] = useState<Jogador | null>(null)

  const [uploadLoading, setUploadLoading] = useState(false)
  const [msg, setMsg] = useState('')

  const [marketStatus, setMarketStatus] = useState<'aberto' | 'fechado'>('fechado')
  const [mercadoAbertoManual, setMercadoAbertoManual] = useState(false)
  const [mercadoMotivoFechado, setMercadoMotivoFechado] = useState('')
  const [mercadoAbreEm, setMercadoAbreEm] = useState<string | null>(null)
  const [mercadoFechaEm, setMercadoFechaEm] = useState<string | null>(null)
  const [inputAbreEm, setInputAbreEm] = useState('')
  const [inputFechaEm, setInputFechaEm] = useState('')
  const [loadingSalvarHorario, setLoadingSalvarHorario] = useState(false)

  useEffect(() => {
    const userStorage = localStorage.getItem('user')
    if (!userStorage) {
      router.push('/login')
      return
    }

    setLoading(true)
    setErro(null)

    const userData = JSON.parse(userStorage)
    const identidade = getTimeLogadoLocal(userData)

    if (!identidade.id_time) {
      toast.error('Time logado não identificado. Faça login novamente.')
      router.push('/login')
      return
    }

    const userPadronizado = {
      ...userData,
      id_time: identidade.id_time,
      nome_time: identidade.nome_time,
    }

    setUser(userPadronizado)

    const carregarDados = async () => {
      try {
        const [resMercado, resTime, resMarketStatus, resElencos, resTimes, resPendentes] = await Promise.all([
          buscarMercadoCompleto(),
          supabase.from('times').select('saldo').eq('id', identidade.id_time).single(),
          supabase.from('configuracoes').select('aberto, abre_em, fecha_em').eq('id', 'estado_mercado').maybeSingle(),
          buscarElencosCompletos(),
          supabase.from('times').select('id, nome').order('nome', { ascending: true }),
          supabase.from('propostas_app').select('id, jogador_id, tipo_proposta, status').eq('id_time_origem', identidade.id_time).eq('status', 'pendente'),
        ])

        if (resMercado.error) throw resMercado.error
        if (resTime.error) throw resTime.error
        if (resMarketStatus.error) throw resMarketStatus.error

        const statusCalculado = calcularStatusMercado(resMarketStatus.data)

        setJogadores((resMercado.data || []).filter((j: any) => !j.status || j.status === 'disponivel'))
        const mapaTimes = new Map((resTimes.data || []).map((t: any) => [String(t.id), t.nome]))
        setTimesLiga((resTimes.data || []) as { id: string; nome: string }[])
        setJogadoresClubes(((resElencos.data || []) as any[]).map((j) => ({
          ...j,
          clube_atual: mapaTimes.get(String(j.id_time)) || 'Clube da liga',
        })))
        setPendentes(resPendentes.data || [])
        setSaldo(resTime.data?.saldo || 0)
        setMarketStatus(statusCalculado.abertoAgora ? 'aberto' : 'fechado')
        setMercadoAbertoManual(statusCalculado.abertoManual)
        setMercadoMotivoFechado(statusCalculado.motivoFechado)
        setMercadoAbreEm(statusCalculado.abreEm)
        setMercadoFechaEm(statusCalculado.fechaEm)
        setInputAbreEm(converterISOParaDatetimeLocal(statusCalculado.abreEm))
        setInputFechaEm(converterISOParaDatetimeLocal(statusCalculado.fechaEm))
      } catch (e: any) {
        console.error('Erro ao carregar dados:', e)
        setErro('Erro ao carregar dados. ' + (e?.message || e?.toString() || ''))
      } finally {
        setLoading(false)
      }
    }

    carregarDados()
  }, [router])

  useEffect(() => {
    const intervalo = setInterval(() => {
      const statusCalculado = calcularStatusMercado({
        aberto: mercadoAbertoManual,
        abre_em: mercadoAbreEm,
        fecha_em: mercadoFechaEm,
      })

      setMarketStatus(statusCalculado.abertoAgora ? 'aberto' : 'fechado')
      setMercadoMotivoFechado(statusCalculado.motivoFechado)
    }, 15000)

    return () => clearInterval(intervalo)
  }, [mercadoAbertoManual, mercadoAbreEm, mercadoFechaEm])

  const irParaPagina = (page: number) => {
    setPaginaAtual(page)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const resetarPagina = () => {
    setPaginaAtual(1)
  }

  const recarregarStatusMercado = async () => {
    const { data, error } = await supabase
      .from('configuracoes')
      .select('aberto, abre_em, fecha_em')
      .eq('id', 'estado_mercado')
      .maybeSingle()

    if (error) throw error

    const statusCalculado = calcularStatusMercado(data)

    setMarketStatus(statusCalculado.abertoAgora ? 'aberto' : 'fechado')
    setMercadoAbertoManual(statusCalculado.abertoManual)
    setMercadoMotivoFechado(statusCalculado.motivoFechado)
    setMercadoAbreEm(statusCalculado.abreEm)
    setMercadoFechaEm(statusCalculado.fechaEm)
    setInputAbreEm(converterISOParaDatetimeLocal(statusCalculado.abreEm))
    setInputFechaEm(converterISOParaDatetimeLocal(statusCalculado.fechaEm))

    return statusCalculado
  }

  const salvarHorarioMercado = async () => {
    if (!isAdmin) return

    const abreEmISO = converterDatetimeLocalParaISO(inputAbreEm)
    const fechaEmISO = converterDatetimeLocalParaISO(inputFechaEm)

    if (abreEmISO && fechaEmISO && new Date(abreEmISO).getTime() >= new Date(fechaEmISO).getTime()) {
      toast.error('O horário de abertura precisa ser antes do horário de fechamento.')
      return
    }

    setLoadingSalvarHorario(true)

    try {
      const ligaId = getLigaAtivaId()
      if (!ligaId) throw new Error('Liga ativa não identificada.')
      const { data: gravado, error } = await supabase
        .from('configuracoes')
        .upsert(
          { id: 'estado_mercado', liga_id: ligaId, aberto: mercadoAbertoManual, abre_em: abreEmISO, fecha_em: fechaEmISO },
          { onConflict: 'id,liga_id' }
        )
        .select('id')

      if (error) throw error
      if (!gravado?.length) throw new Error('Horário não gravado (0 linhas).')

      await recarregarStatusMercado()
      toast.success('Horário do mercado salvo com sucesso!')
    } catch (error) {
      console.error('Erro ao salvar horário do mercado:', error)
      toast.error('Erro ao salvar horário do mercado.')
    } finally {
      setLoadingSalvarHorario(false)
    }
  }

  const limparHorarioMercado = async () => {
    if (!isAdmin) return

    setLoadingSalvarHorario(true)

    try {
      const ligaId = getLigaAtivaId()
      if (!ligaId) throw new Error('Liga ativa não identificada.')
      const { data: gravado, error } = await supabase
        .from('configuracoes')
        .upsert(
          { id: 'estado_mercado', liga_id: ligaId, aberto: mercadoAbertoManual, abre_em: null, fecha_em: null },
          { onConflict: 'id,liga_id' }
        )
        .select('id')

      if (error) throw error
      if (!gravado?.length) throw new Error('Horários não removidos (0 linhas).')

      await recarregarStatusMercado()
      toast.success('Horários removidos. O mercado agora depende apenas do botão abrir/fechar.')
    } catch (error) {
      console.error('Erro ao limpar horário do mercado:', error)
      toast.error('Erro ao limpar horário do mercado.')
    } finally {
      setLoadingSalvarHorario(false)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadLoading(true)
    setMsg('Lendo planilha...')

    const normalizeKeys = (obj: any) =>
      Object.fromEntries(Object.entries(obj).map(([k, v]) => [String(k).trim().toLowerCase(), v]))

    const sanitizeUrl = (u?: any) => {
      if (!u) return ''
      return String(u).trim().replace(/\s/g, '%20')
    }

    const pickImagemUrl = (row: Record<string, any>) => {
      const cand = row['imagem_url'] ?? row['foto'] ?? row['imagem url'] ?? row['url_imagem'] ?? row['imagem']
      return sanitizeUrl(cand)
    }

    const toNumber = (v: any) => {
      if (v === null || v === undefined || v === '') return 0
      const num = Number(String(v).replace(/[^\d.-]/g, ''))
      return Number.isFinite(num) ? num : 0
    }

    const pickNumber = (row: Record<string, any>, keys: string[]) => {
      for (const key of keys) {
        if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
          return toNumber(row[key])
        }
      }
      return 0
    }

    type NovoJogador = Omit<Jogador, 'id'>

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames.includes('Consolidado') ? 'Consolidado' : workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const json = XLSX.utils.sheet_to_json(sheet)

        const jogadoresParaInserir: NovoJogador[] = (json as any[]).map((raw) => {
          const row = normalizeKeys(raw)

          const nome = row['nome']
          const posicao = row['posicao']
          const overall = toNumber(row['overall'])
          const valor = toNumber(row['valor'])
          const link_sofifa = row['link_sofifa'] ?? row['sofifa'] ?? ''
          const nacionalidade = row['nacionalidade'] ?? row['pais'] ?? ''
          const time_origem = row['time_origem'] ?? row['time'] ?? ''
          const imagem_url = pickImagemUrl(row)

          const pace = pickNumber(row, ['pace', 'pac', 'velocidade'])
          const shooting = pickNumber(row, ['shooting', 'sho', 'finalizacao', 'chute'])
          const passing = pickNumber(row, ['passing', 'pas', 'passe'])
          const dribbling = pickNumber(row, ['dribbling', 'dri', 'drible'])
          const defending = pickNumber(row, ['defending', 'def', 'defesa'])
          const physical = pickNumber(row, ['physical', 'phy', 'fisico', 'físico'])

          if (!nome || !posicao || !overall || !valor) {
            throw new Error('Colunas obrigatórias: nome, posicao, overall, valor')
          }

          return {
            nome,
            posicao,
            overall,
            valor,
            imagem_url,
            link_sofifa,
            nacionalidade,
            time_origem,
            data_listagem: new Date().toISOString(),
            pace,
            shooting,
            passing,
            dribbling,
            defending,
            physical,
          } as any
        })

        const { data: inseridos, error } = await supabase
          .from('mercado_transferencias')
          .insert(jogadoresParaInserir as any[])
          .select('*')

        if (error) throw error

        toast.success(`Importados ${inseridos?.length ?? 0} jogadores com sucesso!`)
        setJogadores((prev) => [...prev, ...((inseridos as unknown as Jogador[]) ?? [])])
        resetarPagina()
      } catch (error: any) {
        console.error('Erro ao importar:', error)
        toast.error(`Erro no upload: ${error.message || error}`)
      } finally {
        setUploadLoading(false)
        if (e.target) e.target.value = ''
        setMsg('')
      }
    }

    reader.readAsArrayBuffer(file)
  }

  const solicitarCompra = async (jogador: Jogador) => {
    try {
      const statusAtual = await recarregarStatusMercado()

      if (!statusAtual.abertoAgora) {
        toast.error(statusAtual.motivoFechado || 'O mercado está fechado. Não é possível comprar jogadores.')
        return
      }
    } catch {
      if (marketStatus === 'fechado') {
        toast.error(mercadoMotivoFechado || 'O mercado está fechado. Não é possível comprar jogadores.')
        return
      }
    }

    const valorCompra = calcularValorComDesgaste(jogador.valor, jogador.data_listagem ?? null)

    if (valorCompra > saldo) {
      toast.error('Saldo insuficiente!')
      return
    }

    setJogadorParaComprar(jogador)
    setModalComprarVisivel(true)
  }

  const registrarFinanceiroCompraMercado = async ({
    idTimeComprador,
    jogadorMercado,
    valorCompra,
    saldoAtual,
    novoSaldo,
  }: {
    idTimeComprador: string
    jogadorMercado: any
    valorCompra: number
    saldoAtual: number
    novoSaldo: number
  }) => {
    const registrar = registrarMovimentacao as unknown as (payload: any) => Promise<boolean>

    const ok = await registrar({
      id_time: idTimeComprador,
      tipo: 'saida',
      valor: valorCompra,
      descricao: `Compra no mercado: ${jogadorMercado.nome}`,
      origem: 'mercado_transferencias',
      id_referencia: String(jogadorMercado.id),
      saldo_antes: saldoAtual,
      saldo_depois: novoSaldo,
    })

    if (!ok) {
      console.warn('⚠️ Compra mantida, mas a movimentação financeira não foi registrada.')
    }
  }

  const registrarBIDCompraMercado = async ({
    idTimeComprador,
    nomeTimeComprador,
    jogadorMercado,
    valorCompra,
  }: {
    idTimeComprador: string
    nomeTimeComprador: string
    jogadorMercado: any
    valorCompra: number
  }) => {
    const descricaoCompra = `${nomeTimeComprador} comprou ${jogadorMercado.nome} no Mercado de Transferências por ${formatarValor(valorCompra)}.`

    // Schema real do bid: sem nome_jogador/foto_jogador_url (nome vai na
    // descricao). Antes tentava o payload invalido e caia no basico.
    const { error } = await supabase.from('bid').insert({
      tipo_evento: 'compra_mercado',
      descricao: descricaoCompra,
      id_time1: idTimeComprador,
      valor: valorCompra,
      data_evento: new Date().toISOString(),
    })

    if (error) {
      console.error('Erro ao registrar compra no BID:', error)
      toast.error('⚠️ Compra feita, mas falhou o registro no BID.')
    }
  }

  const confirmarCompra = async () => {
    if (!jogadorParaComprar || !user) {
      setModalComprarVisivel(false)
      return
    }

    const identidade = getTimeLogadoLocal(user)

    const idTimeComprador = identidade.id_time
    const nomeTimeComprador = identidade.nome_time || 'clube'

    if (!idTimeComprador) {
      toast.error('Time comprador não identificado.')
      setModalComprarVisivel(false)
      setJogadorParaComprar(null)
      return
    }

    let idElencoInserido: string | number | null = null

    try {
      setLoadingComprarId(jogadorParaComprar.id)

      const [resTime, resMarketStatus, resJogadorMercado] = await Promise.all([
        supabase.from('times').select('saldo').eq('id', idTimeComprador).single(),
        supabase.from('configuracoes').select('aberto, abre_em, fecha_em').eq('id', 'estado_mercado').maybeSingle(),
        supabase.from('mercado_transferencias').select('*').eq('id', jogadorParaComprar.id).maybeSingle(),
      ])

      if (resTime.error) throw resTime.error
      if (resMarketStatus.error) throw resMarketStatus.error
      if (resJogadorMercado.error) throw resJogadorMercado.error

      const statusCalculado = calcularStatusMercado(resMarketStatus.data)
      const saldoAtual = Number(resTime.data?.saldo ?? 0)
      const jogadorMercado = resJogadorMercado.data as any

      setSaldo(saldoAtual)
      setMarketStatus(statusCalculado.abertoAgora ? 'aberto' : 'fechado')
      setMercadoAbertoManual(statusCalculado.abertoManual)
      setMercadoMotivoFechado(statusCalculado.motivoFechado)
      setMercadoAbreEm(statusCalculado.abreEm)
      setMercadoFechaEm(statusCalculado.fechaEm)

      if (!statusCalculado.abertoAgora) {
        toast.error(statusCalculado.motivoFechado || 'O mercado está fechado. Não é possível comprar agora.')
        return
      }

      if (!jogadorMercado) {
        toast.error('Esse jogador já foi comprado por outro clube.')
        setJogadores((prev) => prev.filter((j) => j.id !== jogadorParaComprar.id))
        return
      }

      const valorCompra = calcularValorComDesgaste(
        Number(jogadorMercado.valor || 0),
        jogadorMercado.data_listagem ?? null
      )

      if (valorCompra > saldoAtual) {
        toast.error(podeComprar({ saldo: saldoAtual, preco: valorCompra, tamanhoElenco: 0, jaNoElenco: false }).motivo)
        return
      }

      const { data: elencoAtual, error: errorElenco } = await supabase
        .from('elenco')
        .select('id')
        .eq('id_time', idTimeComprador)

      if (errorElenco) throw errorElenco

      const limiteElenco = await limiteElencoLiga(supabase)
      if ((elencoAtual?.length || 0) >= limiteElenco) {
        toast.error(`🚫 Você tem ${limiteElenco} ou mais jogadores no seu elenco (limite desta liga). Venda para comprar do mercado!`)
        return
      }

      const { data: jaNoElenco, error: erroDuplicado } = await supabase
        .from('elenco')
        .select('id')
        .eq('id_time', idTimeComprador)
        .eq('nome', jogadorMercado.nome)
        .maybeSingle()

      if (erroDuplicado) throw erroDuplicado

      if (jaNoElenco) {
        toast.error('Esse jogador já está no seu elenco.')
        return
      }

      // CLAIM anti-dupla-compra: remove do mercado primeiro; quem deletar leva.
      const { data: claimed, error: erroClaim } = await supabase
        .from('mercado_transferencias')
        .delete()
        .eq('id', jogadorMercado.id)
        .select('id')

      if (erroClaim) throw erroClaim
      if (!claimed || claimed.length === 0) {
        toast.error('Esse jogador já foi comprado por outro clube.')
        setJogadores((prev) => prev.filter((j) => j.id !== jogadorMercado.id))
        return
      }

      const salarioCalculado = salarioCompra(jogadorMercado.salario, valorCompra)

      const payloadElenco = {
        id_time: idTimeComprador,
        nome: jogadorMercado.nome,
        posicao: jogadorMercado.posicao,
        overall: jogadorMercado.overall,
        valor: valorCompra,
        imagem_url: jogadorMercado.imagem_url || jogadorMercado.foto || '',
        salario: salarioCalculado,
        jogos: 0,
        nacionalidade: jogadorMercado.nacionalidade || null,
        link_sofifa: jogadorMercado.link_sofifa || '',
        // Jogador livre: compra sempre de 100% dos direitos, sem percentual.
        percentual: PERCENTUAL_COMPRA_LIVRE,
        pace: jogadorMercado.pace ?? 0,
        shooting: jogadorMercado.shooting ?? 0,
        passing: jogadorMercado.passing ?? 0,
        dribbling: jogadorMercado.dribbling ?? 0,
        defending: jogadorMercado.defending ?? 0,
        physical: jogadorMercado.physical ?? 0,
      }

      const { data: novoElenco, error: errorInsert } = await supabase
        .from('elenco')
        .insert(payloadElenco)
        .select('*')
        .single()

      if (errorInsert) {
        console.error('❌ Erro ao inserir jogador no elenco:', {
          message: errorInsert.message,
          details: errorInsert.details,
          hint: errorInsert.hint,
          code: errorInsert.code,
          payloadElenco,
        })
        toast.error(`Erro ao inserir no elenco: ${errorInsert.message}`)
        await supabase.from('mercado_transferencias').insert(jogadorMercado)
        return
      }

      idElencoInserido = novoElenco?.id ?? null

      const novoSaldo = saldoAtual - valorCompra
      const { data: saldoClaim, error: errorUpdateSaldo } = await supabase
        .from('times')
        .update({ saldo: novoSaldo })
        .eq('id', idTimeComprador)
        .eq('saldo', saldoAtual)
        .select('id')

      if (errorUpdateSaldo || !saldoClaim || saldoClaim.length === 0) {
        if (idElencoInserido) {
          await supabase.from('elenco').delete().eq('id', idElencoInserido)
        }
        await supabase.from('mercado_transferencias').insert(jogadorMercado)
        throw errorUpdateSaldo || new Error('Saldo mudou durante a compra. Tente de novo.')
      }

      try {
        await registrarFinanceiroCompraMercado({
          idTimeComprador,
          jogadorMercado,
          valorCompra,
          saldoAtual,
          novoSaldo,
        })
      } catch (e) {
        console.warn('⚠️ Erro ao registrar no painel financeiro, mas compra mantida:', e)
      }

      try {
        await registrarBIDCompraMercado({
          idTimeComprador,
          nomeTimeComprador,
          jogadorMercado,
          valorCompra,
        })
      } catch (e) {
        console.warn('⚠️ Erro inesperado ao registrar compra no BID, mas compra mantida:', e)
      }

      try {
        localStorage.setItem('id_time', String(idTimeComprador))
        if (nomeTimeComprador) localStorage.setItem('nome_time', String(nomeTimeComprador))
      } catch {}

      setSaldo(novoSaldo)
      setJogadores((prev) => prev.filter((j) => j.id !== jogadorMercado.id))
      setSelecionados((prev) => prev.filter((id) => id !== jogadorMercado.id))

      toast.success(`${jogadorMercado.nome} foi contratado e entrou no elenco!`)
    } catch (error: any) {
      console.error('❌ Erro na compra:', error)
      toast.error(error?.message || 'Ocorreu um erro ao comprar o jogador.')

      if (idElencoInserido) {
        await supabase.from('elenco').delete().eq('id', idElencoInserido)
      }
    } finally {
      setLoadingComprarId(null)
      setModalComprarVisivel(false)
      setJogadorParaComprar(null)
    }
  }

  const toggleSelecionado = (id: string | number) => {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((sel) => sel !== id) : [...prev, id]))
  }

  const solicitarExcluirSelecionados = () => {
    if (selecionados.length === 0) {
      toast.error('Selecione pelo menos um jogador para excluir.')
      return
    }
    setModalExcluirVisivel(true)
  }

  const confirmarExcluirSelecionados = async () => {
    setLoadingExcluir(true)
    try {
      const { error } = await supabase.from('mercado_transferencias').delete().in('id', selecionados)
      if (error) throw error

      setJogadores((prev) => prev.filter((j) => !selecionados.includes(j.id)))
      setSelecionados([])
      resetarPagina()
      toast.success('Jogadores excluídos com sucesso!')
    } catch (error) {
      console.error('Erro ao excluir:', error)
      toast.error('Erro ao excluir jogadores.')
    } finally {
      setLoadingExcluir(false)
      setModalExcluirVisivel(false)
    }
  }

  const solicitarExcluirPorFaixa = () => {
    if (!isAdmin) return
    if (excluirOverallMin > excluirOverallMax) {
      toast.error('OVR mín não pode ser maior que o máx')
      return
    }
    setModalExcluirFaixaVisivel(true)
  }

  const confirmarExcluirPorFaixa = async () => {
    setLoadingExcluirFaixa(true)
    try {
      const { data: deletados, error } = await supabase
        .from('mercado_transferencias')
        .delete()
        .gte('overall', excluirOverallMin)
        .lte('overall', excluirOverallMax)
        .select('id')

      if (error) throw error

      const ids = (deletados ?? []).map((d: any) => d.id)
      setJogadores((prev) => prev.filter((j) => !ids.includes(j.id)))
      setSelecionados((prev) => prev.filter((id) => !ids.includes(id)))
      resetarPagina()
      toast.success(`Excluídos ${ids.length} jogador(es) com OVR entre ${excluirOverallMin} e ${excluirOverallMax}.`)
    } catch (e) {
      console.error(e)
      toast.error('Erro ao excluir por faixa de OVR.')
    } finally {
      setLoadingExcluirFaixa(false)
      setModalExcluirFaixaVisivel(false)
    }
  }

  const toggleMarketStatus = async () => {
    if (!isAdmin) return
    setLoading(true)
    try {
      const novoStatus = !mercadoAbertoManual
      const ligaId = getLigaAtivaId()
      if (!ligaId) throw new Error('Liga ativa não identificada.')
      // Upsert + confirmação: em liga sem linha de estado o update antigo
      // mexia em 0 linhas e anunciava sucesso com a janela ainda aberta.
      const { data: gravado, error } = await supabase
        .from('configuracoes')
        .upsert(
          { id: 'estado_mercado', liga_id: ligaId, aberto: novoStatus },
          { onConflict: 'id,liga_id' }
        )
        .select('id, aberto')

      if (error) throw error
      if (!gravado?.length || gravado[0].aberto !== novoStatus) {
        throw new Error('Estado da janela não gravado. Tente de novo.')
      }
      await recarregarStatusMercado()
      toast.success(`Mercado ${novoStatus ? 'liberado pelo admin' : 'fechado manualmente'} com sucesso!`)
    } catch (error) {
      console.error('Erro ao alterar status do mercado:', error)
      toast.error('Erro ao alterar status do mercado.')
    } finally {
      setLoading(false)
    }
  }

  const enviarPropostaClube = async (jogador: Jogador) => {
    const identidade = getTimeLogadoLocal(user)
    const idOrigem = identidade.id_time
    const nomeOrigem = identidade.nome_time || 'clube'
    if (!idOrigem || !jogador.id_time) { toast.error('Clube não identificado. Faça login novamente.'); return }
    const tipo = tipoProposta[String(jogador.id)] || 'dinheiro'
    const valor = Number(valorProposta[String(jogador.id)] || 0)
    const percentual = tipo === 'comprar_percentual' ? Number(percentualProposta[String(jogador.id)] || 0) : 0
    if (!Number.isFinite(valor) || valor <= 0) { toast.error('Informe um valor válido para a proposta.'); return }
    // Percentual só com clube dono (aqui o jogador é de clube da liga);
    // jogador livre é compra direta de 100%, sem proposta de percentual.
    const regraPercentual = validarPercentualProposta({ temClubeDono: !!jogador.id_time, tipo, percentual })
    if (!regraPercentual.ok) { toast.error(regraPercentual.erro || 'Proposta inválida.'); return }
    // Janela: proposta entre clubes continua mesmo com a janela fechada
    // (mercado livre e multa é que bloqueiam) — mesma regra das Negociações.
    const [{ data: meuTime }, { data: pendAtual }] = await Promise.all([
      supabase.from('times').select('saldo').eq('id', idOrigem).single(),
      supabase.from('propostas_app').select('id, jogador_id, tipo_proposta, status')
        .eq('id_time_origem', idOrigem).eq('status', 'pendente'),
    ])
    const validacao = validarEnvio({
      idOrigem, idAlvo: String(jogador.id_time),
      jogosJogador: jogador.jogos ?? 0, valor,
      saldoOrigem: Number(meuTime?.saldo || 0),
      duplicada: ehDuplicada(pendAtual || [], String(jogador.id), tipo),
    })
    if (!validacao.ok) { toast.error(validacao.erro || 'Proposta inválida.'); return }
    if (!window.confirm(`Enviar proposta de ${formatarValor(valor)}${tipo === 'comprar_percentual' ? ` por ${percentual}% dos direitos` : ''} por ${jogador.nome} ao ${jogador.clube_atual}?`)) return
    setEnviandoProposta((prev) => ({ ...prev, [String(jogador.id)]: true }))
    try {
      const { error } = await supabase.from('propostas_app').insert([{
        id_time_origem: idOrigem,
        nome_time_origem: nomeOrigem,
        id_time_alvo: jogador.id_time,
        nome_time_alvo: jogador.clube_atual || 'Clube da liga',
        jogador_id: jogador.id,
        tipo_proposta: tipo,
        valor_oferecido: Math.trunc(valor),
        percentual_desejado: percentual,
        percentual,
        jogadores_oferecidos: [],
        status: 'pendente',
        created_at: new Date().toISOString(),
      }])
      if (error) throw error
      await supabase.from('notificacoes').insert({
        id_time: jogador.id_time,
        titulo: '📩 Nova proposta recebida',
        mensagem: `${nomeOrigem} enviou uma proposta por ${jogador.nome}. Veja em Propostas Recebidas.`,
      })
      setPendentes((prev) => [...prev, { jogador_id: String(jogador.id), tipo_proposta: tipo, status: 'pendente' }])
      setPropostaAbertaId('')
      toast.success('✅ Proposta enviada!')
    } catch (e: any) {
      toast.error(e?.message || 'Erro ao enviar a proposta.')
    } finally {
      setEnviandoProposta((prev) => ({ ...prev, [String(jogador.id)]: false }))
    }
  }

  const jogadoresFiltrados = useMemo(() => {
    const base = fonte === 'clubes' ? jogadoresClubes : jogadores
    const lista = base
      .filter((j) => {
        const termoBusca = normalizarTexto(filtroNome)
        const nomeMatch =
          !termoBusca ||
          normalizarTexto(j.nome).includes(termoBusca) ||
          normalizarTexto(j.time_origem).includes(termoBusca) ||
          normalizarTexto(j.clube_atual).includes(termoBusca)
        const posicaoMatch = filtroPosicao ? j.posicao === filtroPosicao : true
        const overallMin = filtroOverallMin === '' ? 0 : filtroOverallMin
        const overallMax = filtroOverallMax === '' ? 99 : filtroOverallMax
        const valorMax = filtroValorMax === '' ? Infinity : filtroValorMax

        const nacionalidadeJogador =
          j.nacionalidade && j.nacionalidade.trim() !== '' ? j.nacionalidade : 'Resto do Mundo'

        const nacionalidadeMatch = filtroNacionalidade
          ? normalizarTexto(nacionalidadeJogador).includes(normalizarTexto(filtroNacionalidade))
          : true

        const clubeMatch = filtroClube ? (j.time_origem || '') === filtroClube : true
        const clubeAtualMatch =
          fonte === 'clubes' && filtroClubeAtual ? String(j.id_time || '') === filtroClubeAtual : true
        const overallMatch = Number(j.overall || 0) >= overallMin && Number(j.overall || 0) <= overallMax
        const valorMatch = precoEfetivo(Number(j.valor || 0), j.data_listagem) <= valorMax

        return nomeMatch && posicaoMatch && overallMatch && valorMatch && nacionalidadeMatch && clubeMatch && clubeAtualMatch
      })
      .sort((a, b) => {
        if (ordenarPor === 'valor_asc') return precoEfetivo(a.valor, a.data_listagem) - precoEfetivo(b.valor, b.data_listagem)
        if (ordenarPor === 'valor_desc') return precoEfetivo(b.valor, b.data_listagem) - precoEfetivo(a.valor, a.data_listagem)
        if (ordenarPor === 'overall_asc') return Number(a.overall || 0) - Number(b.overall || 0)
        if (ordenarPor === 'overall_desc') return Number(b.overall || 0) - Number(a.overall || 0)
        return 0
      })

    return lista
  }, [
    fonte,
    jogadores,
    jogadoresClubes,
    filtroClubeAtual,
    filtroNome,
    filtroPosicao,
    filtroOverallMin,
    filtroOverallMax,
    filtroValorMax,
    filtroNacionalidade,
    filtroClube,
    ordenarPor,
  ])

  const clubesMercado = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const j of fonte === 'clubes' ? jogadoresClubes : jogadores) {
      const c = (j.time_origem || '').trim()
      if (c) mapa.set(c, (mapa.get(c) || 0) + 1)
    }
    return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  }, [fonte, jogadores, jogadoresClubes])

  const clubesAtuais = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const j of jogadoresClubes) {
      const id = String(j.id_time || '')
      if (id) mapa.set(id, (mapa.get(id) || 0) + 1)
    }
    return timesLiga
      .filter((t) => mapa.has(String(t.id)))
      .map((t) => ({ ...t, qtd: mapa.get(String(t.id)) || 0 }))
  }, [jogadoresClubes, timesLiga])

  const totalResultados = jogadoresFiltrados.length
  const totalPaginas = Math.max(1, Math.ceil(totalResultados / itensPorPagina))
  const paginaSegura = Math.min(Math.max(1, paginaAtual), totalPaginas)
  const indexOfLast = paginaSegura * itensPorPagina
  const indexOfFirst = indexOfLast - itensPorPagina
  const jogadoresPaginados = jogadoresFiltrados.slice(indexOfFirst, indexOfLast)

  useEffect(() => {
    if (paginaAtual > totalPaginas) {
      setPaginaAtual(1)
    }
  }, [paginaAtual, totalPaginas])

  const limparFiltros = () => {
    setFiltroNome('')
    setFiltroPosicao('')
    setFiltroOverallMin('')
    setFiltroOverallMax('')
    setFiltroValorMax('')
    setFiltroNacionalidade('')
    setFiltroClube('')
    setFiltroClubeAtual('')
    setOrdenarPor('')
    setPaginaAtual(1)
  }

  if (!user) return <p className="mt-10 text-center text-white">🔒 Carregando sessão...</p>
  if (loading)
    return (
      <main className="min-h-screen bg-[#050b16] p-4">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/[0.05]" />
          ))}
        </div>
      </main>
    )
  if (erro) return <p className="mt-10 text-center text-red-500">{erro}</p>

  const mercadoFechado = marketStatus === 'fechado'

  const valorModalCompra = jogadorParaComprar
    ? calcularValorComDesgaste(jogadorParaComprar.valor, jogadorParaComprar.data_listagem ?? null)
    : 0

  const mediaOverall =
    jogadores.length > 0
      ? Math.round(jogadores.reduce((acc, j) => acc + Number(j.overall || 0), 0) / jogadores.length)
      : 0

  const maisCaro =
    jogadores.length > 0 ? jogadores.reduce((prev, curr) => (curr.valor > prev.valor ? curr : prev), jogadores[0]) : null

  return (
    <>
      <Toaster position="top-center" />

      <main className="min-h-screen overflow-x-hidden bg-[#050b16] text-white">
        <div className="border-b border-white/10 bg-black/40 backdrop-blur-xl">
          <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-4 sm:py-5">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div
                  className={[
                    'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]',
                    mercadoFechado
                      ? 'border-red-500/20 bg-red-500/10 text-red-300'
                      : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
                  ].join(' ')}
                >
                  {mercadoFechado ? 'Janela fechada' : 'Janela aberta'}
                </div>

                <div className="mt-4 flex items-center gap-4">
                  <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-14 w-14 rounded-2xl object-cover shadow-[0_0_35px_rgba(234,179,8,0.35)] ring-1 ring-yellow-300/40 sm:h-20 sm:w-20" />
                <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
                  <span className="bg-gradient-to-r from-yellow-300 via-emerald-300 to-lime-300 bg-clip-text text-transparent">
                    MERCADO DE TRANSFERÊNCIAS
                  </span>
                </h1>
                </div>

                <p className="mt-3 max-w-2xl text-sm text-white/65">
                  Negocie, filtre, compare e fortaleça seu elenco com jogadores listados no mercado.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                <span
                  className={[
                    'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold ring-1 ring-inset',
                    mercadoFechado
                      ? 'bg-red-500/10 text-red-300 ring-red-500/30'
                      : 'bg-green-500/10 text-green-300 ring-green-500/30',
                  ].join(' ')}
                >
                  {mercadoFechado ? '🔒 Janela de transferências fechada' : '🟢 Janela de transferências aberta'}
                </span>

                {isAdmin && (
                  <>
                    <button
                      onClick={toggleMarketStatus}
                      disabled={loading}
                      className={[
                        'w-full rounded-2xl px-4 py-2.5 text-sm font-bold transition sm:w-auto',
                        !mercadoAbertoManual
                          ? 'bg-green-600 text-white hover:bg-green-700'
                          : 'bg-yellow-500 text-black hover:bg-yellow-400',
                      ].join(' ')}
                    >
                      {loading ? 'Processando...' : !mercadoAbertoManual ? 'Liberar mercado' : 'Fechar manualmente'}
                    </button>

                    <button
                      type="button"
                      onClick={() => document.getElementById('input-xlsx-upload')?.click()}
                      disabled={uploadLoading || mercadoFechado}
                      className={[
                        'w-full rounded-2xl px-4 py-2.5 text-sm font-bold transition sm:w-auto',
                        uploadLoading ? 'bg-gray-700 text-gray-300' : 'bg-blue-600 text-white hover:bg-blue-700',
                        mercadoFechado ? 'cursor-not-allowed opacity-60' : '',
                      ].join(' ')}
                    >
                      {uploadLoading ? 'Importando...' : 'Importar planilha'}
                    </button>

                    <input
                      id="input-xlsx-upload"
                      type="file"
                      accept=".xlsx, .xls"
                      onChange={handleFileUpload}
                      disabled={uploadLoading || mercadoFechado}
                      className="hidden"
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-4 sm:py-6">
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ResumoCard titulo="Saldo disponível" valor={formatarValor(saldo)} subtitulo="Caixa atual do seu clube" />
            <ResumoCard titulo="Jogadores no mercado" valor={String(jogadores.length)} subtitulo="Total de atletas listados" />
            <ResumoCard titulo="Overall médio" valor={String(mediaOverall)} subtitulo="Nível médio dos jogadores" />
            <ResumoCard titulo="Mais caro" valor={maisCaro ? formatarValor(maisCaro.valor) : '—'} subtitulo={maisCaro ? maisCaro.nome : 'Sem dados'} />
          </div>

          <div className="mb-6 rounded-3xl border border-white/10 bg-white/[0.06] p-4 shadow-xl backdrop-blur-md">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">Janela do mercado</h2>
                <p className="mt-1 text-sm text-white/60">
                  {mercadoFechado
                    ? mercadoMotivoFechado || 'O mercado está fechado no momento.'
                    : 'O mercado está aberto para compras.'}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-white/70 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                    <span className="text-white/45">Abre em:</span>{' '}
                    <strong className="text-emerald-300">{formatarDataHora(mercadoAbreEm)}</strong>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                    <span className="text-white/45">Fecha em:</span>{' '}
                    <strong className="text-red-300">{formatarDataHora(mercadoFechaEm)}</strong>
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="grid w-full gap-3 lg:max-w-2xl lg:grid-cols-[1fr_1fr_auto_auto]">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.14em] text-white/45">
                      Abrir em
                    </label>
                    <input
                      type="datetime-local"
                      value={inputAbreEm}
                      onChange={(e) => setInputAbreEm(e.target.value)}
                      className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.14em] text-white/45">
                      Fechar em
                    </label>
                    <input
                      type="datetime-local"
                      value={inputFechaEm}
                      onChange={(e) => setInputFechaEm(e.target.value)}
                      className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
                    />
                  </div>

                  <button
                    onClick={salvarHorarioMercado}
                    disabled={loadingSalvarHorario}
                    className="self-end rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-black text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loadingSalvarHorario ? 'Salvando...' : 'Salvar horário'}
                  </button>

                  <button
                    onClick={limparHorarioMercado}
                    disabled={loadingSalvarHorario}
                    className="self-end rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm font-black text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Limpar
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-3 shadow-xl backdrop-blur-md sm:p-4">
            <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">Filtros do mercado</h2>
                <p className="text-sm text-white/60">Refine sua busca para encontrar exatamente o perfil que deseja.</p>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-gray-300 ring-1 ring-white/10">
                  {totalResultados} resultado(s)
                </span>
                <button
                  onClick={limparFiltros}
                  className="rounded-xl border border-white/10 bg-gray-800 px-3 py-2 text-sm transition hover:bg-gray-700"
                >
                  Limpar filtros
                </button>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              {([
                { id: 'livres' as const, rotulo: `🆓 Mercado livre (${jogadores.length})` },
                { id: 'clubes' as const, rotulo: `🏟️ Jogadores dos clubes (${jogadoresClubes.length})` },
              ]).map((op) => (
                <button
                  key={op.id}
                  onClick={() => { setFonte(op.id); resetarPagina() }}
                  className={[
                    'rounded-2xl px-3 py-3 text-sm font-black transition',
                    fonte === op.id
                      ? 'bg-gradient-to-r from-emerald-400 to-lime-300 text-black shadow-lg shadow-emerald-500/25'
                      : 'border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white',
                  ].join(' ')}
                >
                  {op.rotulo}
                </button>
              ))}
            </div>
            <p className="mb-4 text-xs text-white/55">
              {fonte === 'livres'
                ? 'Jogador livre: compra direta de 100% dos direitos com a janela aberta — sem percentual. Filtre pelo clube de origem.'
                : 'Qualquer jogador existente na liga: filtre pelo clube atual ou de origem e faça proposta — dinheiro ou percentual dos direitos. Proposta entre clubes continua mesmo com a janela fechada.'}
            </p>

            <div className="mb-4 flex flex-wrap gap-2">
              {['', 'GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'MD', 'ME', 'PD', 'PE', 'ATA'].map((pos) => (
                <button
                  key={pos || 'todas'}
                  onClick={() => { setFiltroPosicao(pos); resetarPagina() }}
                  className={[
                    'rounded-full px-3.5 py-1.5 text-xs font-black transition',
                    filtroPosicao === pos
                      ? 'bg-gradient-to-r from-emerald-400 to-lime-300 text-black shadow-lg shadow-emerald-500/25'
                      : 'border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white',
                  ].join(' ')}
                >
                  {pos || 'Todas'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                placeholder="🔎 Buscar por nome ou clube (sem acento)"
                value={filtroNome}
                onChange={(e) => {
                  setFiltroNome(e.target.value)
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition placeholder:text-gray-500 focus:border-green-500"
              />

              <select
                value={filtroPosicao}
                onChange={(e) => {
                  setFiltroPosicao(e.target.value)
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
              >
                <option value="">Todas as posições</option>
                <option value="GOL">Goleiro</option>
                <option value="ZAG">Zagueiro</option>
                <option value="LE">Lateral Esquerdo</option>
                <option value="LD">Lateral Direito</option>
                <option value="VOL">Volante</option>
                <option value="MC">Meio Campo</option>
                <option value="MD">Meia Direita</option>
                <option value="ME">Meia Esquerda</option>
                <option value="PD">Ponta Direita</option>
                <option value="PE">Ponta Esquerda</option>
                <option value="SA">Segundo Atacante</option>
                <option value="ATA">Atacante</option>
                <option value="MEI">Meia Ofensivo</option>
              </select>

              <input
                type="text"
                placeholder="🌎 Filtrar por nacionalidade"
                value={filtroNacionalidade}
                onChange={(e) => {
                  setFiltroNacionalidade(e.target.value)
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition placeholder:text-gray-500 focus:border-green-500"
              />

              <select
                value={filtroClube}
                onChange={(e) => {
                  setFiltroClube(e.target.value)
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
              >
                <option value="">🌍 Clube de origem: todos</option>
                {clubesMercado.map(([clube, qtd]) => (
                  <option key={clube} value={clube}>{clube} ({qtd})</option>
                ))}
              </select>

              {fonte === 'clubes' && (
                <select
                  value={filtroClubeAtual}
                  onChange={(e) => { setFiltroClubeAtual(e.target.value); resetarPagina() }}
                  className="w-full rounded-2xl border border-emerald-400/30 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
                >
                  <option value="">🏟️ Clube atual na liga: todos</option>
                  {clubesAtuais.map((t) => (
                    <option key={t.id} value={t.id}>{t.nome} ({t.qtd})</option>
                  ))}
                </select>
              )}

              <select
                value={ordenarPor}
                onChange={(e) => {
                  setOrdenarPor(e.target.value)
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition focus:border-green-500"
              >
                <option value="">Ordenar...</option>
                <option value="valor_asc">Valor ↑</option>
                <option value="valor_desc">Valor ↓</option>
                <option value="overall_asc">Overall ↑</option>
                <option value="overall_desc">Overall ↓</option>
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="OVR mín"
                  value={filtroOverallMin}
                  onChange={(e) => {
                    setFiltroOverallMin(e.target.value === '' ? '' : Number(e.target.value))
                    resetarPagina()
                  }}
                  className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition placeholder:text-gray-500 focus:border-green-500"
                  min={0}
                  max={99}
                />
                <input
                  type="number"
                  placeholder="OVR máx"
                  value={filtroOverallMax}
                  onChange={(e) => {
                    setFiltroOverallMax(e.target.value === '' ? '' : Number(e.target.value))
                    resetarPagina()
                  }}
                  className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition placeholder:text-gray-500 focus:border-green-500"
                  min={0}
                  max={99}
                />
              </div>

              <input
                type="number"
                placeholder="💰 Valor máx (R$)"
                value={filtroValorMax}
                onChange={(e) => {
                  setFiltroValorMax(e.target.value === '' ? '' : Number(e.target.value))
                  resetarPagina()
                }}
                className="w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none transition placeholder:text-gray-500 focus:border-green-500"
                min={0}
              />

              <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-gray-800 px-3 py-2 sm:justify-start">
                <label className="text-sm text-gray-300">Por página</label>
                <select
                  value={itensPorPagina}
                  onChange={(e) => {
                    setItensPorPagina(Number(e.target.value))
                    setPaginaAtual(1)
                  }}
                  className="rounded-xl border border-white/10 bg-gray-900 px-3 py-2 text-sm outline-none transition focus:border-green-500"
                >
                  <option value={20}>20</option>
                  <option value={40}>40</option>
                  <option value={80}>80</option>
                  <option value={120}>120</option>
                </select>
              </div>
            </div>

            {isAdmin && (
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/20 p-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  onClick={solicitarExcluirSelecionados}
                  disabled={loadingExcluir}
                  className={[
                    'w-full rounded-xl px-4 py-2 text-sm font-semibold transition sm:w-auto',
                    loadingExcluir ? 'bg-gray-700 text-gray-300' : 'bg-red-600 text-white hover:bg-red-700',
                  ].join(' ')}
                >
                  {loadingExcluir ? 'Excluindo...' : `🗑️ Excluir Selecionados (${selecionados.length})`}
                </button>

                <div className="grid w-full grid-cols-[auto_1fr_auto_1fr] items-center gap-2 rounded-xl border border-white/10 bg-gray-800 px-3 py-2 sm:w-auto">
                  <span className="text-sm text-gray-300">Excluir OVR</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={excluirOverallMin}
                    onChange={(e) => setExcluirOverallMin(Number(e.target.value))}
                    className="w-full min-w-0 rounded-md border border-white/10 bg-gray-900 px-2 py-1 text-sm outline-none"
                  />
                  <span className="text-sm text-gray-400">até</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={excluirOverallMax}
                    onChange={(e) => setExcluirOverallMax(Number(e.target.value))}
                    className="w-full min-w-0 rounded-md border border-white/10 bg-gray-900 px-2 py-1 text-sm outline-none"
                  />
                  <button
                    onClick={solicitarExcluirPorFaixa}
                    disabled={loadingExcluirFaixa}
                    className={[
                      'col-span-4 rounded-lg px-3 py-1.5 text-sm font-semibold transition sm:col-span-1',
                      loadingExcluirFaixa ? 'bg-gray-700 text-gray-300' : 'bg-red-600 text-white hover:bg-red-700',
                    ].join(' ')}
                  >
                    {loadingExcluirFaixa ? 'Processando...' : 'Excluir por OVR'}
                  </button>
                </div>

                {msg && <span className="text-sm text-gray-300">{msg}</span>}
              </div>
            )}
          </div>

          <Paginacao
            paginaAtual={paginaSegura}
            totalPaginas={totalPaginas}
            totalResultados={totalResultados}
            exibindo={jogadoresPaginados.length}
            onChange={irParaPagina}
          />

          {fonte === 'clubes' && (
            <div className="mt-6 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
              {jogadoresPaginados.length > 0 ? jogadoresPaginados.map((jogador) => {
                const idStr = String(jogador.id)
                const meuClube = String(jogador.id_time || '') === String(user?.id_time || '')
                const aberta = propostaAbertaId === idStr
                const tp = tipoProposta[idStr] || 'dinheiro'
                const temPendente = pendentes.some((pp) => String(pp.jogador_id) === idStr)
                const origem = clubeRealComLiga(jogador.time_origem) || jogador.time_origem || ''
                return (
                  <div key={idStr} className="w-full">
                    <div className={`flex items-center gap-3 rounded-2xl border p-2.5 transition ${aberta ? 'border-emerald-400/70 bg-emerald-400/10' : 'border-white/10 bg-black/30'}`}>
                      <ImagemComFallback
                        src={proxyFoto(jogador.imagem_url || jogador.foto)}
                        alt={jogador.nome}
                        playerName={jogador.nome}
                        position={jogador.posicao}
                        overall={jogador.overall ?? undefined}
                        width={56}
                        height={72}
                        className="h-[72px] w-14 shrink-0 rounded-xl object-cover object-[center_18%] ring-1 ring-white/15"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-black leading-tight text-white">{jogador.nome}</div>
                        <div className="mt-0.5 text-xs font-bold text-white/70">
                          <span className="text-yellow-300">{jogador.overall ?? '--'}</span> {jogador.posicao}
                          {origem ? <span className="font-semibold text-white/50"> • {origem}</span> : null}
                        </div>
                        <div className="mt-0.5 truncate text-xs font-black text-emerald-300">
                          {formatarValor(Number(jogador.valor || 0))}
                          <span className="ml-2 font-bold text-amber-200/90">📄 Multa: {formatarValor(multaRescisoria(jogador.valor, jogador.overall))}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-black uppercase tracking-wide">
                          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-200 ring-1 ring-sky-400/30">🏟️ {jogador.clube_atual}</span>
                          {(jogador.percentual ?? 100) < 100 && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200 ring-1 ring-amber-400/30">Direitos {jogador.percentual}%</span>
                          )}
                          {temPendente && <span className="rounded-full bg-yellow-400 px-2 py-0.5 text-black">Proposta pendente</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={meuClube}
                        onClick={() => {
                          setPropostaAbertaId(aberta ? '' : idStr)
                          setTipoProposta((prev) => ({ ...prev, [idStr]: prev[idStr] ?? 'dinheiro' }))
                          setPercentualProposta((prev) => ({ ...prev, [idStr]: prev[idStr] ?? '80' }))
                        }}
                        className="shrink-0 rounded-xl bg-emerald-500 px-3 py-2.5 text-[11px] font-black uppercase tracking-wide text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
                      >
                        {meuClube ? 'Seu clube' : aberta ? 'Fechar' : 'Fazer proposta'}
                      </button>
                    </div>
                    {aberta && !meuClube && (
                      <div className="mt-2.5 space-y-3 rounded-3xl border border-white/10 bg-white/[0.055] p-4">
                        <div>
                          <label className="text-xs font-semibold text-white/70">Tipo de proposta</label>
                          <select
                            className="mt-1 w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none focus:border-green-500"
                            value={tp}
                            onChange={(e) => setTipoProposta((prev) => ({ ...prev, [idStr]: e.target.value as 'dinheiro' | 'comprar_percentual' }))}
                          >
                            <option value="dinheiro">💰 Apenas dinheiro (100%)</option>
                            <option value="comprar_percentual">📈 Comprar percentual dos direitos</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-white/70">Valor oferecido (R$)</label>
                          <input
                            type="number"
                            className="mt-1 w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none focus:border-green-500"
                            value={valorProposta[idStr] || ''}
                            onChange={(e) => setValorProposta((prev) => ({ ...prev, [idStr]: e.target.value }))}
                            placeholder={`Valor atual: ${formatarValor(Number(jogador.valor || 0))}`}
                          />
                        </div>
                        {tp === 'comprar_percentual' && (
                          <div>
                            <label className="text-xs font-semibold text-white/70">Percentual desejado (%)</label>
                            <input
                              type="number" min={1} max={100}
                              className="mt-1 w-full rounded-2xl border border-white/10 bg-gray-800 px-4 py-3 text-sm outline-none focus:border-green-500"
                              value={percentualProposta[idStr] || ''}
                              onChange={(e) => setPercentualProposta((prev) => ({ ...prev, [idStr]: e.target.value }))}
                              placeholder="Ex: 80"
                            />
                            <p className="mt-1 text-[11px] text-white/50">Máximo 2 clubes donos: comprar 80% deixa o vendedor com 20% de uma futura venda.</p>
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={!!enviandoProposta[idStr]}
                          onClick={() => enviarPropostaClube(jogador)}
                          className="w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-black transition hover:bg-emerald-400 disabled:opacity-60"
                        >
                          {enviandoProposta[idStr] ? 'Enviando...' : 'Enviar proposta'}
                        </button>
                        <p className="text-[11px] text-white/45">
                          {mercadoFechado
                            ? 'Janela fechada: proposta entre clubes continua; compra no mercado livre e multa só com a janela aberta.'
                            : 'Janela aberta. Troca com jogadores continua em Negociações.'}
                        </p>
                      </div>
                    )}
                  </div>
                )
              }) : (
                <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-10 text-center xl:col-span-2">
                  <p className="text-gray-300">Nenhum jogador encontrado com os filtros atuais.</p>
                </div>
              )}
            </div>
          )}

          {fonte === 'livres' && (
          <div className="mt-6 grid grid-cols-4 justify-items-stretch gap-2 px-0 sm:grid-cols-5 sm:gap-3 lg:grid-cols-6 xl:grid-cols-8">
            {jogadoresPaginados.length > 0 ? (
              jogadoresPaginados.map((jogador) => (
                <div
                  key={String(jogador.id)}
                  style={{ animationDelay: `${Math.min(jogadoresPaginados.indexOf(jogador), 11) * 45}ms` }}
                  className="pl-rise relative flex w-full min-w-0 flex-col items-stretch justify-start overflow-visible"
                >
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => toggleSelecionado(jogador.id)}
                      className={[
                        'absolute right-1.5 top-1.5 z-30 flex h-7 w-7 items-center justify-center rounded-lg border text-sm font-black shadow-lg backdrop-blur-md transition',
                        selecionados.includes(jogador.id)
                          ? 'border-red-400/60 bg-red-500/30 text-white'
                          : 'border-white/20 bg-black/45 text-white hover:bg-white/15',
                      ].join(' ')}
                      title="Selecionar para excluir"
                    >
                      {selecionados.includes(jogador.id) ? '✓' : '+'}
                    </button>
                  )}

                  <CardJogador
                    compacta
                    modo="mercado"
                    selecionado={selecionados.includes(jogador.id)}
                    onToggleSelecionado={isAdmin ? () => toggleSelecionado(jogador.id) : undefined}
                    onComprar={() => solicitarCompra(jogador)}
                    loadingComprar={loadingComprarId === jogador.id}
                    mercadoFechado={mercadoFechado}
                    jogador={{
                      id: jogador.id,
                      nome: jogador.nome,
                      overall: jogador.overall ?? 0,
                      posicao: jogador.posicao,
                      nacionalidade: jogador.nacionalidade ?? undefined,
                      time_origem: jogador.time_origem ?? undefined,
                      imagem_url: jogador.imagem_url ?? jogador.foto ?? jogador.link_sofifa ?? undefined,
                      link_sofifa: jogador.link_sofifa ?? undefined,
                      foto: jogador.foto ?? undefined,
                      valor: calcularValorComDesgaste(jogador.valor, jogador.data_listagem ?? null),
                      salario: salarioCompra(
                        jogador.salario,
                        calcularValorComDesgaste(jogador.valor, jogador.data_listagem ?? null)
                      ),

                      pace: jogador.pace ?? jogador.pac ?? jogador.ritmo ?? null,
                      shooting: jogador.shooting ?? jogador.sho ?? jogador.finalizacao ?? null,
                      passing: jogador.passing ?? jogador.pas ?? jogador.passe ?? null,
                      dribbling: jogador.dribbling ?? jogador.dri ?? jogador.drible ?? null,
                      defending: jogador.defending ?? jogador.def ?? jogador.defesa ?? null,
                      physical: jogador.physical ?? jogador.phy ?? jogador.fisico ?? null,

                      pac: jogador.pac ?? jogador.pace ?? jogador.ritmo ?? null,
                      sho: jogador.sho ?? jogador.shooting ?? jogador.finalizacao ?? null,
                      pas: jogador.pas ?? jogador.passing ?? jogador.passe ?? null,
                      dri: jogador.dri ?? jogador.dribbling ?? jogador.drible ?? null,
                      def: jogador.def ?? jogador.defending ?? jogador.defesa ?? null,
                      phy: jogador.phy ?? jogador.physical ?? jogador.fisico ?? null,
                    }}
                  />
                  <Link
                    href={`/jogador/${jogador.id}`}
                    className="mt-1.5 flex h-8 w-full items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-1 text-center text-[10px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/20"
                  >
                    📋 Ficha técnica
                  </Link>
                  <button
                    type="button"
                    onClick={() => solicitarCompra(jogador)}
                    className="mt-1.5 flex h-8 w-full items-center justify-center rounded-lg bg-emerald-500 px-1 text-center text-[10px] font-black uppercase tracking-wide text-black transition hover:bg-emerald-400"
                  >
                    Fazer proposta
                  </button>
                </div>
              ))
            ) : (
              <div className="col-span-full rounded-3xl border border-white/10 bg-white/[0.04] p-10 text-center">
                <div className="text-2xl">🧐</div>
                <p className="mt-3 text-gray-300">Nenhum jogador encontrado com os filtros atuais.</p>
                <p className="mt-1 text-sm text-gray-500">Tente limpar os filtros ou ajustar a busca.</p>
              </div>
            )}
          </div>
          )}

          <Paginacao
            paginaAtual={paginaSegura}
            totalPaginas={totalPaginas}
            totalResultados={totalResultados}
            exibindo={jogadoresPaginados.length}
            onChange={irParaPagina}
          />
        </div>
      </main>

      <ModalConfirm
        visible={modalComprarVisivel}
        titulo="Confirmar Compra"
        mensagem={
          jogadorParaComprar
            ? `Comprar 100% dos direitos de ${jogadorParaComprar.nome} por ${formatarValor(valorModalCompra)}? Jogador livre não vende percentual. Seu saldo vai de ${formatarValor(saldo)} para ${formatarValor(saldo - valorModalCompra)}.`
            : 'Deseja confirmar a compra?'
        }
        onConfirm={confirmarCompra}
        onCancel={() => {
          setModalComprarVisivel(false)
          setJogadorParaComprar(null)
        }}
        loading={loadingComprarId !== null}
      />

      <ModalConfirm
        visible={modalExcluirVisivel}
        titulo="Confirmar Exclusão"
        mensagem={`Tem certeza que deseja excluir ${selecionados.length} jogador(es)?`}
        onConfirm={confirmarExcluirSelecionados}
        onCancel={() => setModalExcluirVisivel(false)}
        loading={loadingExcluir}
      />

      <ModalConfirm
        visible={modalExcluirFaixaVisivel}
        titulo="Excluir por faixa de OVR"
        mensagem={`Excluir todos os jogadores com OVR entre ${excluirOverallMin} e ${excluirOverallMax}? Esta ação não pode ser desfeita.`}
        onConfirm={confirmarExcluirPorFaixa}
        onCancel={() => setModalExcluirFaixaVisivel(false)}
        loading={loadingExcluirFaixa}
      />
    </>
  )
}
