// Entrada tardia de clubes no campeonato — sempre em dupla, sem rodadas extras.
//
// Desenho do Bruno: nada de empurrar os times novos pra rodadas extras no
// fim. Se eram 8 times (14 rodadas ida/volta) e entram mais 2, o campeonato
// passa a ter 10 times e 18 rodadas, com os novos já jogando nas rodadas
// que ainda não foram disputadas. Ou seja: os confrontos não disputados são
// redistribuídos rodada a rodada com todos os clubes (antigos + novos),
// sem folga; jogo já disputado (com placar) fica fixo na rodada dele e
// nunca é apagado nem alterado — os pontos da classificação ficam intactos.
// Se nenhuma rodada foi jogada, regenera tudo do zero com os novos desde a
// rodada 1.

export type ConfrontoEntrada = { mandante: string; visitante: string }

/** Jogo já disputado: fica fixo na rodada dele, fora da redistribuição. */
export type JogoDisputado = { rodada: number; mandante: string; visitante: string }

export type ResultadoRedistribuicao = {
  /** confrontos não disputados por rodada (índice 0 = rodada 1) */
  rodadas: ConfrontoEntrada[][]
  totalRodadas: number
  jogosGerados: number
}

export const ERRO_DUPLA =
  'Inclua sempre em dupla, pra fechar os confrontos sem folga.'

type Aresta = { a: number; b: number; mandante: number | null }

