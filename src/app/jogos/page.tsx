'use client'

import { bonusPatrocinioJogo, beneficiosPatrocinio } from '@/utils/patrocinioRegras'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { useAdmin } from '@/hooks/useAdmin'
import IncluirClubesCampeonato from '@/components/IncluirClubesCampeonato'
import ResenhaRodada from '@/components/ResenhaRodada'
import { oddsFicticias, type ForcaClube } from '@/utils/jornalIA'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import toast from 'react-hot-toast'

// 🏟️ bilheteria do mandante: preço único + fase do clube (estadioRegras)
import {
  PRECO_PADRAO,
  calcularFaseClube,
  capacidadeDoNivel,
  simularEstadio,
} from '@/utils/estadioRegras'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

/** ===================== Tipos ===================== */
type Jogo = {
  mandante: string
  visitante: string

  // ✅ JSONB: use number | null (NUNCA undefined)
  gols_mandante?: number | null
  gols_visitante?: number | null
  renda?: number | null
  publico?: number | null
  bonus_pago?: boolean | null

  // campos salvos para estorno
  receita_mandante?: number | null
  receita_visitante?: number | null
  salarios_mandante?: number | null
  salarios_visitante?: number | null
  premiacao_mandante?: number | null
  premiacao_visitante?: number | null

  // 🔥 bônus de patrocinadores (para estorno)
  premiacao_patrocinios_mandante?: number | null
  premiacao_patrocinios_visitante?: number | null

  // 🎮 simulação
  simulado?: boolean | null
  simulando?: boolean | null
  eventos_simulacao?: EventoSimulacao[] | null
  metodo_resultado?: 'manual' | 'simulado' | null
  data?: string | null
  status?: string | null
}

type EventoSimulacao = {
  minuto: number
  tipo: 'gol' | 'chance' | 'cartao' | 'vermelho' | 'penalti' | 'defesa' | 'pressao' | 'inicio' | 'fim'
  time?: string
  texto: string
}

type Rodada = {
  id: string
  numero: number
  temporada: number
  divisao: number
  jogos: Jogo[]
}

type Time = {
  id: string
  nome: string
  logo_url: string
  tecnico?: string | null
  moral_torcida?: number | null
}

type HistoricoJogo = {
  gols_pro: number
  gols_contra: number
  resultado: 'vitoria' | 'empate' | 'derrota'
}

type TimeDados = {
  id: string
  divisao: number
  historico: HistoricoJogo[]
}

/** ===================== Util ===================== */
const formatarBRL = (v?: number | null) =>
  (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0 })

/** ===================== Regras de premiação (liga) ===================== */
function calcularPremiacao(time: TimeDados): number {
  const { divisao, historico } = time
  const ultimaPartida = historico[historico.length - 1]

  const regras = {
    1: { vitoria: 9_000_000, empate: 6_000_000, derrota: 2_500_000, gol: 150_000, gol_sofrido: 30_000 },
    2: { vitoria: 5_000_000, empate: 3_000_000, derrota: 1_750_000, gol: 90_000, gol_sofrido: 20_000 },
    3: { vitoria: 2_000_000, empate: 500_000, derrota: 200_000, gol: 30_000, gol_sofrido: 10_000 },
  } as const

  const regra = regras[divisao as 1 | 2 | 3]
  if (!regra || !ultimaPartida) return 0

  let premiacao = 0
  premiacao +=
    ultimaPartida.resultado === 'vitoria'
      ? regra.vitoria
      : ultimaPartida.resultado === 'empate'
        ? regra.empate
        : regra.derrota

  premiacao += (ultimaPartida.gols_pro ?? 0) * regra.gol
  premiacao -= (ultimaPartida.gols_contra ?? 0) * regra.gol_sofrido

  // bônus por 5 vitórias seguidas
  const ultimos5 = historico.slice(-5)
  const venceuTodas = ultimos5.length === 5 && ultimos5.every((j) => j.resultado === 'vitoria')
  if (venceuTodas) premiacao += 5_000_000

  return Math.round(premiacao)
}

/** ===================== Helpers ===================== */
// ✅ Com null, o “preenchido” vira != null
const isPlacarPreenchido = (j: Jogo) => j.gols_mandante != null && j.gols_visitante != null

const contagemDaRodada = (rodada: Rodada) => {
  const total = rodada.jogos.length
  const feitos = rodada.jogos.filter(isPlacarPreenchido).length
  return { feitos, total }
}

const contagemGlobal = (rodadas: Rodada[], timeSelecionado?: string) => {
  const lista = !timeSelecionado
    ? rodadas
    : rodadas
        .map((r) => ({
          ...r,
          jogos: r.jogos.filter((j) => j.mandante === timeSelecionado || j.visitante === timeSelecionado),
        }))
        .filter((r) => r.jogos.length > 0)

  const total = lista.reduce((acc, r) => acc + r.jogos.length, 0)
  const feitos = lista.reduce((acc, r) => acc + r.jogos.filter(isPlacarPreenchido).length, 0)
  return { feitos, total }
}

/** ===================== Stepper (visível no dark) ===================== */
function clamp(n: number, min = 0, max = 99) {
  return Math.max(min, Math.min(max, n))
}

function StepperGol({
  value,
  onChange,
  ariaLabel,
}: {
  value: number
  onChange: (v: number) => void
  ariaLabel: string
}) {
  return (
    <div
      className="inline-flex items-center rounded-2xl border border-white/15 bg-black/35 overflow-hidden shadow-sm ring-1 ring-white/10"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        onClick={() => onChange(clamp((value ?? 0) - 1))}
        className="h-11 w-11 grid place-items-center text-white hover:bg-white/10 active:bg-white/20"
        aria-label={`${ariaLabel} diminuir`}
        title="Diminuir"
      >
        <span className="text-2xl leading-none">−</span>
      </button>

      <input
        inputMode="numeric"
        pattern="[0-9]*"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(clamp(Number(e.target.value || 0)))}
        className="h-11 w-16 text-center text-white font-extrabold text-xl bg-transparent outline-none
               [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        aria-label={ariaLabel}
      />

      <button
        type="button"
        onClick={() => onChange(clamp((value ?? 0) + 1))}
        className="h-11 w-11 grid place-items-center text-white hover:bg-white/10 active:bg-white/20"
        aria-label={`${ariaLabel} aumentar`}
        title="Aumentar"
      >
        <span className="text-2xl leading-none">+</span>
      </button>
    </div>
  )
}

/** ===================== Finanças helpers ===================== */
// soma salários sem registrar (fallback p/ estorno de jogos antigos)
async function somarSalarios(timeId: string): Promise<number> {
  const { data, error } = await supabase.from('elenco').select('salario').eq('id_time', timeId)
  if (error || !data) return 0
  return data.reduce((acc, j) => acc + (j.salario || 0), 0)
}

async function ajustarJogosElenco(timeId: string, delta: number) {
  const { data: jogadores, error } = await supabase.from('elenco').select('id, jogos').eq('id_time', timeId)
  if (error || !jogadores) return
  await Promise.all(
    jogadores.map((j) =>
      supabase
        .from('elenco')
        .update({ jogos: Math.max(0, (j.jogos || 0) + delta) })
        .eq('id', j.id)
    )
  )
}

/** ===================== 🎮 Motor da simulação ===================== */
async function calcularForcaTime(timeId: string, mandante = false): Promise<number> {
  const { data } = await supabase
    .from('elenco')
    .select('overall, jogos')
    .eq('id_time', timeId)

  const elenco = data || []

  if (!elenco.length) return mandante ? 55 : 50

  const mediaOverall = elenco.reduce((acc, j) => acc + Number(j.overall || 0), 0) / elenco.length
  const bonusCasa = mandante ? 4 : 0
  const penalidadeElencoCurto = elenco.length < 16 ? -6 : 0
  const experienciaMedia = elenco.reduce((acc, j) => acc + Number(j.jogos || 0), 0) / elenco.length
  const bonusExperiencia = Math.min(3, experienciaMedia * 0.15)
  const fatorAleatorioControlado = Math.random() * 8 - 4

  return mediaOverall + bonusCasa + penalidadeElencoCurto + bonusExperiencia + fatorAleatorioControlado
}

function escolher<T>(lista: T[]): T {
  return lista[Math.floor(Math.random() * lista.length)]
}

