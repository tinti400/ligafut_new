'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { useAdmin } from '@/hooks/useAdmin'
import { lerSessao } from '@/utils/sessao'
import { corMoral } from '@/utils/moral'
import { beneficiosPatrocinio } from '@/utils/patrocinioRegras'
import { getLigaAtivaId } from '@/utils/ligaAtiva'

/** === Supabase (client) === */
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

/** === Tipos === */
interface Time {
  nome: string
  logo_url: string
}
interface ClassificacaoItem {
  id_time: string
  pontos: number
  vitorias: number
  empates: number
  derrotas: number
  gols_pro: number
  gols_contra: number
  jogos: number
  saldo_gols?: number
  divisao: number
  dono?: string | null
  times: Time
  pontos_deduzidos?: number
  pontos_ajustados?: number
}

/** === Premiação (escalonada entre divisões) ===
 * - 1ª divisão: campeão = 250 mi
 * - Por posição: -8% a cada posição abaixo (0.92^(pos-1))
 * - Entre divisões (auto): fator escolhido p/ garantir degrau:
 *     último pago da Div N  >  campeão da Div N+1
 *     último pago da Div N+1 > campeão da Div N+2
 *
 * Obs: usamos margem (0.98) para manter estritamente menor.
 */
const DIV1_CHAMPION = 250_000_000
const POS_DROP_FACTOR = 0.92         // -8% por posição
const MAX_POSICOES = 10              // pagamos até esta posição

// Limite teórico entre divisões: campeão da div (d+1) < 10º da div d
// => DIV_FACTOR < POS_DROP_FACTOR^(MAX_POSICOES-1)
// Aplicamos margem de segurança (0.98) para garantir estrito:
const SAFE_DIV_FACTOR = Math.pow(POS_DROP_FACTOR, Math.max(0, MAX_POSICOES - 1)) * 0.98
const DIV_DROP_FACTOR = SAFE_DIV_FACTOR

function premioDaPosicao(pos: number, divisao: number) {
  if (pos <= 0) return 0
  const fatorPos = Math.pow(POS_DROP_FACTOR, pos - 1)
  const fatorDivisao = Math.pow(DIV_DROP_FACTOR, Math.max(0, (divisao ?? 1) - 1))
  const valor = Math.round(DIV1_CHAMPION * fatorPos * fatorDivisao)
  return Math.max(0, valor)
}

const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

const compararClassificacao = (a: ClassificacaoItem, b: ClassificacaoItem) =>
  (b.pontos_ajustados ?? b.pontos) - (a.pontos_ajustados ?? a.pontos) ||
  b.vitorias - a.vitorias ||
  (b.gols_pro - b.gols_contra) - (a.gols_pro - a.gols_contra) ||
  b.gols_pro - a.gols_pro ||
  a.times.nome.localeCompare(b.times.nome)

