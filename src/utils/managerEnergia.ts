// ProLiga Manager — energia, craque (estrelinha), bônus de artilheiro e
// salário mensal. Funções puras e testáveis; a página/RPC só aplica.
//
// ENERGIA (0–100): todo jogador começa em 100. Jogar desgasta conforme os
// minutos (titular de linha 90 min perde 30; goleiro perde bem menos,
// 12). A recuperação segue o calendário e a FAIXA ETÁRIA (Bruno,
// 2026-12-29): jovem recupera rápido e aguenta jogar de 3 em 3 dias
// (+16/dia), idade média cansa um pouco no 3 em 3 (+9/dia: não volta
// ao topo), veterano 35+ cansa muito (+5/dia e desgasta 15% mais) e
// goleiro cansa pouco (desgaste 12, recupera +12/dia).
//
// IDADE — fonte honesta: idade NÃO existe nas bases EA FC
// (jogadores_base_liga) nem eFootball (jogadores_base_efootball),
// conferido no banco em 2026-12-29; o `potencial` da base eFootball
// também não serve de proxy (Hulk, 39 anos, tem potencial 90). Sem
// idade real, a faixa é ESTIMADA e marcada como estimada na tela
// (🌱 jovem~ / ⏳ veterano~): distribuição de elenco real (~25%
// jovem, ~60% média, ~15% veterano) por hash determinístico do
// jogador — mesmo jogador, mesma faixa, nunca apresentada como
// idade de verdade. Se um dia a idade real entrar no dado, ela manda.
// Energia baixa derruba o rendimento: fator 1,00 em 100, ≈0,92 em 50,
// ≈0,82 em 20 (interpolação linear entre os pontos).
//
// CRAQUE (estrelinha ⭐): destaque de verdade do elenco, não só overall
// alto solto. É craque quem está ≥6 acima da média do elenco (vale pra
// clube fraco: média 62, jogador 68 já é a estrela) OU tem overall ≥80
// estando ≥3 acima da média (clube forte não vira constelação: média
// 79, só 82+ ganha estrela). Sem média conhecida, só 83+ (craque
// nacional) ganha.
//
// SALÁRIO: mensal, descontado do caixa no dia 5 de cada mês do
// calendário (ver deveDescontarSalario). Valor = 2% do valor de mercado
// do Manager (valorMercadoManager, em R$ mi) por mês. A Master Liga usa
// 0,75%, mas lá o valor do jogador é ~3x maior (overall 80 = R$ 242 mi
// lá, R$ 74,5 mi aqui); com 0,75% aqui a folha seria irrisória e nunca
// pesaria no caixa. Exemplos/mês: overall 65 → R$ 0,05 mi; 70 → 0,16;
// 75 → 0,49; 80 → 1,49; 85 → 4,54. Elenco de 23 com média 76 ≈
// R$ 14 mi/mês de folha (clube A recebe R$ 9 mi por vitória).
// Se o jogador já tem `salario` gravado em R$ mi (0 < s ≤ 50), ele
// manda (contrato negociado/aumento). Valor > 50 é resíduo da escala
// antiga da Master Liga (R$ cheio, copiado da base) e é ignorado —
// recalcula pelo overall. A migração scripts/migracao-manager-energia-
// salario.sql faz o backfill dessa coluna pra R$ mi.
//
// BÔNUS ARTILHEIRO ("bicho" por gol na partida, pago pelo clube):
// por gol conforme a divisão (A R$ 0,15 mi; B 0,08; C 0,05; D 0,03;
// SEM 0,02) + moral do jogador +3 por gol, teto +10 (hat-trick = +9).

// Sem import de outro util: os testes rodam com `node scripts/*.mjs`
// direto no .ts, e import sem extensão quebra nesse modo (mesmo motivo
// de moral.ts duplicar o fator de salario.ts).
/** Espelha valorMercadoManager de managerTransferencias.ts (R$ mi). */
function valorMercadoManager(overall: number): number {
  return Math.round(8 * Math.pow(1.25, overall - 70) * 10) / 10
}

export const ENERGIA_INICIAL = 100
export const ENERGIA_MIN = 0
export const ENERGIA_MAX = 100
/** Desgaste de um jogador de linha em 90 minutos. */
export const DESGASTE_90_LINHA = 30
/** Desgaste do goleiro em 90 minutos (corre bem menos). */
export const DESGASTE_90_GOLEIRO = 12
/** Recuperação por dia de calendário, por faixa etária. */
export const RECUPERACAO_POR_DIA_FAIXA = {
  jovem: 16, media: 9, veterano: 5, goleiro: 12,
} as const
/** Recuperação padrão (idade média) por dia de calendário. */
export const RECUPERACAO_POR_DIA = RECUPERACAO_POR_DIA_FAIXA.media