function gerarSimulacaoPartida({
  forcaMandante,
  forcaVisitante,
  nomeMandante,
  nomeVisitante,
}: {
  forcaMandante: number
  forcaVisitante: number
  nomeMandante: string
  nomeVisitante: string
}) {
  let golsMandante = 0
  let golsVisitante = 0
  const eventos: EventoSimulacao[] = [
    { minuto: 0, tipo: 'inicio', texto: `🎙️ Bola rolando! ${nomeMandante} x ${nomeVisitante}` },
  ]

  const diferenca = forcaMandante - forcaVisitante

  // Base para jogos com cara realista. Quanto maior a força, maior o volume ofensivo.
  const chanceGolMandante = Math.max(0.45, Math.min(2.8, 1.15 + diferenca * 0.035 + (forcaMandante - 70) * 0.012))
  const chanceGolVisitante = Math.max(0.35, Math.min(2.6, 1.0 - diferenca * 0.035 + (forcaVisitante - 70) * 0.012))

  for (let minuto = 1; minuto <= 90; minuto++) {
    const pesoMandante = Math.max(35, forcaMandante)
    const pesoVisitante = Math.max(35, forcaVisitante)
    const timeEvento = Math.random() * (pesoMandante + pesoVisitante) <= pesoMandante ? 'mandante' : 'visitante'
    const nomeTime = timeEvento === 'mandante' ? nomeMandante : nomeVisitante

    // Gol mandante
    if (Math.random() < chanceGolMandante / 90) {
      golsMandante++
      eventos.push({
        minuto,
        tipo: 'gol',
        time: nomeMandante,
        texto: `⚽ ${minuto}' GOL DO ${nomeMandante.toUpperCase()}! A torcida explode!`,
      })
      continue
    }

    // Gol visitante
    if (Math.random() < chanceGolVisitante / 90) {
      golsVisitante++
      eventos.push({
        minuto,
        tipo: 'gol',
        time: nomeVisitante,
        texto: `⚽ ${minuto}' GOL DO ${nomeVisitante.toUpperCase()}! Silêncio no estádio!`,
      })
      continue
    }

    // Pênalti com chance de virar gol
    if (Math.random() < 0.0035) {
      const converteu = Math.random() < 0.72
      eventos.push({
        minuto,
        tipo: 'penalti',
        time: nomeTime,
        texto: `🥅 ${minuto}' Pênalti para ${nomeTime}! ${converteu ? 'Bateu e marcou!' : 'O goleiro defendeu!'}`,
      })
      if (converteu) {
        if (timeEvento === 'mandante') golsMandante++
        else golsVisitante++
      }
      continue
    }

    // Grandes chances
    if (Math.random() < 0.025) {
      eventos.push({
        minuto,
        tipo: 'chance',
        time: nomeTime,
        texto: escolher([
          `🔥 ${minuto}' ${nomeTime} chega com perigo e quase abre o placar!`,
          `💥 ${minuto}' Chute forte de ${nomeTime}, passou raspando!`,
          `🚀 ${minuto}' ${nomeTime} acelera pelo lado e assusta a defesa!`,
        ]),
      })
    }

    // Defesa do goleiro
    if (Math.random() < 0.015) {
      eventos.push({
        minuto,
        tipo: 'defesa',
        time: nomeTime,
        texto: `🧤 ${minuto}' Grande defesa! O goleiro evita o gol de ${nomeTime}.`,
      })
    }

    // Cartões
    if (Math.random() < 0.012) {
      eventos.push({
        minuto,
        tipo: 'cartao',
        time: nomeTime,
        texto: `🟨 ${minuto}' Cartão amarelo para ${nomeTime}.`,
      })
    }

    if (Math.random() < 0.0018) {
      eventos.push({
        minuto,
        tipo: 'vermelho',
        time: nomeTime,
        texto: `🟥 ${minuto}' Cartão vermelho! ${nomeTime} fica com um a menos.`,
      })
    }

    // Pressão final
    if (minuto >= 78 && Math.abs(golsMandante - golsVisitante) <= 1 && Math.random() < 0.035) {
      eventos.push({
        minuto,
        tipo: 'pressao',
        time: nomeTime,
        texto: `⏱️ ${minuto}' Pressão total de ${nomeTime} nos minutos finais!`,
      })
    }
  }

  golsMandante = Math.min(golsMandante, 5)
  golsVisitante = Math.min(golsVisitante, 5)

  eventos.push({ minuto: 90, tipo: 'fim', texto: `🏁 Fim de jogo: ${nomeMandante} ${golsMandante} x ${golsVisitante} ${nomeVisitante}` })

  return { golsMandante, golsVisitante, eventos }
}

/** ========= Bilheteria do mandante: preço do ingresso × público pela fase ========= */
async function calcularPublicoERendaPeloEstadio(
  mandanteId: string
): Promise<{ publico: number; renda: number }> {
  const [{ data: est }, { data: time }, { data: tabela }, { data: rodadas }] = await Promise.all([
    supabase.from('estadios').select('nivel, capacidade, preco_ingresso').eq('id_time', mandanteId).maybeSingle(),
    supabase.from('times').select('moral_torcida').eq('id', mandanteId).maybeSingle(),
    supabase.from('classificacao').select('id_time, pontos, vitorias, gols_pro, gols_contra, jogos'),
    supabase.from('rodadas').select('numero, jogos').order('numero', { ascending: false }).limit(30),
  ])

  // Sem linha de estádio ainda: padrão nível 1, sem sorteio — a conta é a mesma.
  const nivel = Number(est?.nivel || 1)
  const capacidade = Number(est?.capacidade || 0) || capacidadeDoNivel(nivel)
  const preco = Number(est?.preco_ingresso) > 0 ? Number(est?.preco_ingresso) : PRECO_PADRAO

  let posicao: number | null = null
  let totalClubes = 8
  if (tabela?.length) {
    const ordenada = [...tabela].sort(
      (a: any, b: any) =>
        (b.pontos || 0) - (a.pontos || 0) ||
        (b.vitorias || 0) - (a.vitorias || 0) ||
        (b.gols_pro || 0) - (b.gols_contra || 0) - ((a.gols_pro || 0) - (a.gols_contra || 0))
    )
    totalClubes = ordenada.length
    const jaJogou = ordenada.some((t: any) => Number(t.jogos || 0) > 0)
    const idx = ordenada.findIndex((t: any) => t.id_time === mandanteId)
    if (jaJogou && idx >= 0) posicao = idx + 1
  }

  const recentes: Array<'V' | 'E' | 'D'> = []
  for (const rodada of rodadas || []) {
    for (const jogo of (rodada as any).jogos || []) {
      if (recentes.length >= 5) break
      if (jogo.gols_mandante == null || jogo.gols_visitante == null) continue
      if (jogo.mandante === mandanteId) {
        recentes.push(jogo.gols_mandante > jogo.gols_visitante ? 'V' : jogo.gols_mandante === jogo.gols_visitante ? 'E' : 'D')
      } else if (jogo.visitante === mandanteId) {
        recentes.push(jogo.gols_visitante > jogo.gols_mandante ? 'V' : jogo.gols_visitante === jogo.gols_mandante ? 'E' : 'D')
      }
    }
    if (recentes.length >= 5) break
  }

  const fase = calcularFaseClube({
    moralTorcida: time?.moral_torcida,
    posicao,
    totalClubes,
    resultadosRecentes: recentes,
  })
  const sim = simularEstadio({ nivel, capacidade, preco, fase: fase.fase })
  // Patrocínio secundário pode turbinar a bilheteria (ex.: FastDelivery +15%)
  const pats = await obterPatrociniosDoTime(mandanteId)
  const { bilheteriaPct } = beneficiosPatrocinio(pats.map((x: any) => x.regra))
  return { publico: sim.publico, renda: Math.round(sim.renda * (1 + bilheteriaPct)) }
}

/** ===================== Salários (com registro) ===================== */
async function descontarSalariosComRegistro(timeId: string): Promise<number> {
  const { data: elenco, error } = await supabase.from('elenco').select('salario').eq('id_time', timeId)
  if (error || !elenco) return 0
  const folhaBruta = elenco.reduce((acc, j) => acc + (j.salario || 0), 0)
  // Patrocínio secundário pode dar desconto na folha (ex.: EcoFoods −10%)
  const patsSal = await obterPatrociniosDoTime(timeId)
  const { descontoSalarioPct } = beneficiosPatrocinio(patsSal.map((x: any) => x.regra))
  const totalSalarios = Math.round(folhaBruta * (1 - descontoSalarioPct))

  const { error: erpc } = await supabase.rpc('atualizar_saldo', { id_time: timeId, valor: -totalSalarios })
  if (erpc) throw new Error('RPC atualizar_saldo (salários) falhou: ' + erpc.message)

  const dataAgora = new Date().toISOString()

  const { error: emov } = await supabase.from('movimentacoes').insert({
    id_time: timeId,
    tipo: 'salario',
    valor: totalSalarios,
    descricao: 'Desconto de salários após partida',
    data: dataAgora,
  })
  if (emov) throw new Error('Insert movimentacoes (salários) falhou: ' + emov.message)

  const { error: ebid } = await supabase.from('bid').insert({
    tipo_evento: 'despesas',
    descricao: 'Desconto de salários após a partida',
    id_time1: timeId,
    valor: -totalSalarios,
    data_evento: dataAgora,
  })
  if (ebid) throw new Error('Insert BID (salários) falhou: ' + ebid.message)

  return totalSalarios
}

