// ProLiga Manager — universo mundial além da CONMEBOL.
// UEFA (ligas fiéis 2025-26, divisões de acesso dos países grandes,
// Champions/Europa/Conference no formato de fase de liga), AFC, CAF,
// Concacaf e OFC com suas ligas e continentais, FIFA Intercontinental
// Cup e Copa do Mundo de Clubes de 32. Dados pesquisados em
// managerMundoDados.json (gerado dos scripts/manager-mundo-*.json);
// pontapé inicial com classificados reais do ciclo atual e, daí em
// diante, vagas pelos critérios de cada país/confederação.

import dados from './managerMundoDados.json' with { type: 'json' }

export type LigaMundo = {
  confederacao: string
  pais: string
  nome: string
  nivel: number
  clubes: string[]
  formato: string
  acesso?: string
  rebaixamento?: string
  vagas: Record<string, number>
  criterioContinental: string
  fonteUrl?: string
}

export type ClassificadoMundo = {
  clube: string
  pais: string
  faseEntrada: string
  criterio: string
}

export type ContinentalMundo = {
  nome: string
  confederacao: string
  formatoReal: string
  classificados: ClassificadoMundo[]
}

type DadosMundo = { ligas: LigaMundo[]; continentais: ContinentalMundo[] }
const DADOS = dados as unknown as DadosMundo

export const LIGAS_MUNDO: LigaMundo[] = DADOS.ligas || []
export const CONTINENTAIS_MUNDO: ContinentalMundo[] = DADOS.continentais || []
export const CONFEDERACOES_MUNDO = ['UEFA', 'AFC', 'CAF', 'Concacaf', 'OFC']

export function ligaMundoPorNome(nome?: string | null): LigaMundo | null {
  return LIGAS_MUNDO.find((l) => l.nome === nome) || null
}

export function ligaMundoDoClube(clube: {
  pais?: string | null; liga_pais?: string | null
}): LigaMundo | null {
  if (clube.liga_pais) {
    const porLiga = ligaMundoPorNome(clube.liga_pais)
    if (porLiga) return porLiga
  }
  return LIGAS_MUNDO.find((l) => l.pais === clube.pais && l.nivel === 1) || null
}

const PAISES_CONMEBOL = [
  'Brasil', 'Argentina', 'Uruguai', 'Paraguai', 'Chile', 'Colômbia',
  'Peru', 'Equador', 'Bolívia', 'Venezuela',
]

/** Clube fora da CONMEBOL (Europa, Ásia, África, Concacaf, Oceania). */
export function ehClubeMundo(clube: { pais?: string | null; liga_pais?: string | null }): boolean {
  return !!clube.pais && !PAISES_CONMEBOL.includes(clube.pais) && !!ligaMundoDoClube(clube)
}

export function confederacaoDoPais(pais?: string | null): string | null {
  if (!pais) return null
  if (PAISES_CONMEBOL.includes(pais)) return 'CONMEBOL'
  return LIGAS_MUNDO.find((l) => l.pais === pais)?.confederacao || null
}

/** Chave de vaga (nos dados) -> nome da competição continental. */
export const COMPETICAO_POR_VAGA: Record<string, string> = {
  champions_league: 'Champions League',
  europa_league: 'Europa League',
  conference_league: 'Conference League',
  afc_champions_league_elite: 'AFC Champions League Elite',
  afc_champions_league_two: 'AFC Champions League Two',
  afc_challenge_league: 'AFC Challenge League',
  caf_champions_league: 'CAF Champions League',
  caf_confederation_cup: 'CAF Confederation Cup',
  concacaf_champions_cup: 'Concacaf Champions Cup',
  concacaf_central_american_cup: 'Concacaf Central American Cup',
  concacaf_caribbean_cup: 'Concacaf Caribbean Cup',
  ofc_champions_league: 'OFC Champions League',
  ofc_pro_league: 'OFC Pro League',
}

