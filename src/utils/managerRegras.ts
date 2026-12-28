// ProLiga Manager — motor de simulação estilo Brasfoot.
// Gerenciamento puro: formação, tática, força do elenco e moral decidem
// a rodada. Sem console, sem partida jogada. Funções puras e testáveis.

export type Tatica = 'defensiva' | 'equilibrada' | 'ofensiva' | 'pressao_total'
export type Formacao = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2'

export type ClubeManager = {
  id: string
  nome: string
  divisao: string
  forca: number
  moral_torcida?: number | null
  moral_elenco?: number | null
  formacao?: string | null
  tatica?: string | null
  dono_usuario?: string | null
}

export type JogadorManager = {
  id: string
  clube_id: string
  nome: string
  posicao: string
  overall: number
  titular?: boolean | null
  reserva?: boolean | null
  posicao_escalacao?: string | null
}

export type GolManager = {
  jogador_id: string
  clube_id: string
  nome: string
  posicao: string
  minuto: number
}

/**
 * Força do clube = média do overall efetivo dos 11 titulares escolhidos
 * pelo técnico (improvisar fora da posição custa: mesmo setor -1,
 * setor vizinho -3 — mesma regra de managerEscalacao).
 */
export function forcaDoElenco(elenco: JogadorManager[]): number {
  const titulares = elenco.filter((j) => j.titular)
  const base = titulares.length >= 11
    ? titulares
    : [...elenco].sort((a, b) => b.overall - a.overall).slice(0, 11)
  if (!base.length) return 65
  const setor: Record<string, string> = {
    GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
    VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA',
  }
  const efetivo = (j: JogadorManager) => {
    const slot = j.posicao_escalacao
    if (!slot || slot === j.posicao) return Number(j.overall)
    return Number(j.overall) - (setor[slot] === setor[j.posicao] ? 1 : 3)
  }
  return Math.round(base.reduce((s, j) => s + efetivo(j), 0) / base.length)
}

const PESO_GOL: Record<string, number> = {
  ATA: 10, PE: 7, PD: 7, MEI: 5, MC: 3, VOL: 1.5,
  LD: 1, LE: 1, ZAG: 0.7, GOL: 0.02,
}

/**
 * Artilheiros saem do elenco real: atacante e titular têm muito mais
 * chance; goleiro só numa raridade. rand injetável pra teste.
 */
export type SubstituicaoSimulacao = { sai_id: string; entra_id: string; minuto: number }

/**
 * Artilheiros saem do elenco real: atacante e titular têm muito mais
 * chance; goleiro só numa raridade. Com substituições planejadas, o
 * minuto do gol é sorteado primeiro e só quem está em campo naquele
 * minuto pode marcar: quem saiu não marca depois, quem entrou só
 * marca depois de entrar (e com peso de titular). rand injetável.
 */
export function sortearArtilheiros(
  elenco: JogadorManager[],
  gols: number,
  rand: () => number = Math.random,
  substituicoes: SubstituicaoSimulacao[] = []
): GolManager[] {
  if (!elenco.length || gols <= 0) return []
  const marcados: GolManager[] = []
  for (let i = 0; i < gols; i++) {
    const minuto = 1 + Math.floor(rand() * 90)
    const pesos = elenco.map((j) => {
      let fator = j.titular ? 1 : j.reserva ? 0.25 : 0.05
      for (const sub of substituicoes) {
        if (sub.sai_id === j.id && minuto >= sub.minuto) fator = 0
        if (sub.entra_id === j.id) fator = minuto >= sub.minuto ? 1 : 0
      }
      return (PESO_GOL[j.posicao] ?? 2) *
        Math.max(0.2, (Number(j.overall) - 60) / 15) * fator
    })
    const total = pesos.reduce((s, p) => s + p, 0)
    if (total <= 0) continue
    let sorteio = rand() * total
    let escolhido = elenco[elenco.length - 1]
    for (let k = 0; k < elenco.length; k++) {
      sorteio -= pesos[k]
      if (sorteio <= 0) { escolhido = elenco[k]; break }
    }
    marcados.push({
      jogador_id: escolhido.id,
      clube_id: escolhido.clube_id,
      nome: escolhido.nome,
      posicao: escolhido.posicao,
      minuto,
    })
  }
  return marcados.sort((a, b) => a.minuto - b.minuto)
}

