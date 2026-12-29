// ProLiga Manager — formatos reais das competições brasileiras.
// Estadual jogo a jogo (classificatória em grupos/turno + mata-mata com
// ida/volta conforme a federação), Copa do Brasil por fases eliminatórias
// (jogo único nas iniciais, ida/volta das oitavas em diante no desenho
// clássico: 1ª/2ª fase únicas, 3ª fase em diante ida e volta, 12 clubes
// entram direto na 3ª fase) e Brasileirão pontos corridos.
// Cada divisão regional tem os clubes reais dela (Paulistão A1 com os
// 16 reais, A2/A3 idem) e o formato segue o regulamento 2026 de cada
// federação, com a classificatória no tamanho real da divisão.

// Tipos locais (compatíveis com managerRegras) pra este módulo ser
// testável direto no Node, sem resolução de import do Next.
export type ClubeManager = { id: string; nome: string; divisao: string; forca: number }
export type JogoManager = {
  mandante_id: string; visitante_id: string
  gols_mandante: number | null; gols_visitante: number | null
}

/** Rodada pelo método do círculo (mesma regra de managerRegras.gerarRodada). */
function gerarRodada<T extends { id: string }>(clubes: T[], rodada: number): { mandante: T; visitante: T }[] {
  const lista = [...clubes]
  if (lista.length < 2) return []
  if (lista.length % 2 === 1) lista.push(null as unknown as T)
  const n = lista.length
  const turno = (rodada - 1) % (n - 1)
  const returno = Math.floor((rodada - 1) / (n - 1)) % 2 === 1
  const resto = lista.slice(1)
  const ordem = [lista[0], ...resto.slice(turno), ...resto.slice(0, turno)]
  const jogos: { mandante: T; visitante: T }[] = []
  for (let i = 0; i < n / 2; i++) {
    const a = ordem[i]; const b = ordem[n - 1 - i]
    if (!a || !b) continue
    const inverter = returno !== (rodada % 2 === 0 && i === 0)
    jogos.push(inverter ? { mandante: b, visitante: a } : { mandante: a, visitante: b })
  }
  return jogos
}

/** Tabela da classificatória: pontos, vitórias, saldo, gols (desempate oficial). */
function tabelaManager(clubes: ClubeManager[], jogos: JogoManager[]) {
  const mapa = new Map(clubes.map((c) => [c.id, {
    clube_id: c.id, nome: c.nome, pontos: 0, vitorias: 0, gols_pro: 0, gols_contra: 0, saldo: 0,
  }]))
  for (const j of jogos) {
    if (j.gols_mandante == null || j.gols_visitante == null) continue
    const m = mapa.get(j.mandante_id); const v = mapa.get(j.visitante_id)
    if (!m || !v) continue
    m.gols_pro += j.gols_mandante; m.gols_contra += j.gols_visitante
    v.gols_pro += j.gols_visitante; v.gols_contra += j.gols_mandante
    if (j.gols_mandante > j.gols_visitante) { m.pontos += 3; m.vitorias++ }
    else if (j.gols_mandante < j.gols_visitante) { v.pontos += 3; v.vitorias++ }
    else { m.pontos++; v.pontos++ }
  }
  const linhas = [...mapa.values()]
  for (const l of linhas) l.saldo = l.gols_pro - l.gols_contra
  return linhas.sort((a, b) =>
    b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
    b.gols_pro - a.gols_pro || a.nome.localeCompare(b.nome))
}

export type JogoFormato = JogoManager & {
  rodada?: number
  competicao?: string
  divisao?: string | null
  vencedor_penaltis_id?: string | null
}

export type Confronto = {
  mandante_id: string
  visitante_id: string
  fase: string
  /** Jogo que decide o confronto (único ou volta): empate vai pros pênaltis. */
  decisivo: boolean
  /** Final da competição. */
  final?: boolean
}

export const RODADAS_CLASSIFICATORIA_ESTADUAL = 6
/**
 * Teto da fase estadual: a divisão mais longa é o Paulistão A2/A3 —
 * turno único de 15 rodadas (16 clubes) + mata-mata ida e volta (6).
 * Divisões menores terminam antes e param de gerar jogo.
 */
export const RODADAS_ESTADUAL = 21