/** Competições continentais jogáveis do mundo (fora CONMEBOL). */
export const COMPETICOES_MUNDO: { nome: string; confederacao: string; formato: string }[] = [
  { nome: 'Champions League', confederacao: 'UEFA', formato: '36 clubes em fase de liga (8 jogos): 1º–8º direto às oitavas, 9º–24º nos playoffs ida e volta, 25º–36º eliminados sem queda. Oitavas, quartas e semi ida e volta sem gol fora, final única.' },
  { nome: 'Europa League', confederacao: 'UEFA', formato: '36 clubes em fase de liga (8 jogos): 1º–8º direto às oitavas, 9º–24º nos playoffs ida e volta. Mata-mata ida e volta, final única. Campeão garante vaga na Champions seguinte.' },
  { nome: 'Conference League', confederacao: 'UEFA', formato: '36 clubes em fase de liga (6 jogos): 1º–8º direto às oitavas, 9º–24º nos playoffs ida e volta. Mata-mata ida e volta, final única. Campeão garante vaga na Europa League seguinte.' },
  { nome: 'Supercopa da UEFA', confederacao: 'UEFA', formato: 'Jogo único: campeão da Champions League x campeão da Europa League. Empate direto nos pênaltis.' },
  { nome: 'AFC Champions League Elite', confederacao: 'AFC', formato: '24 clubes em duas zonas (Oeste e Leste, 12 cada) em fase de liga de 8 jogos; 8 de cada zona às oitavas ida e volta; quartas, semi e final em jogo único nas finais centralizadas.' },
  { nome: 'AFC Champions League Two', confederacao: 'AFC', formato: '32 clubes em 8 grupos de 4 (ida e volta); 2 por grupo às oitavas; mata-mata ida e volta e final única.' },
  { nome: 'AFC Challenge League', confederacao: 'AFC', formato: '20 clubes em grupos; melhores avançam às quartas; mata-mata ida e volta e final única.' },
  { nome: 'CAF Champions League', confederacao: 'CAF', formato: '16 clubes em 4 grupos de 4 (ida e volta); 2 por grupo às quartas; mata-mata ida e volta e final ida e volta.' },
  { nome: 'CAF Confederation Cup', confederacao: 'CAF', formato: '16 clubes em 4 grupos de 4 (ida e volta); 2 por grupo às quartas; mata-mata ida e volta e final ida e volta.' },
  { nome: 'Concacaf Champions Cup', confederacao: 'Concacaf', formato: '27 clubes: 22 na primeira fase ida e volta, 5 entram direto nas oitavas; mata-mata ida e volta e final única.' },
  { nome: 'Concacaf Central American Cup', confederacao: 'Concacaf', formato: '20 clubes da América Central em grupos e mata-mata; semifinalistas e vencedores dos playoffs classificam pra Champions Cup.' },
  { nome: 'Concacaf Caribbean Cup', confederacao: 'Concacaf', formato: 'Clubes caribenhos em grupos e mata-mata; campeão direto nas oitavas da Champions Cup.' },
  { nome: 'OFC Champions League', confederacao: 'OFC', formato: '8 clubes em 2 grupos de 4; 2 por grupo às semifinais e final em jogo único.' },
  { nome: 'OFC Pro League', confederacao: 'OFC', formato: 'Liga profissional da Oceania: fase de liga entre os clubes participantes e playoffs entre os melhores.' },
  { nome: 'Intercontinental FIFA', confederacao: 'FIFA', formato: '6 campeões continentais em jogo único: África-Ásia-Pacífico (OFC x AFC/CAF, vencedor x o outro), Derbi das Américas (Libertadores x Concacaf), Challenger Cup entre os vencedores e final contra o campeão da Champions League.' },
  { nome: 'Copa do Mundo de Clubes FIFA', confederacao: 'FIFA', formato: '32 clubes a cada 4 anos: UEFA 12, CONMEBOL 6, Concacaf 4, AFC 4, CAF 4, OFC 1 e anfitrião 1 — campeões continentais do ciclo + ranking, limite de 2 por país salvo campeões. 8 grupos de 4, 2 avançam, mata-mata em jogo único.' },
]

export const NOMES_COMPETICOES_MUNDO = COMPETICOES_MUNDO.map((c) => c.nome)

export function regulamentoMundo(competicao: string): string {
  return COMPETICOES_MUNDO.find((c) => c.nome === competicao)?.formato || ''
}

/** Classificado real do ciclo atual (pontapé inicial), se houver. */
export function classificadoMundoInicial(
  clube: { nome: string; pais?: string | null }
): { competicao: string; faseEntrada: string; criterio: string } | null {
  for (const cont of CONTINENTAIS_MUNDO) {
    const achado = cont.classificados.find(
      (c) => c.clube === clube.nome && (!clube.pais || c.pais === clube.pais))
    if (achado) {
      return { competicao: cont.nome, faseEntrada: achado.faseEntrada, criterio: achado.criterio }
    }
  }
  return null
}

/** Rodadas de liga + playoffs derivadas do formato fiel da liga. */
export function rodadasLigaMundo(liga: LigaMundo, qtdClubes: number): { liga: number; playoff: number } {
  const n = Math.max(2, qtdClubes)
  const texto = `${liga.formato} ${liga.acesso || ''}`.toLowerCase()
  // Ligas de turno único / fase curta declaradas no formato.
  const turnoUnico = /turno único|fase única|todos contra todos uma vez/.test(texto)
  let rodadas = turnoUnico ? (n % 2 ? n : n - 1) : 2 * (n % 2 ? n : n - 1)
  // Formatos com fase final de campeonato (split) jogam menos que ida/volta cheio.
  if (/split|grupo de campeonato|championship group|hexagonal|quadrangular/.test(texto)) {
    rodadas = Math.min(rodadas, 2 * (n - 1))
  }
  const temPlayoff = /playoff|mata-mata|final|liguilla|apertura|clausura|torneo/.test(texto)
  return { liga: rodadas, playoff: temPlayoff ? 3 : 0 }
}

/** Zona da tabela pela vaga continental/acesso/rebaixamento da liga. */
export function zonaLigaMundo(
  liga: LigaMundo, posicao: number, total: number
): 'continental-1' | 'continental-2' | 'continental-3' | 'acesso' | 'rebaixamento' | null {
  const vagas = Object.entries(liga.vagas || {})
    .filter(([, qtd]) => qtd > 0)
  let acumulado = 0
  const rotulos = ['continental-1', 'continental-2', 'continental-3'] as const
  for (let i = 0; i < vagas.length && i < 3; i++) {
    acumulado += vagas[i][1]
    if (posicao <= acumulado) return rotulos[i]
  }
  const sobem = numeroDoTexto(liga.acesso)
  if (liga.nivel > 1 && sobem > 0 && posicao <= sobem) return 'acesso'
  const caem = numeroDoTexto(liga.rebaixamento)
  if (caem > 0 && posicao > total - caem) return 'rebaixamento'
  return null
}

export function numeroDoTexto(texto?: string | null): number {
  if (!texto) return 0
  const m = texto.match(/\d+/)
  return m ? Math.min(8, Number(m[0])) : 0
}

// ---------------------------------------------------------------------
// Motor continental genérico
// ---------------------------------------------------------------------

export type ClubeMundoInfo = { id: string; nome: string; pais?: string | null; forca: number }
export type EntradaMundo = {
  clube_id: string; competicao: string; status: string; fase_entrada?: string | null
}
export type JogoMundo = {
  competicao: string; divisao?: string | null; rodada: number
  mandante_id: string; visitante_id: string
  gols_mandante: number | null; gols_visitante: number | null
  vencedor_penaltis_id?: string | null
}
export type ConfrontoMundo = { mandante_id: string; visitante_id: string; decisivo: boolean }

