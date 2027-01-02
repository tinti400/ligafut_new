// Regras puras do Evento de Leilão ao vivo (sem banco, testáveis).
// O evento é a moldura agendada do leilão que já existe: os jogadores ficam
// na fila (leiloes_sistema status='fila', vinculados ao evento) e entram um
// por vez no martelo por 90s, com as mesmas regras de lance de sempre
// (+R$ 2 mi, anti-snipe +15s — ver leilaoRegras.ts). Nada aqui move dinheiro.

export type StatusEventoLeilao = 'agendado' | 'ao_vivo' | 'encerrado' | 'cancelado'

export type EventoLeilao = {
  id: string
  liga_id: string
  titulo: string
  inicio: string
  status: StatusEventoLeilao
}

export type FaseEvento =
  | 'sem_evento'
  | 'contagem' // agendado, ainda não chegou a hora
  | 'ao_vivo' // hora chegou (ou ADM iniciou) e ainda há martelo/fila
  | 'encerrado'
  | 'cancelado'

/** Presença vale por 30s após o último ping (heartbeat a cada 10s). */
export const PRESENCA_VALIDADE_MS = 30_000
export const PRESENCA_PING_MS = 10_000
/** Polling da sala: curto o bastante pro ritual, leve pro banco. */
export const SALA_POLL_MS = 2_000

export function faseEvento(
  evento: Pick<EventoLeilao, 'inicio' | 'status'> | null | undefined,
  agoraMs: number
): FaseEvento {
  if (!evento) return 'sem_evento'
  if (evento.status === 'cancelado') return 'cancelado'
  if (evento.status === 'encerrado') return 'encerrado'
  if (evento.status === 'ao_vivo') return 'ao_vivo'
  // agendado: vira ao vivo na hora marcada, mesmo se o ADM não apertar nada
  // (o servidor só deixa puxar o primeiro da fila a partir do início).
  return agoraMs >= Date.parse(evento.inicio) ? 'ao_vivo' : 'contagem'
}

export function msAteInicio(inicioIso: string, agoraMs: number): number {
  return Math.max(0, Date.parse(inicioIso) - agoraMs)
}

/** "2d 04:12:33" / "04:12:33" / "12:33" — contagem regressiva da sala. */
export function formatarContagem(ms: number): string {
  const totalSeg = Math.max(0, Math.ceil(ms / 1000))
  const dias = Math.floor(totalSeg / 86_400)
  const horas = Math.floor((totalSeg % 86_400) / 3600)
  const min = Math.floor((totalSeg % 3600) / 60)
  const seg = totalSeg % 60
  const mm = String(min).padStart(2, '0')
  const ss = String(seg).padStart(2, '0')
  if (dias > 0) return `${dias}d ${String(horas).padStart(2, '0')}:${mm}:${ss}`
  if (horas > 0) return `${String(horas).padStart(2, '0')}:${mm}:${ss}`
  return `${mm}:${ss}`
}

export function presencaOnline(ultimoPingIso: string | null | undefined, agoraMs: number): boolean {
  if (!ultimoPingIso) return false
  const ping = Date.parse(ultimoPingIso)
  return Number.isFinite(ping) && agoraMs - ping <= PRESENCA_VALIDADE_MS
}

const brlCurto = (v: number) =>
  v >= 1_000_000
    ? `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/**
 * Narração textual de um lance (espelho do texto que o trigger do banco
 * grava no feed; usado como fallback quando o feed ainda não respondeu).
 */
export function narrarLance(args: {
  nomeTime: string | null | undefined
  nomeAnterior?: string | null
  nomeJogador: string
  valor: number
}): string {
  const quem = args.nomeTime?.trim() || 'Um clube'
  if (args.nomeAnterior && args.nomeAnterior !== quem)
    return `🔥 ${quem} cobriu ${args.nomeAnterior} em ${args.nomeJogador}: ${brlCurto(args.valor)}!`
  return `🙋 ${quem} abriu os lances em ${args.nomeJogador}: ${brlCurto(args.valor)}.`
}

export function narrarMartelo(args: {
  nomeJogador: string
  posicao?: string | null
  overall?: number | null
  valorInicial: number
}): string {
  const ficha = [args.posicao, args.overall ? `OVR ${args.overall}` : null].filter(Boolean).join(' • ')
  return `🔨 No martelo: ${args.nomeJogador}${ficha ? ` (${ficha})` : ''} — lance inicial ${brlCurto(args.valorInicial)}. 90 segundos!`
}

export function narrarArremate(args: {
  nomeJogador: string
  nomeTimeVencedor?: string | null
  valorFinal?: number | null
}): string {
  if (!args.nomeTimeVencedor)
    return `⏱️ ${args.nomeJogador} não recebeu lances e sai do martelo.`
  return `🏆 ${args.nomeJogador} é do ${args.nomeTimeVencedor} por ${brlCurto(Number(args.valorFinal || 0))}!`
}

export type ItemFilaEvento = {
  id: string
  status: string
  ordem_evento?: number | null
  criado_em?: string | null
}

/** Próximo do martelo: menor ordem_evento da fila (desempate: mais antigo). */
export function proximoDaFila<T extends ItemFilaEvento>(itens: T[]): T | null {
  const fila = itens
    .filter((i) => i.status === 'fila')
    .sort((a, b) => {
      const oa = a.ordem_evento ?? Number.MAX_SAFE_INTEGER
      const ob = b.ordem_evento ?? Number.MAX_SAFE_INTEGER
      if (oa !== ob) return oa - ob
      return Date.parse(a.criado_em || '') - Date.parse(b.criado_em || '')
    })
  return fila[0] ?? null
}

/** Valida o agendamento no cliente (o servidor valida de novo). */
export function validarAgendamento(args: {
  titulo: string
  inicioMs: number
  agoraMs: number
  editando?: boolean
}): { ok: true } | { ok: false; erro: string } {
  if (!args.titulo.trim()) return { ok: false, erro: 'Dê um título pro evento (ex.: Noite de Leilão).' }
  if (!Number.isFinite(args.inicioMs)) return { ok: false, erro: 'Escolha a data e a hora do evento.' }
  // Criar no passado não faz sentido; editar pode manter a hora se já começou.
  if (!args.editando && args.inicioMs <= args.agoraMs)
    return { ok: false, erro: 'A hora do evento precisa ser no futuro.' }
  return { ok: true }
}
