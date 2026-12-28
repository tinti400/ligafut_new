// Torneios rápidos ProLiga: clubes já prontos sorteados pros participantes.
// ADM escolhe jogo (eFootball/EA FC), liga e formato:
//  - pontos_corridos: todos contra todos (turno único), campeão na tabela
//  - mata_mata: chaveamento direto, jogo único, empate = pênaltis (ADM lança)
//  - copa_mundo: grupos de 4 (top 2) + mata-mata cruzado
// Funções puras e determinísticas pela seed (sorteio registrado/repetível).

export type FormatoTorneio = 'pontos_corridos' | 'mata_mata' | 'copa_mundo'
export type JogoTorneioRapido = 'efootball' | 'eafc'

export const NOME_FORMATO: Record<FormatoTorneio, string> = {
  pontos_corridos: 'Pontos corridos',
  mata_mata: 'Mata-mata',
  copa_mundo: 'Sistema Copa do Mundo',
}

export type Participante = { id: string; nome: string }
export type ClubeCatalogo = { nome: string; jogadores: number; overall: number }

export type JogoGerado = {
  fase: string
  grupo?: string | null
  confronto?: string | null
  etapa?: string | null
  rodada?: number
  mandante_id: string
  visitante_id: string
}

function hashSeed(seed: string): () => number {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
}

