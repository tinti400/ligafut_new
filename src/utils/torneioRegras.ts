// Regras puras de tabela/mata-mata dos torneios.
// Sem acesso a banco/rede: tudo aqui é função determinística sobre os
// inscritos e jogos recebidos (exceto codigoInscricao, que sorteia).
//
// Fluxo do torneio:
//   1. nivelamento — cada jogador faz 10 jogos, 2 contra cada pote (5 potes);
//   2. blocos de 16 pela tabela do nivelamento;
//   3. dentro do bloco, 4 grupos de 4 (todos contra todos, turno único);
//   4. mata-mata com os 2 primeiros de cada grupo, ida e volta;
//      empate no agregado vai para o jogo 3 (nunca pênaltis aqui).

export type InscritoTorneio = {
  id: string
  nome: string
  pote?: number | null
  bloco?: number | null
  grupo?: string | null
}

export type JogoTorneio = {
  id?: string
  fase: string
  bloco?: number | null
  grupo?: string | null
  mandante_id: string
  visitante_id: string
  gols_mandante?: number | null
  gols_visitante?: number | null
  status?: string
  wo_vencedor_id?: string | null
  confronto?: string | null
  etapa?: string | null
}

export type LinhaTabelaTorneio = {
  id: string
  nome: string
  pote: number | null
  bloco: number | null
  grupo: string | null
  pts: number
  j: number
  v: number
  e: number
  d: number
  gp: number
  gc: number
  sg: number
  /** Derrotas por WO (status 'wo' com o adversário como vencedor). */
  wo: number
}

/** Jogo "contável": tem placar dos dois lados ou é WO com vencedor válido. */
function jogoContavel(jogo: JogoTorneio): boolean {
  if (jogo.mandante_id === jogo.visitante_id) return false
  if (jogo.status === 'wo') {
    return (
      jogo.wo_vencedor_id === jogo.mandante_id ||
      jogo.wo_vencedor_id === jogo.visitante_id
    )
  }
  return jogo.gols_mandante != null && jogo.gols_visitante != null
}

/** Pontos de um lado num jogo contável (3 vitória, 1 empate, 0 derrota). */
function pontosNoJogo(jogo: JogoTorneio, id: string): number {
  if (jogo.status === 'wo') return jogo.wo_vencedor_id === id ? 3 : 0
  const gm = jogo.gols_mandante ?? 0
  const gv = jogo.gols_visitante ?? 0
  if (gm === gv) return 1
  const mandanteVenceu = gm > gv
  return (id === jogo.mandante_id) === mandanteVenceu ? 3 : 0
}

/**
 * Tabela a partir dos inscritos e jogos.
 * Só contam jogos com placar ou WO (status 'wo' + wo_vencedor_id válido);
 * jogo sem placar, WO sem vencedor, jogo contra si mesmo e jogo com
 * participante fora da lista de inscritos são ignorados.
 * WO sem placar não mexe em gols; WO com placar gravado conta os gols.
 *
 * Ordenação: pontos → menos derrotas por WO → saldo → vitórias → gols pró
 * → confronto direto (pontos nos jogos entre os empatados nos critérios
 * anteriores) → nome.
 */