/** ===================== Premiação por jogo (LIGA) ===================== */
async function premiarPorJogo(timeId: string, gols_pro: number, gols_contra: number): Promise<number> {
  if (gols_pro === undefined || gols_contra === undefined) return 0

  const { data: timeData, error: errorTime } = await supabase.from('times').select('divisao').eq('id', timeId).single()
  if (errorTime || !timeData) return 0

  const divisao = timeData.divisao

  const { data: partidas, error: epart } = await supabase.from('rodadas').select('jogos')
  if (epart) return 0

  const historico: HistoricoJogo[] = []
  partidas?.forEach((rodada) => {
    rodada.jogos.forEach((jogo: any) => {
      if (
        (jogo.mandante === timeId || jogo.visitante === timeId) &&
        jogo.gols_mandante != null &&
        jogo.gols_visitante != null
      ) {
        const isMandante = jogo.mandante === timeId
        const g_pro = isMandante ? jogo.gols_mandante : jogo.gols_visitante
        const g_contra = isMandante ? jogo.gols_visitante : jogo.gols_mandante
        let resultado: 'vitoria' | 'empate' | 'derrota' = 'empate'
        if (g_pro > g_contra) resultado = 'vitoria'
        if (g_pro < g_contra) resultado = 'derrota'
        historico.push({ gols_pro: g_pro, gols_contra: g_contra, resultado })
      }
    })
  })

  const resultadoAtual: 'vitoria' | 'empate' | 'derrota' =
    gols_pro > gols_contra ? 'vitoria' : gols_pro < gols_contra ? 'derrota' : 'empate'
  historico.push({ gols_pro, gols_contra, resultado: resultadoAtual })

  const valor = calcularPremiacao({ id: timeId, divisao, historico })
  if (valor <= 0) return 0

  const { error: erpc } = await supabase.rpc('atualizar_saldo', { id_time: timeId, valor })
  if (erpc) throw new Error('RPC atualizar_saldo (premiação) falhou: ' + erpc.message)

  const now = new Date().toISOString()

  const { error: emov } = await supabase.from('movimentacoes').insert({
    id_time: timeId,
    tipo: 'premiacao',
    valor,
    descricao: 'Premiação por desempenho na rodada',
    data: now,
  })
  if (emov) throw new Error('Insert movimentacoes (premiação) falhou: ' + emov.message)

  const { error: ebid } = await supabase.from('bid').insert({
    tipo_evento: 'bonus',
    descricao: 'Bônus por desempenho na rodada',
    id_time1: timeId,
    valor,
    data_evento: now,
  })
  if (ebid) throw new Error('Insert BID (premiação) falhou: ' + ebid.message)

  return valor
}

/** ===================== 🔥 Patrocínios (bônus por jogo) ===================== */
async function obterPatrociniosDoTime(timeId: string) {
  const { data: esc, error: eesc } = await supabase
    .from('patrocinios_escolhidos')
    .select('id_patrocinio_master, id_patrocinio_fornecedor, id_patrocinio_secundario')
    .eq('id_time', timeId)
    .maybeSingle()

  if (eesc || !esc) return []

  const ids = [esc.id_patrocinio_master, esc.id_patrocinio_fornecedor, esc.id_patrocinio_secundario].filter(
    Boolean
  ) as string[]

  if (!ids.length) return []

  const { data: pats } = await supabase.from('patrocinios').select('id, nome, categoria, regra').in('id', ids)
  return pats || []
}

function calcularBonusPatrocinios(pats: any[], gols_pro: number, gols_contra: number, posicao?: number | null, moralTorcida?: number | null) {
  let total = 0
  const detalhes: string[] = []
  for (const p of pats) {
    const { total: credito, partes } = bonusPatrocinioJogo(p.regra, { golsPro: gols_pro, golsContra: gols_contra, posicao, moralTorcida })
    if (credito > 0) { total += credito; detalhes.push(`${p.nome}: ${partes.join(' + ')} = ${formatarBRL(credito)}`) }
  }
  return { total, detalhes }
}

async function pagarBonusPatrociniosPorJogo(timeId: string, gols_pro: number, gols_contra: number) {
  const pats = await obterPatrociniosDoTime(timeId)
  if (!pats.length) return { total: 0, detalheTexto: '' }
  const { data: timeRow } = await supabase.from('times').select('moral_torcida').eq('id', timeId).maybeSingle()
  const { data: parts } = await supabase.from('liga_participantes').select('time_id, pontos').order('pontos', { ascending: false })
  const idx = (parts || []).findIndex((x: any) => x.time_id === timeId)
  const { total, detalhes } = calcularBonusPatrocinios(pats, gols_pro, gols_contra, idx >= 0 ? idx + 1 : null, timeRow?.moral_torcida ?? null)
  if (total <= 0) return { total: 0, detalheTexto: '' }

  const now = new Date().toISOString()

  const { error: erpc } = await supabase.rpc('atualizar_saldo', { id_time: timeId, valor: total })
  if (erpc) throw new Error('RPC atualizar_saldo (bônus patrocínio) falhou: ' + erpc.message)

  const { error: emov } = await supabase.from('movimentacoes').insert({
    id_time: timeId,
    tipo: 'bonus_patrocinio',
    valor: total,
    descricao: `Bônus de patrocinadores por jogo: ${detalhes.join(' | ')}`,
    data: now,
  })
  if (emov) throw new Error('Insert movimentacoes (bônus patrocínio) falhou: ' + emov.message)

  const { error: ebid } = await supabase.from('bid').insert({
    tipo_evento: 'bonus_patrocinio',
    descricao: `Bônus de patrocinadores: ${detalhes.join(' | ')}`,
    id_time1: timeId,
    valor: total,
    data_evento: now,
  })
  if (ebid) throw new Error('Insert BID (bônus patrocínio) falhou: ' + ebid.message)

  return { total, detalheTexto: detalhes.join(' | ') }
}


/** Apaga o lançamento ORIGINAL (BID/movimentações) do jogo, em vez de
 *  deixar um estorno visível. Casa por time+tipo+valor, o mais recente. */
async function apagarLancamentoOriginal(
  tabela: 'bid' | 'movimentacoes',
  timeId: string,
  tipo: string,
  valor: number
) {
  if (!valor) return
  const colTime = tabela === 'bid' ? 'id_time1' : 'id_time'
  const colTipo = tabela === 'bid' ? 'tipo_evento' : 'tipo'
  const colData = tabela === 'bid' ? 'data_evento' : 'data'
  const { data } = await supabase
    .from(tabela)
    .select('id')
    .eq(colTime, timeId)
    .eq(colTipo, tipo)
    .eq('valor', valor)
    .order(colData, { ascending: false })
    .limit(1)
  const id = data?.[0]?.id
  if (id) await supabase.from(tabela).delete().eq('id', id)
}