const porForca = (a: ClubeMundoInfo, b: ClubeMundoInfo) =>
  b.forca - a.forca || a.nome.localeCompare(b.nome)

function participantes(
  competicao: string, clubes: ClubeMundoInfo[], entradas: EntradaMundo[]
): { clube: ClubeMundoInfo; fase: string }[] {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const vistos = new Set<string>()
  const lista: { clube: ClubeMundoInfo; fase: string }[] = []
  for (const e of entradas) {
    if (e.competicao !== competicao || vistos.has(e.clube_id)) continue
    const clube = porId.get(e.clube_id)
    if (!clube) continue
    vistos.add(e.clube_id)
    lista.push({ clube, fase: e.fase_entrada || 'fase-de-liga' })
  }
  return lista
}

export function vencedorConfrontoMundo(
  jogos: JogoMundo[], competicao: string, etapas: string[], aId: string, bId: string
): string | null {
  const doConfronto = jogos.filter((j) =>
    j.competicao === competicao && etapas.includes(j.divisao || '') &&
    ((j.mandante_id === aId && j.visitante_id === bId) ||
     (j.mandante_id === bId && j.visitante_id === aId)))
  if (!doConfronto.length) return null
  const ultimo = doConfronto[doConfronto.length - 1]
  if (ultimo.vencedor_penaltis_id) return ultimo.vencedor_penaltis_id
  let aggA = 0; let aggB = 0; let jogados = 0
  for (const j of doConfronto) {
    if (j.gols_mandante == null || j.gols_visitante == null) continue
    jogados++
    if (j.mandante_id === aId) { aggA += j.gols_mandante; aggB += j.gols_visitante }
    else { aggA += j.gols_visitante; aggB += j.gols_mandante }
  }
  if (!jogados || aggA === aggB) return null
  return aggA > aggB ? aId : bId
}

function resultadosEtapa(
  competicao: string, etapaBase: string, jogos: JogoMundo[]
): { vencedor: string; perdedor: string }[] {
  const idas = jogos.filter((j) => j.competicao === competicao && j.divisao === `${etapaBase}-ida`)
  const unicos = jogos.filter((j) => j.competicao === competicao &&
    (j.divisao === etapaBase || j.divisao === `${etapaBase}-unica`))
  const base = idas.length ? idas : unicos
  const resultado: { vencedor: string; perdedor: string }[] = []
  for (const j of base) {
    const vencedor = vencedorConfrontoMundo(
      jogos, competicao, [`${etapaBase}-ida`, `${etapaBase}-volta`, etapaBase, `${etapaBase}-unica`],
      j.mandante_id, j.visitante_id)
    if (vencedor) {
      resultado.push({
        vencedor,
        perdedor: vencedor === j.mandante_id ? j.visitante_id : j.mandante_id,
      })
    }
  }
  return resultado
}

function parearSemeado(clubes: ClubeMundoInfo[]): ConfrontoMundo[] {
  const ordenados = [...clubes].sort(porForca)
  const confrontos: ConfrontoMundo[] = []
  for (let i = 0; i < Math.floor(ordenados.length / 2); i++) {
    confrontos.push({
      mandante_id: ordenados[ordenados.length - 1 - i].id,
      visitante_id: ordenados[i].id,
      decisivo: false,
    })
  }
  return confrontos
}

function voltaDe(competicao: string, etapaBase: string, jogos: JogoMundo[]): ConfrontoMundo[] {
  return jogos
    .filter((j) => j.competicao === competicao && j.divisao === `${etapaBase}-ida`)
    .map((j) => ({ mandante_id: j.visitante_id, visitante_id: j.mandante_id, decisivo: true }))
}

/** Pareamentos da fase de liga (tabela de rodízio determinística). */
function rodadaFaseLiga(clubes: ClubeMundoInfo[], rodada: number): ConfrontoMundo[] {
  const lista: (ClubeMundoInfo | null)[] = [...clubes].sort(porForca)
  if (lista.length % 2 === 1) lista.push(null)
  const n = lista.length
  if (n < 2) return []
  const turno = (rodada - 1) % (n - 1)
  const resto = lista.slice(1)
  const girado = [...resto.slice(turno), ...resto.slice(0, turno)]
  const ordem = [lista[0], ...girado]
  const confrontos: ConfrontoMundo[] = []
  for (let i = 0; i < n / 2; i++) {
    const a = ordem[i]; const b = ordem[n - 1 - i]
    if (!a || !b) continue
    const inverter = (rodada + i) % 2 === 0
    confrontos.push(inverter
      ? { mandante_id: b.id, visitante_id: a.id, decisivo: false }
      : { mandante_id: a.id, visitante_id: b.id, decisivo: false })
  }
  return confrontos
}

export type LinhaMundo = {
  clube_id: string; pontos: number; vitorias: number; saldo: number; gols_pro: number; jogos: number
}

export function tabelaFaseMundo(
  clubes: ClubeMundoInfo[], competicao: string, jogos: JogoMundo[],
  prefixos: string[]
): LinhaMundo[] {
  const mapa = new Map(clubes.map((c) => [c.id, {
    clube_id: c.id, pontos: 0, vitorias: 0, saldo: 0, gols_pro: 0, jogos: 0,
  }]))
  for (const j of jogos) {
    if (j.competicao !== competicao) continue
    if (!prefixos.some((p) => (j.divisao || '').startsWith(p))) continue
    const m = mapa.get(j.mandante_id); const v = mapa.get(j.visitante_id)
    if (!m || !v || j.gols_mandante == null || j.gols_visitante == null) continue
    m.jogos++; v.jogos++
    m.gols_pro += j.gols_mandante; m.saldo += j.gols_mandante - j.gols_visitante
    v.gols_pro += j.gols_visitante; v.saldo += j.gols_visitante - j.gols_mandante
    if (j.gols_mandante > j.gols_visitante) { m.pontos += 3; m.vitorias++ }
    else if (j.gols_mandante < j.gols_visitante) { v.pontos += 3; v.vitorias++ }
    else { m.pontos++; v.pontos++ }
  }
  const forca = new Map(clubes.map((c) => [c.id, c.forca]))
  return [...mapa.values()].sort((a, b) =>
    b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
    b.gols_pro - a.gols_pro || (forca.get(b.clube_id) || 0) - (forca.get(a.clube_id) || 0))
}