export function rngSeed(seed: string): () => number {
  let estado = hashSeed(String(seed ?? ''))()
  return () => {
    estado = (estado + 0x6d2b79f5) | 0
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function embaralhar<T>(lista: T[], seed: string): T[] {
  const rng = rngSeed(seed)
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

/**
 * Sorteia um clube da liga pra cada participante, sem repetir clube.
 * Participantes e clubes são ordenados antes de embaralhar: mesma seed +
 * mesma lista = mesmo sorteio, independente da ordem de entrada.
 * Lança erro se a liga tiver menos clubes que participantes.
 */
export function sortearClubes(
  participantes: Participante[],
  clubesDaLiga: ClubeCatalogo[],
  seed: string,
): { participante_id: string; clube: string }[] {
  const unicos = [...new Map(participantes.map((p) => [p.id, p])).values()]
    .sort((a, b) => a.id.localeCompare(b.id))
  const clubes = [...new Map(clubesDaLiga.map((c) => [c.nome, c])).values()]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  if (clubes.length < unicos.length) {
    throw new Error(
      `Liga com ${clubes.length} clubes não cobre ${unicos.length} participantes.`,
    )
  }
  const sorteados = embaralhar(clubes, `clubes:${seed}`).slice(0, unicos.length)
  const ordem = embaralhar(unicos, `participantes:${seed}`)
  return ordem.map((p, i) => ({ participante_id: p.id, clube: sorteados[i].nome }))
}

/** Rodadas todos-contra-todos (método do círculo). Ímpar = folga por rodada. */
export function gerarPontosCorridos(participantes: Participante[], seed: string): JogoGerado[] {
  const ids = embaralhar(
    [...new Map(participantes.map((p) => [p.id, p])).values()].sort((a, b) => a.id.localeCompare(b.id)),
    `pc:${seed}`,
  ).map((p) => p.id)
  if (ids.length < 2) return []
  const lista = ids.length % 2 === 1 ? [...ids, '__folga__'] : [...ids]
  const n = lista.length
  const jogos: JogoGerado[] = []
  let atual = [...lista]
  for (let rodada = 1; rodada < n; rodada++) {
    for (let i = 0; i < n / 2; i++) {
      const a = atual[i]
      const b = atual[n - 1 - i]
      if (a === '__folga__' || b === '__folga__') continue
      const inverte = (rodada + i) % 2 === 0
      jogos.push({
        fase: 'pontos_corridos',
        rodada,
        mandante_id: inverte ? b : a,
        visitante_id: inverte ? a : b,
      })
    }
    atual = [atual[0], atual[n - 1], ...atual.slice(1, n - 1)]
  }
  return jogos
}

export function nomeFaseMataMata(totalConfrontos: number): string {
  if (totalConfrontos === 1) return 'final'
  if (totalConfrontos === 2) return 'semifinal'
  if (totalConfrontos === 4) return 'quartas'
  if (totalConfrontos === 8) return 'oitavas'
  if (totalConfrontos === 16) return 'dezesseis_avos'
  return 'mata_mata'
}

export const NOME_FASE_RAPIDO: Record<string, string> = {
  inscricoes: 'Inscrições abertas',
  pontos_corridos: 'Pontos corridos',
  grupos: 'Fase de grupos',
  dezesseis_avos: '16-avos de final',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semifinal: 'Semifinal',
  final: 'Final',
  encerrado: 'Encerrado',
}

/**
 * Chaveamento mata-mata a partir de uma lista já ordenada (seed = ordem da
 * lista: 1º pega o último, 2º o penúltimo...). Quem sobra além da potência
 * de 2 avança direto (bye) — devolvidos em `avancamDireto`.
 */
export function gerarMataMata(ordenados: Participante[]): {
  jogos: JogoGerado[]
  avancamDireto: string[]
} {
  const unicos = [...new Map(ordenados.map((p) => [p.id, p])).values()]
  if (unicos.length < 2) return { jogos: [], avancamDireto: unicos.map((p) => p.id) }
  let chave = 1
  while (chave < unicos.length) chave *= 2
  const byes = chave - unicos.length
  const confrontos = (unicos.length - byes) / 2
  const diretos = unicos.slice(0, byes)
  const disputam = unicos.slice(byes)
  const fase = nomeFaseMataMata(chave / 2)
  const jogos: JogoGerado[] = []
  for (let i = 0; i < confrontos; i++) {
    jogos.push({
      fase,
      confronto: `${fase}_${i + 1}`,
      etapa: 'unico',
      mandante_id: disputam[i].id,
      visitante_id: disputam[disputam.length - 1 - i].id,
    })
  }
  return { jogos, avancamDireto: diretos.map((p) => p.id) }
}

/** Próxima fase do mata-mata com os vencedores na ordem dos confrontos. */
export function proximaFaseMataMata(vencedores: Participante[]): JogoGerado[] {
  if (vencedores.length < 2) return []
  const fase = nomeFaseMataMata(vencedores.length / 2)
  const jogos: JogoGerado[] = []
  for (let i = 0; i < vencedores.length / 2; i++) {
    jogos.push({
      fase,
      confronto: `${fase}_${i + 1}`,
      etapa: 'unico',
      mandante_id: vencedores[i * 2].id,
      visitante_id: vencedores[i * 2 + 1].id,
    })
  }
  return jogos
}

/**
 * Sistema Copa do Mundo: grupos de 4 sorteados (resto distribui 5,5,4,4),
 * todos contra todos no grupo; top 2 de cada grupo pro mata-mata cruzado
 * (1ºA × 2ºB, 1ºB × 2ºA...). Exige pelo menos 8 participantes.
 */
export function gerarCopaMundoGrupos(
  participantes: Participante[],
  seed: string,
): { grupos: { participante_id: string; grupo: string }[]; jogos: JogoGerado[] } {
  const unicos = [...new Map(participantes.map((p) => [p.id, p])).values()]
    .sort((a, b) => a.id.localeCompare(b.id))
  if (unicos.length < 8) throw new Error('Copa do Mundo precisa de pelo menos 8 participantes.')
  const totalGrupos = Math.max(2, Math.round(unicos.length / 4))
  const letras = Array.from({ length: totalGrupos }, (_, i) =>
    i < 26 ? String.fromCharCode(65 + i) : `G${i + 1}`,
  )
  const sorteados = embaralhar(unicos, `copa:${seed}`)
  const grupos: { participante_id: string; grupo: string }[] = []
  const porGrupo = new Map<string, Participante[]>()
  sorteados.forEach((p, i) => {
    const grupo = letras[i % totalGrupos]
    grupos.push({ participante_id: p.id, grupo })
    porGrupo.set(grupo, [...(porGrupo.get(grupo) ?? []), p])
  })
  const jogos: JogoGerado[] = []
  for (const letra of letras) {
    const membros = porGrupo.get(letra) ?? []
    for (let i = 0; i < membros.length; i++) {
      for (let j = i + 1; j < membros.length; j++) {
        jogos.push({
          fase: 'grupos',
          grupo: letra,
          mandante_id: membros[i].id,
          visitante_id: membros[j].id,
        })
      }
    }
  }
  return { grupos, jogos }
}

/**
 * Cruzamento Copa do Mundo: pares de grupos (A,B), (C,D)... 1ºA×2ºB e
 * 1ºB×2ºA. Grupo ímpar sem par: 1º e 2º dele se cruzam com os melhores
 * terceiros? Não — sem invenção: último grupo cruza 1º×2º do próprio
 * grupo só se não houver par; na prática ADM usa múltiplo de 8.
 */
export function cruzamentoCopaMundo(
  classificados: { id: string; nome: string; grupo: string; posicao: number }[],
): JogoGerado[] {
  const primeiros = new Map<string, Participante>()
  const segundos = new Map<string, Participante>()
  for (const c of classificados) {
    if (c.posicao === 1) primeiros.set(c.grupo, { id: c.id, nome: c.nome })
    if (c.posicao === 2) segundos.set(c.grupo, { id: c.id, nome: c.nome })
  }
  const letras = [...primeiros.keys()].sort()
  const pares: [Participante, Participante][] = []
  for (let i = 0; i + 1 < letras.length; i += 2) {
    const [a, b] = [letras[i], letras[i + 1]]
    if (primeiros.get(a) && segundos.get(b)) pares.push([primeiros.get(a)!, segundos.get(b)!])
    if (primeiros.get(b) && segundos.get(a)) pares.push([primeiros.get(b)!, segundos.get(a)!])
  }
  if (letras.length % 2 === 1) {
    const ultima = letras[letras.length - 1]
    if (primeiros.get(ultima) && segundos.get(ultima)) {
      pares.push([primeiros.get(ultima)!, segundos.get(ultima)!])
    }
  }
  const fase = nomeFaseMataMata(pares.length)
  return pares.map(([m, v], i) => ({
    fase,
    confronto: `${fase}_${i + 1}`,
    etapa: 'unico',
    mandante_id: m.id,
    visitante_id: v.id,
  }))
}

/** Vencedor de jogo único: placar decide; empate usa wo_vencedor_id (pênaltis). */
export function vencedorJogoUnico(jogo: {
  mandante_id: string
  visitante_id: string
  gols_mandante?: number | null
  gols_visitante?: number | null
  wo_vencedor_id?: string | null
}): string | null {
  if (jogo.gols_mandante == null || jogo.gols_visitante == null) return null
  if (jogo.gols_mandante !== jogo.gols_visitante) {
    return jogo.gols_mandante > jogo.gols_visitante ? jogo.mandante_id : jogo.visitante_id
  }
  return jogo.wo_vencedor_id === jogo.mandante_id || jogo.wo_vencedor_id === jogo.visitante_id
    ? jogo.wo_vencedor_id
    : null
}