function mulberry32(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Redistribui os confrontos não disputados incluindo os clubes novos.
 *
 * O campeonato refeito tem o número de rodadas do novo total de clubes
 * (ida/volta: 2×(times−1) com total par). Cada rodada é um emparelhamento
 * sem folga: nenhum clube joga duas vezes na mesma rodada e, havendo jogo
 * pra todo mundo, ninguém folga. Os jogos disputados ocupam a rodada deles
 * (o clube que já jogou na rodada não entra de novo nela; os novos entram
 * nas vagas — ex.: rodada 1 disputada entre os 8 antigos, os 2 novos se
 * enfrentam nela).
 *
 * Se os placares já lançados tornarem o total ideal impossível (ex.: muitas
 * rodadas jogadas antes da entrada), o total de rodadas cresce o mínimo
 * necessário — nunca apaga placar nem repete confronto.
 */
export function redistribuirJogosEntradaTardia(
  clubesExistentes: string[],
  clubesNovos: string[],
  duploTurno: boolean,
  disputados: JogoDisputado[],
): ResultadoRedistribuicao {
  const existentes = Array.from(new Set(clubesExistentes.filter(Boolean)))
  const novos = Array.from(new Set(clubesNovos.filter(Boolean)))

  if (novos.length < 2 || novos.length % 2 !== 0) {
    throw new Error(ERRO_DUPLA)
  }
  if (existentes.length < 2) {
    throw new Error('O campeonato ainda não começou: dê start com os clubes atuais antes de incluir novos.')
  }
  if (novos.some((id) => existentes.includes(id))) {
    throw new Error('Clube já incluído no campeonato não entra de novo.')
  }

  const todos = [...existentes, ...novos]
  const indice = new Map(todos.map((id, i) => [id, i]))
  const T = todos.length
  const turnos = duploTurno ? 2 : 1

  // Confrontos que faltam: todos contra todos (ida e volta = cada mando uma
  // vez), menos os já disputados.
  const arestasBase: Aresta[] = []
  for (let a = 0; a < T; a++) {
    for (let b = a + 1; b < T; b++) {
      if (duploTurno) {
        arestasBase.push({ a, b, mandante: a })
        arestasBase.push({ a, b, mandante: b })
      } else {
        arestasBase.push({ a, b, mandante: null })
      }
    }
  }

  const ocupadosPorRodada = new Map<number, Set<number>>()
  const mandoDisputado = new Array(T).fill(0)
  let maiorRodadaDisputada = 0
  for (const jogo of disputados) {
    const m = indice.get(jogo.mandante)
    const v = indice.get(jogo.visitante)
    if (m === undefined || v === undefined || m === v) continue
    const rodada = Math.max(1, Math.floor(jogo.rodada) || 1)
    maiorRodadaDisputada = Math.max(maiorRodadaDisputada, rodada)
    if (!ocupadosPorRodada.has(rodada)) ocupadosPorRodada.set(rodada, new Set())
    ocupadosPorRodada.get(rodada)!.add(m)
    ocupadosPorRodada.get(rodada)!.add(v)
    mandoDisputado[m]++

    const idx = arestasBase.findIndex((e) =>
      duploTurno
        ? e.mandante === m && ((e.a === m && e.b === v) || (e.a === v && e.b === m))
        : (e.a === m && e.b === v) || (e.a === v && e.b === m),
    )
    if (idx >= 0) arestasBase.splice(idx, 1)
  }

  const grauBase = new Array(T).fill(0)
  for (const e of arestasBase) {
    grauBase[e.a]++
    grauBase[e.b]++
  }

  // Total ideal de rodadas pro novo número de clubes; cresce só se os
  // placares já lançados exigirem (clube precisa de rodada livre pra cada
  // jogo que falta).
  const rodadasPorTurno = T % 2 === 0 ? T - 1 : T
  let totalMinimo = Math.max(turnos * rodadasPorTurno, maiorRodadaDisputada)
  const rodadasOcupadas = (clube: number, total: number) => {
    let n = 0
    for (const [rodada, ocupados] of ocupadosPorRodada) {
      if (rodada <= total && ocupados.has(clube)) n++
    }
    return n
  }
  while (
    Array.from({ length: T }, (_, i) => i).some(
      (i) => totalMinimo - rodadasOcupadas(i, totalMinimo) < grauBase[i],
    )
  ) {
    totalMinimo++
  }

  const tentativas = T <= 12 ? 400 : T <= 20 ? 160 : 70
  for (let total = totalMinimo; total <= totalMinimo + turnos + 3; total++) {
    for (let tentativa = 0; tentativa < tentativas; tentativa++) {
      const resultado = tentarRedistribuir(
        todos,
        arestasBase,
        grauBase,
        ocupadosPorRodada,
        mandoDisputado,
        total,
        mulberry32(0x9e3779b9 ^ (total * 1000003) ^ (tentativa * 9176) ^ T),
      )
      if (resultado) return resultado
    }
  }

  throw new Error(
    'Não consegui redistribuir os confrontos com os placares já lançados. Confira se não há jogo disputado fora da tabela e tente de novo.',
  )
}

function tentarRedistribuir(
  todos: string[],
  arestasBase: Aresta[],
  grauBase: number[],
  ocupadosPorRodada: Map<number, Set<number>>,
  mandoDisputado: number[],
  totalRodadas: number,
  rng: () => number,
): ResultadoRedistribuicao | null {
  const T = todos.length
  const arestas = arestasBase.map((e) => ({ ...e }))
  const viva = new Array(arestas.length).fill(true)
  const grau = [...grauBase]
  const mandos = [...mandoDisputado]
  let restantes = arestas.length

  // disponivel[r][clube]: clube livre pra jogar na rodada r (não disputou nela)
  const disponivel: boolean[][] = [[]]
  for (let r = 1; r <= totalRodadas; r++) {
    const ocupados = ocupadosPorRodada.get(r)
    disponivel.push(Array.from({ length: T }, (_, i) => !ocupados?.has(i)))
  }
  // livresAteOFim[r][clube]: rodadas de r até o fim em que o clube pode jogar
  const livresAteOFim: number[][] = Array.from({ length: totalRodadas + 2 }, () =>
    new Array(T).fill(0),
  )
  for (let r = totalRodadas; r >= 1; r--) {
    for (let i = 0; i < T; i++) {
      livresAteOFim[r][i] = livresAteOFim[r + 1][i] + (disponivel[r][i] ? 1 : 0)
    }
  }
  const ambosLivresAteOFim = (r: number, a: number, b: number) => {
    let n = 0
    for (let x = r; x <= totalRodadas; x++) {
      if (disponivel[x][a] && disponivel[x][b]) n++
    }
    return n
  }

  const chavePar = (a: number, b: number) => (a < b ? a * 1000 + b : b * 1000 + a)
  const arestasDoPar = new Map<number, number[]>()
  arestas.forEach((e, idx) => {
    const chave = chavePar(e.a, e.b)
    if (!arestasDoPar.has(chave)) arestasDoPar.set(chave, [])
    arestasDoPar.get(chave)!.push(idx)
  })
  const multiplicidade = (a: number, b: number) =>
    (arestasDoPar.get(chavePar(a, b)) || []).filter((idx) => viva[idx]).length

  const rodadas: ConfrontoEntrada[][] = []

  for (let r = 1; r <= totalRodadas; r++) {
    if (restantes === 0) {
      rodadas.push([])
      continue
    }

    // Viabilidade: cada clube e cada par precisam caber nas rodadas livres.
    for (let i = 0; i < T; i++) {
      if (grau[i] > livresAteOFim[r][i]) return null
    }
    const parceiroForcado = new Map<number, number>()
    for (let a = 0; a < T; a++) {
      for (let b = a + 1; b < T; b++) {
        const mult = multiplicidade(a, b)
        if (mult === 0) continue
        const livres = ambosLivresAteOFim(r, a, b)
        if (mult > livres) return null
        if (mult === livres && disponivel[r][a] && disponivel[r][b]) {
          if (parceiroForcado.has(a) && parceiroForcado.get(a) !== b) return null
          if (parceiroForcado.has(b) && parceiroForcado.get(b) !== a) return null
          parceiroForcado.set(a, b)
          parceiroForcado.set(b, a)
        }
      }
    }

    const obrigatorio = (i: number) =>
      disponivel[r][i] && grau[i] > 0 && grau[i] === livresAteOFim[r][i]

    const candidatos = (clube: number, livres: Set<number>) => {
      const lista: number[] = []
      for (const outro of livres) {
        if (outro === clube || !disponivel[r][outro]) continue
        if (multiplicidade(clube, outro) === 0) continue
        const forcadoClube = parceiroForcado.get(clube)
        if (forcadoClube !== undefined && forcadoClube !== outro) continue
        const forcadoOutro = parceiroForcado.get(outro)
        if (forcadoOutro !== undefined && forcadoOutro !== clube) continue
        lista.push(outro)
      }
      // Parceiro obrigatório e mais jogos restantes primeiro; desempate sorteado.
      return lista.sort((x, y) => {
        const ox = obrigatorio(x) ? 1 : 0
        const oy = obrigatorio(y) ? 1 : 0
        if (ox !== oy) return oy - ox
        if (grau[x] !== grau[y]) return grau[y] - grau[x]
        return rng() - 0.5
      })
    }

    const livres = new Set(
      Array.from({ length: T }, (_, i) => i).filter((i) => disponivel[r][i]),
    )
    const escolhidos: Array<[number, number]> = []
    let passos = 0
    const orcamento = 4000 + T * 400

    const buscar = (): boolean => {
      if (++passos > orcamento) return false

      const obrigatoriosLivres = [...livres].filter(obrigatorio)
      if (obrigatoriosLivres.length === 0) {
        // Sem obrigação: tenta fechar a rodada sem folga; se não der,
        // quem sobrou folga nesta rodada.
        const opcionais = [...livres].filter((i) => grau[i] > 0)
        const clube = opcionais.find((i) => candidatos(i, livres).length > 0)
        if (clube === undefined) return true
        for (const parceiro of candidatos(clube, livres)) {
          livres.delete(clube)
          livres.delete(parceiro)
          escolhidos.push([clube, parceiro])
          if (buscar()) return true
          escolhidos.pop()
          livres.add(clube)
          livres.add(parceiro)
          if (passos > orcamento) return false
        }
        // Folga pra este clube nesta rodada.
        livres.delete(clube)
        if (buscar()) return true
        livres.add(clube)
        return false
      }

      // Clube obrigatório com menos opções primeiro.
      let clube = obrigatoriosLivres[0]
      let opcoes = candidatos(clube, livres)
      for (const outro of obrigatoriosLivres.slice(1)) {
        const opcoesOutro = candidatos(outro, livres)
        if (opcoesOutro.length < opcoes.length) {
          clube = outro
          opcoes = opcoesOutro
        }
      }
      if (opcoes.length === 0) return false

      for (const parceiro of opcoes) {
        livres.delete(clube)
        livres.delete(parceiro)
        escolhidos.push([clube, parceiro])
        if (buscar()) return true
        escolhidos.pop()
        livres.add(clube)
        livres.add(parceiro)
        if (passos > orcamento) return false
      }
      return false
    }

    if (!buscar()) return null

    const confrontos: ConfrontoEntrada[] = []
    for (const [a, b] of escolhidos) {
      const indices = (arestasDoPar.get(chavePar(a, b)) || []).filter((idx) => viva[idx])
      if (indices.length === 0) return null
      // Ida/volta: consome o mando de quem mandou menos até aqui.
      // Só ida: orienta pelo mesmo critério.
      let idx = indices[0]
      if (indices.length > 1) {
        idx = indices.reduce((melhor, atual) =>
          mandos[arestas[atual].mandante!] < mandos[arestas[melhor].mandante!] ? atual : melhor,
        )
      }
      viva[idx] = false
      restantes--
      grau[a]--
      grau[b]--
      const mandante =
        arestas[idx].mandante !== null
          ? arestas[idx].mandante!
          : mandos[a] <= mandos[b]
            ? a
            : b
      const visitante = mandante === a ? b : a
      mandos[mandante]++
      confrontos.push({ mandante: todos[mandante], visitante: todos[visitante] })
    }
    rodadas.push(confrontos)
  }

  if (restantes !== 0) return null

  return {
    rodadas,
    totalRodadas,
    jogosGerados: rodadas.reduce((soma, rodada) => soma + rodada.length, 0),
  }
}

/** Detecta turno/returno olhando os confrontos já existentes. */
export function ehDuploTurno(confrontos: ConfrontoEntrada[]): boolean {
  const vistos = new Set<string>()
  for (const j of confrontos) {
    if (vistos.has(`${j.visitante}>${j.mandante}`)) return true
    vistos.add(`${j.mandante}>${j.visitante}`)
  }
  return false
}