export type JogoManager = {
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  status?: string
}

const ATAQUE: Record<string, number> = {
  defensiva: -0.35, equilibrada: 0, ofensiva: 0.35, pressao_total: 0.55,
}
const DEFESA: Record<string, number> = {
  defensiva: 0.4, equilibrada: 0, ofensiva: -0.3, pressao_total: -0.5,
}
const FORMACAO_ATAQUE: Record<string, number> = {
  '4-4-2': 0, '4-3-3': 0.25, '3-5-2': 0.1, '4-2-3-1': 0.15, '5-3-2': -0.25,
}

function poisson(lambda: number, rand: () => number): number {
  // Knuth, lambda pequeno (gols).
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rand()
  } while (p > L && k < 10)
  return k - 1
}

function esperadoGols(
  ataque: ClubeManager,
  defesa: ClubeManager,
  mandante: boolean
): number {
  const diffForca = (Number(ataque.forca) - Number(defesa.forca)) * 0.055
  const moral =
    ((Number(ataque.moral_elenco ?? 50) - 50) + (Number(ataque.moral_torcida ?? 50) - 50) / 2) * 0.004
  const tatica =
    (ATAQUE[ataque.tatica || 'equilibrada'] ?? 0) +
    (DEFESA[defesa.tatica || 'equilibrada'] ?? 0) * -1 +
    (FORMACAO_ATAQUE[ataque.formacao || '4-4-2'] ?? 0)
  const base = 1.32 + (mandante ? 0.28 : 0)
  return Math.min(4.2, Math.max(0.15, base + diffForca + moral + tatica))
}

/** Simula um jogo. rand injetável pra teste determinístico. */
export function simularJogo(
  mandante: ClubeManager,
  visitante: ClubeManager,
  rand: () => number = Math.random
): { gols_mandante: number; gols_visitante: number } {
  return {
    gols_mandante: poisson(esperadoGols(mandante, visitante, true), rand),
    gols_visitante: poisson(esperadoGols(visitante, mandante, false), rand),
  }
}

/**
 * Rodada pelo método do círculo: com N clubes pares, N-1 rodadas de
 * turno; rodada acima disso é returno com mando invertido.
 */
export function gerarRodada<T extends { id: string }>(
  clubes: T[],
  rodada: number
): { mandante: T; visitante: T }[] {
  const lista = [...clubes]
  if (lista.length < 2) return []
  if (lista.length % 2 === 1) lista.push(null as unknown as T)
  const n = lista.length
  const turno = (rodada - 1) % (n - 1)
  const returno = Math.floor((rodada - 1) / (n - 1)) % 2 === 1
  const fixo = lista[0]
  const resto = lista.slice(1)
  const girado = [...resto.slice(turno), ...resto.slice(0, turno)]
  const ordem = [fixo, ...girado]
  const jogos: { mandante: T; visitante: T }[] = []
  for (let i = 0; i < n / 2; i++) {
    const a = ordem[i]
    const b = ordem[n - 1 - i]
    if (!a || !b) continue
    // Alterna mando por rodada pra não repetir sempre o mesmo mandante.
    const inverter = returno !== (rodada % 2 === 0 && i === 0)
    jogos.push(inverter ? { mandante: b, visitante: a } : { mandante: a, visitante: b })
  }
  return jogos
}

export type LinhaTabela = {
  clube_id: string
  nome: string
  pontos: number
  jogos: number
  vitorias: number
  empates: number
  derrotas: number
  gols_pro: number
  gols_contra: number
  saldo: number
}