export function tabelaTorneio(
  inscritos: InscritoTorneio[],
  jogos: JogoTorneio[],
): LinhaTabelaTorneio[] {
  const linhas = new Map<string, LinhaTabelaTorneio>()
  for (const inscrito of inscritos) {
    if (linhas.has(inscrito.id)) continue
    linhas.set(inscrito.id, {
      id: inscrito.id,
      nome: inscrito.nome,
      pote: inscrito.pote ?? null,
      bloco: inscrito.bloco ?? null,
      grupo: inscrito.grupo ?? null,
      pts: 0,
      j: 0,
      v: 0,
      e: 0,
      d: 0,
      gp: 0,
      gc: 0,
      sg: 0,
      wo: 0,
    })
  }

  const contaveis = jogos.filter(
    (jogo) =>
      jogoContavel(jogo) &&
      linhas.has(jogo.mandante_id) &&
      linhas.has(jogo.visitante_id),
  )

  for (const jogo of contaveis) {
    const mandante = linhas.get(jogo.mandante_id)!
    const visitante = linhas.get(jogo.visitante_id)!
    const gm = jogo.gols_mandante ?? 0
    const gv = jogo.gols_visitante ?? 0
    const temPlacar = jogo.gols_mandante != null && jogo.gols_visitante != null

    mandante.j++
    visitante.j++
    if (temPlacar) {
      mandante.gp += gm
      mandante.gc += gv
      visitante.gp += gv
      visitante.gc += gm
    }

    if (jogo.status === 'wo') {
      const vencedor = jogo.wo_vencedor_id === mandante.id ? mandante : visitante
      const perdedor = vencedor === mandante ? visitante : mandante
      vencedor.pts += 3
      vencedor.v++
      perdedor.d++
      perdedor.wo++
    } else if (gm === gv) {
      mandante.pts++
      visitante.pts++
      mandante.e++
      visitante.e++
    } else {
      const vencedor = gm > gv ? mandante : visitante
      const perdedor = gm > gv ? visitante : mandante
      vencedor.pts += 3
      vencedor.v++
      perdedor.d++
    }
  }

  for (const linha of linhas.values()) linha.sg = linha.gp - linha.gc

  const ordenadas = [...linhas.values()].sort(
    (a, b) =>
      b.pts - a.pts || a.wo - b.wo || b.sg - a.sg || b.v - a.v || b.gp - a.gp,
  )

  // Confronto direto só entre quem empatou em TODOS os critérios acima:
  // mini-tabela de pontos dos jogos entre os empatados; persistindo o
  // empate, nome (e id, para nunca depender da ordem de entrada).
  const resultado: LinhaTabelaTorneio[] = []
  let i = 0
  while (i < ordenadas.length) {
    let j = i + 1
    while (
      j < ordenadas.length &&
      ordenadas[j].pts === ordenadas[i].pts &&
      ordenadas[j].wo === ordenadas[i].wo &&
      ordenadas[j].sg === ordenadas[i].sg &&
      ordenadas[j].v === ordenadas[i].v &&
      ordenadas[j].gp === ordenadas[i].gp
    ) {
      j++
    }
    const empatados = ordenadas.slice(i, j)
    if (empatados.length > 1) {
      const ids = new Set(empatados.map((l) => l.id))
      const pontosDiretos = new Map<string, number>(
        empatados.map((l) => [l.id, 0]),
      )
      for (const jogo of contaveis) {
        if (!ids.has(jogo.mandante_id) || !ids.has(jogo.visitante_id)) continue
        pontosDiretos.set(
          jogo.mandante_id,
          pontosDiretos.get(jogo.mandante_id)! + pontosNoJogo(jogo, jogo.mandante_id),
        )
        pontosDiretos.set(
          jogo.visitante_id,
          pontosDiretos.get(jogo.visitante_id)! + pontosNoJogo(jogo, jogo.visitante_id),
        )
      }
      empatados.sort(
        (a, b) =>
          pontosDiretos.get(b.id)! - pontosDiretos.get(a.id)! ||
          a.nome.localeCompare(b.nome, 'pt-BR') ||
          a.id.localeCompare(b.id),
      )
    }
    resultado.push(...empatados)
    i = j
  }
  return resultado
}

/**
 * Ordem intercalada por pote: espalha os potes proporcionalmente ao
 * tamanho de cada um (potes iguais viram 1,2,3,4,5,1,2,3,4,5...).
 * Dentro do pote, nome/id — determinístico independente da entrada.
 */
function intercalarPorPote(inscritos: InscritoTorneio[]): InscritoTorneio[] {
  const porPote = new Map<string, InscritoTorneio[]>()
  for (const inscrito of inscritos) {
    const chave = inscrito.pote == null ? 'sem-pote' : `pote-${inscrito.pote}`
    porPote.set(chave, [...(porPote.get(chave) ?? []), inscrito])
  }
  const potes = [...porPote.entries()]
    .sort(([a], [b]) => {
      if (a === 'sem-pote') return 1
      if (b === 'sem-pote') return -1
      return Number(a.slice(5)) - Number(b.slice(5))
    })
    .map(([, lista]) =>
      [...lista].sort(
        (a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id),
      ),
    )

  const total = inscritos.length
  const atribuidos = potes.map(() => 0)
  const ordem: InscritoTorneio[] = []
  while (ordem.length < total) {
    // Pote mais "atrasado" em relação à sua fatia proporcional da fila.
    let melhor = -1
    let melhorDeficit = -Infinity
    for (let p = 0; p < potes.length; p++) {
      if (atribuidos[p] >= potes[p].length) continue
      const deficit =
        (potes[p].length * (ordem.length + 1)) / total - atribuidos[p]
      if (deficit > melhorDeficit) {
        melhorDeficit = deficit
        melhor = p
      }
    }
    ordem.push(potes[melhor][atribuidos[melhor]++])
  }
  return ordem
}