/** ===================== Página ===================== */
export default function Jogos() {
  const { isAdmin, loading } = useAdmin()
  const [rodadas, setRodadas] = useState<Rodada[]>([])
  const [timesMap, setTimesMap] = useState<Record<string, Time>>({})
  const [temporada, setTemporada] = useState(1)
  const [divisao, setDivisao] = useState(1)
  const [timeSelecionado, setTimeSelecionado] = useState<string>('')
  const [rodadaSelecionada, setRodadaSelecionada] = useState<number | null>(null)
  const [meuTimeId, setMeuTimeId] = useState<string>('')
  const [forcaMap, setForcaMap] = useState<Record<string, ForcaClube>>({})
  useEffect(() => { try { setMeuTimeId(localStorage.getItem('id_time') || '') } catch {} }, [])

  // edição
  const [editandoRodada, setEditandoRodada] = useState<string | null>(null)
  const [editandoIndex, setEditandoIndex] = useState<number | null>(null)
  const [golsMandante, setGolsMandante] = useState<number>(0)
  const [golsVisitante, setGolsVisitante] = useState<number>(0)
  const [isSalvando, setIsSalvando] = useState(false)

  // gerar temporada
  const [gerando, setGerando] = useState(false)

  // simulação
  const [simulandoKey, setSimulandoKey] = useState<string | null>(null)
  const [eventosAoVivo, setEventosAoVivo] = useState<Record<string, EventoSimulacao[]>>({})

  const carregarDados = async () => {
    const { data: times, error: et } = await supabase.from('times').select('id, nome, logo_url, tecnico, moral_torcida')
    if (et) { console.error('Erro ao carregar times:', et); toast.error('Não foi possível carregar os times agora.') }

    const map: Record<string, Time> = {}
    times?.forEach((t) => {
      map[t.id] = { ...t, logo_url: t.logo_url || '' }
    })
    setTimesMap(map)

    // Força pra odd fictícia: overall médio + moral média do elenco
    try {
      const { data: elencos } = await supabase.from('elenco').select('id_time, overall, moral')
      const acum: Record<string, { ovr: number; moral: number; n: number }> = {}
      for (const j of elencos || []) {
        const a = acum[j.id_time] || { ovr: 0, moral: 0, n: 0 }
        a.ovr += Number(j.overall || 70); a.moral += Number(j.moral ?? 50); a.n++
        acum[j.id_time] = a
      }
      const forcas: Record<string, ForcaClube> = {}
      for (const [id, a] of Object.entries(acum)) {
        forcas[id] = { overallMedio: a.ovr / a.n, moralMedia: a.moral / a.n }
      }
      setForcaMap(forcas)
    } catch {}

    const { data: rodadasData, error: er } = await supabase
      .from('rodadas')
      .select('*')
      .eq('temporada', temporada)
      .eq('divisao', divisao)
      .order('numero', { ascending: true })

    if (er) console.error('Erro ao carregar rodadas:', er)

    if (rodadasData && rodadasData.length > 0) {
      setRodadas(rodadasData as Rodada[])
      return
    }

    // Sistema atual: os jogos vivem em liga_jogos (página /liga), não em
    // rodadas. Sem este fallback a página ficava vazia (0/0) mesmo com a
    // liga em andamento. Exibição somente leitura neste caminho: editar
    // placar continua sendo feito na página da liga.
    try {
      const temporadaLiga = process.env.NEXT_PUBLIC_TEMPORADA || '2025-26'
      const { data: liga } = await supabase
        .from('liga')
        .select('id')
        .eq('temporada', temporadaLiga)
        .maybeSingle()

      if (liga?.id) {
        const { data: jogosLiga } = await supabase
          .from('liga_jogos')
          .select('*')
          .eq('liga_id', liga.id)
          .order('rodada', { ascending: true })
          .order('ordem', { ascending: true })

        const porRodada = new Map<number, any[]>()
        for (const j of jogosLiga || []) {
          const numero = Number(j.rodada || 1)
          if (!porRodada.has(numero)) porRodada.set(numero, [])
          porRodada.get(numero)!.push({
            mandante: j.id_time1,
            visitante: j.id_time2,
            gols_mandante: j.gols_time1 ?? null,
            gols_visitante: j.gols_time2 ?? null,
            renda: j.renda ?? null,
            publico: j.publico ?? null,
            bonus_pago: j.bonus_pago ?? null,
            simulado: j.simulado ?? null,
            data: j.data ?? j.data_jogo ?? j.horario ?? null,
            status: j.status ?? null,
            eventos_simulacao: j.eventos_simulacao ?? null,
          })
        }

        setRodadas(
          Array.from(porRodada.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([numero, jogos]) => ({
              id: `liga-${liga.id}-rodada-${numero}`,
              numero,
              temporada,
              divisao,
              jogos,
            })) as Rodada[]
        )
        return
      }
    } catch (e) {
      console.error('Erro ao carregar jogos da liga:', e)
    }

    setRodadas([])
  }

  useEffect(() => {
    carregarDados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [temporada, divisao])

  // ================== gerar temporada ==================
  const gerarTemporada = async (temp: number) => {
    if (!isAdmin) return
    if (!confirm(`Gerar jogos da Temporada ${temp} para as Divisões 1, 2 e 3 (ida+volta)?`)) return
    try {
      setGerando(true)
      toast.loading(`Iniciando Temporada ${temp}...`, { id: 'gerar-t' })

      const resA = await fetch('/api/iniciar-temporada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temporada: temp, liga_id: getLigaAtivaId() }),
      })
      const a = await resA.json()
      if (!resA.ok || !a?.ok) throw new Error(a?.erro || 'Falha ao iniciar temporada')

      toast.loading(`Gerando rodadas/jogos da T${temp}...`, { id: 'gerar-t' })
      const resB = await fetch('/api/gerar-jogos-temporada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temporada: temp, divisoes: [1, 2, 3], duploTurno: true, liga_id: getLigaAtivaId() }),
      })
      const b = await resB.json()
      if (!resB.ok || !b?.ok) throw new Error(b?.erro || 'Falha ao gerar jogos')

      toast.success(`✅ Temporada ${temp} gerada! Rodadas: ${b.total_rodadas} | Jogos: ${b.total_jogos}`, {
        id: 'gerar-t',
      })
      setTemporada(temp)
      await carregarDados()
    } catch (e: any) {
      toast.error(`❌ ${e.message || e}`, { id: 'gerar-t' })
    } finally {
      setGerando(false)
    }
  }

  /** =============== SALVAR PRIMEIRO LANÇAMENTO (com finanças + patrocínios) =============== */
  const salvarPrimeiroLancamento = async (rodadaId: string, index: number, gm: number, gv: number, extras?: Partial<Jogo>) => {
    if (isSalvando) return
    setIsSalvando(true)

    try {
      const { data: rodadaDB, error: erroR } = await supabase
        .from('rodadas')
        .select('jogos, numero')
        .eq('id', rodadaId)
        .single()

      if (erroR || !rodadaDB) throw new Error(erroR?.message || 'Erro ao buscar rodada')

      const jogoDB: Jogo = rodadaDB.jogos[index]
      if (jogoDB?.bonus_pago === true) {
        await salvarAjusteResultado(rodadaId, index, gm, gv, true)
        return
      }

      const novaLista = [...rodadaDB.jogos]
      const jogo = novaLista[index]
      if (!jogo) throw new Error('Jogo não encontrado')

      const mandanteId = jogo.mandante
      const visitanteId = jogo.visitante

      const pr = await calcularPublicoERendaPeloEstadio(mandanteId)
      const publico = pr.publico
      const renda = pr.renda

      const receitaMandante = renda * 0.95
      const receitaVisitante = renda * 0.05

      {
        const { error: e1 } = await supabase.rpc('atualizar_saldo', { id_time: mandanteId, valor: receitaMandante })
        if (e1) throw new Error('RPC atualizar_saldo (mandante) falhou: ' + e1.message)
        const { error: e2 } = await supabase.rpc('atualizar_saldo', { id_time: visitanteId, valor: receitaVisitante })
        if (e2) throw new Error('RPC atualizar_saldo (visitante) falhou: ' + e2.message)
      }

      const salariosMandante = await descontarSalariosComRegistro(mandanteId)
      const salariosVisitante = await descontarSalariosComRegistro(visitanteId)

      const premiacaoMandante = await premiarPorJogo(mandanteId, gm, gv)
      const premiacaoVisitante = await premiarPorJogo(visitanteId, gv, gm)

      const bonusPatroMand = await pagarBonusPatrociniosPorJogo(mandanteId, gm, gv)
      const bonusPatroVis = await pagarBonusPatrociniosPorJogo(visitanteId, gv, gm)

      {
        const { error: eb } = await supabase.from('bid').insert([
          {
            tipo_evento: 'receita_partida',
            descricao: `Receita da partida (renda + bônus liga + bônus patrocínios${
              bonusPatroMand.detalheTexto ? ' — ' + bonusPatroMand.detalheTexto : ''
            })`,
            id_time1: mandanteId,
            valor: receitaMandante + premiacaoMandante + bonusPatroMand.total,
            data_evento: new Date().toISOString(),
          },
          {
            tipo_evento: 'receita_partida',
            descricao: `Receita da partida (renda + bônus liga + bônus patrocínios${
              bonusPatroVis.detalheTexto ? ' — ' + bonusPatroVis.detalheTexto : ''
            })`,
            id_time1: visitanteId,
            valor: receitaVisitante + premiacaoVisitante + bonusPatroVis.total,
            data_evento: new Date().toISOString(),
          },
        ])
        if (eb) throw new Error('Insert BID (resumo partida) falhou: ' + eb.message)
      }

      await ajustarJogosElenco(mandanteId, +1)
      await ajustarJogosElenco(visitanteId, +1)

      const gmNum = Number.isFinite(gm) ? gm : 0
      const gvNum = Number.isFinite(gv) ? gv : 0

      // ✅ JSONB: NUNCA undefined. Use null.
      novaLista[index] = {
        ...jogo,
        gols_mandante: gmNum,
        gols_visitante: gvNum,
        renda: renda ?? null,
        publico: publico ?? null,
        bonus_pago: true,
        receita_mandante: receitaMandante ?? null,
        receita_visitante: receitaVisitante ?? null,
        salarios_mandante: salariosMandante ?? null,
        salarios_visitante: salariosVisitante ?? null,
        premiacao_mandante: premiacaoMandante ?? null,
        premiacao_visitante: premiacaoVisitante ?? null,
        premiacao_patrocinios_mandante: bonusPatroMand.total ?? null,
        premiacao_patrocinios_visitante: bonusPatroVis.total ?? null,
        metodo_resultado: extras?.metodo_resultado ?? 'manual',
        simulado: extras?.simulado ?? false,
        simulando: false,
        eventos_simulacao: extras?.eventos_simulacao ?? null,
      }

      // ✅ checa erro do update (se RLS bloquear, você vai ver o erro)
      const { error: eupd } = await supabase.from('rodadas').update({ jogos: novaLista }).eq('id', rodadaId)
      if (eupd) throw new Error('Update rodadas falhou: ' + eupd.message)

      const c = await fetch(`/api/classificacao-liga?temporada=${temporada}`).catch(() => null)
      if (c && !c.ok) toast('⚠️ Falha ao atualizar classificação', { icon: 'ℹ️' })
      const m = await fetch('/api/atualizar-moral').catch(() => null)
      if (m && !m.ok) toast('⚠️ Falha ao atualizar moral', { icon: 'ℹ️' })

      setRodadas((prev) => prev.map((r) => (r.id === rodadaId ? { ...r, jogos: novaLista } : r)))

      const { feitos, total } = contagemDaRodada({
        ...(rodadas.find((r) => r.id === rodadaId) as Rodada),
        jogos: novaLista,
      })
      const mandanteNome = timesMap[mandanteId]?.nome || 'Mandante'
      const visitanteNome = timesMap[visitanteId]?.nome || 'Visitante'

      toast.success(
        `✅ Placar salvo! ${feitos}/${total} jogos desta rodada com placar.\n🎟️ Público (do estádio): ${publico.toLocaleString()}  |  💰 Renda (do estádio): R$ ${renda.toLocaleString()}\n💵 ${mandanteNome}: R$ ${Math.round(receitaMandante).toLocaleString()} + bônus (liga) + patrocínios\n💵 ${visitanteNome}: R$ ${Math.round(receitaVisitante).toLocaleString()} + bônus (liga) + patrocínios`,
        { duration: 9000 }
      )

      setEditandoRodada(null)
      setEditandoIndex(null)

      await carregarDados()
    } catch (e: any) {
      console.error(e)
      toast.error(`❌ Não salvou: ${e?.message || e}`)
    } finally {
      setIsSalvando(false)
    }
  }

  /** =============== AJUSTE DE RESULTADO (sem repetir finanças) =============== */
  const salvarAjusteResultado = async (
    rodadaId: string,
    index: number,
    gm: number,
    gv: number,
    silencioso = false
  ) => {
    if (isSalvando) return
    setIsSalvando(true)

    try {
      const { data: rodadaDB, error: erroR } = await supabase
        .from('rodadas')
        .select('jogos, numero')
        .eq('id', rodadaId)
        .single()

      if (erroR || !rodadaDB) throw new Error(erroR?.message || 'Erro ao buscar rodada')

      const novaLista = [...rodadaDB.jogos]
      const jogo = novaLista[index]
      if (!jogo) throw new Error('Jogo não encontrado')

      const gmNum = Number.isFinite(gm) ? gm : 0
      const gvNum = Number.isFinite(gv) ? gv : 0

      novaLista[index] = { ...jogo, gols_mandante: gmNum, gols_visitante: gvNum, bonus_pago: true }

      const { error: eupd } = await supabase.from('rodadas').update({ jogos: novaLista }).eq('id', rodadaId)
      if (eupd) throw new Error('Update rodadas falhou: ' + eupd.message)

      const c = await fetch(`/api/classificacao-liga?temporada=${temporada}`).catch(() => null)
      if (c && !c.ok) toast('⚠️ Falha ao atualizar classificação', { icon: 'ℹ️' })
      const m = await fetch('/api/atualizar-moral').catch(() => null)
      if (m && !m.ok) toast('⚠️ Falha ao atualizar moral', { icon: 'ℹ️' })

      setRodadas((prev) => prev.map((r) => (r.id === rodadaId ? { ...r, jogos: novaLista } : r)))

      if (!silencioso) {
        const { feitos, total } = contagemDaRodada({
          ...(rodadas.find((r) => r.id === rodadaId) as Rodada),
          jogos: novaLista,
        })
        toast.success(`✏️ Resultado atualizado! ${feitos}/${total} jogos desta rodada com placar (sem repetir bônus).`)
      }

      setEditandoRodada(null)
      setEditandoIndex(null)
      await carregarDados()
    } catch (e: any) {
      console.error(e)
      toast.error(`❌ Não salvou: ${e?.message || e}`)
    } finally {
      setIsSalvando(false)
    }
  }

  /** =============== 🎮 Simular partida ADM =============== */
  const simularPartida = async (rodadaId: string, index: number) => {
    if (isSalvando || simulandoKey) return

    const key = `${rodadaId}-${index}`

    try {
      const rodada = rodadas.find((r) => r.id === rodadaId)
      if (!rodada) throw new Error('Rodada não encontrada')

      const jogo = rodada.jogos[index]
      if (!jogo) throw new Error('Jogo não encontrado')
      if (isPlacarPreenchido(jogo)) throw new Error('Este jogo já tem placar.')

      const mandanteId = jogo.mandante
      const visitanteId = jogo.visitante

      const nomeMandante = timesMap[mandanteId]?.nome || 'Mandante'
      const nomeVisitante = timesMap[visitanteId]?.nome || 'Visitante'

      setSimulandoKey(key)
      setEventosAoVivo((prev) => ({ ...prev, [key]: [{ minuto: 0, tipo: 'inicio', texto: '🎮 Preparando simulação...' }] }))

      toast.loading('🎮 Simulando partida estilo Brasfoot...', { id: 'simulacao' })

      const forcaMandante = await calcularForcaTime(mandanteId, true)
      const forcaVisitante = await calcularForcaTime(visitanteId, false)

      const simulacao = gerarSimulacaoPartida({
        forcaMandante,
        forcaVisitante,
        nomeMandante,
        nomeVisitante,
      })

      const eventosVisiveis = simulacao.eventos.slice(0, 10)

      for (let i = 0; i < eventosVisiveis.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 1200))
        setEventosAoVivo((prev) => ({
          ...prev,
          [key]: eventosVisiveis.slice(0, i + 1),
        }))
      }

      const tempoRestante = 12000 - eventosVisiveis.length * 1200
      if (tempoRestante > 0) await new Promise((resolve) => setTimeout(resolve, tempoRestante))

      await salvarPrimeiroLancamento(
        rodadaId,
        index,
        simulacao.golsMandante,
        simulacao.golsVisitante,
        {
          eventos_simulacao: simulacao.eventos,
          simulado: true,
          simulando: false,
          metodo_resultado: 'simulado',
        }
      )

      setEventosAoVivo((prev) => ({ ...prev, [key]: simulacao.eventos }))

      toast.success(
        `🎮 Simulação concluída!\n${nomeMandante} ${simulacao.golsMandante} x ${simulacao.golsVisitante} ${nomeVisitante}`,
        { id: 'simulacao', duration: 7000 }
      )
    } catch (e: any) {
      console.error(e)
      toast.error(e?.message || 'Erro na simulação', { id: 'simulacao' })
    } finally {
      setSimulandoKey(null)
    }
  }

  /** =============== Excluir placar (com REEMBOLSO TOTAL) =============== */
  const excluirResultado = async (rodadaId: string, index: number) => {
    if (isSalvando) return
    if (!confirm('Apagar o resultado deste jogo? O dinheiro da premiação/renda volta, os salários são devolvidos e os lançamentos somem do BID e do extrato.')) return

    setIsSalvando(true)

    try {
      const rodada = rodadas.find((r) => r.id === rodadaId)
      if (!rodada) throw new Error('Rodada não encontrada')

      const jogoLocal = rodada.jogos[index]
      if (!jogoLocal) throw new Error('Jogo não encontrado')

      const now = new Date().toISOString()
      const mandanteId = jogoLocal.mandante
      const visitanteId = jogoLocal.visitante

      // ✅ Sempre busque a rodada no DB pra garantir array atualizado
      const { data: rodadaDB, error: erod } = await supabase
        .from('rodadas')
        .select('jogos')
        .eq('id', rodadaId)
        .single()

      if (erod || !rodadaDB) throw new Error(erod?.message || 'Erro ao buscar rodada no banco')

      const novaLista = [...(rodadaDB.jogos as Jogo[])]
      const jogo = novaLista[index]
      if (!jogo) throw new Error('Jogo não encontrado no banco')

      if (jogo.bonus_pago) {
        const renda = jogo.renda ?? 0

        const receitaMandante = jogo.receita_mandante ?? (renda ? renda * 0.95 : 0)
        const receitaVisitante = jogo.receita_visitante ?? (renda ? renda * 0.05 : 0)

        const salariosMandante = jogo.salarios_mandante ?? (await somarSalarios(mandanteId))
        const salariosVisitante = jogo.salarios_visitante ?? (await somarSalarios(visitanteId))

        const premiacaoMandante = jogo.premiacao_mandante ?? 0
        const premiacaoVisitante = jogo.premiacao_visitante ?? 0

        const bonusPatroMandante = jogo.premiacao_patrocinios_mandante ?? 0
        const bonusPatroVisitante = jogo.premiacao_patrocinios_visitante ?? 0

        const totalCreditosMandante = receitaMandante + premiacaoMandante + bonusPatroMandante
        const totalCreditosVisitante = receitaVisitante + premiacaoVisitante + bonusPatroVisitante

        // estorna os créditos (renda + premiação + patrocínio) e devolve salários
        await Promise.all([
          totalCreditosMandante
            ? supabase.rpc('atualizar_saldo', { id_time: mandanteId, valor: -totalCreditosMandante })
            : Promise.resolve(),
          totalCreditosVisitante
            ? supabase.rpc('atualizar_saldo', { id_time: visitanteId, valor: -totalCreditosVisitante })
            : Promise.resolve(),
          salariosMandante ? supabase.rpc('atualizar_saldo', { id_time: mandanteId, valor: +salariosMandante }) : Promise.resolve(),
          salariosVisitante ? supabase.rpc('atualizar_saldo', { id_time: visitanteId, valor: +salariosVisitante }) : Promise.resolve(),
        ])

        // Apaga os lançamentos ORIGINAIS do jogo no BID e no extrato
        // (sem deixar estorno visível), como se o resultado nunca existiu.
        await Promise.all([
          apagarLancamentoOriginal('movimentacoes', mandanteId, 'salario', salariosMandante),
          apagarLancamentoOriginal('movimentacoes', visitanteId, 'salario', salariosVisitante),
          apagarLancamentoOriginal('movimentacoes', mandanteId, 'premiacao', premiacaoMandante),
          apagarLancamentoOriginal('movimentacoes', visitanteId, 'premiacao', premiacaoVisitante),
          apagarLancamentoOriginal('movimentacoes', mandanteId, 'bonus_patrocinio', bonusPatroMandante),
          apagarLancamentoOriginal('movimentacoes', visitanteId, 'bonus_patrocinio', bonusPatroVisitante),
          apagarLancamentoOriginal('bid', mandanteId, 'despesas', -salariosMandante),
          apagarLancamentoOriginal('bid', visitanteId, 'despesas', -salariosVisitante),
          apagarLancamentoOriginal('bid', mandanteId, 'bonus', premiacaoMandante),
          apagarLancamentoOriginal('bid', visitanteId, 'bonus', premiacaoVisitante),
          apagarLancamentoOriginal('bid', mandanteId, 'bonus_patrocinio', bonusPatroMandante),
          apagarLancamentoOriginal('bid', visitanteId, 'bonus_patrocinio', bonusPatroVisitante),
          apagarLancamentoOriginal('bid', mandanteId, 'receita_partida', totalCreditosMandante),
          apagarLancamentoOriginal('bid', visitanteId, 'receita_partida', totalCreditosVisitante),
        ])

        await ajustarJogosElenco(mandanteId, -1)
        await ajustarJogosElenco(visitanteId, -1)
      }

      // ✅ Zera o jogo com NULL (NUNCA undefined no JSONB)
      novaLista[index] = {
        ...novaLista[index],
        gols_mandante: null,
        gols_visitante: null,
        renda: null,
        publico: null,
        bonus_pago: false,
        receita_mandante: null,
        receita_visitante: null,
        salarios_mandante: null,
        salarios_visitante: null,
        premiacao_mandante: null,
        premiacao_visitante: null,
        premiacao_patrocinios_mandante: null,
        premiacao_patrocinios_visitante: null,
        simulado: false,
        simulando: false,
        eventos_simulacao: null,
        metodo_resultado: null,
      }

      const { error: eupd } = await supabase.from('rodadas').update({ jogos: novaLista }).eq('id', rodadaId)
      if (eupd) throw new Error('Update rodadas (limpar placar) falhou: ' + eupd.message)

      await fetch(`/api/classificacao-liga?temporada=${temporada}`).catch(() => null)
      await fetch('/api/atualizar-moral').catch(() => null)

      setRodadas((prev) => prev.map((r) => (r.id === rodadaId ? { ...r, jogos: novaLista } : r)))

      toast.success('🗑️ Resultado apagado: dinheiro revertido e lançamentos removidos do BID e do extrato.')

      await carregarDados()
    } catch (e: any) {
      console.error(e)
      toast.error(`❌ Falha ao excluir: ${e?.message || e}`)
    } finally {
      setIsSalvando(false)
    }
  }

  const rodadaAtualNumero = (() => {
    const incompleta = rodadas.find((r) => r.jogos.some((j) => !isPlacarPreenchido(j)))
    return incompleta?.numero ?? rodadas[rodadas.length - 1]?.numero ?? null
  })()
  useEffect(() => { setRodadaSelecionada(null) }, [temporada, divisao, timeSelecionado])

  /** =============== Filtro por time (opcional) =============== */
  const rodadasFiltradas = !timeSelecionado
    ? rodadas
    : rodadas
        .map((rodada) => ({
          ...rodada,
          jogos: rodada.jogos.filter((jogo) => jogo.mandante === timeSelecionado || jogo.visitante === timeSelecionado),
        }))
        .filter((rodada) => rodada.jogos.length > 0)

  // Forma recente (pontos nos últimos 5 jogos com placar) pra odd fictícia
  const formaPontos = (timeId: string) => {
    const resultados: number[] = []
    for (const r of rodadas) for (const j of r.jogos) {
      if (!isPlacarPreenchido(j)) continue
      if (j.mandante === timeId) resultados.push(j.gols_mandante! > j.gols_visitante! ? 3 : j.gols_mandante === j.gols_visitante ? 1 : 0)
      else if (j.visitante === timeId) resultados.push(j.gols_visitante! > j.gols_mandante! ? 3 : j.gols_mandante === j.gols_visitante ? 1 : 0)
    }
    return resultados.slice(-5).reduce((a, b) => a + b, 0)
  }
  const forcaDe = (timeId: string): ForcaClube => ({
    overallMedio: forcaMap[timeId]?.overallMedio ?? 70,
    moralMedia: forcaMap[timeId]?.moralMedia ?? 50,
    formaPontos: formaPontos(timeId),
  })

  if (loading) return <p className="text-center text-white">🔄 Verificando permissões...</p>

  const { feitos: feitosGlobais, total: totalGlobais } = contagemGlobal(rodadasFiltradas, timeSelecionado)
  const numeroExibido = rodadaSelecionada ?? rodadaAtualNumero
  const rodadasExibidas = numeroExibido == null ? rodadasFiltradas : rodadasFiltradas.filter((r) => r.numero === numeroExibido)
  const numerosRodadas = rodadasFiltradas.map((r) => r.numero)
  const idxRodada = numeroExibido == null ? -1 : numerosRodadas.indexOf(numeroExibido)

  return (
    <div className="relative min-h-screen pb-12 text-white">
      {/* glows de fundo */}
      <div className="pointer-events-none absolute -top-40 -right-40 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

      {/* Hero premium */}
      <header className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="pl-hero pl-rise rounded-[2rem] px-5 py-7 sm:px-8 sm:py-9">
          <div className="flex items-center gap-4 sm:gap-5">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-3xl object-cover ring-2 ring-emerald-300/40 shadow-[0_0_36px_rgba(52,255,170,0.25)]" />
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-black uppercase tracking-[0.3em] text-yellow-300">ProLiga FC · Temporada {temporada} · Divisão {divisao}</p>
              <h1 className="mt-1 text-3xl sm:text-5xl font-black tracking-tight leading-none">
                <span className="bg-gradient-to-r from-emerald-300 via-lime-300 to-yellow-300 bg-clip-text text-transparent drop-shadow">Jogos</span>
                <span className="ml-3 hidden sm:inline text-lg sm:text-2xl font-extrabold text-white/85">rodada a rodada</span>
              </h1>
              <p className="mt-2 text-sm text-white/65">Confrontos, placares e a resenha da Master Liga — como na transmissão, sem WhatsApp no meio.</p>
            </div>
            <div className="ml-auto hidden md:block text-right shrink-0">
              <div className="text-[11px] font-black uppercase tracking-widest text-white/40">Rodada atual</div>
              <div className="mt-1 text-4xl font-black leading-none bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-transparent">{rodadaAtualNumero ?? '—'}</div>
              <div className="mt-1 text-xs font-bold text-white/55">{feitosGlobais}/{totalGlobais} jogos com placar</div>
            </div>
          </div>
        </div>
      </header>

      {/* Painel de filtros (sticky) */}
      <div className="sticky top-0 z-10 mt-4 bg-gradient-to-b from-black/60 to-transparent backdrop-blur px-6 py-3 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2">
          {/* Temporadas */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1">
            {[1, 2, 3, 4].map((temp) => (
              <button
                key={temp}
                onClick={() => setTemporada(temp)}
                aria-pressed={temporada === temp}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                  temporada === temp
                    ? 'bg-emerald-600 text-white ring-1 ring-emerald-300'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                Temporada {temp}
              </button>
            ))}
          </div>

          {/* Divisões */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1">
            {[1, 2, 3].map((div) => (
              <button
                key={div}
                onClick={() => setDivisao(div)}
                aria-pressed={divisao === div}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                  divisao === div ? 'bg-sky-600 text-white ring-1 ring-sky-300' : 'text-white/80 hover:bg-white/10'
                }`}
              >
                Divisão {div}
              </button>
            ))}
          </div>

          {/* Filtro: todos / só meu clube */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/5 p-1">
            <button onClick={() => setTimeSelecionado('')} aria-pressed={!timeSelecionado}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${!timeSelecionado ? 'bg-emerald-600 text-white ring-1 ring-emerald-300' : 'text-white/80 hover:bg-white/10'}`}>
              Todos
            </button>
            <button onClick={() => meuTimeId && setTimeSelecionado(meuTimeId)} disabled={!meuTimeId}
              aria-pressed={!!timeSelecionado} title={meuTimeId ? 'Mostrar só os jogos do seu clube' : 'Entre com seu clube para usar este filtro'}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold disabled:opacity-40 ${timeSelecionado ? 'bg-emerald-600 text-white ring-1 ring-emerald-300' : 'text-white/80 hover:bg-white/10'}`}>
              Meu clube
            </button>
          </div>
          <select
            className="p-2 bg-[#0b1a2e] border border-white/10 text-white rounded-lg max-w-[160px]"
            onChange={(e) => setTimeSelecionado(e.target.value)}
            value={timeSelecionado}
            aria-label="Filtrar por clube"
          >
            <option value="">Todos os clubes</option>
            {Object.values(timesMap).sort((a,b)=>a.nome.localeCompare(b.nome)).map((time) => (
              <option key={time.id} value={time.id}>{time.nome}</option>
            ))}
          </select>

          {/* Resumo */}
          <span className="ml-auto text-xs md:text-sm px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/80">
            {feitosGlobais}/{totalGlobais} jogos com placar (filtro atual)
          </span>

          {/* Botões admin */}
          {isAdmin && (
            <div className="flex gap-2">
              <button
                onClick={() => gerarTemporada(temporada)}
                disabled={gerando}
                className={`ml-2 px-4 py-2 rounded-xl font-semibold border ${
                  gerando
                    ? 'bg-gray-700 border-white/10 text-white/70'
                    : 'bg-emerald-600 border-emerald-500/50 text-black hover:bg-emerald-500'
                }`}
                title={`Cria a classificação e gera todas as rodadas (divisões 1–3) da Temporada ${temporada}`}
              >
                {gerando ? 'Processando…' : `⚙️ Gerar Temporada ${temporada}`}
              </button>

              <button
                onClick={() => gerarTemporada(4)}
                disabled={gerando}
                className={`ml-2 px-4 py-2 rounded-xl font-semibold border ${
                  gerando ? 'bg-gray-700 border-white/10 text-white/70' : 'bg-sky-600 border-sky-500/50 text-black hover:bg-sky-500'
                }`}
                title="Gerar imediatamente a Temporada 4 (ida+volta nas divisões 1–3)"
              >
                {gerando ? 'Processando…' : '⚙️ Gerar Temporada 4'}
              </button>

              {/* Entrada tardia em dupla, ao lado do Gerar jogos */}
              <IncluirClubesCampeonato
                temporada={temporada}
                divisao={divisao}
                onIncluiu={carregarDados}
                className="ml-2 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      {/* Lista de rodadas */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        {rodadasFiltradas.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
            <div className="text-4xl mb-2">📅</div>
            <p className="font-bold">Nenhum jogo por aqui ainda</p>
            <p className="text-sm text-white/60 mt-1">Quando a temporada começar, os jogos aparecem aqui rodada a rodada.</p>
          </div>
        ) : (
          <div className="mb-5 flex items-center justify-center gap-2">
            <button disabled={idxRodada <= 0}
              onClick={() => idxRodada > 0 && setRodadaSelecionada(numerosRodadas[idxRodada - 1])}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 font-black disabled:opacity-30 hover:bg-white/10" aria-label="Rodada anterior">‹</button>
            <select value={numeroExibido ?? ''} onChange={(e) => setRodadaSelecionada(Number(e.target.value))}
              className="rounded-xl border border-white/10 bg-[#0b1a2e] px-3 py-2.5 font-bold" aria-label="Selecionar rodada">
              {numerosRodadas.map((n) => (
                <option key={n} value={n}>Rodada {n}{n === rodadaAtualNumero ? ' • atual' : ''}</option>
              ))}
            </select>
            <button disabled={idxRodada < 0 || idxRodada >= numerosRodadas.length - 1}
              onClick={() => idxRodada >= 0 && idxRodada < numerosRodadas.length - 1 && setRodadaSelecionada(numerosRodadas[idxRodada + 1])}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 font-black disabled:opacity-30 hover:bg-white/10" aria-label="Próxima rodada">›</button>
            {numeroExibido !== rodadaAtualNumero && rodadaAtualNumero != null && (
              <button onClick={() => setRodadaSelecionada(rodadaAtualNumero)}
                className="rounded-xl bg-emerald-500 px-3 py-2.5 text-sm font-black text-black hover:bg-emerald-400">Rodada atual</button>
            )}
          </div>
        )}
        {rodadasExibidas.map((rodada) => {
          const { feitos, total } = contagemDaRodada(rodada)
          return (
            <section key={rodada.id} className="mb-6">
              <div className="pl-field mb-4 flex items-center justify-between gap-3 rounded-3xl border border-white/10 px-4 sm:px-5 py-3.5 shadow-[0_18px_44px_rgba(0,0,0,0.45)]">
                <h2 className="flex items-center gap-2.5 text-xl sm:text-2xl font-black tracking-tight">
                  <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-yellow-300 to-amber-500 text-base shadow-lg shadow-yellow-500/25">🏁</span>
                  Rodada {rodada.numero}
                  {rodada.numero===rodadaAtualNumero && <span className="pl-glow rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10px] font-black tracking-widest text-black shadow-[0_0_16px_rgba(52,255,170,0.55)]">ATUAL</span>}
                </h2>
                <span className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-full border border-white/10 bg-black/35 text-white/75">
                  {feitos}/{total} com placar
                </span>
              </div>

              <div className="space-y-3 sm:space-y-4">
                {rodada.jogos.map((jogo, index) => {
                  const mandante = timesMap[jogo.mandante]
                  const visitante = timesMap[jogo.visitante]
                  const estaEditando = editandoRodada === rodada.id && editandoIndex === index
                  const temPlacar = isPlacarPreenchido(jogo)
                  const gM = jogo.gols_mandante ?? 0
                  const gV = jogo.gols_visitante ?? 0
                  const key = `${rodada.id}-${index}`
                  const eventos = eventosAoVivo[key] || jogo.eventos_simulacao || []
                  const estaSimulando = simulandoKey === key

                  return (
                    <article
                      key={index}
                      style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}
                      className={`pl-rise pl-field group relative overflow-hidden rounded-[1.6rem] border px-3 sm:px-5 py-4 sm:py-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_26px_60px_rgba(0,0,0,0.6)] ${
                        temPlacar ? 'border-emerald-400/25' : 'border-white/10 hover:border-emerald-300/30'
                      } ${estaSimulando ? 'ring-2 ring-purple-400/50' : ''} ${meuTimeId && (jogo.mandante===meuTimeId || jogo.visitante===meuTimeId) ? 'outline outline-2 -outline-offset-2 outline-emerald-400 shadow-[0_0_38px_rgba(52,255,170,0.28)]' : ''}`}
                    >
                      <div className="grid grid-cols-12 items-center gap-2">
                        {/* Mandante */}
                        <div className="col-span-5 md:col-span-4 flex items-center justify-end gap-2">
                          <span className="min-w-0 text-right">
                            <span className={`block truncate text-sm sm:text-lg ${temPlacar && gM>gV ? 'font-black text-white drop-shadow-[0_0_12px_rgba(52,255,170,0.45)]' : 'font-bold text-white/85'}`}>{mandante?.nome || 'A definir'}</span>
                            {mandante?.tecnico && <span className="block truncate text-[11px] sm:text-xs font-semibold text-white/50">👤 {mandante.tecnico}</span>}
                          </span>
                          {mandante?.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={mandante.logo_url} alt={mandante.nome} onError={(e)=>{(e.target as HTMLImageElement).src='/escudo-proliga-fc.png'}} className="h-12 w-12 sm:h-16 sm:w-16 shrink-0 rounded-full object-cover ring-2 ring-white/25 shadow-[0_10px_24px_rgba(0,0,0,0.55)] transition duration-300 group-hover:scale-105" />
                          ) : (
                            <span className="grid h-12 w-12 sm:h-16 sm:w-16 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-sm sm:text-base font-black text-emerald-300 ring-2 ring-emerald-400/40 shadow-lg">{(mandante?.nome||'?').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
                          )}
                        </div>

                        {/* Placar */}
                        <div className="col-span-2 md:col-span-4 text-center">
                          {estaEditando ? (
                            <div className="flex items-center justify-center gap-2">
                              <StepperGol value={golsMandante} onChange={setGolsMandante} ariaLabel="Gols do mandante" />
                              <span className="text-white/80 font-extrabold text-lg">x</span>
                              <StepperGol value={golsVisitante} onChange={setGolsVisitante} ariaLabel="Gols do visitante" />
                            </div>
                          ) : estaSimulando ? (
                            <span className="text-lg md:text-xl font-extrabold tracking-tight text-purple-300 animate-pulse">
                              🎮 SIMULANDO...
                            </span>
                          ) : temPlacar ? (
                            <span className="inline-flex items-baseline gap-1.5 sm:gap-2.5 rounded-2xl border border-white/10 bg-black/40 px-3 sm:px-5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_14px_30px_rgba(0,0,0,0.45)]">
                              <span className={`text-3xl sm:text-5xl font-black tracking-tight leading-none ${gM>gV ? 'bg-gradient-to-b from-yellow-200 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(250,204,21,0.4)]' : 'text-white'}`}>{gM}</span>
                              <span className="text-emerald-400 text-base sm:text-xl font-black">×</span>
                              <span className={`text-3xl sm:text-5xl font-black tracking-tight leading-none ${gV>gM ? 'bg-gradient-to-b from-yellow-200 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(250,204,21,0.4)]' : 'text-white'}`}>{gV}</span>
                            </span>
                          ) : (
                            <span className="inline-grid h-11 w-11 sm:h-14 sm:w-14 place-items-center rounded-full border border-yellow-300/30 bg-black/40 text-xs sm:text-sm font-black tracking-widest text-yellow-300 shadow-[0_0_22px_rgba(250,204,21,0.18)]">VS</span>
                          )}
                        </div>

                        {/* Visitante + ações */}
                        <div className="col-span-5 md:col-span-4 flex items-center justify-start gap-2">
                          {visitante?.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={visitante.logo_url} alt={visitante.nome} onError={(e)=>{(e.target as HTMLImageElement).src='/escudo-proliga-fc.png'}} className="h-12 w-12 sm:h-16 sm:w-16 shrink-0 rounded-full object-cover ring-2 ring-white/25 shadow-[0_10px_24px_rgba(0,0,0,0.55)] transition duration-300 group-hover:scale-105" />
                          ) : (
                            <span className="grid h-12 w-12 sm:h-16 sm:w-16 shrink-0 place-items-center rounded-full bg-sky-500/15 text-sm sm:text-base font-black text-sky-300 ring-2 ring-sky-400/40 shadow-lg">{(visitante?.nome||'?').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
                          )}
                          <span className="min-w-0 text-left">
                            <span className={`block truncate text-sm sm:text-lg ${temPlacar && gV>gM ? 'font-black text-white drop-shadow-[0_0_12px_rgba(52,255,170,0.45)]' : 'font-bold text-white/85'}`}>{visitante?.nome || 'A definir'}</span>
                            {visitante?.tecnico && <span className="block truncate text-[11px] sm:text-xs font-semibold text-white/50">👤 {visitante.tecnico}</span>}
                          </span>

                          {/* Ações (apenas admin) */}
                          {isAdmin && !estaEditando && !String(rodada.id).startsWith('liga-') && (
                            <div className="flex gap-2 ml-2">
                              {!temPlacar && (
                                <button
                                  onClick={() => simularPartida(rodada.id, index)}
                                  disabled={!!simulandoKey || isSalvando}
                                  className="grid h-11 w-11 place-items-center rounded-xl bg-purple-400/15 text-xl hover:bg-purple-400/25 disabled:opacity-40"
                                  title="Simular partida"
                                >
                                  🎮
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setEditandoRodada(rodada.id)
                                  setEditandoIndex(index)
                                  setGolsMandante(jogo.gols_mandante ?? 0)
                                  setGolsVisitante(jogo.gols_visitante ?? 0)
                                  if (jogo.bonus_pago) toast('Modo ajuste: edite e salve sem repetir bônus.', { icon: '✏️' })
                                }}
                                className="grid h-11 w-11 place-items-center rounded-xl bg-yellow-300/15 text-xl hover:bg-yellow-300/25"
                                title={jogo.bonus_pago ? 'Editar (ajuste sem repetir bônus)' : 'Editar (lançamento com finanças)'}
                              >
                                📝
                              </button>

                              {temPlacar && (
                                <button
                                  onClick={() => excluirResultado(rodada.id, index)}
                                  className="grid h-11 w-11 place-items-center rounded-xl bg-red-400/15 text-xl hover:bg-red-400/25"
                                  title="Remover resultado (com reembolso total)"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          )}

                          {isAdmin && estaEditando && (
                            <div className="flex gap-2 ml-2">
                              {!jogo.bonus_pago ? (
                                <button
                                  onClick={() => salvarPrimeiroLancamento(rodada.id, index, Number(golsMandante), Number(golsVisitante))}
                                  disabled={isSalvando}
                                  className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-400/15 text-xl hover:bg-emerald-400/25"
                                  title="Salvar e processar finanças + patrocínios"
                                >
                                  💾
                                </button>
                              ) : (
                                <button
                                  onClick={() => salvarAjusteResultado(rodada.id, index, Number(golsMandante), Number(golsVisitante))}
                                  disabled={isSalvando}
                                  className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-400/15 text-xl hover:bg-emerald-400/25"
                                  title="Salvar ajuste (sem repetir bônus)"
                                >
                                  ✅
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setEditandoRodada(null)
                                  setEditandoIndex(null)
                                }}
                                className="grid h-11 w-11 place-items-center rounded-xl bg-red-400/15 text-xl hover:bg-red-400/25"
                                title="Cancelar edição"
                              >
                                ❌
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Eventos da simulação */}
                      {(estaSimulando || eventos.length > 0) && (
                        <div className="mt-3 rounded-xl border border-purple-400/20 bg-purple-500/5 p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-purple-200">🎮 Narração da simulação</span>
                            {estaSimulando && <span className="text-[11px] text-white/50 animate-pulse">Carregando acontecimentos...</span>}
                          </div>
                          <div className="max-h-40 overflow-auto space-y-1 pr-1">
                            {eventos.slice(-12).map((ev, i) => (
                              <div key={`${ev.minuto}-${ev.tipo}-${i}`} className="text-xs text-white/75 border-b border-white/5 pb-1 last:border-b-0">
                                {ev.texto}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Rodapé do jogo */}
                      <div className="mt-2 flex flex-wrap items-center gap-2 justify-between">
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide px-2.5 py-1 rounded-full border ${temPlacar ? 'bg-emerald-400/10 border-emerald-400/30 text-emerald-300' : 'bg-yellow-400/10 border-yellow-400/35 text-yellow-300'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${temPlacar ? 'bg-emerald-400' : 'bg-yellow-300 pl-glow'}`} />
                          {jogo.status ? String(jogo.status) : temPlacar ? 'Encerrado' : 'A jogar'}
                          {!temPlacar && jogo.data ? ` • ${new Date(jogo.data).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}` : ''}
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                        {jogo.renda != null && jogo.publico != null && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                            🎟️ {Number(jogo.publico).toLocaleString()} • 💰 R$ {Number(jogo.renda).toLocaleString()}
                          </span>
                        )}

                        {jogo.simulado && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300">
                            🎮 Resultado simulado
                          </span>
                        )}

                        {jogo.bonus_pago && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                            ✔️ Lançado com finanças (inclui patrocínios)
                          </span>
                        )}
                        </span>
                      </div>

                      {/* Odd fictícia (só pela zueira) em jogo não disputado */}
                      {!temPlacar && (() => {
                        const odds = oddsFicticias(forcaDe(jogo.mandante), forcaDe(jogo.visitante))
                        const fmt = (v: number) => v.toFixed(2).replace('.', ',')
                        return (
                          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-fuchsia-400/20 bg-fuchsia-500/[0.06] px-3 py-2">
                            <span className="text-[11px] font-black uppercase tracking-wide text-fuchsia-300">🎲 Odd fictícia</span>
                            <span className="rounded-lg bg-black/40 px-2.5 py-1 text-xs font-black">1 · {fmt(odds.mandante)}</span>
                            <span className="rounded-lg bg-black/40 px-2.5 py-1 text-xs font-black">X · {fmt(odds.empate)}</span>
                            <span className="rounded-lg bg-black/40 px-2.5 py-1 text-xs font-black">2 · {fmt(odds.visitante)}</span>
                            <span className="text-[11px] text-white/50">só pela zueira, sem aposta real — pelo overall, moral e forma dos times</span>
                          </div>
                        )
                      })()}
                    </article>
                  )
                })}
              </div>

              {(() => {
                const rodadaCompleta = rodadas.find((r) => r.numero === rodada.numero)
                if (!rodadaCompleta || !rodadaCompleta.jogos.length) return null
                if (!rodadaCompleta.jogos.every(isPlacarPreenchido)) return null
                return (
                  <div className="mt-5">
                    <ResenhaRodada
                      numeroRodada={rodada.numero}
                      jogos={rodadaCompleta.jogos.map((j) => ({
                        mandanteId: j.mandante,
                        visitanteId: j.visitante,
                        golsMandante: j.gols_mandante ?? 0,
                        golsVisitante: j.gols_visitante ?? 0,
                        eventos: j.eventos_simulacao,
                      }))}
                      timesMap={timesMap}
                    />
                  </div>
                )
              })()}
            </section>
          )
        })}
      </div>
    </div>
  )
}
