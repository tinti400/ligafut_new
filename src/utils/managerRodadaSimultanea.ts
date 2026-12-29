// ProLiga Manager — rodada simultânea.
// ADM abre a rodada com prazo; cada técnico humano confirma "pronto" com
// formação/tática; quando todos confirmam OU o prazo vence, a rodada
// simula de uma vez pra todo mundo. Quem não confirmou joga com a última
// escalação salva; clube sem dono, a máquina escala sozinha.
// Funções puras e testáveis.

export type EstadoRodada = 'sem_rodada' | 'aguardando' | 'pronta' | 'vencida' | 'simulando' | 'simulada'

export type RodadaSimultanea = {
  id: string
  universo_id: string
  temporada: number
  fase: string
  rodada: number
  status: string // aberta | simulando | simulada | cancelada
  prazo_em: string
  prazo_horas: number
  auto_abrir_proxima: boolean
  aberta_em: string
  reivindicada_em?: string | null
  simulada_em?: string | null
  jornal?: string | null
}

export type ConfirmacaoRodada = {
  id: string
  rodada_id: string
  clube_id: string
  manager_usuario_id: string
  formacao: string
  tatica: string
  confirmado_em: string
}

/** Rodada pronta quando todos os humanos confirmaram (ou não há humano). */
export function todosConfirmaram(confirmados: number, totalHumanos: number): boolean {
  return totalHumanos === 0 || confirmados >= totalHumanos
}

export function prazoVencido(prazoEm: string | Date, agora: Date = new Date()): boolean {
  return new Date(prazoEm).getTime() <= agora.getTime()
}

/** Simulação abandonada no meio (cliente caiu): reivindicada há
 * mais de 5 minutos e nunca concluiu — pode rodar de novo. */
export function simulacaoTravada(
  rodada: RodadaSimultanea | null, agora: Date = new Date()
): boolean {
  if (!rodada || rodada.status !== 'simulando') return false
  const desde = rodada.reivindicada_em || rodada.aberta_em
  return new Date(desde).getTime() <= agora.getTime() - 5 * 60 * 1000
}

export function estadoRodada(
  rodada: RodadaSimultanea | null,
  confirmados: number,
  totalHumanos: number,
  agora: Date = new Date()
): EstadoRodada {
  if (!rodada) return 'sem_rodada'
  if (rodada.status === 'simulada') return 'simulada'
  if (rodada.status === 'simulando') return simulacaoTravada(rodada, agora) ? 'pronta' : 'simulando'
  if (rodada.status !== 'aberta') return 'sem_rodada'
  if (todosConfirmaram(confirmados, totalHumanos)) return 'pronta'
  if (prazoVencido(rodada.prazo_em, agora)) return 'vencida'
  return 'aguardando'
}

/** Pode simular: todos prontos, prazo vencido ou simulação travada
 * retomada. O start solo online vence o prazo no ato (banco), então
 * aqui ele já cai em 'vencida' — sem cascata nas próximas rodadas. */
export function podeSimular(
  rodada: RodadaSimultanea | null,
  confirmados: number,
  totalHumanos: number,
  agora: Date = new Date()
): boolean {
  const estado = estadoRodada(rodada, confirmados, totalHumanos, agora)
  return estado === 'pronta' || estado === 'vencida'
}

export function tempoRestanteMs(prazoEm: string | Date, agora: Date = new Date()): number {
  return Math.max(0, new Date(prazoEm).getTime() - agora.getTime())
}

export function formatarTempoRestante(ms: number): string {
  if (ms <= 0) return 'prazo vencido'
  const totalSeg = Math.floor(ms / 1000)
  const dias = Math.floor(totalSeg / 86400)
  const horas = Math.floor((totalSeg % 86400) / 3600)
  const minutos = Math.floor((totalSeg % 3600) / 60)
  const segundos = totalSeg % 60
  if (dias > 0) return `${dias}d ${horas}h ${minutos}min`
  if (horas > 0) return `${horas}h ${minutos}min`
  if (minutos > 0) return `${minutos}min ${segundos}s`
  return `${segundos}s`
}

