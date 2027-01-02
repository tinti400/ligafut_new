// Regras puras do Mercado de Transferências (testáveis sem banco).
import { SALARIO_FATOR, calcularSalario } from './salario'
export const MERCADO = {
  limiteElenco: 25,
  jogosMinimosVenda: 3,
  percentualRecebidoVenda: 0.3, // clube recebe 30% do valor anunciado
  salarioFator: SALARIO_FATOR, // 0,75% do valor (regra única em salario.ts)
  desgasteCicloDias: 3,
  desgastePorCiclo: 0.05,
  desgasteFatorMinimo: 0.6,
} as const

/** Preço real cobrado: valor anunciado com desconto de desgaste (5% a cada 3 dias, piso 60%). */
export function precoEfetivo(valor: number, dataListagem?: string | null, agora = Date.now()): number {
  const base = Number(valor || 0)
  if (!dataListagem) return base
  const listagem = new Date(dataListagem).getTime()
  if (!Number.isFinite(listagem)) return base
  const dias = Math.floor((agora - listagem) / 86400000)
  const ciclos = Math.floor(Math.max(0, dias) / MERCADO.desgasteCicloDias)
  const fator = Math.min(1, Math.max(1 - ciclos * MERCADO.desgastePorCiclo, MERCADO.desgasteFatorMinimo))
  return Math.round(base * fator)
}

/** Salário que entra no elenco: 0,75% do valor de mercado do jogador. */
export function salarioCompra(_salarioAnuncio: number | null | undefined, preco: number): number {
  return calcularSalario(preco)
}

export function podeComprar(p: { saldo: number; preco: number; tamanhoElenco: number; jaNoElenco: boolean }) {
  if (p.preco > p.saldo) return { ok: false, motivo: 'Saldo insuficiente.' }
  if (p.tamanhoElenco >= MERCADO.limiteElenco)
    return { ok: false, motivo: 'Elenco cheio (25). Venda alguém para comprar do mercado.' }
  if (p.jaNoElenco) return { ok: false, motivo: 'Esse jogador já está no seu elenco.' }
  return { ok: true, motivo: '' }
}

export function podeVenderAoMercado(jogos: number) {
  return jogos >= MERCADO.jogosMinimosVenda
}

/**
 * Validação única da venda ao mercado — vale pra venda individual E pra
 * venda em lote (seleção múltipla). Antes o lote só checava os 3 jogos e
 * furava a janela fechada e o bloqueio de jogador renovado.
 * `bloqueadoRenovado` vem de bloqueadoVendaMercado (multa.ts).
 */
export function validarVendaMercado(p: {
  janelaAberta: boolean
  motivoJanela?: string
  jogadores: { nome: string; jogos?: number | null; bloqueadoRenovado?: boolean }[]
}): { ok: boolean; erro?: string } {
  if (!p.janelaAberta)
    return {
      ok: false,
      erro: `🔒 ${p.motivoJanela || 'Janela fechada'}. Venda ao mercado só com a janela aberta.`,
    }
  const renovados = p.jogadores.filter((j) => j.bloqueadoRenovado)
  if (renovados.length > 0)
    return {
      ok: false,
      erro: `🔒 ${renovados.map((j) => j.nome).join(', ')} renovou nesta temporada e só pode ser vendido ao mercado na próxima.`,
    }
  const semJogos = p.jogadores.filter((j) => !podeVenderAoMercado(Number(j.jogos || 0)))
  if (semJogos.length > 0)
    return {
      ok: false,
      erro: `Venda bloqueada: ${semJogos
        .map((j) => `${j.nome} (${Number(j.jogos || 0)}/${MERCADO.jogosMinimosVenda} jogos)`)
        .join(', ')}. O jogador precisa ter pelo menos ${MERCADO.jogosMinimosVenda} jogos para ser vendido ao mercado.`,
    }
  return { ok: true }
}

/**
 * Regra do Bruno (2026-12-28): jogador livre só dá pra comprar 100% dos
 * direitos — sem opção de percentual pra jogador sem clube. Percentual
 * fracionado só em negociação com o clube dono (máximo 2 donos).
 * A mesma regra é imposta no banco (trigger em propostas_app).
 */
export const PERCENTUAL_COMPRA_LIVRE = 100

export function validarPercentualProposta(p: {
  temClubeDono: boolean
  tipo: string
  percentual?: number | null
}): { ok: boolean; erro?: string } {
  const tipo = String(p.tipo || '').toLowerCase()
  if (tipo !== 'comprar_percentual' && tipo !== 'percentual') return { ok: true }
  const perc = Number(p.percentual || 0)
  if (!p.temClubeDono) {
    return {
      ok: false,
      erro: 'Jogador livre só pode ser comprado por 100% dos direitos: percentual só em negociação com o clube dono.',
    }
  }
  if (!(perc > 0 && perc <= 100)) {
    return { ok: false, erro: 'Percentual inválido (1 a 100). Direitos: no máximo 2 clubes donos.' }
  }
  return { ok: true }
}

/**
 * Venda ao mercado de jogador (possivelmente fracionado):
 * anuncia pelo valor cheio proporcional ao percentual do clube dono do elenco;
 * os clubes donos dividem os 30% recebidos na proporção dos direitos.
 * Ex.: valor 100mi, dono 80% + sócio 20% → anuncia 80mi, recebe 24mi no total:
 * dono 19,2mi, sócio 4,8mi. Sem sócio: anuncia 100mi, clube recebe 30mi.
 */
export function divisaoVendaMercado(valorJogador: number, percentualDono: number) {
  const pct = Math.min(100, Math.max(0, percentualDono))
  const valorAnuncio = Math.round((Number(valorJogador || 0) * pct) / 100)
  const totalRecebido = Math.round(valorAnuncio * MERCADO.percentualRecebidoVenda)
  const recebidoDono = Math.round((totalRecebido * pct) / 100)
  const recebidoSocio = totalRecebido - recebidoDono
  return { valorAnuncio, totalRecebido, recebidoDono, recebidoSocio, percentualSocio: 100 - pct }
}
