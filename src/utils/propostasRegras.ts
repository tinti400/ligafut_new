// Regras puras das propostas entre clubes (recebidas/enviadas/negociações).
import { SALARIO_FATOR, calcularSalario } from './salario'
export const PROPOSTAS = {
  validadeDias: 7,
  limiteElenco: 25,
  jogosMinimos: 3,
  salarioFator: SALARIO_FATOR, // salário = 0,75% do valor (regra única em salario.ts)
} as const

export type StatusProposta = 'pendente' | 'aceita' | 'recusada' | 'cancelada' | 'expirada' | 'contraproposta'

export function propostaExpirada(createdAt?: string | null, agora = Date.now()): boolean {
  if (!createdAt) return false
  const t = new Date(createdAt).getTime()
  if (!Number.isFinite(t)) return false
  return agora - t > PROPOSTAS.validadeDias * 86400000
}

export function diasRestantes(createdAt?: string | null, agora = Date.now()): number | null {
  if (!createdAt) return null
  const t = new Date(createdAt).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.ceil((t + PROPOSTAS.validadeDias * 86400000 - agora) / 86400000))
}

export function ehDuplicada(
  existentes: { jogador_id: string; tipo_proposta?: string | null; status: string }[],
  jogadorId: string,
  tipo: string
): boolean {
  return existentes.some(
    (p) => p.jogador_id === jogadorId && p.status === 'pendente' && String(p.tipo_proposta || '') === tipo
  )
}

export function validarEnvio(p: {
  idOrigem: string
  idAlvo: string
  jogosJogador: number
  valor: number
  saldoOrigem: number
  duplicada: boolean
}): { ok: boolean; erro?: string } {
  if (!p.idOrigem || !p.idAlvo) return { ok: false, erro: 'Clube não identificado.' }
  if (p.idOrigem === p.idAlvo) return { ok: false, erro: 'Você não pode propor pelo jogador do seu próprio clube.' }
  if (p.jogosJogador < PROPOSTAS.jogosMinimos)
    return { ok: false, erro: `Jogador ainda não pode ser negociado: precisa de ao menos ${PROPOSTAS.jogosMinimos} jogos.` }
  if (p.duplicada) return { ok: false, erro: 'Você já tem uma proposta pendente deste tipo por este jogador. Cancele ou edite a anterior.' }
  if (p.valor > 0 && p.saldoOrigem < p.valor)
    return { ok: false, erro: 'Saldo insuficiente para o valor proposto.' }
  return { ok: true }
}

export function validarAceite(p: {
  status: string
  expirada: boolean
  jogadorNoAlvo: boolean
  oferecidosOk: boolean
  saldoComprador: number
  valor: number
  elencoComprador: number
  elencoVendedor: number
  qtdOferecidos: number
  jogadorMudaDeClube: boolean
}): { ok: boolean; erro?: string } {
  if (p.status !== 'pendente') return { ok: false, erro: 'Esta proposta já foi respondida.' }
  if (p.expirada) return { ok: false, erro: 'Esta proposta expirou (validade de 7 dias).' }
  if (!p.jogadorNoAlvo) return { ok: false, erro: 'O jogador não está mais no elenco do clube vendedor.' }
  if (!p.oferecidosOk) return { ok: false, erro: 'Algum jogador oferecido não está mais no elenco do comprador ou não tem 3 jogos.' }
  if (p.valor > 0 && p.saldoComprador < p.valor)
    return { ok: false, erro: 'O clube comprador não tem saldo suficiente para esta proposta.' }
  const compradorDepois = p.elencoComprador + (p.jogadorMudaDeClube ? 1 : 0) - p.qtdOferecidos
  if (compradorDepois > PROPOSTAS.limiteElenco)
    return { ok: false, erro: `Elenco do comprador passaria do limite de ${PROPOSTAS.limiteElenco} jogadores.` }
  const vendedorDepois = p.elencoVendedor - (p.jogadorMudaDeClube ? 1 : 0) + p.qtdOferecidos
  if (vendedorDepois > PROPOSTAS.limiteElenco)
    return { ok: false, erro: `Elenco do vendedor passaria do limite de ${PROPOSTAS.limiteElenco} jogadores.` }
  return { ok: true }
}

/** Contraproposta: novo valor (e percentual opcional) válido e diferente do atual. */
export function validarContraproposta(p: {
  valorAtual: number
  novoValor: number
  percentualAtual?: number
  novoPercentual?: number
}): { ok: boolean; erro?: string } {
  if (!Number.isFinite(p.novoValor) || p.novoValor <= 0)
    return { ok: false, erro: 'Informe um valor válido para a contraproposta.' }
  if (p.novoPercentual != null && (p.novoPercentual <= 0 || p.novoPercentual > 100))
    return { ok: false, erro: 'Percentual inválido (1 a 100).' }
  const mudouValor = Math.round(p.novoValor) !== Math.round(p.valorAtual || 0)
  const mudouPerc = p.novoPercentual != null && p.novoPercentual !== (p.percentualAtual || 0)
  if (!mudouValor && !mudouPerc)
    return { ok: false, erro: 'A contraproposta precisa mudar o valor ou o percentual.' }
  return { ok: true }
}

export function salarioPosTransferencia(valorTransacao: number): number {
  return calcularSalario(valorTransacao)
}