export default function ClassificacaoPage() {
  const [classificacao, setClassificacao] = useState<ClassificacaoItem[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)

  const [pagando, setPagando] = useState(false)
  const [pagandoTudo, setPagandoTudo] = useState(false)

  // Temporada atual = maior temporada com rodadas nesta liga (a virada gera
  // as fixtures da seguinte e a temporada incrementa sozinha).
  const [temporadaSelecionada, setTemporadaSelecionada] = useState<number>(1)
  const [temporadasDisponiveis, setTemporadasDisponiveis] = useState<number[]>([1])
  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await supabase
          .from('rodadas')
          .select('temporada')
          .order('temporada', { ascending: false })
          .limit(1)
        const atual = Number(data?.[0]?.temporada || 1)
        if (atual > 1) {
          setTemporadasDisponiveis(Array.from({ length: atual }, (_, i) => i + 1))
          setTemporadaSelecionada(atual)
        }
      } catch {}
    })()
  }, [])
  const [divisaoSelecionada, setDivisaoSelecionada] = useState<number | null>(1)

  const [jaPagoDivisao, setJaPagoDivisao] = useState<boolean>(false)
  const [mostrarTodasDivisoes, setMostrarTodasDivisoes] = useState<boolean>(false)

  const { isAdmin, loading } = useAdmin()
  const [ehDonoDaLiga, setEhDonoDaLiga] = useState(false)
  // Premiação só pro administrador: master (isAdmin) ou dono da liga ativa.
  const podeVerPremiacao = isAdmin || ehDonoDaLiga
  useEffect(() => {
    ;(async () => {
      try {
        const sessao = lerSessao()
        const ligaId = localStorage.getItem('liga_id') || sessao?.liga_id || ''
        if (!sessao?.usuario || !ligaId) return
        const { data } = await supabase
          .from('plataforma_ligas')
          .select('dono_usuario')
          .eq('id', ligaId)
          .maybeSingle()
        setEhDonoDaLiga(
          !!data && String((data as any).dono_usuario || '').toLowerCase() === sessao.usuario.toLowerCase()
        )
      } catch { setEhDonoDaLiga(false) }
    })()
  }, [])
  const [meuTimeId, setMeuTimeId] = useState<string>('')
  const [formaRecente, setFormaRecente] = useState<Record<string, ('V'|'E'|'D')[]>>({})
  const [moralClubes, setMoralClubes] = useState<Record<string, { torcida: number; diretoria: number }>>({})
  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await supabase.from('times').select('id,moral_torcida,moral_diretoria')
        const mapa: Record<string, { torcida: number; diretoria: number }> = {}
        for (const t of data || []) mapa[String((t as any).id)] = { torcida: Number((t as any).moral_torcida ?? 50), diretoria: Number((t as any).moral_diretoria ?? 50) }
        setMoralClubes(mapa)
      } catch {}
    })()
  }, [])
  useEffect(() => { try { setMeuTimeId(lerSessao()?.time_id || '') } catch {} }, [])
  useEffect(() => {
    ;(async () => {
      try {
        const resultados: { rodada: number; m: string; v: string; gm: number; gv: number }[] = []
        const { data: lj } = await supabase.from('liga_jogos')
          .select('rodada,id_time1,id_time2,gols_time1,gols_time2')
          .not('gols_time1','is',null).not('gols_time2','is',null)
          .order('rodada',{ascending:true})
        for (const j of lj || []) resultados.push({rodada:Number(j.rodada||0),m:String(j.id_time1),v:String(j.id_time2),gm:Number(j.gols_time1),gv:Number(j.gols_time2)})
        if (resultados.length===0) {
          const { data: rd } = await supabase.from('rodadas').select('numero,jogos').eq('temporada',temporadaSelecionada).order('numero',{ascending:true})
          for (const r of rd || []) for (const j of (r.jogos||[])) if (j.gols_mandante!=null&&j.gols_visitante!=null)
            resultados.push({rodada:Number(r.numero||0),m:String(j.mandante),v:String(j.visitante),gm:Number(j.gols_mandante),gv:Number(j.gols_visitante)})
        }
        const mapa: Record<string,('V'|'E'|'D')[]> = {}
        for (const r of resultados.sort((a,b)=>a.rodada-b.rodada)) {
          const resM = r.gm>r.gv?'V':r.gm<r.gv?'D':'E'; const resV = r.gv>r.gm?'V':r.gv<r.gm?'D':'E'
          ;(mapa[r.m] ??= []).push(resM as any); (mapa[r.v] ??= []).push(resV as any)
        }
        for (const k of Object.keys(mapa)) mapa[k]=mapa[k].slice(-5)
        setFormaRecente(mapa)
      } catch { setFormaRecente({}) }
    })()
  }, [temporadaSelecionada])

  /** -- punições -> mapa id_time -> soma -- */
  async function carregarDeducoesPorTime() {
    const { data, error } = await supabase
      .from('punicoes')
      .select('id_time, pontos_retirados, valor')
      .eq('ativo', true)
      .eq('tipo_punicao', 'desconto_pontos')

    if (error) throw error

    const mapa = new Map<string, number>()
    for (const p of (data || []) as any[]) {
      const v = Number(p.pontos_retirados ?? p.valor ?? 0)
      if (Number.isFinite(v) && v > 0) {
        mapa.set(p.id_time, (mapa.get(p.id_time) || 0) + Math.floor(v))
      }
    }
    return mapa
  }

  /** -- busca classificação + aplica deduções -- */
  const fetchDados = async (temporada: number) => {
    try {
      setCarregando(true)
      setErro(null)

      const res = await fetch(`/api/classificacao-liga?temporada=${temporada}&ligaId=${encodeURIComponent(localStorage.getItem('liga_id') || '')}`)
      if (!res.ok) throw new Error('classificacao-liga indisponível')
      const base = (await res.json()) as ClassificacaoItem[]

      const deducoes = await carregarDeducoesPorTime()
      const ajustada: ClassificacaoItem[] = (base || []).map((it) => {
        const ded = deducoes.get(it.id_time) || 0
        const ptsAjust = Math.max(0, (it.pontos || 0) - ded)
        return {
          ...it,
          saldo_gols: (it.gols_pro || 0) - (it.gols_contra || 0),
          pontos_deduzidos: ded,
          pontos_ajustados: ptsAjust,
        }
      })

      setClassificacao(ajustada)
    } catch (err: any) {
      console.error('Erro ao buscar classificação:', err)
      setErro('Não foi possível carregar a classificação agora. Tente recarregar a página.')
    } finally {
      setCarregando(false)
    }
  }

  /** -- checagem duplicidade por divisão -- */
  async function jaPagoDaDivisao(div: number): Promise<boolean> {
    const like = `%Premiação Divisão ${div} • Temporada ${temporadaSelecionada}%`
    const { data, error } = await supabase
      .from('movimentacoes_financeiras')
      .select('id')
      .eq('tipo', 'entrada')
      .ilike('descricao', like)
      .limit(1)
    // Em erro de checagem, bloqueia (true): liberar pagaria premiação em dobro.
    if (error) return true
    return (data?.length || 0) > 0
  }

  const checarSeJaPago = async () => {
    if (!divisaoSelecionada) return
    setJaPagoDivisao(await jaPagoDaDivisao(divisaoSelecionada))
  }

  useEffect(() => {
    fetchDados(temporadaSelecionada)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [temporadaSelecionada])

  useEffect(() => {
    checarSeJaPago()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisaoSelecionada, temporadaSelecionada, classificacao.length])

  /** -- agrupamentos/derivações -- */
  const classificacaoPorDivisao = useMemo(() => {
    const map: Record<number, ClassificacaoItem[]> = {}

    for (const item of classificacao) {
      const d = Number(item.divisao ?? 0)

      // Mantém a classificação limpa: não mostra Divisão 0, 99 ou valores inválidos.
      // Assim cada página/aba exibe somente os times da divisão real.
      if (!Number.isFinite(d) || d <= 0 || d === 99) continue

      // Só clube com usuário vinculado entra na tabela (e no pódio).
      if (!item.dono) continue

      map[d] ??= []
      map[d].push(item)
    }

    return map
  }, [classificacao])

  const divisoesDisponiveis = useMemo(
    () => Object.keys(classificacaoPorDivisao).map(Number).sort((a, b) => a - b),
    [classificacaoPorDivisao]
  )

  useEffect(() => {
    if (divisoesDisponiveis.length === 0) return
    if (!divisaoSelecionada || !divisoesDisponiveis.includes(divisaoSelecionada)) {
      setDivisaoSelecionada(divisoesDisponiveis[0])
    }
  }, [divisoesDisponiveis, divisaoSelecionada])

  const timesDaDivisao = useMemo(() => {
    if (!divisaoSelecionada) return []
    const arr = classificacaoPorDivisao[divisaoSelecionada] || []
    return [...arr].sort(compararClassificacao)
  }, [classificacaoPorDivisao, divisaoSelecionada])

  const premiosCalculados = useMemo(() => {
    if (!divisaoSelecionada) return [] as number[]
    return timesDaDivisao.map((_, idx) => premioDaPosicao(idx + 1, divisaoSelecionada))
  }, [timesDaDivisao, divisaoSelecionada])

  const totalPremiosTop10Divisao = useMemo(
    () => premiosCalculados.slice(0, MAX_POSICOES).reduce((acc, v) => acc + (v || 0), 0),
    [premiosCalculados]
  )

  /** estimativa temporada (todas as divisões) */
  const estimativaTotalPremiosTemporada = useMemo(() => {
    return divisoesDisponiveis.reduce((acc, div) => {
      const arr = classificacaoPorDivisao[div] || []
      const limite = Math.min(MAX_POSICOES, arr.length)
      for (let i = 1; i <= limite; i++) acc += premioDaPosicao(i, div)
      return acc
    }, 0)
  }, [divisoesDisponiveis, classificacaoPorDivisao])

  /** -- helpers UI -- */
  const isPrimeiraDivisao = divisaoSelecionada === 1
  const aproveitamento = (it: ClassificacaoItem) => {
    const pts = it.pontos_ajustados ?? it.pontos
    return it.jogos > 0 ? Math.round((pts / (it.jogos * 3)) * 100) : 0
  }
  const posBadge = (pos: number) => {
    const base =
      'inline-flex items-center justify-center w-8 h-8 rounded-full text-[13px] font-black ring-2 shadow-lg'
    if (isPrimeiraDivisao) {
      if (pos === 1) return `${base} bg-gradient-to-br from-yellow-200 to-amber-500 text-black ring-yellow-200/60 shadow-yellow-500/30`
      if (pos <= 4) return `${base} bg-gradient-to-br from-emerald-400 to-green-700 text-white ring-emerald-300/40 shadow-emerald-500/25`
    } else {
      if (pos <= 2) return `${base} bg-gradient-to-br from-emerald-400 to-green-700 text-white ring-emerald-300/40 shadow-emerald-500/25`
      if (pos === 3) return `${base} bg-gradient-to-br from-sky-400 to-sky-700 text-white ring-sky-300/40`
    }
    return `${base} bg-gradient-to-br from-slate-600 to-slate-800 text-slate-100 ring-white/15`
  }
  const iconePos = (idx: number, total: number) => {
    const last = total - 1
    const pen = total - 2
    const ante = total - 3
    if (isPrimeiraDivisao) {
      if (idx === 0) return '🏆'
    } else {
      if (idx === 0 || idx === 1) return '⬆️'
      if (idx === 2) return '🎟️'
    }
    if (idx === ante) return '⚠️'
    if (idx === pen || idx === last) return '🔻'
    return ''
  }
  const linhaCor = (idx: number, total: number) => {
    const last = total - 1
    const pen = total - 2
    const ante = total - 3
    if (idx === pen || idx === last) return 'bg-red-950/40 hover:bg-red-900/40'
    if (idx === ante) return 'bg-yellow-950/40 hover:bg-yellow-900/40'
    if (isPrimeiraDivisao) {
      if (idx === 0) return 'bg-yellow-500/15 hover:bg-yellow-500/25'
      if (idx <= 3) return 'bg-green-950/40 hover:bg-green-900/40'
    } else {
      if (idx === 0 || idx === 1) return 'bg-green-950/40 hover:bg-green-900/40'
      if (idx === 2) return 'bg-sky-950/40 hover:bg-sky-900/40'
    }
    return 'hover:bg-gray-800/60'
  }

  /** -- pagamento: claim único + crédito atômico no servidor (RPC).
   * Antes lia o saldo e regravava (clique duplo/duas abas podiam pagar
   * em dobro, protegido só pela checagem de descrição na tela). Agora a
   * RPC creditar_premio_temporada reivindica a descrição na liga e só
   * credita quem reivindicou; repetição retorna ja_pago sem creditar. -- */
  async function creditarPremio(
    id_time: string,
    valor: number,
    descricao: string
  ): Promise<{ jaPago: boolean }> {
    const ligaId = getLigaAtivaId()
    if (!ligaId) throw new Error('Liga ativa não identificada.')
    const { data, error } = await supabase.rpc('creditar_premio_temporada', {
      p_liga_id: ligaId,
      p_id_time: id_time,
      p_valor: Math.round(valor),
      p_descricao: descricao,
    })
    if (error) throw new Error(`Falha ao creditar prêmio: ${error.message}`)
    if (!data?.ok) throw new Error(data?.erro || 'Falha ao creditar prêmio.')
    return { jaPago: !!data.ja_pago }
  }

  /** Temporada jogada? Valida no servidor (fixtures completas com placar)
   * antes de qualquer pagamento por posição. */
  async function validarTemporadaJogada(): Promise<{ ok: boolean; erro?: string }> {
    const ligaId = getLigaAtivaId()
    if (!ligaId) return { ok: false, erro: 'Liga ativa não identificada.' }
    try {
      const res = await fetch('/api/encerrar-temporada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ liga_id: ligaId, temporada: temporadaSelecionada, acao: 'validar' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.ok) {
        return { ok: false, erro: data?.erro || 'Temporada ainda não foi jogada por completo.' }
      }
      return { ok: true }
    } catch {
      return { ok: false, erro: 'Não foi possível validar a temporada no servidor. Nada foi pago.' }
    }
  }

  /** Bônus de título do patrocínio master C (PrimeTel: R$ 40 mi ao campeão) */
  async function bonusTituloDoCampeao(id_time: string): Promise<number> {
    const { data: esc } = await supabase.from('patrocinios_escolhidos')
      .select('id_patrocinio_master, id_patrocinio_fornecedor, id_patrocinio_secundario')
      .eq('id_time', id_time).maybeSingle()
    const ids = [esc?.id_patrocinio_master, esc?.id_patrocinio_fornecedor, esc?.id_patrocinio_secundario].filter(Boolean) as string[]
    if (!ids.length) return 0
    const { data: pats } = await supabase.from('patrocinios').select('regra').in('id', ids)
    return beneficiosPatrocinio((pats || []).map((x: any) => x.regra)).bonusTitulo
  }

  async function pagarPremiacaoDivisao() {
    if (!podeVerPremiacao) return alert('Ação restrita ao administrador da liga.')
    if (!divisaoSelecionada) return
    const arr = timesDaDivisao
    if (!arr.length) return alert('Sem dados para pagar.')
    if (jaPagoDivisao) return alert('Esta divisão/temporada já possui premiação registrada.')
    if (!arr.some((it) => Number(it.jogos || 0) > 0)) {
      return alert('Temporada sem jogos nesta divisão: premiação por posição só depois da temporada jogada.')
    }
    const validacao = await validarTemporadaJogada()
    if (!validacao.ok) return alert(`⏹️ ${validacao.erro}`)

    if (!confirm(`Confirmar pagamento da premiação da Divisão ${divisaoSelecionada} (Temporada ${temporadaSelecionada})?`)) {
      return
    }

    setPagando(true)
    try {
      for (let i = 0; i < arr.length; i++) {
        const pos = i + 1
        if (pos > MAX_POSICOES) break
        const item = arr[i]
        const premio = premioDaPosicao(pos, divisaoSelecionada) || 0
        if (premio <= 0) continue

        const descricao = `Premiação Divisão ${divisaoSelecionada} • Temporada ${temporadaSelecionada} • ${pos}º lugar`
        await creditarPremio(item.id_time, premio, descricao)
        if (pos === 1) {
          const bonusTitulo = await bonusTituloDoCampeao(item.id_time)
          if (bonusTitulo > 0) await creditarPremio(item.id_time, bonusTitulo, `🏆 Bônus de título do patrocinador master • Temporada ${temporadaSelecionada}`)
        }
      }

      alert('✅ Premiação paga com sucesso!')
      setJaPagoDivisao(true)
    } catch (e: any) {
      console.error(e)
      alert(`❌ Erro ao pagar premiação: ${e?.message || e}`)
    } finally {
      setPagando(false)
    }
  }

  async function encerrarTemporadaEPagarTudo() {
    if (!podeVerPremiacao) return alert('Ação restrita ao administrador da liga.')
    if (!divisoesDisponiveis.length) return alert('Sem divisões para pagar.')

    const confirmar = confirm(
      `Encerrar a Temporada ${temporadaSelecionada} e pagar prêmios de TODAS as divisões (${divisoesDisponiveis.length})?\n\n` +
        `Estimativa total (top ${MAX_POSICOES}/divisão): ${fmtBRL(estimativaTotalPremiosTemporada)}`
    )
    if (!confirmar) return

    // Sem temporada jogada por completo, não paga nada (antes pagava pela
    // ordem da tabela, inclusive com 0 jogos).
    const validacao = await validarTemporadaJogada()
    if (!validacao.ok) return alert(`⏹️ ${validacao.erro}`)

    setPagandoTudo(true)
    try {
      let divsPagas = 0
      let pagamentos = 0
      let totalPago = 0

      for (const div of divisoesDisponiveis) {
        const jaPago = await jaPagoDaDivisao(div)
        if (jaPago) continue

        const arr = [...(classificacaoPorDivisao[div] || [])].sort(compararClassificacao)
        const limite = Math.min(MAX_POSICOES, arr.length)

        for (let i = 0; i < limite; i++) {
          const pos = i + 1
          const premio = premioDaPosicao(pos, div)
          if (premio <= 0) continue
          const item = arr[i]
          const descricao = `Premiação Divisão ${div} • Temporada ${temporadaSelecionada} • ${pos}º lugar`
          await creditarPremio(item.id_time, premio, descricao)
          pagamentos++
          totalPago += premio
          if (pos === 1) {
            const bonusTitulo = await bonusTituloDoCampeao(item.id_time)
            if (bonusTitulo > 0) { await creditarPremio(item.id_time, bonusTitulo, `🏆 Bônus de título do patrocinador master • Temporada ${temporadaSelecionada}`); totalPago += bonusTitulo }
          }
        }
        divsPagas++
      }

      // Encerra e abre a nova temporada no servidor, escopado por liga_id;
      // se falhar, avisa sem fingir sucesso (os prêmios já foram pagos e o
      // claim atômico impede pagar de novo ao tentar outra vez).
      let virada: any = null
      try {
        const res = await fetch('/api/encerrar-temporada', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            liga_id: getLigaAtivaId(),
            temporada: temporadaSelecionada,
            acao: 'encerrar',
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok && data?.ok) virada = data
        else console.error('encerrar-temporada falhou:', res.status, data?.erro)
      } catch (e) {
        console.error('encerrar-temporada falhou:', e)
      }

      alert(
        virada
          ? `✅ Temporada ${temporadaSelecionada} encerrada e Temporada ${virada.novaTemporada} aberta!\nDivisões pagas: ${divsPagas}\nPagamentos: ${pagamentos}\nTotal: ${fmtBRL(totalPago)}\nFixtures da nova temporada: ${virada.fixturesGeradas} jogos em ${virada.rodadasGeradas} rodadas · renovados destravados: ${virada.destravados}`
          : `⚠️ Prêmios pagos (divisões: ${divsPagas}, pagamentos: ${pagamentos}, total: ${fmtBRL(totalPago)}), mas não foi possível encerrar/abrir a nova temporada no servidor. Tente encerrar novamente; a premiação não será paga em dobro.`
      )
      if (virada?.novaTemporada) {
        setTemporadasDisponiveis(
          Array.from({ length: Number(virada.novaTemporada) }, (_, i) => i + 1)
        )
        setTemporadaSelecionada(Number(virada.novaTemporada))
      }
      if (divisaoSelecionada) setJaPagoDivisao(await jaPagoDaDivisao(divisaoSelecionada))
    } catch (e: any) {
      console.error(e)
      alert(`❌ Erro ao encerrar/pagar: ${e?.message || e}`)
    } finally {
      setPagandoTudo(false)
    }
  }

  /** === UI === */
  if (erro) {
    return (
      <div className="max-w-6xl mx-auto mt-10 px-4">
        <div className="rounded-lg border border-red-500/30 bg-red-950/40 text-red-200 p-4">
          {erro}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#07111f] text-white">
      {/* Hero premium */}
      <div className="max-w-6xl mx-auto px-4 pt-8">
        <div className="pl-hero pl-rise rounded-[2rem] px-5 py-7 sm:px-8 sm:py-9 mb-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-3xl object-cover ring-2 ring-yellow-300/40 shadow-[0_0_36px_rgba(250,204,21,0.25)]" />
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-black uppercase tracking-[0.3em] text-emerald-300">ProLiga FC · Temporada {temporadaSelecionada}</p>
              <h1 className="mt-1 text-3xl sm:text-5xl font-black tracking-tight leading-none">
                <span className="bg-gradient-to-r from-yellow-300 via-amber-400 to-emerald-400 bg-clip-text text-transparent drop-shadow">Classificação</span>
              </h1>
              <p className="mt-2 text-sm text-white/65">A tabela da Master Liga, posição por posição — quem manda, quem sonha e quem luta pra não cair.</p>
            </div>
            <div className="ml-auto hidden md:block text-right shrink-0">
              <div className="text-[11px] font-black uppercase tracking-widest text-white/40">Líder</div>
              <div className="mt-1 max-w-[180px] truncate text-lg font-black text-yellow-300">{timesDaDivisao[0]?.times.nome || '—'}</div>
              <div className="text-sm font-bold text-emerald-300">{timesDaDivisao[0] ? `${timesDaDivisao[0].pontos_ajustados ?? timesDaDivisao[0].pontos} pts` : ''}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Controles */}
      <div className="max-w-6xl mx-auto px-4">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          {temporadasDisponiveis.map((temp) => (
            <button
              key={temp}
              onClick={() => setTemporadaSelecionada(temp)}
              className={`px-4 py-2 rounded-full text-sm border transition ${
                temporadaSelecionada === temp
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow'
                  : 'bg-gray-800 text-gray-200 border-white/10 hover:bg-gray-700'
              }`}
            >
              Temporada {temp}
            </button>
          ))}

          {!loading && isAdmin && (
            <>
              <button
                onClick={async () => {
                  if (!confirm(`⚠️ Gerar/zerar a classificação da Temporada ${temporadaSelecionada} nesta liga? Isso não avança a temporada (a virada é no botão Encerrar).`)) return
                  const res = await fetch('/api/iniciar-temporada', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ temporada: temporadaSelecionada, liga_id: getLigaAtivaId() }),
                  })
                  const data = await res.json().catch(() => ({}))
                  if (res.ok) {
                    alert(`✅ Temporada ${data.temporada} gerada! Times: ${data.total_times}`)
                    fetchDados(temporadaSelecionada)
                  } else {
                    alert(`❌ Erro: ${data?.erro || 'Falha ao iniciar temporada'}`)
                  }
                }}
                className="px-4 py-2 rounded-full text-sm bg-emerald-700 hover:bg-emerald-600 border border-emerald-500/50 text-white"
              >
                🚀 Gerar classificação da temporada
              </button>

              <button
                onClick={encerrarTemporadaEPagarTudo}
                disabled={pagandoTudo}
                className={`px-4 py-2 rounded-full text-sm border font-semibold ${
                  pagandoTudo
                    ? 'bg-gray-700 text-gray-300 cursor-not-allowed'
                    : 'bg-red-700 hover:bg-red-600 text-white border-red-500/60'
                }`}
                title={`Estimativa total: ${fmtBRL(estimativaTotalPremiosTemporada)}`}
              >
                ⏹️ Encerrar temporada & pagar prêmios
              </button>
            </>
          )}
        </div>

        {podeVerPremiacao && (
          <div className="mb-1 text-center text-xs text-emerald-300">
            Estimativa total de prêmios (top {MAX_POSICOES}):{' '}
            <b>{fmtBRL(estimativaTotalPremiosTemporada)}</b>
          </div>
        )}

        {/* Tabs de divisão — só quando a liga tem mais de uma */}
        {divisoesDisponiveis.length > 1 && (
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {divisoesDisponiveis.map((div) => (
            <button
              key={div}
              onClick={() => setDivisaoSelecionada(div)}
              className={`px-4 py-1.5 rounded-lg text-sm border transition ${
                divisaoSelecionada === div
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow'
                  : 'bg-gray-800 text-gray-200 border-white/10 hover:bg-gray-700'
              }`}
            >
              Divisão {div}
            </button>
          ))}
        </div>
        )}
      </div>

      {/* Painel de premiação por posição — só admin vê */}
      {podeVerPremiacao && divisaoSelecionada && (
        <div className="max-w-6xl mx-auto px-4">
          <div className="rounded-xl border border-emerald-700/40 bg-emerald-900/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-lg font-semibold">
                  Tabela de premiação por posição
                </div>
                <div className="text-sm text-emerald-300">
                  Total (Top {MAX_POSICOES}): <b>{fmtBRL(totalPremiosTop10Divisao)}</b>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={pagarPremiacaoDivisao}
                  disabled={pagando || jaPagoDivisao}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                    jaPagoDivisao
                      ? 'bg-gray-700 text-gray-300 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-black'
                  }`}
                >
                  {jaPagoDivisao ? 'Já pago' : pagando ? 'Pagando…' : 'Finalizar & pagar premiação'}
                </button>
                {divisoesDisponiveis.length > 1 && (
                  <button
                    onClick={() => setMostrarTodasDivisoes((v) => !v)}
                    className="px-3 py-2 rounded-lg text-sm border border-emerald-600/50 bg-emerald-950/30 hover:bg-emerald-900/40"
                  >
                    {mostrarTodasDivisoes ? 'Ocultar todas as divisões' : 'Ver todas as divisões'}
                  </button>
                )}
              </div>
            </div>

            {/* tabela da divisão selecionada */}
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-[360px] text-sm rounded-lg overflow-hidden border border-white/10">
                <thead className="bg-black/70 text-emerald-300">
                  <tr>
                    <th className="py-2 px-3 text-left">Pos</th>
                    <th className="py-2 px-3 text-right">Prêmio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {Array.from({ length: MAX_POSICOES }, (_, i) => {
                    const pos = i + 1
                    return (
                      <tr key={pos} className="hover:bg-gray-800/50">
                        <td className="py-2 px-3">{pos}º</td>
                        <td className="py-2 px-3 text-right font-semibold text-emerald-300">
                          {fmtBRL(premioDaPosicao(pos, divisaoSelecionada))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* todas as divisões (opcional) */}
            {mostrarTodasDivisoes && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {divisoesDisponiveis.map((div) => (
                  <div key={div} className="rounded-lg border border-white/10 bg-gray-900/50">
                    <div className="px-3 py-2 border-b border-white/10 font-semibold">Divisão {div}</div>
                    <div className="overflow-x-auto">
                      <table className="min-w-[320px] text-xs">
                        <thead className="bg-black/60 text-gray-200">
                          <tr>
                            <th className="py-2 px-3 text-left">Pos</th>
                            <th className="py-2 px-3 text-right">Prêmio</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {Array.from({ length: MAX_POSICOES }, (_, i) => {
                            const pos = i + 1
                            return (
                              <tr key={pos} className="hover:bg-gray-800/40">
                                <td className="py-1.5 px-3">{pos}º</td>
                                <td className="py-1.5 px-3 text-right font-semibold text-emerald-300">
                                  {fmtBRL(premioDaPosicao(pos, div))}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Legenda dinâmica */}
      <div className="max-w-6xl mx-auto px-4 mt-4 mb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-300">
          {divisaoSelecionada === 1 ? (
            <>
            <span className="inline-flex items-center gap-2 bg-green-900/40 ring-1 ring-green-800/50 px-2.5 py-1 rounded-full">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" /> Líder
              </span>
              <span className="inline-flex items-center gap-2 bg-green-900/40 ring-1 ring-green-800/50 px-2.5 py-1 rounded-full">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500" /> G4 (classificação)
            </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 bg-green-900/40 ring-1 ring-green-800/50 px-2.5 py-1 rounded-full">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500" /> Acesso direto (1º e 2º)
              </span>
              <span className="inline-flex items-center gap-2 bg-sky-900/40 ring-1 ring-sky-800/50 px-2.5 py-1 rounded-full">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Playoff (3º)
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-2 bg-yellow-900/40 ring-1 ring-yellow-800/50 px-2.5 py-1 rounded-full">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" /> Zona de atenção
          </span>
          <span className="inline-flex items-center gap-2 bg-red-900/40 ring-1 ring-red-800/50 px-2.5 py-1 rounded-full">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Z-2 (rebaixamento)
          </span>
        </div>
      </div>

      {!carregando && divisoesDisponiveis.length === 0 && (
        <div className="max-w-6xl mx-auto px-4 pb-12">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
            <div className="text-4xl mb-2">🏆</div>
            <p className="font-bold">Nenhum clube com jogador ainda</p>
            <p className="text-sm text-white/60 mt-1">A tabela mostra só os clubes que já têm usuário vinculado. Assim que um jogador entrar num clube, ele aparece aqui.</p>
          </div>
        </div>
      )}
      {/* Tabela de classificação principal */}
      {divisaoSelecionada && (classificacaoPorDivisao[divisaoSelecionada]?.length ?? 0) > 0 && (
        <div className="max-w-6xl mx-auto px-4 pb-12">
          {/* Pódio top 3 */}
          {timesDaDivisao.length >= 3 && (
            <div className="mb-6 grid grid-cols-3 items-end gap-2 sm:gap-4">
              {[1, 0, 2].map((idx) => {
                const it = timesDaDivisao[idx]
                const medal = idx === 0
                  ? { ring: 'ring-yellow-300/70', glow: 'shadow-[0_0_44px_rgba(250,204,21,0.28)]', badge: 'bg-gradient-to-br from-yellow-200 to-amber-500 text-black', label: '1º · Líder', h: 'pt-7 pb-6 sm:pt-9' }
                  : idx === 1
                  ? { ring: 'ring-slate-300/60', glow: 'shadow-[0_0_30px_rgba(203,213,225,0.18)]', badge: 'bg-gradient-to-br from-slate-100 to-slate-400 text-black', label: '2º lugar', h: 'pt-5 pb-5' }
                  : { ring: 'ring-amber-600/60', glow: 'shadow-[0_0_30px_rgba(217,119,6,0.20)]', badge: 'bg-gradient-to-br from-amber-400 to-amber-700 text-white', label: '3º lugar', h: 'pt-5 pb-5' }
                return (
                  <div key={it.id_time} style={{ animationDelay: `${idx * 90}ms` }}
                    className={`pl-rise relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.09] to-white/[0.03] px-2 sm:px-4 text-center backdrop-blur transition duration-300 hover:-translate-y-1 ${medal.h} ${medal.glow} ${meuTimeId && it.id_time === meuTimeId ? 'outline outline-2 -outline-offset-2 outline-emerald-400' : ''}`}>
                    <span className={`absolute left-1/2 top-2.5 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-black ${medal.badge}`}>{medal.label}</span>
                    {it.times.logo_url ? (
                      <img src={it.times.logo_url} alt={it.times.nome}
                        onError={(e) => { (e.target as HTMLImageElement).src = '/escudo-proliga-fc.png' }}
                        className={`mx-auto mt-4 h-14 w-14 sm:h-20 sm:w-20 rounded-full object-cover ring-4 ${medal.ring}`} />
                    ) : (
                      <span className={`mx-auto mt-4 grid h-14 w-14 sm:h-20 sm:w-20 place-items-center rounded-full bg-emerald-500/15 text-base sm:text-xl font-black text-emerald-300 ring-4 ${medal.ring}`}>
                        {it.times.nome.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                      </span>
                    )}
                    <div className="mt-3 truncate text-sm sm:text-lg font-black">{it.times.nome}</div>
                    <div className="mt-0.5 text-2xl sm:text-4xl font-black leading-none bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-transparent">{it.pontos_ajustados ?? it.pontos}<span className="ml-1 text-xs sm:text-sm font-bold text-white/50">pts</span></div>
                    <div className="mt-1.5 text-[11px] sm:text-xs font-semibold text-white/55">{it.vitorias}V · {it.empates}E · {it.derrotas}D · SG {it.saldo_gols ?? it.gols_pro - it.gols_contra}</div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="mb-3 flex justify-end">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `📊 Classificação da Divisão ${divisaoSelecionada} (Temp. ${temporadaSelecionada}):\n\n` +
                  (classificacaoPorDivisao[divisaoSelecionada] || [])
                    .sort(compararClassificacao)
                    .map(
                      (item, i) =>
                        `${i + 1}º ${item.times.nome} - ${item.pontos_ajustados ?? item.pontos} pts (${item.vitorias}V ${item.empates}E ${item.derrotas}D)`
                    )
                    .join('\n')
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black text-sm px-3 py-1.5 rounded-lg font-semibold"
            >
              📤 Compartilhar
            </a>
          </div>

          {carregando ? (
            <div className="space-y-2">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-10 w-full rounded bg-gray-800/60 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[1.6rem] border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] shadow-[0_30px_70px_rgba(0,0,0,0.55)] backdrop-blur">
              <table className="min-w-full text-sm">
                <thead className="bg-gradient-to-r from-[#0a1c33] via-black/70 to-[#04140d] text-yellow-300 border-b-2 border-yellow-400/25 text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 text-left">Pos</th>
                    <th className="py-3 px-4 text-left">Time</th>
                    <th className="py-3 px-2 text-center">Pts</th>
                    <th className="hidden md:table-cell py-3 px-2 text-center">Aprove.</th>
                    <th className="py-3 px-2 text-center">J</th>
                    <th className="py-3 px-2 text-center">V</th>
                    <th className="py-3 px-2 text-center">E</th>
                    <th className="py-3 px-2 text-center">D</th>
                    <th className="hidden sm:table-cell py-3 px-2 text-center">GP</th>
                    <th className="hidden sm:table-cell py-3 px-2 text-center">GC</th>
                    <th className="py-3 px-2 text-center">SG</th>
                    <th className="hidden lg:table-cell py-3 px-2 text-center">Últimos 5</th>
                    <th className="hidden md:table-cell py-3 px-2 text-center" title="Moral da torcida / da diretoria">📣/🏢 Moral</th>
                    {podeVerPremiacao && <th className="hidden md:table-cell py-3 px-2 text-center">Prêmio</th>}
                    {isAdmin && <th className="py-3 px-2 text-center">✏️</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/5">
                  {timesDaDivisao.map((item, index, arr) => {
                    const total = arr.length
                    const ap = aproveitamento(item)
                    const pos = index + 1
                    const pts = item.pontos_ajustados ?? item.pontos
                    const premio = premioDaPosicao(pos, divisaoSelecionada || 1)

                    return (
                      <tr key={item.id_time} style={{ animationDelay: `${Math.min(index, 14) * 45}ms` }} className={`pl-rise ${linhaCor(index, total)} ${index % 2 === 1 ? 'bg-white/[0.025]' : ''} transition-colors ${meuTimeId && item.id_time===meuTimeId ? 'outline outline-2 -outline-offset-2 outline-emerald-400 bg-emerald-400/10 shadow-[inset_0_0_24px_rgba(52,255,170,0.12)]' : ''}`}>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className={posBadge(pos)}>{pos}</span>
                            <span className="text-lg">{iconePos(index, total)}</span>
                          </div>
                        </td>

                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-3">
                            {item.times.logo_url ? (
                              <img src={item.times.logo_url} alt={item.times.nome}
                                onError={(e)=>{(e.target as HTMLImageElement).src='/escudo-proliga-fc.png'}}
                                className="w-9 h-9 shrink-0 rounded-full ring-2 ring-white/20 object-cover shadow-lg" />
                            ) : (
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-[11px] font-black text-emerald-300 ring-1 ring-emerald-400/30">
                                {item.times.nome.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className="flex items-center gap-2">
                                <span className="font-semibold truncate">{item.times.nome}</span>
                                {meuTimeId && item.id_time===meuTimeId && (
                                  <span className="shrink-0 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-black">SEU CLUBE</span>
                                )}
                              </span>
                              {item.dono && (
                                <span className="mt-0.5 inline-block rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] font-black text-sky-300 ring-1 ring-sky-400/30">👤 @{item.dono}</span>
                              )}
                            </span>
                            {item.pontos_deduzidos && item.pontos_deduzidos > 0 && (
                              <span className="ml-2 text-[11px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded">
                                −{item.pontos_deduzidos} pts
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-2 text-center text-lg font-black text-yellow-300 drop-shadow-[0_0_10px_rgba(250,204,21,0.35)]">{pts}</td>

                        <td className="hidden md:table-cell py-2.5 px-2">
                          <div className="flex flex-col items-center gap-1">
                            <div className="w-24 md:w-32 h-2 rounded-full bg-gray-700 overflow-hidden">
                              <div className="h-2 rounded-full bg-gradient-to-r from-emerald-500 via-lime-400 to-yellow-300 shadow-[0_0_10px_rgba(52,255,170,0.45)] transition-all duration-700" style={{ width: `${ap}%` }} />
                            </div>
                            <span className="text-xs text-gray-300">{ap}%</span>
                          </div>
                        </td>

                        <td className="py-2.5 px-2 text-center">{item.jogos}</td>
                        <td className="py-2.5 px-2 text-center">{item.vitorias}</td>
                        <td className="py-2.5 px-2 text-center">{item.empates}</td>
                        <td className="py-2.5 px-2 text-center">{item.derrotas}</td>
                        <td className="hidden sm:table-cell py-2.5 px-2 text-center">{item.gols_pro}</td>
                        <td className="hidden sm:table-cell py-2.5 px-2 text-center">{item.gols_contra}</td>
                        <td className="py-2.5 px-2 text-center">{item.saldo_gols}</td>

                        <td className="hidden lg:table-cell py-2.5 px-2">
                          <div className="flex justify-center gap-1">
                            {(formaRecente[item.id_time] || []).length === 0
                              ? <span className="text-xs text-white/40">—</span>
                              : (formaRecente[item.id_time] || []).map((r, i) => (
                                  <span key={i} title={r==='V'?'Vitória':r==='E'?'Empate':'Derrota'}
                                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-black ring-2 ring-black/30 shadow-md ${r==='V'?'bg-gradient-to-br from-emerald-300 to-green-600 text-black shadow-emerald-500/40':r==='E'?'bg-gradient-to-br from-slate-400 to-slate-600 text-white':'bg-gradient-to-br from-red-400 to-red-700 text-white shadow-red-500/40'}`}>{r}</span>
                                ))}
                          </div>
                        </td>
                        <td className="hidden md:table-cell py-2.5 px-2">
                          {(() => {
                            const m = moralClubes[item.id_time]
                            if (!m) return <span className="block text-center text-xs text-white/40">—</span>
                            const mini = (rotulo: string, v: number) => (
                              <div key={rotulo} className="flex items-center gap-1" title={`${rotulo}: ${Math.round(v)}%`}>
                                <span className="text-[10px]">{rotulo}</span>
                                <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
                                  <div className={`h-full rounded-full bg-gradient-to-r ${corMoral(v)}`} style={{ width: `${Math.max(0, Math.min(100, v))}%` }} />
                                </div>
                                <span className="text-[10px] font-bold text-white/70">{Math.round(v)}</span>
                              </div>
                            )
                            return <div className="flex flex-col items-center gap-1">{mini('📣', m.torcida)}{mini('🏢', m.diretoria)}</div>
                          })()}
                        </td>
                        {podeVerPremiacao && (
                          <td className="hidden md:table-cell py-2.5 px-2 text-center font-semibold text-emerald-300">
                            {pos <= MAX_POSICOES ? fmtBRL(premio) : '—'}
                          </td>
                        )}

                      </tr>
                    )
                  })}
                </tbody>

                {podeVerPremiacao && (
                  <tfoot>
                    <tr className="bg-black/40">
                      <td className="py-2 px-4 text-right text-gray-300" colSpan={11}>
                        Total a pagar (Top {MAX_POSICOES})
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-emerald-300">
                        {fmtBRL(totalPremiosTop10Divisao)}
                      </td>
                      {isAdmin && <td />}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
