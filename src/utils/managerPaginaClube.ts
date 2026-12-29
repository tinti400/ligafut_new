// Página inicial do clube estilo Brasfoot: próximo confronto estruturado
// (escudos dos dois clubes) e elenco em lista/tabela ordenada.
// Lógica pura, sem React — testável em scripts/teste-manager-pagina-clube.mjs.

export type ClubeMinimo = { id: string; nome: string }

export type ProximoConfronto<T extends ClubeMinimo = ClubeMinimo> = {
  competicao: string
  rodada: number
  /** Nome da fase na contagem da competição ("Quartas de final"). */
  fase?: string
  mandante: T
  visitante: T
  /** true quando o clube da página joga em casa. */
  emCasa: boolean
  adversario: T
}

type JogoGerado<T extends ClubeMinimo> = { mandante: T; visitante: T }

/**
 * Acha o próximo confronto do clube dentro do grupo da competição
 * (estadual ou divisão), usando a mesma geração de rodada da simulação.
 * Retorna null quando o clube folga na rodada ou o grupo é pequeno.
 */
export function montarProximoConfronto<T extends ClubeMinimo>(opcoes: {
  clube: T
  grupo: T[]
  competicao: string
  rodada: number
  fase?: string
  gerarRodada: (grupo: T[], rodada: number) => JogoGerado<T>[]
}): ProximoConfronto<T> | null {
  const { clube, grupo, competicao, rodada, fase, gerarRodada } = opcoes
  if (grupo.length < 2) return null
  const jogo = gerarRodada(grupo, rodada)
    .find((j) => j.mandante.id === clube.id || j.visitante.id === clube.id)
  if (!jogo) return null
  const emCasa = jogo.mandante.id === clube.id
  return {
    competicao,
    rodada,
    fase,
    mandante: jogo.mandante,
    visitante: jogo.visitante,
    emCasa,
    adversario: emCasa ? jogo.visitante : jogo.mandante,
  }
}

export type JogadorLista = {
  id: string
  nome: string
  posicao: string
  setor: string
  overall: number
  titular: boolean
  reserva?: boolean
  gols_temporada: number
  valor?: number | null
}

const ORDEM_SETOR: Record<string, number> = { GOL: 0, DEF: 1, MEI: 2, ATA: 3 }

/** 0 titular, 1 banco, 2 fora do banco. */
export function faixaSituacao(j: Pick<JogadorLista, 'titular' | 'reserva'>): number {
  return j.titular ? 0 : j.reserva ? 1 : 2
}

export function rotuloSituacao(j: Pick<JogadorLista, 'titular' | 'reserva'>): string {
  return j.titular ? '⭐ Titular' : j.reserva ? '🪑 Banco' : 'Fora'
}

/**
 * Ordem da lista estilo Brasfoot/Excel: titulares primeiro (goleiro →
 * defesa → meio → ataque, overall maior na frente), depois o banco e
 * por último quem está fora. Ninguém fica escondido.
 */
export function ordenarElencoBrasfoot<T extends JogadorLista>(elenco: T[]): T[] {
  return [...elenco].sort((a, b) =>
    faixaSituacao(a) - faixaSituacao(b) ||
    (ORDEM_SETOR[a.setor] ?? 4) - (ORDEM_SETOR[b.setor] ?? 4) ||
    b.overall - a.overall ||
    a.nome.localeCompare(b.nome))
}

/** Valor de mercado curto pra tabela: "R$ 12,5 mi"; sem valor, "—". */
export function formatarValorMi(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(Number(valor))) return '—'
  const v = Number(valor)
  const texto = v >= 100
    ? Math.round(v).toLocaleString('pt-BR')
    : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return `R$ ${texto} mi`
}