export const CRAQUE_OVERALL_MIN = 80
export const CRAQUE_ACIMA_MEDIA = 6
export const CRAQUE_ACIMA_MEDIA_FORTE = 3
export const CRAQUE_SEM_MEDIA_MIN = 83

/** Salário mensal = 2% do valor de mercado do Manager (R$ mi). */
export const SALARIO_MENSAL_FATOR = 0.02
/** Dia do mês (calendário do universo) em que a folha é descontada. */
export const DIA_DESCONTO_SALARIO = 5

export const BONUS_GOL_POR_DIVISAO: Record<string, number> = {
  A: 0.15, B: 0.08, C: 0.05, D: 0.03, SEM: 0.02, EXT: 0.07,
}
export const BONUS_MORAL_POR_GOL = 3
export const BONUS_MORAL_TETO = 10

const clampEnergia = (v: number) =>
  Math.max(ENERGIA_MIN, Math.min(ENERGIA_MAX, Number.isFinite(v) ? v : ENERGIA_INICIAL))
const round2 = (v: number) => Math.round(v * 100) / 100

export type JogadorEnergia = {
  id?: string
  nome?: string
  overall: number
  posicao?: string | null
  setor?: string | null
  energia?: number | null
  salario?: number | null
  /** Idade real, se um dia existir no dado (hoje não existe). */
  idade?: number | null
}

export type FaixaEtaria = 'jovem' | 'media' | 'veterano'

/**
 * Faixa etária do jogador pra energia. Idade real manda quando
 * existe (≤23 jovem, 35+ veterano); sem ela, faixa ESTIMADA por
 * hash determinístico do id/nome, marcada `estimada: true` pra
 * tela nunca vender como idade de verdade.
 */
export function faixaEtariaJogador(
  jogador?: { id?: string; nome?: string; idade?: number | null } | null
): { faixa: FaixaEtaria; estimada: boolean; rotulo: string } {
  const idade = Number(jogador?.idade)
  if (Number.isFinite(idade) && idade >= 14 && idade <= 50) {
    const faixa: FaixaEtaria = idade <= 23 ? 'jovem' : idade >= 35 ? 'veterano' : 'media'
    return { faixa, estimada: false, rotulo: rotuloFaixa(faixa, false) }
  }
  const chave = String(jogador?.id || jogador?.nome || 'jogador')
  let hash = 0
  for (let i = 0; i < chave.length; i++) {
    hash = (hash * 31 + chave.charCodeAt(i)) >>> 0
  }
  const bucket = hash % 100
  const faixa: FaixaEtaria = bucket < 25 ? 'jovem' : bucket < 85 ? 'media' : 'veterano'
  return { faixa, estimada: true, rotulo: rotuloFaixa(faixa, true) }
}

function rotuloFaixa(faixa: FaixaEtaria, estimada: boolean): string {
  const til = estimada ? '~' : ''
  if (faixa === 'jovem') return `🌱 jovem${til}`
  if (faixa === 'veterano') return `⏳ veterano${til}`
  return `idade média${til}`
}

function ehGoleiro(jogador?: { posicao?: string | null; setor?: string | null } | null): boolean {
  if (!jogador) return false
  if (String(jogador.setor || '').toUpperCase() === 'GOL') return true
  return /^(gol|gl|gk|goleiro)$/i.test(String(jogador.posicao || '').trim())
}

/** Tática mexe no desgaste da linha (pressão total cansa mais). */
const FATOR_TATICA: Record<string, number> = {
  pressao_total: 1.15, ofensiva: 1.05, equilibrada: 1, defensiva: 0.9,
}

/**
 * Quanto de energia o jogador perde jogando `minutos`.
 * Proporcional: reserva que entra e joga 30 min perde 10 (linha);
 * titular expulso aos 30 perde o mesmo. 0 min = 0 (não jogou).
 */
const FATOR_DESGASTE_FAIXA: Record<FaixaEtaria, number> = {
  jovem: 0.9, media: 1, veterano: 1.15,
}

export function desgasteEnergia(
  minutos: number,
  opcoes?: {
    posicao?: string | null; setor?: string | null; tatica?: string | null
    id?: string; nome?: string; idade?: number | null; faixa?: FaixaEtaria
  }
): number {
  const min = Math.max(0, Math.min(120, Number(minutos) || 0))
  if (!min) return 0
  const goleiro = ehGoleiro(opcoes)
  const base90 = goleiro ? DESGASTE_90_GOLEIRO : DESGASTE_90_LINHA
  const fatorTatica = goleiro ? 1 : (FATOR_TATICA[String(opcoes?.tatica || '')] ?? 1)
  const faixa = opcoes?.faixa || faixaEtariaJogador(opcoes).faixa
  const fatorFaixa = goleiro ? 1 : FATOR_DESGASTE_FAIXA[faixa]
  return round2((base90 * min) / 90 * fatorTatica * fatorFaixa)
}