export type FormatoEstadual = {
  grupos: boolean
  cruzamento: 'grupo' | 'cruzado' | 'geral'
  quartas: 'unica' | 'ida_volta'
  semi: 'unica' | 'ida_volta'
  final: 'unica' | 'ida_volta'
  descricao: string
  /** Rodadas da fase classificatória no tamanho real da divisão. */
  rodadasClassificatoria: number
  /** Tabela única (Paulistão A1 2026: potes, 8 jogos, top 8 nas quartas). */
  tabelaUnica?: boolean
  /** Três grupos cruzados, líderes + melhor 2º na semifinal (Mineiro). */
  grupos3?: boolean
  /** Sem quartas: classificatória cai direto na semifinal. */
  semQuartas?: boolean
}

/**
 * Formato 2026 de cada federação maior, no tamanho real da divisão
 * (`totalClubes` = clubes daquela divisão regional). Pequenos: turno
 * único completo + mata-mata ida e volta.
 */
export function formatoEstadual(uf: string, nivel: number, totalClubes = 0): FormatoEstadual {
  const turnoUnico = Math.max(1, (totalClubes || 12) - 1)
  if (uf === 'SP' && nivel === 1) return {
    grupos: false, tabelaUnica: true, cruzamento: 'geral',
    quartas: 'unica', semi: 'unica', final: 'ida_volta',
    rodadasClassificatoria: 8,
    descricao: 'Paulistão A1: 16 clubes em tabela única (potes, 8 jogos por clube); os 8 melhores vão às quartas em jogo único, semifinal única e final ida e volta. Os 2 últimos caem pra A2.',
  }
  if (uf === 'SP') return {
    grupos: false, cruzamento: 'geral', quartas: 'ida_volta', semi: 'ida_volta', final: 'ida_volta',
    rodadasClassificatoria: turnoUnico,
    descricao: 'Paulistão A2/A3: 16 clubes em turno único (15 rodadas), 8 melhores no mata-mata ida e volta; os 2 finalistas sobem e os 2 últimos caem.',
  }
  if (uf === 'RJ' && nivel === 1) return {
    grupos: true, cruzamento: 'grupo', quartas: 'unica', semi: 'ida_volta', final: 'unica',
    rodadasClassificatoria: 6,
    descricao: 'Carioca (Taça Guanabara): 12 clubes em 2 grupos de 6, jogos contra o outro grupo (6 rodadas); 4 melhores de cada grupo nas quartas dentro do grupo em jogo único, semifinal ida e volta e final única. Piores campanhas caem pra A2.',
  }
  if (uf === 'MG' && nivel === 1) return {
    grupos: true, grupos3: true, semQuartas: true, cruzamento: 'cruzado',
    quartas: 'ida_volta', semi: 'ida_volta', final: 'unica',
    rodadasClassificatoria: 8,
    descricao: 'Mineiro Módulo I: 12 clubes em 3 grupos de 4, jogos contra os outros grupos (8 rodadas); líderes de cada grupo e o melhor 2º vão à semifinal ida e volta, final em jogo único. Os 2 piores caem pro Módulo II.',
  }
  if (uf === 'RS' && nivel === 1) return {
    grupos: true, cruzamento: 'cruzado', quartas: 'unica', semi: 'ida_volta', final: 'ida_volta',
    rodadasClassificatoria: 6,
    descricao: 'Gauchão: 12 clubes em 2 grupos de 6, jogos contra o outro grupo (6 rodadas); 4 melhores de cada grupo nas quartas cruzadas em jogo único, semifinal e final ida e volta. Piores campanhas caem pra A2.',
  }
  return {
    grupos: false, cruzamento: 'geral', quartas: 'ida_volta', semi: 'ida_volta', final: 'ida_volta',
    rodadasClassificatoria: turnoUnico,
    descricao: 'Fase classificatória em turno único e mata-mata ida e volta (quartas, semifinal e final); finalistas sobem de divisão e os 2 piores caem.',
  }
}

/** Última rodada do estadual naquele formato (classificatória + mata-mata). */
export function ultimaRodadaEstadual(f: FormatoEstadual): number {
  const etapas = etapasEstadual(f)
  return etapas.length ? etapas[etapas.length - 1].rodada : f.rodadasClassificatoria
}

type Etapa = { nome: string; pernas: ('unica' | 'ida' | 'volta')[] }
/** Etapas do mata-mata estadual na ordem, com as rodadas que ocupam. */
export function etapasEstadual(f: FormatoEstadual): { fase: string; rodada: number; decisivo: boolean }[] {
  const etapas: Etapa[] = [
    ...(f.semQuartas ? [] : [{ nome: 'quartas', pernas: f.quartas === 'unica' ? ['unica'] : ['ida', 'volta'] } as Etapa]),
    { nome: 'semifinal', pernas: f.semi === 'unica' ? ['unica'] : ['ida', 'volta'] },
    { nome: 'final', pernas: f.final === 'unica' ? ['unica'] : ['ida', 'volta'] },
  ]
  const saida: { fase: string; rodada: number; decisivo: boolean }[] = []
  let rodada = f.rodadasClassificatoria
  for (const e of etapas) {
    for (const perna of e.pernas) {
      rodada++
      saida.push({
        fase: perna === 'unica' ? e.nome : `${e.nome}-${perna}`,
        rodada,
        decisivo: perna !== 'ida',
      })
    }
  }
  return saida
}

