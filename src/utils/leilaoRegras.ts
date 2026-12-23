// Regras puras do Leilão de Jogadores (sem banco, testáveis).
export const LEILAO_DURACAO_PADRAO_SEG = 90
export const LEILAO_INCREMENTO_MINIMO = 2_000_000 // +R$ 2 mi
export const LEILAO_ANTI_SNIPE_JANELA_SEG = 15
export const LEILAO_ANTI_SNIPE_EXTENSAO_SEG = 15
export const LEILAO_LIMITE_ELENCO = 25

export type ValidacaoLance =
  | { ok: true; estender: boolean }
  | { ok: false; erro: string }

export function validarLance(args: {
  valorAtual: number
  novoValor: number
  saldo: number | null
  idTime: string | null
  idTimeVencedorAtual?: string | null
  restanteSeg: number
  status: string
}): ValidacaoLance {
  const { valorAtual, novoValor, saldo, idTime, idTimeVencedorAtual, restanteSeg, status } = args
  if (status !== 'ativo') return { ok: false, erro: 'Leilão não está mais ativo.' }
  if (restanteSeg <= 0) return { ok: false, erro: 'Leilão encerrado.' }
  if (!idTime) return { ok: false, erro: 'Identificação do time inválida. Faça login novamente.' }
  if (idTimeVencedorAtual && idTimeVencedorAtual === idTime)
    return { ok: false, erro: 'Você já está liderando este leilão.' }
  if (!isFinite(novoValor) || novoValor < valorAtual + LEILAO_INCREMENTO_MINIMO)
    return { ok: false, erro: `O lance deve ser pelo menos R$ 2 milhões acima do atual.` }
  if (saldo !== null && novoValor > saldo) return { ok: false, erro: 'Saldo insuficiente.' }
  return { ok: true, estender: restanteSeg < LEILAO_ANTI_SNIPE_JANELA_SEG }
}

/** Novo fim após lance: anti-snipe garante pelo menos +15s restantes. */
export function fimAposLance(fimMs: number, agoraMs: number): number {
  const restante = fimMs - agoraMs
  if (restante < LEILAO_ANTI_SNIPE_JANELA_SEG * 1000)
    return agoraMs + LEILAO_ANTI_SNIPE_EXTENSAO_SEG * 1000
  return fimMs
}

export type ResultadoFinalizacao =
  | { tipo: 'sem_lance' }
  | { tipo: 'elenco_cheio'; idTimeVencedor: string }
  | { tipo: 'vencedor'; idTimeVencedor: string; valorFinal: number; percentual: 100 }

export function decidirFinalizacao(args: {
  idTimeVencedor?: string | null
  valorAtual: number
  tamanhoElencoVencedor: number
}): ResultadoFinalizacao {
  if (!args.idTimeVencedor) return { tipo: 'sem_lance' }
  if (args.tamanhoElencoVencedor >= LEILAO_LIMITE_ELENCO)
    return { tipo: 'elenco_cheio', idTimeVencedor: args.idTimeVencedor }
  return { tipo: 'vencedor', idTimeVencedor: args.idTimeVencedor, valorFinal: args.valorAtual, percentual: 100 }
}