/**
 * Jogos do nivelamento: cada jogador enfrenta 2 de cada pote (incluindo o
 * próprio), total 10 — ou min(10, n-1) quando há menos gente/potes do que
 * o regulamento prevê, completando com os potes existentes sem repetir par.
 *
 * Construção: fila intercalada por pote + vizinhos circulares (±1..±5).
 * Com 5 potes equilibrados isso dá exatamente 2 adversários de cada pote
 * para todo mundo; com potes desiguais ou menos potes, distribui o mais
 * proporcional possível mantendo o alvo de jogos por jogador — sempre,
 * para qualquer n (grafo circulante é regular). Determinístico: mesma
 * lista de inscritos (em qualquer ordem) gera os mesmos jogos, e cada
 * jogador manda em metade dos seus jogos quando o alvo é par.
 */
export function gerarNivelamento(
  inscritos: InscritoTorneio[],
): { mandante_id: string; visitante_id: string; fase: 'nivelamento' }[] {
  const unicos = [...new Map(inscritos.map((i) => [i.id, i])).values()]
  const n = unicos.length
  if (n < 2) return []

  const fila = intercalarPorPote(unicos)
  const alvo = Math.min(10, n - 1)
  const deslocamentos: number[] = []
  for (let k = 1; k <= Math.floor(alvo / 2); k++) deslocamentos.push(k)
  // Alvo ímpar só acontece com n par e n-1 < 10: o adversário "oposto"
  // fecha o todos-contra-todos sem duplicar o par.
  if (alvo % 2 === 1) deslocamentos.push(n / 2)

  const jogos: { mandante_id: string; visitante_id: string; fase: 'nivelamento' }[] = []
  for (let i = 0; i < n; i++) {
    for (const k of deslocamentos) {
      if (k === n / 2 && i >= n / 2) continue
      jogos.push({
        mandante_id: fila[i].id,
        visitante_id: fila[(i + k) % n].id,
        fase: 'nivelamento',
      })
    }
  }
  return jogos
}

/**
 * Divide a tabela (já ordenada) em blocos de 16: posições 1-16 no bloco 1,
 * 17-32 no bloco 2 etc. `posicao` é a posição geral na tabela (1-based).
 * O último bloco pode ficar menor que 16.
 */
export function dividirBlocos(
  tabelaOrdenada: { id: string }[],
): { id: string; bloco: number; posicao: number }[] {
  return tabelaOrdenada.map((linha, indice) => ({
    id: linha.id,
    bloco: Math.floor(indice / 16) + 1,
    posicao: indice + 1,
  }))
}

/** Hash de string (xmur3) para semear o PRNG do sorteio. */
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