export function faseEstadualDaRodada(f: FormatoEstadual, rodada: number): string {
  if (rodada <= f.rodadasClassificatoria) return 'classificatoria'
  return etapasEstadual(f).find((e) => e.rodada === rodada)?.fase || 'encerrado'
}

/** Grupos A/B por serpentina a partir da ordem de força (cabeças separados). */
export function gruposEstadual<T extends { id: string }>(clubes: T[]): [T[], T[]] {
  const a: T[] = []; const b: T[] = []
  clubes.forEach((c, i) => { (Math.floor(i / 2) % 2 === 0 ? (i % 2 === 0 ? a : b) : (i % 2 === 0 ? b : a)).push(c) })
  return [a, b]
}

/** Três grupos de 4 (Mineiro): cada clube enfrenta os 8 dos outros grupos em 8 rodadas. */
function rodadasGrupos3<T extends ClubeManager>(clubes: T[]): [string, string][][] {
  const grupos = [clubes.slice(0, 4), clubes.slice(4, 8), clubes.slice(8, 12)]
  const grupoDe = new Map<string, number>()
  grupos.forEach((g, i) => g.forEach((c) => grupoDe.set(c.id, i)))
  const jogados = new Set<string>()
  const rodadas: [string, string][][] = []
  for (let r = 0; r < 8; r++) {
    const livres = clubes.map((c) => c.id)
    const pares: [string, string][] = []
    const montar = (): boolean => {
      if (!livres.length) return true
      const a = livres[0]
      for (let i = 1; i < livres.length; i++) {
        const b = livres[i]
        if (grupoDe.get(a) === grupoDe.get(b)) continue
        if (jogados.has([a, b].sort().join('|'))) continue
        livres.splice(i, 1); livres.splice(0, 1)
        pares.push([a, b])
        if (montar()) return true
        pares.pop(); livres.splice(0, 0, a); livres.splice(i, 0, b)
      }
      return false
    }
    montar()
    for (const [a, b] of pares) jogados.add([a, b].sort().join('|'))
    rodadas.push(pares)
  }
  return rodadas
}

/** Classificatória: grupos cruzados (A x B), 3 grupos ou turno único/tabela única. */
export function confrontosClassificatoria<T extends ClubeManager>(
  clubes: T[], rodada: number, f: FormatoEstadual
): Confronto[] {
  if (f.grupos3) {
    const pares = rodadasGrupos3(clubes)[rodada - 1] || []
    return pares.map(([x, y], i) => ({
      mandante_id: (rodada + i) % 2 === 0 ? x : y,
      visitante_id: (rodada + i) % 2 === 0 ? y : x,
      fase: 'classificatoria', decisivo: false,
    }))
  }
  if (!f.grupos) {
    return gerarRodada(clubes, rodada).map(({ mandante, visitante }) => ({
      mandante_id: mandante.id, visitante_id: visitante.id,
      fase: 'classificatoria', decisivo: false,
    }))
  }
  const [a, b] = gruposEstadual(clubes)
  const n = Math.max(a.length, b.length)
  const confrontos: Confronto[] = []
  for (let i = 0; i < n; i++) {
    const ca = a[i]; const cb = b[(i + rodada - 1) % Math.max(1, b.length)]
    if (!ca || !cb) continue
    // Mando alterna por rodada.
    const mandante = rodada % 2 === 1 ? ca : cb
    const visitante = rodada % 2 === 1 ? cb : ca
    confrontos.push({ mandante_id: mandante.id, visitante_id: visitante.id, fase: 'classificatoria', decisivo: false })
  }
  return confrontos
}

/**
 * Chaveamento das quartas (ou semifinal, se a divisão é pequena):
 * pares na ordem do bracket — vencedores dos jogos 1 e 2 se enfrentam
 * na semifinal, idem 3 e 4.
 */
