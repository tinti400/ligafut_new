// Regras puras do Evento Roubo — usadas pela página e documentadas em /regras.
// A validação de verdade roda no servidor (RPC roubar_jogador_evento, ver
// scripts/migracao-correcoes-estado-ligas.sql); esta função é o espelho
// client-side pra tela avisar antes, com as MESMAS travas (proteção, fase,
// ativo) — proteção não é só filtro de lista.
export const ROUBO_CONFIG_ID = '56f3af29-a4ac-4a76-aeb3-35400aa2a773'

export const ROUBO = {
  tempoPorVezSeg: 240,
  percentualPreco: 0.5, // ladrão paga 50% do valor do jogador à vítima (e ao sócio, se fracionado)
  limitePorAlvoPorTime: 2,
  limitePerdaPadrao: 3,
  limiteRoubosPorTimePadrao: 3,
  limiteElenco: 25,
  bloqueiosPadrao: 3,
} as const

export function precoRoubo(valorJogador: number) {
  return Math.floor(Math.max(0, Number(valorJogador) || 0) * ROUBO.percentualPreco)
}

export type ValidacaoRoubo = { ok: true; preco: number } | { ok: false; motivo: string }

export function validarRoubo(a: {
  idTime: string
  idAlvo: string
  minhaVez: boolean
  pausado: boolean
  saldo: number
  valorJogador: number
  tamanhoElenco: number
  perdasDoAlvo: number
  limitePerda: number
  roubosContraAlvo: number
  roubosTotais: number
  limiteRoubosPorTime: number
  /** Jogador protegido no bloqueio (ou bloqueio persistente vigente). */
  protegido?: boolean
  /** Estado do evento: só rouba com ativo=true e fase='acao'. */
  ativo?: boolean
  fase?: string | null
}): ValidacaoRoubo {
  if (!a.idTime || a.idTime === a.idAlvo) return { ok: false, motivo: 'Não dá pra roubar de si mesmo.' }
  if (a.ativo === false || (a.fase != null && a.fase !== 'acao'))
    return { ok: false, motivo: 'O Evento Roubo não está na fase de ação.' }
  if (!a.minhaVez) return { ok: false, motivo: 'Não é a sua vez.' }
  if (a.pausado) return { ok: false, motivo: 'Evento está pausado.' }
  if (a.protegido) return { ok: false, motivo: 'Esse jogador está protegido no bloqueio e não pode ser roubado.' }
  if (a.perdasDoAlvo >= a.limitePerda) return { ok: false, motivo: 'Esse time não pode perder mais jogadores neste evento.' }
  if (a.roubosContraAlvo >= ROUBO.limitePorAlvoPorTime) return { ok: false, motivo: 'Você já atingiu o limite contra esse alvo (2).' }
  if (a.roubosTotais >= a.limiteRoubosPorTime) return { ok: false, motivo: 'Você atingiu o limite total de roubos neste evento.' }
  if (a.tamanhoElenco >= ROUBO.limiteElenco) return { ok: false, motivo: 'Seu elenco está cheio (25). Venda alguém antes de roubar.' }
  const preco = precoRoubo(a.valorJogador)
  if (preco > a.saldo) return { ok: false, motivo: 'Saldo insuficiente para pagar o roubo.' }
  return { ok: true, preco }
}

/**
 * Jogador protegido? Vale o bloqueio do dono neste evento (por id; nome só
 * como legado sem id) e o bloqueio persistente vigente
 * (bloqueios_persistentes[jogador] >= evento atual). Mesma regra da RPC.
 */
export function jogadorProtegidoRoubo(a: {
  jogadorId: string
  jogadorNome?: string | null
  bloqueiosDoAlvo?: { id?: string | null; nome?: string | null }[] | null
  bloqueiosPersistentes?: Record<string, number> | null
  eventoNum?: number | null
}): boolean {
  const lista = a.bloqueiosDoAlvo || []
  if (lista.some((b) => (b.id ? b.id === a.jogadorId : !!a.jogadorNome && b.nome === a.jogadorNome)))
    return true
  const ate = a.bloqueiosPersistentes?.[a.jogadorId]
  return ate != null && Number(ate) >= Number(a.eventoNum || 0)
}

/** Ordem do evento: sorteio puro de todos os clubes (ninguém sempre primeiro). */
export function embaralharOrdemRoubo<T>(itens: T[], rng: () => number = Math.random): T[] {
  const arr = [...itens]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** Divide o preço entre os donos dos direitos (máx. 2). Sem direitos registrados: 100% da vítima. */
export function dividirPrecoRoubo(
  preco: number,
  donos: { id_time: string; percentual: number }[],
  idVitima: string
): { id_time: string; valor: number }[] {
  const validos = donos.filter((d) => d.id_time && d.percentual > 0)
  if (!validos.length) return [{ id_time: idVitima, valor: preco }]
  let restante = preco
  return validos.map((d, i) => {
    const valor = i === validos.length - 1 ? restante : Math.floor((preco * d.percentual) / 100)
    restante -= valor
    return { id_time: d.id_time, valor }
  })
}