/** Grupos por potes de força, serpentina evitando mesmo país. */
export function sortearGruposMundo(
  clubes: ClubeMundoInfo[], qtdGrupos: number
): ClubeMundoInfo[][] {
  const ordenados = [...clubes].sort(porForca)
  const grupos: ClubeMundoInfo[][] = Array.from({ length: qtdGrupos }, () => [])
  ordenados.forEach((clube, i) => {
    const pote = Math.floor(i / qtdGrupos)
    const ordem = pote % 2 === 0
      ? grupos.map((_, g) => g)
      : grupos.map((_, g) => qtdGrupos - 1 - g)
    const escolhido =
      ordem.find((g) => grupos[g].length === pote &&
        !grupos[g].some((c) => (c.pais || '') === (clube.pais || ''))) ??
      ordem.find((g) => grupos[g].length === pote) ??
      grupos.findIndex((g) => g.length < Math.ceil(ordenados.length / qtdGrupos))
    grupos[Math.max(0, escolhido)].push(clube)
  })
  return grupos
}

function participantesGruposMundo(
  competicao: string, clubes: ClubeMundoInfo[], entradas: EntradaMundo[], jogos: JogoMundo[]
): ClubeMundoInfo[] {
  const parts = participantes(competicao, clubes, entradas)
  const formato = FORMATO_POR_COMPETICAO[competicao]
  if (formato === 'caf') {
    const vencedores = new Set(resultadosEtapa(competicao, 'pre2', jogos).map((r) => r.vencedor))
    if (vencedores.size) return parts.map((p) => p.clube).filter((c) => vencedores.has(c.id))
    // Sem preliminares jogadas (temporada seguinte): 16 melhores inscritos.
    return parts.map((p) => p.clube).sort(porForca).slice(0, 16)
  }
  return parts.map((p) => p.clube)
}

function confrontosGrupos(
  competicao: string, clubes: ClubeMundoInfo[], entradas: EntradaMundo[],
  jogos: JogoMundo[], rodadaGrupo: number, qtdGrupos: number, idaEVolta: boolean
): ConfrontoMundo[] {
  const parts = participantesGruposMundo(competicao, clubes, entradas, jogos)
  if (parts.length < qtdGrupos * 2) return []
  const grupos = sortearGruposMundo(parts, qtdGrupos)
  const pares: [number, number][][] = [
    [[0, 3], [1, 2]], [[2, 0], [3, 1]], [[0, 1], [2, 3]],
  ]
  const turno = (rodadaGrupo - 1) % 3
  const returno = idaEVolta && rodadaGrupo > 3
  const confrontos: ConfrontoMundo[] = []
  for (const grupo of grupos) {
    for (const [a, b] of pares[turno]) {
      if (!grupo[a] || !grupo[b]) continue
      confrontos.push(returno
        ? { mandante_id: grupo[b].id, visitante_id: grupo[a].id, decisivo: false }
        : { mandante_id: grupo[a].id, visitante_id: grupo[b].id, decisivo: false })
    }
  }
  return confrontos
}

function classificacaoGruposMundo(
  competicao: string, clubes: ClubeMundoInfo[], entradas: EntradaMundo[],
  jogos: JogoMundo[], qtdGrupos: number
): string[][] {
  const parts = participantesGruposMundo(competicao, clubes, entradas, jogos)
  return sortearGruposMundo(parts, qtdGrupos).map((grupo) =>
    tabelaFaseMundo(grupo, competicao, jogos, ['grupo-']).map((l) => l.clube_id))
}

const FORMATO_POR_COMPETICAO: Record<string, string> = {
  'Champions League': 'uefa8',
  'Europa League': 'uefa8',
  'Conference League': 'uefa6',
  'Supercopa da UEFA': 'jogo-unico',
  'AFC Champions League Elite': 'afc-elite',
  'AFC Champions League Two': 'grupos8',
  'AFC Challenge League': 'grupos5',
  'CAF Champions League': 'caf',
  'CAF Confederation Cup': 'caf',
  'Concacaf Champions Cup': 'concacaf',
  'Concacaf Central American Cup': 'grupos4',
  'Concacaf Caribbean Cup': 'grupos4',
  'OFC Champions League': 'grupos2',
  'OFC Pro League': 'liga-playoff',
  'Intercontinental FIFA': 'intercontinental',
  'Copa do Mundo de Clubes FIFA': 'mundial',
}

/**
 * Confrontos de uma etapa continental mundial. Etapas: fase-liga-N,
 * grupo-N, playoff-ida/volta, oitavas-ida/volta|unica, quartas-*,
 * semi-*, final, final-ida/volta e as do Intercontinental.
 */