export function chaveamentoEstadual<T extends ClubeManager>(
  clubes: T[], jogosClassificatoria: JogoFormato[], f: FormatoEstadual
): [string, string][] {
  if (clubes.length < 4) {
    const tab = tabelaManager(clubes, jogosClassificatoria)
    return tab.length >= 2 ? [[tab[0].clube_id, tab[1].clube_id]] : []
  }
  if (f.tabelaUnica) {
    // Paulistão A1: 8 melhores da tabela única, cruzamento olímpico.
    const s = tabelaManager(clubes, jogosClassificatoria).slice(0, 8).map((l) => l.clube_id)
    if (s.length < 8) return s.length >= 4
      ? [[s[0], s[3]], [s[1], s[2]]] : [[s[0], s[1]]]
    return [[s[0], s[7]], [s[3], s[4]], [s[1], s[6]], [s[2], s[5]]]
  }
  if (f.grupos3) {
    // Mineiro: líderes dos 3 grupos + melhor 2º, semifinal 1x4 e 2x3
    // pela campanha geral.
    const grupos = [clubes.slice(0, 4), clubes.slice(4, 8), clubes.slice(8, 12)]
    const tabelas = grupos.map((g) => tabelaManager(g, jogosClassificatoria))
    const geral = tabelaManager(clubes, jogosClassificatoria)
    const posGeral = new Map(geral.map((l, i) => [l.clube_id, i]))
    const segundos = tabelas.map((t) => t[1]).filter(Boolean)
      .sort((a, b) => (posGeral.get(a.clube_id) ?? 99) - (posGeral.get(b.clube_id) ?? 99))
    const classificados = [...tabelas.map((t) => t[0]?.clube_id), segundos[0]?.clube_id]
      .filter(Boolean) as string[]
    classificados.sort((a, b) => (posGeral.get(a) ?? 99) - (posGeral.get(b) ?? 99))
    if (classificados.length < 4) return []
    return [[classificados[0], classificados[3]], [classificados[1], classificados[2]]]
  }
  if (f.grupos) {
    const [ga, gb] = gruposEstadual(clubes)
    const ta = tabelaManager(ga, jogosClassificatoria)
    const tb = tabelaManager(gb, jogosClassificatoria)
    const vagas = Math.min(4, ta.length, tb.length)
    if (vagas < 2) return []
    if (vagas < 4) {
      // Grupo com 3 clubes (divisão de 7, ex.: Cearense Série C e
      // Goiano 3ª na Liga Tinti): não há 4º pra quartas — semifinal
      // cruzada com os 2 melhores de cada grupo. Antes caía nas
      // quartas e gerava mandante_id undefined, derrubando a rodada.
      return [[ta[0].clube_id, tb[1].clube_id], [tb[0].clube_id, ta[1].clube_id]]
    }
    if (f.cruzamento === 'grupo') {
      // Quartas dentro do grupo: 1x4 e 2x3 em cada grupo.
      return [
        [ta[0].clube_id, ta[3].clube_id], [ta[1].clube_id, ta[2].clube_id],
        [tb[0].clube_id, tb[3].clube_id], [tb[1].clube_id, tb[2].clube_id],
      ]
    }
    // Quartas cruzadas: 1ºA x 4ºB, 2ºA x 3ºB, 1ºB x 4ºA, 2ºB x 3ºA.
    return [
      [ta[0].clube_id, tb[3].clube_id], [ta[1].clube_id, tb[2].clube_id],
      [tb[0].clube_id, ta[3].clube_id], [tb[1].clube_id, ta[2].clube_id],
    ]
  }
  const tab = tabelaManager(clubes, jogosClassificatoria)
  if (tab.length < 4) return tab.length >= 2 ? [[tab[0].clube_id, tab[1].clube_id]] : []
  if (tab.length < 8) {
    // Divisão de 4–7 clubes (ex.: Cearense Série C e Goiano 3ª com 7
    // na Liga Tinti): não há 8 pra quartas — semifinal com os 4
    // melhores. Antes montava quartas com s[6]/s[7] undefined e a
    // rodada inteira quebrava no registrar.
    return [[tab[0].clube_id, tab[3].clube_id], [tab[1].clube_id, tab[2].clube_id]]
  }
  const s = tab.slice(0, 8).map((l) => l.clube_id)
  return [[s[0], s[7]], [s[3], s[4]], [s[1], s[6]], [s[2], s[5]]]
}