/**
 * Máquina escala sozinha: clube forte pressiona mais, clube fraco se
 * fecha mais — mas com identidade própria por clube (semente = id do
 * clube), não todo mundo da mesma faixa com a mesma tática. Sem isso,
 * liga de clubes fortes virava pressão total x pressão total e a
 * média ia a 5,4 gols/jogo (Bruno, 2026-12-29). Determinístico:
 * mesmo clube, mesma identidade a cada rodada.
 */
export function escalacaoMaquina(
  forca: number,
  moralElenco = 50,
  semente = ''
): { formacao: string; tatica: string } {
  // Hash estável da semente -> 0..99 (sem semente, 0 = opção principal).
  let hash = 0
  for (let i = 0; i < semente.length; i++) {
    hash = (hash * 31 + semente.charCodeAt(i)) >>> 0
  }
  const sorteio = semente ? hash % 100 : 0
  if (forca >= 78) {
    if (sorteio < 40) return { formacao: '4-3-3', tatica: 'pressao_total' }
    if (sorteio < 80) return { formacao: '4-2-3-1', tatica: 'ofensiva' }
    return { formacao: '4-2-3-1', tatica: 'equilibrada' }
  }
  if (forca >= 74) {
    return sorteio < 50
      ? { formacao: '4-2-3-1', tatica: 'ofensiva' }
      : { formacao: '4-4-2', tatica: 'equilibrada' }
  }
  if (forca >= 70) {
    return {
      formacao: '4-4-2',
      tatica: moralElenco >= 60 || sorteio < 25 ? 'ofensiva' : 'equilibrada',
    }
  }
  if (forca >= 67) {
    return sorteio < 70
      ? { formacao: '3-5-2', tatica: 'equilibrada' }
      : { formacao: '5-3-2', tatica: 'defensiva' }
  }
  return sorteio < 60
    ? { formacao: '5-3-2', tatica: 'defensiva' }
    : { formacao: '5-3-2', tatica: 'equilibrada' }
}

export type JogoJornal = {
  competicao: string
  mandante: string
  visitante: string
  gols_mandante: number
  gols_visitante: number
}

/** Jornal da rodada: manchete + destaques, sai junto com o resultado. */
export function gerarJornalRodada(
  faseNome: string,
  rodada: number,
  jogos: JogoJornal[]
): string {
  if (!jogos.length) return `📰 Jornal da rodada — ${faseNome}, rodada ${rodada}: nenhum jogo disputado.`
  const totalGols = jogos.reduce((s, j) => s + j.gols_mandante + j.gols_visitante, 0)
  const media = (totalGols / jogos.length).toFixed(2).replace('.', ',')
  const maiorGoleada = [...jogos].sort(
    (a, b) =>
      Math.abs(b.gols_mandante - b.gols_visitante) - Math.abs(a.gols_mandante - a.gols_visitante) ||
      (b.gols_mandante + b.gols_visitante) - (a.gols_mandante + a.gols_visitante)
  )[0]
  const jogoMaisGols = [...jogos].sort(
    (a, b) => b.gols_mandante + b.gols_visitante - (a.gols_mandante + a.gols_visitante)
  )[0]
  const empates = jogos.filter((j) => j.gols_mandante === j.gols_visitante).length
  const vitoriasMandante = jogos.filter((j) => j.gols_mandante > j.gols_visitante).length
  const partes = [
    `📰 Jornal da rodada — ${faseNome}, rodada ${rodada}: ${jogos.length} jogos e ${totalGols} gols (média de ${media} por partida), tudo simulado de uma vez pra todo mundo.`,
    `💥 Maior goleada: ${maiorGoleada.mandante} ${maiorGoleada.gols_mandante} x ${maiorGoleada.gols_visitante} ${maiorGoleada.visitante} (${maiorGoleada.competicao}).`,
  ]
  if (jogoMaisGols !== maiorGoleada) {
    partes.push(
      `⚽ Jogo mais movimentado: ${jogoMaisGols.mandante} ${jogoMaisGols.gols_mandante} x ${jogoMaisGols.gols_visitante} ${jogoMaisGols.visitante}.`
    )
  }
  partes.push(
    `🏟️ Mandantes venceram ${vitoriasMandante} de ${jogos.length}; foram ${empates} empates na rodada.`
  )
  return partes.join(' ')
}