/** Energia depois da partida (nunca abaixo de 0). */
export function energiaAposJogo(
  energiaAtual: number | null | undefined,
  minutos: number,
  opcoes?: Parameters<typeof desgasteEnergia>[1]
): number {
  const atual = energiaAtual == null ? ENERGIA_INICIAL : clampEnergia(Number(energiaAtual))
  return round2(clampEnergia(atual - desgasteEnergia(minutos, opcoes)))
}

/**
 * Recuperação entre rodadas pelos dias de calendário, por faixa:
 * jovem +16/dia (3 em 3 dias aguenta), média +9/dia (cansa um
 * pouco), veterano +5/dia (cansa muito), goleiro +12/dia.
 */
export function recuperarEnergia(
  energiaAtual: number | null | undefined,
  dias: number,
  opcoes?: {
    posicao?: string | null; setor?: string | null
    id?: string; nome?: string; idade?: number | null; faixa?: FaixaEtaria
  }
): number {
  const atual = energiaAtual == null ? ENERGIA_INICIAL : clampEnergia(Number(energiaAtual))
  const d = Math.max(0, Number(dias) || 0)
  const porDia = ehGoleiro(opcoes)
    ? RECUPERACAO_POR_DIA_FAIXA.goleiro
    : RECUPERACAO_POR_DIA_FAIXA[opcoes?.faixa || faixaEtariaJogador(opcoes).faixa]
  return round2(clampEnergia(atual + porDia * d))
}

/**
 * Fator de rendimento pela energia (multiplica o overall/força):
 * 100 → 1,00 | 85 → 0,976 | 70 → 0,952 | 50 → 0,92 | 20 → 0,82 | 0 → 0,75.
 */
const PONTOS_FATOR: [number, number][] = [
  [0, 0.75], [20, 0.82], [50, 0.92], [100, 1],
]
export function fatorRendimentoEnergia(energia: number | null | undefined): number {
  const e = energia == null ? ENERGIA_INICIAL : clampEnergia(Number(energia))
  for (let i = 1; i < PONTOS_FATOR.length; i++) {
    const [x1, y1] = PONTOS_FATOR[i]
    if (e <= x1) {
      const [x0, y0] = PONTOS_FATOR[i - 1]
      return Math.round((y0 + ((y1 - y0) * (e - x0)) / (x1 - x0)) * 1000) / 1000
    }
  }
  return 1
}

/** Overall efetivo do jogador com o cansaço atual (ex.: 80 com 50 de energia = 73,6). */
export function overallEfetivo(overall: number, energia?: number | null): number {
  return round2((Number(overall) || 0) * fatorRendimentoEnergia(energia))
}

/** Média de overall do elenco (todos, não só titulares). Elenco vazio = null. */
export function mediaOverallElenco(elenco: { overall: number }[]): number | null {
  const validos = (elenco || []).filter((j) => Number.isFinite(Number(j?.overall)))
  if (!validos.length) return null
  return round2(validos.reduce((a, j) => a + Number(j.overall), 0) / validos.length)
}

/**
 * Estrelinha de craque. Regra (ver cabeçalho): ≥ média+6, ou ≥80
 * estando ≥ média+3. Sem média, só overall ≥83.
 */
export function ehCraque(overall: number, mediaElenco?: number | null): boolean {
  const ovr = Number(overall) || 0
  if (mediaElenco == null || !Number.isFinite(Number(mediaElenco))) {
    return ovr >= CRAQUE_SEM_MEDIA_MIN
  }
  const media = Number(mediaElenco)
  if (ovr >= media + CRAQUE_ACIMA_MEDIA) return true
  return ovr >= CRAQUE_OVERALL_MIN && ovr >= media + CRAQUE_ACIMA_MEDIA_FORTE
}

/** IDs dos craques do elenco (pra UI marcar a estrelinha de uma vez). */
export function craquesDoElenco<T extends { id: string; overall: number }>(
  elenco: T[]
): Set<string> {
  const media = mediaOverallElenco(elenco || [])
  return new Set((elenco || []).filter((j) => ehCraque(j.overall, media)).map((j) => j.id))
}

/**
 * Bônus do artilheiro na partida: R$ mi que o clube paga + moral que o
 * jogador ganha. 0 gol = tudo zero.
 */