/** Vencedor de um confronto (agregado ida/volta; empate no agregado = pênaltis registrados). */
export function vencedorConfronto(
  jogos: JogoFormato[], opcoes: { decisivoCompleto?: boolean } = {}
): string | null {
  const validos = jogos.filter((j) => j.gols_mandante != null && j.gols_visitante != null)
  if (!validos.length) return null
  const [a, b] = [validos[0].mandante_id, validos[0].visitante_id]
  let ga = 0; let gb = 0
  for (const j of validos) {
    if (j.mandante_id === a) { ga += j.gols_mandante!; gb += j.gols_visitante! }
    else { gb += j.gols_mandante!; ga += j.gols_visitante! }
  }
  if (ga !== gb) return ga > gb ? a : b
  const penaltis = validos.find((j) => j.vencedor_penaltis_id)
  if (penaltis?.vencedor_penaltis_id) return penaltis.vencedor_penaltis_id
  // Confronto decisivo completo empatado sem pênaltis gravados (bug
  // da Liga Tinti, 2026-12-29: São Paulo 3x3 Mirassol nas quartas do
  // Paulistão e Avenida 0x0 Monsoon no Gauchão travaram semi/final):
  // quem decidiu em casa (melhor campanha) avança nos pênaltis.
  // Nunca deixa o bracket sem vencedor.
  if (opcoes.decisivoCompleto) {
    const ultimo = [...validos].sort((x, y) => (x.rodada || 0) - (y.rodada || 0)).pop()
    return ultimo?.mandante_id || null
  }
  return null
}

const chavePar = (x: string, y: string) => [x, y].sort().join('|')

/** Vencedores de uma etapa, na ordem do bracket (pares como foram gerados). */
export function vencedoresDaEtapa(
  pares: [string, string][], jogos: JogoFormato[],
  opcoes: { decisivoCompleto?: boolean } = {}
): (string | null)[] {
  return pares.map(([x, y]) =>
    vencedorConfronto(
      jogos.filter((j) => chavePar(j.mandante_id, j.visitante_id) === chavePar(x, y)),
      opcoes))
}

/**
 * Confrontos de uma rodada do estadual, jogo a jogo: classificatória
 * nas rodadas 1–6, depois quartas/semi/final conforme a federação.
 * `jogosPrevios` são os jogos já simulados desta competição na temporada.
 */
type AlvoMataMata = {
  pares: [string, string][]
  fase: string
  rodadaPrevista: number
  decisivo: boolean
  final: boolean
}

/**
 * Próxima perna do mata-mata ainda não jogada, reconstruindo o
 * bracket pelos pares já jogados (não pela rodada gravada). Se uma
 * etapa ficou pra trás — semi/final do Paulistão A1 na Liga Tinti
 * nunca geraram porque um empate de quartas ficou sem pênaltis —
 * ela é a alvo da próxima data: mata-mata atrasado joga, nunca some
 * nem pula pra outra competição.
 */
function alvoMataMataEstadual<T extends ClubeManager>(
  clubes: T[], jogosPrevios: JogoFormato[], f: FormatoEstadual
): AlvoMataMata | null {
  const jogosClass = jogosPrevios.filter((j) => (j.rodada || 0) <= f.rodadasClassificatoria)
  const chave = chaveamentoEstadual(clubes, jogosClass, f)
  if (!chave.length) return null
  // Divisão pequena: chave já é semifinal (2 pares) ou final (1 par);
  // as etapas anteriores ficam vazias e o jogo cai na etapa certa.
  const etapaInicial = chave.length === 4 ? 'quartas' : chave.length === 2 ? 'semifinal' : 'final'
  const ordem = ['quartas', 'semifinal', 'final']
  const jogosMata = jogosPrevios.filter((j) => (j.rodada || 0) > f.rodadasClassificatoria)
  let pares = chave
  for (const nome of ordem.slice(ordem.indexOf(etapaInicial))) {
    const pernas = etapasEstadual(f)
      .filter((e) => e.fase.replace(/-(ida|volta)$/, '') === nome)
    if (!pernas.length) continue
    const chavesPares = new Set(pares.map(([x, y]) => chavePar(x, y)))
    const jogosEtapa = jogosMata.filter((j) =>
      chavesPares.has(chavePar(j.mandante_id, j.visitante_id)))
    const esperado = pares.length * pernas.length
    if (jogosEtapa.length < esperado) {
      const perna = pernas[Math.min(pernas.length - 1,
        Math.floor(jogosEtapa.length / Math.max(1, pares.length)))]
      return {
        pares, fase: perna.fase, rodadaPrevista: perna.rodada,
        decisivo: perna.decisivo, final: nome === 'final',
      }
    }
    const vencedores = vencedoresDaEtapa(pares, jogosEtapa, { decisivoCompleto: true })
    if (vencedores.some((v) => !v)) return null
    if (nome === 'final') return null // campeão já saiu
    pares = []
    for (let i = 0; i + 1 < vencedores.length; i += 2) {
      pares.push([vencedores[i]!, vencedores[i + 1]!])
    }
    if (!pares.length) return null
  }
  return null
}