export function tabelaManager(clubes: ClubeManager[], jogos: JogoManager[]): LinhaTabela[] {
  const mapa = new Map<string, LinhaTabela>()
  for (const c of clubes) {
    mapa.set(c.id, {
      clube_id: c.id, nome: c.nome, pontos: 0, jogos: 0, vitorias: 0,
      empates: 0, derrotas: 0, gols_pro: 0, gols_contra: 0, saldo: 0,
    })
  }
  for (const j of jogos) {
    if (j.gols_mandante == null || j.gols_visitante == null) continue
    const m = mapa.get(j.mandante_id)
    const v = mapa.get(j.visitante_id)
    if (!m || !v) continue
    m.jogos++; v.jogos++
    m.gols_pro += j.gols_mandante; m.gols_contra += j.gols_visitante
    v.gols_pro += j.gols_visitante; v.gols_contra += j.gols_mandante
    if (j.gols_mandante > j.gols_visitante) { m.pontos += 3; m.vitorias++; v.derrotas++ }
    else if (j.gols_mandante < j.gols_visitante) { v.pontos += 3; v.vitorias++; m.derrotas++ }
    else { m.pontos++; v.pontos++; m.empates++; v.empates++ }
  }
  const linhas = [...mapa.values()]
  for (const l of linhas) l.saldo = l.gols_pro - l.gols_contra
  // Desempate oficial do Brasileirão: pontos, vitórias, saldo, gols
  // marcados e confronto direto (só entre dois empatados; cartões não
  // são simulados, então o último critério vira ordem alfabética estável).
  const confrontoDireto = (a: LinhaTabela, b: LinhaTabela) => {
    let pa = 0; let pb = 0; let sa = 0
    for (const j of jogos) {
      if (j.gols_mandante == null || j.gols_visitante == null) continue
      const ids = [j.mandante_id, j.visitante_id]
      if (!ids.includes(a.clube_id) || !ids.includes(b.clube_id)) continue
      const ga = j.mandante_id === a.clube_id ? j.gols_mandante : j.gols_visitante
      const gb = j.mandante_id === b.clube_id ? j.gols_mandante : j.gols_visitante
      if (ga > gb) pa += 3; else if (gb > ga) pb += 3; else { pa++; pb++ }
      sa += ga - gb
    }
    return pb - pa || -sa
  }
  return linhas.sort(
    (a, b) =>
      b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
      b.gols_pro - a.gols_pro || confrontoDireto(a, b) || a.nome.localeCompare(b.nome)
  )
}

export const DIVISOES = ['A', 'B', 'C', 'D', 'SEM'] as const
export const NOME_DIVISAO: Record<string, string> = {
  A: 'Brasileirão Série A', B: 'Brasileirão Série B', C: 'Brasileirão Série C',
  D: 'Brasileirão Série D', SEM: 'Sem divisão', EXT: 'Liga nacional (América do Sul)',
}

/**
 * Acesso/rebaixamento: 4 sobem e 4 caem entre divisões vizinhas
 * (SEM sobe pra D). Retorna mapa clube_id -> nova divisão.
 */
export function acessoRebaixamento(
  tabelasPorDivisao: Record<string, LinhaTabela[]>,
  vagas = 4
): Record<string, string> {
  const nova: Record<string, string> = {}
  for (let i = 0; i < DIVISOES.length; i++) {
    const div = DIVISOES[i]
    const tabela = tabelasPorDivisao[div] || []
    for (const l of tabela) nova[l.clube_id] = div
    if (i > 0) {
      for (const l of tabela.slice(0, vagas)) nova[l.clube_id] = DIVISOES[i - 1]
    }
    if (i < DIVISOES.length - 1 && tabela.length > vagas) {
      for (const l of tabela.slice(-vagas)) nova[l.clube_id] = DIVISOES[i + 1]
    }
  }
  return nova
}

/** Moral pós-jogo: vitória sobe, derrota derruba, limitado 0-100. */
export function moralPosJogo(moral: number, resultado: 'vitoria' | 'empate' | 'derrota'): number {
  const delta = resultado === 'vitoria' ? 4 : resultado === 'empate' ? 1 : -4
  return Math.min(100, Math.max(0, moral + delta))
}

/** Premiação simples por jogo (R$ mi), coerente com a economia do site. */
export function premiacaoJogo(divisao: string, resultado: 'vitoria' | 'empate' | 'derrota'): number {
  const base: Record<string, number> = { A: 9, B: 5, C: 3, D: 1.5, SEM: 0.8, EXT: 4 }
  const b = base[divisao] ?? 1
  return resultado === 'vitoria' ? b : resultado === 'empate' ? b * 0.55 : b * 0.25
}