export function confrontosMundo(
  competicao: string, etapa: string,
  clubes: ClubeMundoInfo[], entradas: EntradaMundo[], jogos: JogoMundo[]
): ConfrontoMundo[] {
  const formato = FORMATO_POR_COMPETICAO[competicao]
  if (!formato) return []
  if (jogos.some((j) => j.competicao === competicao && j.divisao === etapa)) return []
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const parts = participantes(competicao, clubes, entradas)
  const todos = parts.map((p) => p.clube)

  if (etapa.endsWith('-volta') && etapa !== 'final-volta') {
    return voltaDe(competicao, etapa.replace('-volta', ''), jogos)
  }
  if (etapa === 'final-volta') return voltaDe(competicao, 'final', jogos)

  // Fase de liga UEFA / AFC Elite (zonas) / OFC Pro League.
  if (etapa.startsWith('fase-liga-')) {
    const rodada = Number(etapa.replace('fase-liga-', ''))
    if (formato === 'afc-elite') {
      const oeste = todos.filter((c) => (c as { zona?: string }).zona !== 'leste')
      const leste = todos.filter((c) => (c as { zona?: string }).zona === 'leste')
      // Sem zona gravada, metade oeste/leste por força (sorteio determinístico).
      const ordenados = [...todos].sort(porForca)
      const metade = Math.ceil(ordenados.length / 2)
      const zonas = leste.length ? [oeste, leste] : [ordenados.slice(0, metade), ordenados.slice(metade)]
      return zonas.flatMap((z) => rodadaFaseLiga(z, rodada))
    }
    return rodadaFaseLiga(todos, rodada)
  }
  if (etapa.startsWith('grupo-')) {
    const rodada = Number(etapa.replace('grupo-', ''))
    const qtdGrupos = formato === 'grupos8' ? 8
      : formato === 'grupos5' ? 5
      : formato === 'grupos2' ? 2
      : formato === 'mundial' ? 8 : 4
    return confrontosGrupos(competicao, clubes, entradas, jogos, rodada, qtdGrupos,
      formato !== 'mundial')
  }

  // Playoffs UEFA: 9º x 24º, 10º x 23º... da fase de liga.
  if (etapa === 'playoff-ida' && (formato === 'uefa8' || formato === 'uefa6')) {
    const tabela = tabelaFaseMundo(todos, competicao, jogos, ['fase-liga-'])
    const faixa = tabela.slice(8, 24).map((l) => porId.get(l.clube_id)!).filter(Boolean)
    return parearSemeado(faixa)
  }
  // Playoffs OFC Pro: top 4.
  if (etapa === 'semi-unica' && formato === 'liga-playoff') {
    const tabela = tabelaFaseMundo(todos, competicao, jogos, ['fase-liga-'])
    const top = tabela.slice(0, 4).map((l) => porId.get(l.clube_id)!).filter(Boolean)
    return top.length === 4 ? [
      { mandante_id: top[3].id, visitante_id: top[0].id, decisivo: true },
      { mandante_id: top[2].id, visitante_id: top[1].id, decisivo: true },
    ] : []
  }

  // CAF: preliminares ida e volta até fechar 16 nos grupos.
  if (etapa === 'pre1-ida' && formato === 'caf') {
    return parearSemeado(parts.filter((p) => p.fase !== 'pre2').map((p) => p.clube))
  }
  if (etapa === 'pre2-ida' && formato === 'caf') {
    const vencedores = resultadosEtapa(competicao, 'pre1', jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    const byes = parts.filter((p) => p.fase === 'pre2').map((p) => p.clube)
    return parearSemeado([...byes, ...vencedores])
  }
  // Concacaf: primeira fase (22) e oitavas com os 5 que entram direto.
  if (etapa === 'primeira-ida' && formato === 'concacaf') {
    const daPrimeira = parts.filter((p) => p.fase !== 'oitavas').map((p) => p.clube)
    return parearSemeado(daPrimeira)
  }
  if (etapa === 'oitavas-ida' && formato === 'concacaf') {
    const vencedores = resultadosEtapa(competicao, 'primeira', jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    const diretos = parts.filter((p) => p.fase === 'oitavas').map((p) => p.clube)
    return parearSemeado([...diretos, ...vencedores])
  }

  // Oitavas UEFA: top 8 x vencedores dos playoffs.
  if (etapa === 'oitavas-ida' && (formato === 'uefa8' || formato === 'uefa6')) {
    const tabela = tabelaFaseMundo(todos, competicao, jogos, ['fase-liga-'])
    const top8 = tabela.slice(0, 8).map((l) => porId.get(l.clube_id)!).filter(Boolean)
    const dosPlayoffs = resultadosEtapa(competicao, 'playoff', jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    return top8.map((clube, i) => ({
      mandante_id: dosPlayoffs[dosPlayoffs.length - 1 - i]?.id || clube.id,
      visitante_id: clube.id, decisivo: false,
    })).filter((c) => c.mandante_id !== c.visitante_id)
  }
  // Oitavas AFC Elite: 8 de cada zona, cruzamento dentro da zona.
  if (etapa === 'oitavas-ida' && formato === 'afc-elite') {
    const tabela = tabelaFaseMundo(todos, competicao, jogos, ['fase-liga-'])
    const top16 = tabela.slice(0, 16).map((l) => porId.get(l.clube_id)!).filter(Boolean)
    return parearSemeado(top16)
  }
  // Oitavas de grupos de 8 (AFC Two): 1º x 2º espelhado.
  if (etapa === 'oitavas-ida' && formato === 'grupos8') {
    const grupos = classificacaoGruposMundo(competicao, clubes, entradas, jogos, 8)
    return grupos.map((g, i) => ({
      mandante_id: grupos[7 - i][1], visitante_id: g[0], decisivo: false,
    })).filter((c) => c.mandante_id && c.visitante_id)
  }
  // Mundial: oitavas em jogo único, 1º x 2º espelhado.
  if (etapa === 'oitavas-unica' && formato === 'mundial') {
    const grupos = classificacaoGruposMundo(competicao, clubes, entradas, jogos, 8)
    return grupos.map((g, i) => ({
      mandante_id: g[0], visitante_id: grupos[7 - i][1], decisivo: true,
    })).filter((c) => c.mandante_id && c.visitante_id)
  }

  // Quartas vindas de grupos de 4/5/2.
  if ((etapa === 'quartas-ida' || etapa === 'quartas-unica') &&
      ['grupos4', 'caf', 'grupos5'].includes(formato)) {
    const qtdGrupos = formato === 'grupos5' ? 5 : 4
    const grupos = classificacaoGruposMundo(competicao, clubes, entradas, jogos, qtdGrupos)
    const classificados = grupos.flatMap((g) => [g[0], g[1]]).filter(Boolean)
      .map((id) => porId.get(id)!).filter(Boolean)
    const confrontos = parearSemeado(classificados.slice(0, 8))
    return etapa === 'quartas-unica'
      ? confrontos.map((c) => ({ ...c, decisivo: true })) : confrontos
  }
  if (etapa === 'semi-unica' && formato === 'grupos2') {
    const grupos = classificacaoGruposMundo(competicao, clubes, entradas, jogos, 2)
    if (grupos.length < 2) return []
    return [
      { mandante_id: grupos[0][0], visitante_id: grupos[1][1], decisivo: true },
      { mandante_id: grupos[1][0], visitante_id: grupos[0][1], decisivo: true },
    ].filter((c) => c.mandante_id && c.visitante_id)
  }

  // Intercontinental FIFA, jogo único por etapa.
  if (formato === 'intercontinental') {
    const porConfed = (confed: string) =>
      parts.find((p) => p.fase.toLowerCase() === confed.toLowerCase())?.clube
    const vencedorDe = (base: string) => resultadosEtapa(competicao, base, jogos)[0]?.vencedor
    const unico = (a?: string, b?: string): ConfrontoMundo[] =>
      a && b && a !== b ? [{ mandante_id: a, visitante_id: b, decisivo: true }] : []
    if (etapa === 'africa-asia-pacifico-1') return unico(porConfed('OFC')?.id, porConfed('AFC')?.id)
    if (etapa === 'africa-asia-pacifico-2') return unico(vencedorDe('africa-asia-pacifico-1'), porConfed('CAF')?.id)
    if (etapa === 'derbi-americas') return unico(porConfed('Concacaf')?.id, porConfed('CONMEBOL')?.id)
    if (etapa === 'challenger') return unico(vencedorDe('derbi-americas'), vencedorDe('africa-asia-pacifico-2'))
    if (etapa === 'final') return unico(vencedorDe('challenger'), porConfed('UEFA')?.id)
    return []
  }

  // Supercopa: jogo único entre os dois inscritos.
  if (etapa === 'final' && formato === 'jogo-unico') {
    return todos.length >= 2
      ? [{ mandante_id: todos[0].id, visitante_id: todos[1].id, decisivo: true }] : []
  }

  // Quartas/semi genéricas a partir dos vencedores da etapa anterior.
  const anterior: Record<string, string> = {
    'quartas-ida': 'oitavas', 'quartas-unica': 'oitavas',
    'semi-ida': 'quartas', 'semi-unica': 'quartas',
  }
  if (anterior[etapa]) {
    const vencedores = resultadosEtapa(competicao, anterior[etapa], jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    const confrontos = parearSemeado(vencedores)
    return etapa.endsWith('-unica')
      ? confrontos.map((c) => ({ ...c, decisivo: true })) : confrontos
  }
  if (etapa === 'final' || etapa === 'final-ida') {
    const finalistas = resultadosEtapa(competicao, 'semi', jogos).map((r) => r.vencedor)
    if (finalistas.length < 2) return []
    return [{
      mandante_id: finalistas[0], visitante_id: finalistas[1],
      decisivo: etapa === 'final',
    }]
  }
  return []
}

export type DesfechoMundo = { eliminados: string[]; campeao: string | null }

export function desfechoMundo(
  competicao: string, etapa: string,
  clubes: ClubeMundoInfo[], entradas: EntradaMundo[], jogos: JogoMundo[]
): DesfechoMundo {
  const formato = FORMATO_POR_COMPETICAO[competicao]
  if (!formato) return { eliminados: [], campeao: null }
  const parts = participantes(competicao, clubes, entradas).map((p) => p.clube)
  // Fim da fase de liga UEFA: 25º–36º fora.
  if ((formato === 'uefa8' && etapa === 'fase-liga-8') ||
      (formato === 'uefa6' && etapa === 'fase-liga-6')) {
    const tabela = tabelaFaseMundo(parts, competicao, jogos, ['fase-liga-'])
    return { eliminados: tabela.slice(24).map((l) => l.clube_id), campeao: null }
  }
  if (formato === 'afc-elite' && etapa === 'fase-liga-8') {
    const tabela = tabelaFaseMundo(parts, competicao, jogos, ['fase-liga-'])
    return { eliminados: tabela.slice(16).map((l) => l.clube_id), campeao: null }
  }
  if (etapa.startsWith('grupo-')) {
    const rodada = Number(etapa.replace('grupo-', ''))
    const ultima = formato === 'mundial' ? 3 : 6
    if (rodada !== ultima) return { eliminados: [], campeao: null }
    const qtdGrupos = formato === 'grupos8' || formato === 'mundial' ? 8
      : formato === 'grupos5' ? 5 : formato === 'grupos2' ? 2 : 4
    const grupos = classificacaoGruposMundo(competicao, clubes, entradas, jogos, qtdGrupos)
    return {
      eliminados: grupos.flatMap((g) => g.slice(2)).filter(Boolean),
      campeao: null,
    }
  }
  const base = etapa.replace(/-(ida|volta|unica)$/, '')
  const decisiva = etapa.endsWith('-volta') || etapa.endsWith('-unica') ||
    etapa === 'final' || formato === 'intercontinental'
  if (!decisiva) return { eliminados: [], campeao: null }
  const resultados = resultadosEtapa(competicao, base, jogos)
  if (etapa === 'final' || etapa === 'final-volta') {
    const campeao = resultados[0]?.vencedor || null
    return {
      eliminados: resultados.map((r) => r.perdedor),
      campeao,
    }
  }
  return { eliminados: resultados.map((r) => r.perdedor), campeao: null }
}

/**
 * Calendário mundial na rodada global do universo (1–21 estaduais,
 * 22–59 nacional). Europa/Ásia/África/Concacaf/Oceania correm junto,
 * cada continental nas suas etapas.
 */
export const CALENDARIO_MUNDO: Record<number, [string, string][]> = {}
function agendar(globais: number[], competicao: string, etapas: string[]) {
  globais.forEach((g, i) => {
    if (!etapas[i]) return
    CALENDARIO_MUNDO[g] = [...(CALENDARIO_MUNDO[g] || []), [competicao, etapas[i]]]
  })
}
const UEFA_FASE_LIGA = [8, 12, 16, 20, 28, 32, 36, 40]
const UEFA_MATA_MATA = [44, 46, 48, 50, 52, 54, 56, 57, 59]
const UEFA_ETAPAS = [
  'playoff-ida', 'playoff-volta', 'oitavas-ida', 'oitavas-volta',
  'quartas-ida', 'quartas-volta', 'semi-ida', 'semi-volta', 'final',
]
for (const comp of ['Champions League', 'Europa League']) {
  agendar(UEFA_FASE_LIGA, comp, UEFA_FASE_LIGA.map((_, i) => `fase-liga-${i + 1}`))
  agendar(UEFA_MATA_MATA, comp, UEFA_ETAPAS)
}
agendar(UEFA_FASE_LIGA.slice(0, 6), 'Conference League',
  [1, 2, 3, 4, 5, 6].map((i) => `fase-liga-${i}`))
agendar(UEFA_MATA_MATA, 'Conference League', UEFA_ETAPAS)
agendar([4], 'Supercopa da UEFA', ['final'])
agendar([10, 14, 18, 22, 30, 34, 38, 42], 'AFC Champions League Elite',
  [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `fase-liga-${i}`))
agendar([46, 48, 52, 55, 57], 'AFC Champions League Elite',
  ['oitavas-ida', 'oitavas-volta', 'quartas-unica', 'semi-unica', 'final'])
for (const comp of ['CAF Champions League', 'CAF Confederation Cup']) {
  agendar([6, 8, 12, 14], comp, ['pre1-ida', 'pre1-volta', 'pre2-ida', 'pre2-volta'])
  agendar([18, 22, 26, 30, 34, 38], comp, [1, 2, 3, 4, 5, 6].map((i) => `grupo-${i}`))
  agendar([44, 46, 50, 52, 56, 58], comp,
    ['quartas-ida', 'quartas-volta', 'semi-ida', 'semi-volta', 'final-ida', 'final-volta'])
}
for (const comp of ['AFC Champions League Two',
  'Concacaf Central American Cup', 'Concacaf Caribbean Cup']) {
  agendar([10, 14, 18, 22, 26, 30], comp, [1, 2, 3, 4, 5, 6].map((i) => `grupo-${i}`))
  const finalIdaVolta = false
  const etapasMataMata = [
    ...(comp === 'AFC Champions League Two' ? ['oitavas-ida', 'oitavas-volta'] : []),
    'quartas-ida', 'quartas-volta', 'semi-ida', 'semi-volta',
    ...(finalIdaVolta ? ['final-ida', 'final-volta'] : ['final']),
  ]
  agendar([44, 46, 50, 52, 55, 56, 58, 59].slice(-etapasMataMata.length), comp, etapasMataMata)
}
agendar([12, 16, 20], 'AFC Challenge League', ['grupo-1', 'grupo-2', 'grupo-3'])
agendar([44, 46, 50, 52, 58], 'AFC Challenge League',
  ['quartas-ida', 'quartas-volta', 'semi-ida', 'semi-volta', 'final'])
agendar([14, 16, 24, 26, 34, 36, 44, 46, 52], 'Concacaf Champions Cup', [
  'primeira-ida', 'primeira-volta', 'oitavas-ida', 'oitavas-volta',
  'quartas-ida', 'quartas-volta', 'semi-ida', 'semi-volta', 'final',
])
agendar([18, 20, 22, 30, 32], 'OFC Champions League',
  ['grupo-1', 'grupo-2', 'grupo-3', 'semi-unica', 'final'])
agendar([10, 14, 18, 22, 26, 30, 34, 44, 46], 'OFC Pro League',
  [1, 2, 3, 4, 5, 6, 7].map((i) => `fase-liga-${i}`).concat(['semi-unica', 'final']))
agendar([50, 52, 54, 56, 58], 'Intercontinental FIFA', [
  'africa-asia-pacifico-1', 'africa-asia-pacifico-2', 'derbi-americas',
  'challenger', 'final',
])

/** Etapas do Mundial de Clubes (só em ano de Mundial: 2029, 2033...). */
export const CALENDARIO_MUNDIAL_CLUBES: Record<number, [string, string][]> = {}
;[38, 40, 42, 44, 46, 48, 50].forEach((g, i) => {
  const etapas = ['grupo-1', 'grupo-2', 'grupo-3', 'oitavas-unica',
    'quartas-unica', 'semi-unica', 'final']
  CALENDARIO_MUNDIAL_CLUBES[g] = [['Copa do Mundo de Clubes FIFA', etapas[i]]]
})

export function ehAnoMundialClubes(temporada: number): boolean {
  return temporada >= 2029 && (temporada - 2029) % 4 === 0
}
export function proximoMundialClubes(temporada: number): number {
  let ano = 2029
  while (ano <= temporada) ano += 4
  return ano
}

/**
 * Classificação continental da temporada seguinte pelos critérios de
 * cada país: ordem final da liga nacional preenche as vagas na ordem
 * das competições; campeões continentais têm vaga garantida na
 * competição principal da confederação.
 */
export function classificarMundoNovaTemporada(opcoes: {
  ordemPorLiga: Record<string, string[]>
  campeoes?: Record<string, string | null>
}): { clube_id: string; competicao: string; faseEntrada: string; criterio: string }[] {
  const resultado: ReturnType<typeof classificarMundoNovaTemporada> = []
  const jaInscrito = new Set<string>()
  const empurrar = (clubeId: string, competicao: string, criterio: string, fase = 'fase-de-liga') => {
    const chave = `${clubeId}|${competicao}`
    if (jaInscrito.has(chave)) return
    // Um clube, uma continental por confederação (principal manda).
    if ([...jaInscrito].some((k) => k.startsWith(`${clubeId}|`))) return
    jaInscrito.add(chave)
    resultado.push({ clube_id: clubeId, competicao, faseEntrada: fase, criterio })
  }
  const garantias: [string, string][] = [
    ['Champions League', 'Champions League'],
    ['Europa League', 'Champions League'],
    ['Conference League', 'Europa League'],
    ['AFC Champions League Elite', 'AFC Champions League Elite'],
    ['AFC Champions League Two', 'AFC Champions League Elite'],
    ['CAF Champions League', 'CAF Champions League'],
    ['CAF Confederation Cup', 'CAF Confederation Cup'],
    ['Concacaf Champions Cup', 'Concacaf Champions Cup'],
    ['OFC Champions League', 'OFC Champions League'],
  ]
  for (const [de, para] of garantias) {
    const campeao = opcoes.campeoes?.[de]
    if (campeao) empurrar(campeao, para, `Campeão da ${de}`)
  }
  // Supercopa: campeão Champions x campeão Europa.
  const supA = opcoes.campeoes?.['Champions League']
  const supB = opcoes.campeoes?.['Europa League']
  if (supA) resultado.push({ clube_id: supA, competicao: 'Supercopa da UEFA', faseEntrada: 'final', criterio: 'Campeão da Champions League' })
  if (supB && supB !== supA) resultado.push({ clube_id: supB, competicao: 'Supercopa da UEFA', faseEntrada: 'final', criterio: 'Campeão da Europa League' })

  for (const liga of LIGAS_MUNDO) {
    if (liga.nivel !== 1) continue
    const ordem = opcoes.ordemPorLiga[liga.nome] || []
    if (!ordem.length) continue
    let cursor = 0
    for (const [chave, qtd] of Object.entries(liga.vagas || {})) {
      const competicao = COMPETICAO_POR_VAGA[chave]
      if (!competicao || qtd <= 0) continue
      let preenchidas = 0
      while (preenchidas < qtd && cursor < ordem.length) {
        const id = ordem[cursor++]
        if ([...jaInscrito].some((k) => k.startsWith(`${id}|`))) continue
        empurrar(id, competicao,
          `${liga.pais}: vaga pela campanha na ${liga.nome} (${liga.criterioContinental})`,
          competicao === 'Concacaf Champions Cup' && preenchidas === 0 ? 'oitavas' : 'fase-de-liga')
        preenchidas++
      }
    }
  }
  return resultado
}

/** Inscritos do Intercontinental: campeões continentais da temporada. */
export function inscritosIntercontinental(
  campeoes: Record<string, string | null>
): { clube_id: string; competicao: string; faseEntrada: string; criterio: string }[] {
  const mapa: [string, string][] = [
    ['Champions League', 'UEFA'],
    ['Libertadores', 'CONMEBOL'],
    ['Concacaf Champions Cup', 'Concacaf'],
    ['AFC Champions League Elite', 'AFC'],
    ['CAF Champions League', 'CAF'],
    ['OFC Champions League', 'OFC'],
  ]
  return mapa
    .filter(([comp]) => campeoes[comp])
    .map(([comp, confed]) => ({
      clube_id: campeoes[comp] as string,
      competicao: 'Intercontinental FIFA',
      faseEntrada: confed,
      criterio: `Campeão da ${comp} (${confed})`,
    }))
}

export const VAGAS_MUNDIAL_CLUBES: Record<string, number> = {
  UEFA: 12, CONMEBOL: 6, Concacaf: 4, AFC: 4, CAF: 4, OFC: 1,
}

/**
 * Vagas do Mundial de Clubes de 32: campeões continentais do ciclo de
 * 4 anos primeiro, depois ranking da confederação, limite de 2 por
 * país salvo campeões continentais. Anfitrião entra à parte.
 */
export function classificarMundialClubes(opcoes: {
  campeoesPorConfed: Record<string, string[]>
  rankingPorConfed?: Record<string, string[]>
  paisPorClube: Record<string, string>
  anfitriaoId?: string | null
}): { clube_id: string; confederacao: string; criterio: string }[] {
  const resultado: ReturnType<typeof classificarMundialClubes> = []
  const ja = new Set<string>()
  const porPais = new Map<string, number>()
  const empurrar = (id: string, confed: string, criterio: string, campeao = false) => {
    if (!id || ja.has(id)) return false
    const pais = opcoes.paisPorClube[id] || '?'
    if (!campeao && (porPais.get(pais) || 0) >= 2) return false
    ja.add(id)
    porPais.set(pais, (porPais.get(pais) || 0) + 1)
    resultado.push({ clube_id: id, confederacao: confed, criterio })
    return true
  }
  for (const [confed, vagas] of Object.entries(VAGAS_MUNDIAL_CLUBES)) {
    let preenchidas = 0
    for (const id of opcoes.campeoesPorConfed[confed] || []) {
      if (preenchidas >= vagas) break
      if (empurrar(id, confed, `Campeão continental do ciclo (${confed})`, true)) preenchidas++
    }
    for (const id of opcoes.rankingPorConfed?.[confed] || []) {
      if (preenchidas >= vagas) break
      if (empurrar(id, confed, `Ranking de 4 anos da ${confed}`)) preenchidas++
    }
  }
  if (opcoes.anfitriaoId) empurrar(opcoes.anfitriaoId, 'Anfitrião', 'Clube do país anfitrião', true)
  return resultado
}