/** Fase do mata-mata estadual ainda pendente ('semifinal', 'final-ida'…), ou null. */
export function etapaPendenteEstadual<T extends ClubeManager>(
  clubes: T[], jogosPrevios: JogoFormato[], f: FormatoEstadual
): string | null {
  return alvoMataMataEstadual(clubes, jogosPrevios, f)?.fase || null
}

/**
 * Fase real de um jogo estadual já gravado: mata-mata atrasado cai
 * em rodada além da prevista (semi na rodada 13), então a fase sai
 * da ordem das rodadas de mata-mata jogadas, não do número.
 */
export function faseEstadualDoJogoReal(
  f: FormatoEstadual, jogosCompeticao: JogoFormato[], rodada: number
): string {
  if (rodada <= f.rodadasClassificatoria) return 'classificatoria'
  const pernas = etapasEstadual(f)
  const rodadasMata = [...new Set(jogosCompeticao
    .map((j) => j.rodada || 0)
    .filter((r) => r > f.rodadasClassificatoria))].sort((a, b) => a - b)
  // Só remapeia quando a primeira rodada de mata-mata é a prevista
  // (divisão pequena começa direto na semi, fora da primeira perna).
  if (rodadasMata.length && pernas.length && rodadasMata[0] === pernas[0].rodada) {
    const i = rodadasMata.indexOf(rodada)
    if (i >= 0 && pernas[i]) return pernas[i].fase
  }
  return faseEstadualDaRodada(f, rodada)
}

export function confrontosEstadual<T extends ClubeManager>(
  clubes: T[], jogosPrevios: JogoFormato[], f: FormatoEstadual, rodada: number
): Confronto[] {
  if (clubes.length < 2 || rodada > RODADAS_ESTADUAL + 6) return []
  if (rodada <= f.rodadasClassificatoria) {
    return confrontosClassificatoria(clubes, rodada, f)
  }
  const alvo = alvoMataMataEstadual(clubes, jogosPrevios, f)
  if (!alvo || rodada < alvo.rodadaPrevista) return []
  const nomeEtapa = alvo.fase.replace(/-(ida|volta)$/, '')
  const volta = alvo.fase.endsWith('-volta')
  return alvo.pares.map(([x, y]) => ({
    // Melhor campanha (primeiro do par) decide em casa: jogo único e volta.
    mandante_id: volta || alvo.fase === nomeEtapa ? x : y,
    visitante_id: volta || alvo.fase === nomeEtapa ? y : x,
    fase: alvo.fase,
    decisivo: alvo.decisivo,
    final: alvo.final,
  }))
}

/** Finalistas do estadual (pra acesso nas divisões de acesso) e campeão, se já houve final. */
export function finalistasEstadual(jogosPrevios: JogoFormato[], f: FormatoEstadual): string[] {
  const jogosFinal = jogosPrevios.filter((j) =>
    faseEstadualDoJogoReal(f, jogosPrevios, j.rodada || 0).startsWith('final'))
  const ids = new Set<string>()
  for (const j of jogosFinal) { ids.add(j.mandante_id); ids.add(j.visitante_id) }
  return [...ids]
}

export function campeaoEstadual(jogosPrevios: JogoFormato[], f: FormatoEstadual): string | null {
  const jogosFinal = jogosPrevios.filter((j) =>
    faseEstadualDoJogoReal(f, jogosPrevios, j.rodada || 0).startsWith('final'))
  if (!jogosFinal.length) return null
  const esperado = f.final === 'unica' ? 1 : 2
  if (jogosFinal.length < esperado) return null
  return vencedorConfronto(jogosFinal, { decisivoCompleto: true })
}

// ---------------------------------------------------------------- Copa do Brasil

/** Rodada do Brasileiro em que cada fase da Copa acontece (meio de semana, como na vida real). */
export const FASES_COPA_BRASIL: Record<number, { fase: string; decisivo: boolean; final?: boolean }> = {
  2: { fase: 'copa-1a-fase', decisivo: true },
  4: { fase: 'copa-2a-fase', decisivo: true },
  8: { fase: 'copa-3a-fase-ida', decisivo: false },
  10: { fase: 'copa-3a-fase-volta', decisivo: true },
  14: { fase: 'copa-oitavas-ida', decisivo: false },
  16: { fase: 'copa-oitavas-volta', decisivo: true },
  20: { fase: 'copa-quartas-ida', decisivo: false },
  22: { fase: 'copa-quartas-volta', decisivo: true },
  26: { fase: 'copa-semifinal-ida', decisivo: false },
  28: { fase: 'copa-semifinal-volta', decisivo: true },
  32: { fase: 'copa-final-ida', decisivo: false, final: true },
  34: { fase: 'copa-final-volta', decisivo: true, final: true },
}