export function bonusArtilheiro(
  gols: number,
  divisao: string = 'A'
): { gols: number; valorMi: number; moralBonus: number } {
  const g = Math.max(0, Math.floor(Number(gols) || 0))
  const porGol = BONUS_GOL_POR_DIVISAO[String(divisao || 'A').toUpperCase()] ?? 0.05
  return {
    gols: g,
    valorMi: round2(g * porGol),
    moralBonus: Math.min(BONUS_MORAL_TETO, g * BONUS_MORAL_POR_GOL),
  }
}

/**
 * Salário mensal do jogador em R$ mi. Aceita o overall solto ou o
 * jogador (aí respeita `salario` gravado em R$ mi, se houver).
 */
export function salarioMensalJogador(jogador: JogadorEnergia | number): number {
  if (typeof jogador === 'number') {
    return round2(valorMercadoManager(jogador) * SALARIO_MENSAL_FATOR)
  }
  const gravado = Number(jogador?.salario)
  // > 50 = escala antiga da Master Liga (R$ cheio): ignora e recalcula.
  if (Number.isFinite(gravado) && gravado > 0 && gravado <= 50) return round2(gravado)
  return round2(valorMercadoManager(Number(jogador?.overall) || 0) * SALARIO_MENSAL_FATOR)
}

/** Folha mensal do elenco inteiro em R$ mi (o que sai do caixa no dia 5). */
export function folhaMensal(elenco: JogadorEnergia[]): number {
  return round2((elenco || []).reduce((a, j) => a + salarioMensalJogador(j), 0))
}

// --- Calendário: desconto da folha no dia 5 ---

type DataSimples = { ano: number; mes: number; dia: number }

/** Aceita 'YYYY-MM-DD' (data_atual do universo) ou Date. Inválida = null. */
function parseData(data: string | Date | null | undefined): DataSimples | null {
  if (data instanceof Date) {
    if (Number.isNaN(data.getTime())) return null
    return { ano: data.getFullYear(), mes: data.getMonth() + 1, dia: data.getDate() }
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(data || '').trim())
  if (!m) return null
  const ano = Number(m[1]), mes = Number(m[2]), dia = Number(m[3])
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  return { ano, mes, dia }
}

const ordinal = (d: DataSimples) => d.ano * 372 + d.mes * 31 + d.dia

/**
 * Meses cuja folha venceu no avanço do calendário: um 'YYYY-MM' para
 * cada dia 5 cruzado (anterior < dia 5 ≤ atual). Avanço que pula meses
 * devolve todos (cobra um por um, sem perder nem duplicar). A
 * referência serve de chave anti-duplicidade no extrato.
 * Ex.: 2026-01-04 → 2026-01-05 = ['2026-01']; 01-05 → 01-06 = [].
 */
export function mesesSalarioDevidos(
  dataAnterior: string | Date | null | undefined,
  dataAtual: string | Date | null | undefined
): string[] {
  const a = parseData(dataAnterior)
  const b = parseData(dataAtual)
  if (!a || !b || ordinal(b) <= ordinal(a)) return []
  const meses: string[] = []
  let { ano, mes } = a
  // Começa no mês anterior ao avanço se o dia 5 dele ainda pode cair
  // no intervalo (só acontece se `a` for antes do dia 5 do mês dele).
  while (ano < b.ano || (ano === b.ano && mes <= b.mes)) {
    const dia5: DataSimples = { ano, mes, dia: DIA_DESCONTO_SALARIO }
    if (ordinal(dia5) > ordinal(a) && ordinal(dia5) <= ordinal(b)) {
      meses.push(`${ano}-${String(mes).padStart(2, '0')}`)
    }
    mes++
    if (mes > 12) { mes = 1; ano++ }
  }
  return meses
}

/** O avanço do calendário cruzou um dia 5? (descontar a folha) */
export function deveDescontarSalario(
  dataAnterior: string | Date | null | undefined,
  dataAtual: string | Date | null | undefined
): boolean {
  return mesesSalarioDevidos(dataAnterior, dataAtual).length > 0
}

/** Dias de calendário entre duas datas (pra recuperação de energia). */
export function diasEntreDatas(
  dataAnterior: string | Date | null | undefined,
  dataAtual: string | Date | null | undefined
): number {
  const a = parseData(dataAnterior)
  const b = parseData(dataAtual)
  if (!a || !b) return 0
  const ms = Date.UTC(b.ano, b.mes - 1, b.dia) - Date.UTC(a.ano, a.mes - 1, a.dia)
  return Math.max(0, Math.round(ms / 86_400_000))
}

/** Cor da barrinha de energia (mesmo padrão visual da moral). */
export function corEnergia(v: number): string {
  if (v >= 75) return 'from-emerald-400 to-lime-300'
  if (v >= 50) return 'from-yellow-400 to-amber-300'
  if (v >= 30) return 'from-orange-500 to-amber-400'
  return 'from-red-500 to-rose-400'
}
