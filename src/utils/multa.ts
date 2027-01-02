// Multa rescisória, janela de transferências e renovação (Bruno, 2026-12-24).
// Multa escalonada por overall sobre o valor atual do jogador.
// Renovação sobe o VALOR do jogador (+5% a +25%); multa e salário
// (0,75% do valor novo) recalculam sozinhos.
import { calcularSalario } from './salario'
import { precoPorOverall } from './precoOverall'

export const MULTA = {
  opcoesRenovacao: [5, 10, 15, 20, 25], // % de aumento do valor
  maxRenovacoesTemporada: 3,
} as const

/** Multiplicador da multa pelo overall: ≤70=8x, 71–74=6x, 75–79=5x, 80+=4x. */
export function multiplicadorMulta(overall: number | null | undefined): number {
  const ovr = Math.floor(Number(overall || 0))
  if (ovr <= 70) return 8
  if (ovr <= 74) return 6
  if (ovr <= 79) return 5
  return 4
}

/** Multa rescisória = multiplicador × valor atual. */
export function multaRescisoria(valor: number | null | undefined, overall: number | null | undefined): number {
  return Math.round(Math.max(0, Number(valor || 0)) * multiplicadorMulta(overall))
}

/**
 * Divisão do pagamento da multa entre donos dos direitos (máx. 2):
 * dono do elenco recebe seu percentual, sócio recebe o resto.
 */
export function divisaoMulta(multa: number, percentualDono: number) {
  const pct = Math.min(100, Math.max(0, Number(percentualDono ?? 100)))
  const recebidoDono = Math.round((multa * pct) / 100)
  return { recebidoDono, recebidoSocio: multa - recebidoDono, percentualSocio: 100 - pct }
}

export type StatusJanela = { aberta: boolean; motivo: string; fechaEm: string | null }

/**
 * Janela = estado_mercado da liga (aberto manual + abre_em/fecha_em).
 * Sem linha de estado a janela é FECHADA (não aberta por omissão): liga
 * nova nasce com a linha semeada aberta (gerar_mundo_liga /
 * inicializar_estado_liga), e o toggle do admin faz upsert — se a linha
 * sumiu, o certo é travar e o admin reabrir, não liberar geral.
 */
export function statusJanela(config: any, agora = new Date()): StatusJanela {
  if (!config)
    return { aberta: false, motivo: 'Janela sem estado configurado — o administrador precisa abrir a janela', fechaEm: null }
  const abertoManual = !!config.aberto
  const abreEm = config?.abre_em ?? null
  const fechaEm = config?.fecha_em ?? null
  if (!abertoManual) return { aberta: false, motivo: 'Janela fechada pelo administrador', fechaEm }
  if (abreEm && agora < new Date(abreEm))
    return { aberta: false, motivo: `Janela abre em ${new Date(abreEm).toLocaleString('pt-BR')}`, fechaEm }
  if (fechaEm && agora > new Date(fechaEm))
    return { aberta: false, motivo: `Janela fechou em ${new Date(fechaEm).toLocaleString('pt-BR')}`, fechaEm }
  return { aberta: true, motivo: '', fechaEm }
}

/** Renovação: valor sobe pct%; salário e multa recalculam sobre o valor novo. */
export function calcularRenovacao(valor: number, overall: number | null | undefined, pct: number) {
  const novoValor = Math.round(Math.max(0, Number(valor || 0)) * (1 + pct / 100))
  return {
    novoValor,
    novoSalario: calcularSalario(novoValor),
    novaMulta: multaRescisoria(novoValor, overall),
  }
}

export function validarRenovacao(p: {
  janelaAberta: boolean
  pct: number
  renovacoesNaTemporada: number
  jaRenovouNaTemporada: boolean
}): { ok: boolean; erro?: string } {
  if (!p.janelaAberta) return { ok: false, erro: 'Renovação só com a janela de transferências aberta.' }
  if (!(MULTA.opcoesRenovacao as readonly number[]).includes(p.pct))
    return { ok: false, erro: 'Escolha +5%, +10%, +15%, +20% ou +25%.' }
  if (p.jaRenovouNaTemporada) return { ok: false, erro: 'Este jogador já renovou nesta temporada.' }
  if (p.renovacoesNaTemporada >= MULTA.maxRenovacoesTemporada)
    return { ok: false, erro: `Limite de ${MULTA.maxRenovacoesTemporada} renovações por temporada atingido.` }
  return { ok: true }
}

/** Jogos mínimos pra poder pagar multa (mesma trava das outras negociações). */
export const JOGOS_MINIMOS_MULTA = 3

/**
 * Trava do pagamento de multa: janela aberta, jogador com ao menos 3 jogos
 * pelo clube dono (recém-contratado não pode ser levado via multa), saldo e
 * vaga no elenco. Antes a multa ignorava os 3 jogos.
 */
export function validarPagamentoMulta(p: {
  janelaAberta: boolean
  motivoJanela?: string
  jogosJogador: number
  saldo: number
  multa: number
  tamanhoElenco: number
  limiteElenco?: number
}): { ok: boolean; erro?: string } {
  if (!p.janelaAberta)
    return { ok: false, erro: `🔒 ${p.motivoJanela || 'Janela fechada'}. Multa só com a janela aberta.` }
  if (Number(p.jogosJogador || 0) < JOGOS_MINIMOS_MULTA)
    return {
      ok: false,
      erro: `Jogador ainda não pode sair via multa: precisa de ao menos ${JOGOS_MINIMOS_MULTA} jogos pelo clube dono (tem ${Number(p.jogosJogador || 0)}).`,
    }
  if (p.saldo < p.multa) return { ok: false, erro: 'Saldo insuficiente para pagar a multa.' }
  if (p.tamanhoElenco >= (p.limiteElenco ?? 25))
    return { ok: false, erro: 'Elenco cheio (25). Venda alguém antes de pagar a multa.' }
  return { ok: true }
}

/**
 * Normalização do jogador levado via multa: jogos zeram (como em qualquer
 * transferência) e o valor volta a ser pelo menos o valor base da tabela do
 * overall — sem isso, jogador comprado barato numa transação (valor
 * deprimido) podia ser levado via multa barata em cadeia, com salário
 * abaixo do padrão. Valorização acima da tabela é preservada.
 * Salário = 0,75% do valor normalizado.
 */
export function normalizarAposMulta(valorAtual: number | null | undefined, overall: number | null | undefined) {
  const novoValor = Math.max(Math.max(0, Number(valorAtual || 0)), precoPorOverall(overall))
  return { novoValor, novoSalario: calcularSalario(novoValor), jogos: 0 }
}

/** Jogador renovado só volta ao mercado na temporada seguinte. */
export function bloqueadoVendaMercado(
  bloqueadoAteTemporada: number | null | undefined,
  temporadaAtual: number
): boolean {
  return Number(bloqueadoAteTemporada || 0) >= temporadaAtual && Number(bloqueadoAteTemporada || 0) > 0
}