export const NOME_FASE_COPA: Record<string, string> = {
  'copa-1a-fase': 'Copa do Brasil · 1ª fase',
  'copa-2a-fase': 'Copa do Brasil · 2ª fase',
  'copa-3a-fase-ida': 'Copa do Brasil · 3ª fase (ida)',
  'copa-3a-fase-volta': 'Copa do Brasil · 3ª fase (volta)',
  'copa-oitavas-ida': 'Copa do Brasil · Oitavas de final (ida)',
  'copa-oitavas-volta': 'Copa do Brasil · Oitavas de final (volta)',
  'copa-quartas-ida': 'Copa do Brasil · Quartas de final (ida)',
  'copa-quartas-volta': 'Copa do Brasil · Quartas de final (volta)',
  'copa-semifinal-ida': 'Copa do Brasil · Semifinal (ida)',
  'copa-semifinal-volta': 'Copa do Brasil · Semifinal (volta)',
  'copa-final-ida': 'Copa do Brasil · Final (ida)',
  'copa-final-volta': 'Copa do Brasil · Final (volta)',
}

const PESO_DIVISAO: Record<string, number> = { A: 50, B: 35, C: 20, D: 10, SEM: 0 }
/** Ranking do clube pra pote/mando da Copa: divisão nacional + força. */
export function rankingCopa(c: ClubeManager): number {
  return (PESO_DIVISAO[c.divisao] ?? 0) + Number(c.forca)
}

/**
 * Participantes da Copa no desenho real escalado pro universo de 100:
 * 12 entram direto na 3ª fase (classificados à Libertadores + melhores
 * do ranking), 80 disputam 1ª e 2ª fases em jogo único (mando do pior
 * ranking na 1ª fase, empate direto pros pênaltis) e os 20 que sobram
 * se juntam aos 12 na 3ª fase, ida e volta até a final. Sem gol fora.
 */
export function participantesCopa<T extends ClubeManager>(clubes: T[], libertadoresIds: string[]) {
  const ordenados = [...clubes].sort((a, b) => rankingCopa(b) - rankingCopa(a) || a.nome.localeCompare(b.nome))
  const diretos: T[] = []
  for (const id of libertadoresIds) {
    const c = ordenados.find((x) => x.id === id)
    if (c && !diretos.includes(c)) diretos.push(c)
  }
  for (const c of ordenados) {
    if (diretos.length >= 12) break
    if (!diretos.includes(c)) diretos.push(c)
  }
  const restantes = ordenados.filter((c) => !diretos.includes(c))
  const iniciais = restantes.slice(0, 80)
  const fora = restantes.slice(80)
  return { diretos, iniciais, fora }
}

function vencedoresFaseCopa(jogos: JogoFormato[], fase: string): string[] {
  const daFase = jogos.filter((j) => j.divisao === fase)
  const pares: [string, string][] = []
  const vistos = new Set<string>()
  for (const j of daFase) {
    const chave = chavePar(j.mandante_id, j.visitante_id)
    if (vistos.has(chave)) continue
    vistos.add(chave)
    pares.push([j.mandante_id, j.visitante_id])
  }
  return vencedoresDaEtapa(pares, daFase).filter(Boolean) as string[]
}