/** PRNG determinístico (mulberry32). */
function rngDaSeed(seed: string): () => number {
  let estado = hashSeed(seed)()
  return () => {
    estado = (estado + 0x6d2b79f5) | 0
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type SorteioGrupos = {
  grupos: { id: string; grupo: string }[]
  jogos: {
    mandante_id: string
    visitante_id: string
    fase: 'grupos'
    grupo: string
    bloco: number | null
  }[]
}

/**
 * Sorteia os grupos A-D de um bloco (16 jogadores = 4 grupos de 4; se
 * sobrar gente, o resto distribui um a um: 18 viram 5,5,4,4) e gera os
 * jogos todos-contra-todos dentro de cada grupo (turno único).
 * Determinístico pela seed: mesmo bloco + mesma seed = mesmo sorteio,
 * independente da ordem de entrada. Com menos de 4 jogadores, usa só os
 * grupos necessários (A, B...).
 */
export function sortearGrupos(
  inscritosDoBloco: InscritoTorneio[],
  seed: string,
): SorteioGrupos {
  const unicos = [...new Map(inscritosDoBloco.map((i) => [i.id, i])).values()]
  const embaralhados = [...unicos].sort((a, b) => a.id.localeCompare(b.id))
  const rng = rngDaSeed(String(seed ?? ''))
  for (let i = embaralhados.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[embaralhados[i], embaralhados[j]] = [embaralhados[j], embaralhados[i]]
  }

  const letras = ['A', 'B', 'C', 'D']
  const totalGrupos = Math.min(4, embaralhados.length)
  const porGrupo = new Map<string, InscritoTorneio[]>()
  const grupos: { id: string; grupo: string }[] = []
  embaralhados.forEach((inscrito, indice) => {
    const grupo = letras[indice % totalGrupos]
    grupos.push({ id: inscrito.id, grupo })
    porGrupo.set(grupo, [...(porGrupo.get(grupo) ?? []), inscrito])
  })

  const jogos: SorteioGrupos['jogos'] = []
  for (const letra of letras.slice(0, totalGrupos)) {
    const membros = porGrupo.get(letra) ?? []
    for (let i = 0; i < membros.length; i++) {
      for (let j = i + 1; j < membros.length; j++) {
        jogos.push({
          mandante_id: membros[i].id,
          visitante_id: membros[j].id,
          fase: 'grupos',
          grupo: letra,
          bloco: membros[i].bloco ?? null,
        })
      }
    }
  }
  return { grupos, jogos }
}

export type ClassificadoTorneio = {
  id: string
  grupo: string
  posicao: number
  pts: number
  sg: number
  gp: number
}

export type ConfrontoMataMata = {
  confronto: string
  mandante_id: string
  visitante_id: string
}

/** Nome da fase pelo número de confrontos (4 confrontos = quartas). */
function nomeFaseMataMata(totalConfrontos: number): string {
  if (totalConfrontos === 1) return 'final'
  if (totalConfrontos === 2) return 'semifinal'
  if (totalConfrontos === 4) return 'quartas'
  if (totalConfrontos === 8) return 'oitavas'
  return 'mata_mata'
}

/**
 * Cruzamento do mata-mata a partir dos classificados (1º e 2º de cada
 * grupo; quem não é top-2 é ignorado). Primeiros ordenados por campanha
 * (pts → saldo → gols pró) enfrentam os segundos na ordem inversa:
 * melhor 1º × pior 2º, 2º melhor 1º × 2º pior 2º etc. Se cair alguém
 * contra o próprio grupo, tenta uma troca simples de visitantes com
 * outro confronto que resolva os dois lados; se for impossível, mantém.
 * O primeiro colocado é o mandante do confronto (manda na ida).
 */
export function cruzamentoMataMata(
  classificados: ClassificadoTorneio[],
): ConfrontoMataMata[] {
  const porCampanha = (a: ClassificadoTorneio, b: ClassificadoTorneio) =>
    b.pts - a.pts ||
    b.sg - a.sg ||
    b.gp - a.gp ||
    a.grupo.localeCompare(b.grupo) ||
    a.id.localeCompare(b.id)

  const primeiros = classificados.filter((c) => c.posicao === 1).sort(porCampanha)
  const segundos = classificados.filter((c) => c.posicao === 2).sort(porCampanha)
  const total = Math.min(primeiros.length, segundos.length)
  if (!total) return []

  // Melhor 1º contra o pior 2º: segundos entram de trás para frente.
  const pares = primeiros
    .slice(0, total)
    .map((primeiro, i) => ({ primeiro, segundo: segundos[total - 1 - i] }))

  for (let i = 0; i < pares.length; i++) {
    if (pares[i].primeiro.grupo !== pares[i].segundo.grupo) continue
    // Troca simples: procura o confronto mais próximo cuja troca de
    // visitantes deixe os dois confrontos sem repetição de grupo.
    const candidatos = pares
      .map((_, j) => j)
      .filter((j) => j !== i)
      .sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || a - b)
    for (const j of candidatos) {
      const trocaOk =
        pares[i].primeiro.grupo !== pares[j].segundo.grupo &&
        pares[j].primeiro.grupo !== pares[i].segundo.grupo
      if (trocaOk) {
        ;[pares[i].segundo, pares[j].segundo] = [pares[j].segundo, pares[i].segundo]
        break
      }
    }
  }

  const fase = nomeFaseMataMata(total)
  return pares.map((par, i) => ({
    confronto: `${fase}_${i + 1}`,
    mandante_id: par.primeiro.id,
    visitante_id: par.segundo.id,
  }))
}

/**
 * Gera ida e volta de cada confronto: na ida manda o mandante do
 * confronto, na volta inverte. `etapa` marca 'ida'/'volta' e `confronto`
 * liga os dois jogos (e um eventual jogo 3) ao mesmo confronto.
 */
export function gerarIdaVolta(
  confrontos: ConfrontoMataMata[],
  fase: string,
): JogoTorneio[] {
  return confrontos.flatMap((confronto) => [
    {
      fase,
      mandante_id: confronto.mandante_id,
      visitante_id: confronto.visitante_id,
      confronto: confronto.confronto,
      etapa: 'ida',
    },
    {
      fase,
      mandante_id: confronto.visitante_id,
      visitante_id: confronto.mandante_id,
      confronto: confronto.confronto,
      etapa: 'volta',
    },
  ])
}

/** Vencedor por WO entre os jogos, se houver um único e consistente. */
function vencedorPorWo(jogos: JogoTorneio[]): string | null {
  const vencedores = new Set(
    jogos
      .filter((j) => j.status === 'wo' && j.wo_vencedor_id)
      .map((j) => j.wo_vencedor_id as string),
  )
  return vencedores.size === 1 ? [...vencedores][0] : null
}

/** Soma de gols de ida+volta (sem o jogo 3), ou null se incompleto. */
function agregadoIdaVolta(
  jogos: JogoTorneio[],
): { ids: [string, string]; gols: Record<string, number> } | null {
  const pernas = jogos.filter((j) => j.etapa !== 'jogo3')
  if (pernas.length < 2) return null
  if (!pernas.every(jogoContavel)) return null
  const ids = [
    ...new Set(pernas.flatMap((j) => [j.mandante_id, j.visitante_id])),
  ]
  if (ids.length !== 2) return null
  const gols: Record<string, number> = { [ids[0]]: 0, [ids[1]]: 0 }
  for (const jogo of pernas) {
    gols[jogo.mandante_id] += jogo.gols_mandante ?? 0
    gols[jogo.visitante_id] += jogo.gols_visitante ?? 0
  }
  return { ids: ids as [string, string], gols }
}

/**
 * Vencedor de um confronto ida/volta:
 * - WO decide (mesmo com a outra perna não jogada); WO dos dois lados
 *   com vencedores diferentes não decide sozinho;
 * - jogo 3 (etapa 'jogo3') com placar decide — empate no jogo 3 não;
 * - senão, maior agregado de ida+volta;
 * - confronto incompleto ou agregado empatado sem jogo 3 decisivo: null.
 */
export function vencedorAgregado(jogosDoConfronto: JogoTorneio[]): string | null {
  if (!jogosDoConfronto.length) return null

  const jogo3 = jogosDoConfronto.find((j) => j.etapa === 'jogo3')
  if (jogo3 && jogoContavel(jogo3)) {
    if (jogo3.status === 'wo') return jogo3.wo_vencedor_id ?? null
    const gm = jogo3.gols_mandante ?? 0
    const gv = jogo3.gols_visitante ?? 0
    if (gm !== gv) return gm > gv ? jogo3.mandante_id : jogo3.visitante_id
    return null
  }

  const wo = vencedorPorWo(jogosDoConfronto)
  if (wo) return wo

  const agregado = agregadoIdaVolta(jogosDoConfronto)
  if (!agregado) return null
  const [a, b] = agregado.ids
  if (agregado.gols[a] === agregado.gols[b]) return null
  return agregado.gols[a] > agregado.gols[b] ? a : b
}

/**
 * Precisa de jogo 3 quando ida e volta terminaram empatadas no agregado,
 * sem WO decisivo e ainda sem jogo 3 criado (se o jogo 3 já existe —
 * mesmo não jogado ou empatado — não pede outro).
 */
export function precisaJogo3(jogosDoConfronto: JogoTorneio[]): boolean {
  if (jogosDoConfronto.some((j) => j.etapa === 'jogo3')) return false
  if (vencedorAgregado(jogosDoConfronto)) return false
  const agregado = agregadoIdaVolta(jogosDoConfronto)
  if (!agregado) return false
  const [a, b] = agregado.ids
  return agregado.gols[a] === agregado.gols[b]
}

/**
 * Código curto de inscrição: 6 caracteres alfanuméricos maiúsculos,
 * sem caracteres ambíguos (0/O, 1/I/L). O rng é injetável para teste.
 */
export function codigoInscricao(rng: () => number = Math.random): string {
  const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  let codigo = ''
  for (let i = 0; i < 6; i++) {
    codigo += alfabeto[Math.floor(rng() * alfabeto.length) % alfabeto.length]
  }
  return codigo
}