/** Confrontos da Copa do Brasil na rodada do Brasileiro indicada. */
export function confrontosCopaBrasil<T extends ClubeManager>(
  clubes: T[], jogosPrevios: JogoFormato[], rodadaNacional: number, libertadoresIds: string[]
): Confronto[] {
  const info = FASES_COPA_BRASIL[rodadaNacional]
  if (!info) return []
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const { diretos, iniciais } = participantesCopa(clubes, libertadoresIds)
  const montar = (pares: [string, string][], mandoPiorRanking = false): Confronto[] =>
    pares.map(([x, y]) => {
      let mandante = x; let visitante = y
      if (mandoPiorRanking) {
        const rx = rankingCopa(porId.get(x)!); const ry = rankingCopa(porId.get(y)!)
        mandante = rx <= ry ? x : y; visitante = rx <= ry ? y : x
      }
      return { mandante_id: mandante, visitante_id: visitante, fase: info.fase, decisivo: info.decisivo, final: info.final }
    })

  if (info.fase === 'copa-1a-fase') {
    // Potes pelo ranking: melhor x pior, mando do pior colocado.
    const pares: [string, string][] = []
    for (let i = 0; i < iniciais.length / 2; i++) {
      pares.push([iniciais[i].id, iniciais[iniciais.length - 1 - i].id])
    }
    return montar(pares, true)
  }
  if (info.fase === 'copa-2a-fase') {
    const vencedores = vencedoresFaseCopa(jogosPrevios, 'copa-1a-fase')
    const pares: [string, string][] = []
    for (let i = 0; i + 1 < vencedores.length; i += 2) pares.push([vencedores[i], vencedores[i + 1]])
    return montar(pares, true)
  }
  if (info.fase.startsWith('copa-3a-fase')) {
    const vencedores = vencedoresFaseCopa(jogosPrevios, 'copa-2a-fase')
    const todos = [...diretos.map((c) => c.id), ...vencedores]
      .map((id) => porId.get(id)).filter(Boolean) as T[]
    const ordenados = [...todos].sort((a, b) => rankingCopa(b) - rankingCopa(a))
    const pote1 = ordenados.slice(0, 16); const pote2 = ordenados.slice(16, 32)
    const pares: [string, string][] = pote1.map((c, i) => [c.id, pote2[pote2.length - 1 - i]?.id] as [string, string])
      .filter((p) => p[1])
    // Ida na casa do pote 2, volta na casa do pote 1.
    return info.fase.endsWith('-ida')
      ? pares.map(([x, y]) => ({ mandante_id: y, visitante_id: x, fase: info.fase, decisivo: false }))
      : pares.map(([x, y]) => ({ mandante_id: x, visitante_id: y, fase: info.fase, decisivo: true }))
  }
  // Oitavas em diante: vencedores da fase anterior, bracket na ordem.
  const fases = Object.values(FASES_COPA_BRASIL).map((f) => f.fase)
  const idx = fases.indexOf(info.fase)
  const faseAnteriorDecisiva = fases.slice(0, idx).reverse()
    .find((f) => Object.values(FASES_COPA_BRASIL).find((x) => x.fase === f)?.decisivo)!
  const vencedores = vencedoresFaseCopa(jogosPrevios, faseAnteriorDecisiva)
  if (info.fase.endsWith('-volta')) {
    // Volta: mesmos pares da ida, mando invertido.
    const ida = jogosPrevios.filter((j) => j.divisao === fases[idx - 1])
    return ida.map((j) => ({
      mandante_id: j.visitante_id, visitante_id: j.mandante_id,
      fase: info.fase, decisivo: true, final: info.final,
    }))
  }
  const pares: [string, string][] = []
  for (let i = 0; i + 1 < vencedores.length; i += 2) pares.push([vencedores[i], vencedores[i + 1]])
  return montar(pares)
}

export function regulamentoCopaBrasil(): string {
  return 'Copa do Brasil: mata-mata. 80 clubes disputam a 1ª e a 2ª fase em jogo único (mando do pior ranking na 1ª fase, empate direto pros pênaltis, sem vantagem do visitante). Os 20 classificados se juntam aos 12 que entram direto na 3ª fase (Libertadores e melhores do ranking); da 3ª fase até a final é ida e volta, sem gol qualificado fora de casa — empate no agregado vai pros pênaltis. O campeão garante vaga na Libertadores da temporada seguinte.'
}

// ---------------------------------------------------------------- Brasileirão

export function regulamentoBrasileirao(): string {
  return 'Brasileirão: pontos corridos, turno e returno — 38 rodadas nas Séries A e B (20 clubes). Vitória 3 pontos, empate 1. Desempate oficial: vitórias, saldo de gols, gols marcados, confronto direto, cartões e sorteio. Série A: G4 direto na Libertadores, 5º e 6º na fase preliminar (G6), seguintes na Sul-Americana; os 4 últimos caem pra Série B. Nas demais séries, 4 sobem e 4 caem.'
}

/** Zona da tabela pelo regulamento (posição 1-based). */
export function zonaBrasileirao(posicao: number, total: number, divisao: string): string | null {
  if (divisao === 'SEM') return null
  if (posicao > total - 4) return 'rebaixamento'
  if (divisao === 'A') {
    if (posicao <= 4) return 'libertadores'
    if (posicao <= 6) return 'pre-libertadores'
    if (posicao <= 12) return 'sul-americana'
    return null
  }
  if (posicao <= 4) return 'acesso'
  return null
}
