// ProLiga Manager — exibição por fase das competições (Bruno,
// 2026-12-29): nada de tabela de pontos corridos pra todas. Cada
// competição aparece no formato real dela, fase por fase: pré-fases,
// grupos, fase de liga e mata-mata com chave/confrontos. Pontos
// corridos só onde o formato é pontos corridos.
//
// Módulo puro (sem imports) pra ser testável direto no Node. A etapa de
// cada jogo vem gravada em `divisao` (ex.: 'pre1-ida', 'grupo-3',
// 'oitavas-volta'); estadual grava a chave da divisão e a fase sai da
// rodada (classificatória x mata-mata).

export type JogoExibicao = {
  id?: string
  divisao?: string | null
  rodada: number
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  vencedor_penaltis_id?: string | null
}

export type InscritoExibicao = {
  clube_id: string
  status: string
  fase_entrada?: string | null
}

export type TipoSecaoExibicao =
  | 'mata-mata' | 'grupos' | 'fase-liga' | 'pontos-corridos' | 'classificatoria'

export type SecaoExibicao = {
  id: string
  titulo: string
  tipo: TipoSecaoExibicao
  /** Valores de `divisao` dos jogos desta seção (ida/volta/única). */
  etapas: string[]
  /** fase_entrada dos inscritos que disputam esta fase (quem entra nela). */
  fasesEntrada: string[]
  /** Estadual: faixa de rodadas da seção (divisao guarda a chave da divisão). */
  rodadas?: [number, number]
  /** Quantidade de grupos quando tipo='grupos'. */
  qtdGrupos?: number
  nota?: string
}

export type OpcoesExibicao = {
  estadual?: {
    rodadasClassificatoria: number
    /** Etapas do mata-mata estadual na ordem, com a rodada de cada uma. */
    etapasMataMata: { fase: string; rodada: number }[]
    grupos: boolean
    grupos3?: boolean
  }
}

const mata = (
  id: string, titulo: string, etapas: string[], fasesEntrada: string[] = [], nota?: string
): SecaoExibicao => ({ id, titulo, tipo: 'mata-mata', etapas, fasesEntrada, nota })

const idaVolta = (base: string) => [`${base}-ida`, `${base}-volta`]
const grupos = (qtdGrupos: number, fasesEntrada: string[], nota?: string): SecaoExibicao => ({
  id: 'grupos', titulo: 'Fase de grupos', tipo: 'grupos', qtdGrupos, fasesEntrada, nota,
  etapas: [1, 2, 3, 4, 5, 6].map((i) => `grupo-${i}`),
})
const faseLiga = (rodadas: number, nota: string): SecaoExibicao => ({
  id: 'fase-liga', titulo: 'Fase de liga', tipo: 'fase-liga', fasesEntrada: [], nota,
  etapas: Array.from({ length: rodadas }, (_, i) => `fase-liga-${i + 1}`),
})
const mataPadrao = (comOitavas = true): SecaoExibicao[] => [
  ...(comOitavas ? [mata('oitavas', 'Oitavas de final', idaVolta('oitavas'))] : []),
  mata('quartas', 'Quartas de final', idaVolta('quartas')),
  mata('semi', 'Semifinal', idaVolta('semi')),
  mata('final', 'Final', ['final']),
]

/** Seções de exibição da competição, na ordem do calendário dela. */
export function secoesDaCompeticao(
  competicao: string, jogos: JogoExibicao[] = [], opcoes: OpcoesExibicao = {}
): SecaoExibicao[] {
  if (opcoes.estadual) {
    const est = opcoes.estadual
    const secoes: SecaoExibicao[] = [{
      id: 'classificatoria', titulo: 'Fase classificatória', tipo: 'classificatoria',
      etapas: [], fasesEntrada: [], rodadas: [1, est.rodadasClassificatoria],
      qtdGrupos: est.grupos3 ? 3 : est.grupos ? 2 : 0,
    }]
    const porBase = new Map<string, number[]>()
    for (const e of est.etapasMataMata) {
      const base = e.fase.replace(/-(ida|volta)$/, '')
      porBase.set(base, [...(porBase.get(base) || []), e.rodada])
    }
    // Mata-mata atrasado (semi/final que não geraram na data e caem
    // nas datas seguintes, Liga Tinti 2026-12-29): a rodada real de
    // cada perna sai da ordem das rodadas de mata-mata jogadas, pra
    // classificação mostrar quartas/semi/final com o estado real —
    // nunca "semi e final não foram jogadas" com jogo gravado.
    const rodadasMataJogadas = [...new Set(jogos
      .map((j) => j.rodada)
      .filter((r) => r > est.rodadasClassificatoria))].sort((a, b) => a - b)
    if (rodadasMataJogadas.length && est.etapasMataMata.length &&
        rodadasMataJogadas[0] === est.etapasMataMata[0].rodada) {
      porBase.clear()
      est.etapasMataMata.forEach((e, i) => {
        const base = e.fase.replace(/-(ida|volta)$/, '')
        const rodadaReal = rodadasMataJogadas[i] ?? e.rodada
        porBase.set(base, [...(porBase.get(base) || []), rodadaReal])
      })
    }
    const titulos: Record<string, string> = {
      quartas: 'Quartas de final', semifinal: 'Semifinal', final: 'Final',
    }
    for (const [base, rodadas] of porBase) {
      secoes.push({
        id: base, titulo: titulos[base] || base, tipo: 'mata-mata',
        etapas: [], fasesEntrada: [],
        rodadas: [Math.min(...rodadas), Math.max(...rodadas)],
      })
    }
    return secoes
  }

  switch (competicao) {
    case 'Libertadores':
      return [
        mata('pre1', 'Pré-Libertadores · 1ª fase preliminar', idaVolta('pre1'), ['pre1'],
          'Ida e volta; vencedores avançam à 2ª fase preliminar.'),
        mata('pre2', 'Pré-Libertadores · 2ª fase preliminar', idaVolta('pre2'), ['pre2'],
          'Entram os classificados diretos da 2ª fase + vencedores da 1ª.'),
        mata('pre3', 'Pré-Libertadores · 3ª fase preliminar', idaVolta('pre3'), [],
          'Vencedores vão aos grupos; perdedores caem nos grupos da Sul-Americana.'),
        grupos(8, ['grupos'],
          '8 grupos de 4: 2 avançam às oitavas e o 3º vai pros playoffs da Sul-Americana.'),
        ...mataPadrao(),
      ]
    case 'Sul-Americana':
      return [
        mata('primeira', '1ª fase', ['primeira'], ['primeira'],
          'Jogo único contra clube do mesmo país (Argentina e Brasil entram direto nos grupos).'),
        grupos(8, ['grupos', 'grupos-transferido'],
          'Líder direto às oitavas; vice aos playoffs contra os terceiros da Libertadores.'),
        mata('playoff', 'Playoffs', idaVolta('playoff'), ['playoff'],
          'Vices dos grupos x terceiros da Libertadores.'),
        ...mataPadrao(),
      ]
    case 'Copa do Brasil':
      return [
        mata('copa-1a-fase', '1ª fase', ['copa-1a-fase'], [],
          'Jogo único, mando do pior ranking; empate direto pros pênaltis.'),
        mata('copa-2a-fase', '2ª fase', ['copa-2a-fase']),
        mata('copa-3a-fase', '3ª fase', idaVolta('copa-3a-fase'), [],
          'Entram os 12 diretos (Libertadores e melhores do ranking); ida e volta daqui em diante.'),
        mata('copa-oitavas', 'Oitavas de final', idaVolta('copa-oitavas')),
        mata('copa-quartas', 'Quartas de final', idaVolta('copa-quartas')),
        mata('copa-semifinal', 'Semifinal', idaVolta('copa-semifinal')),
        mata('copa-final', 'Final', idaVolta('copa-final')),
      ]
    case 'Champions League':
    case 'Europa League':
      return [
        faseLiga(8, '36 clubes: 1º–8º direto às oitavas, 9º–24º nos playoffs, 25º–36º eliminados.'),
        mata('playoff', 'Playoffs', idaVolta('playoff')),
        ...mataPadrao(),
      ]
    case 'Conference League':
      return [
        faseLiga(6, '36 clubes em 6 jogos: 1º–8º direto às oitavas, 9º–24º nos playoffs.'),
        mata('playoff', 'Playoffs', idaVolta('playoff')),
        ...mataPadrao(),
      ]
    case 'Supercopa da UEFA':
      return [mata('final', 'Final · jogo único', ['final'])]
    case 'AFC Champions League Elite':
      return [
        faseLiga(8, '24 clubes em duas zonas (Oeste e Leste): 8 de cada zona às oitavas.'),
        mata('oitavas', 'Oitavas de final', idaVolta('oitavas')),
        mata('quartas', 'Quartas de final', ['quartas-unica']),
        mata('semi', 'Semifinal', ['semi-unica']),
        mata('final', 'Final', ['final']),
      ]
    case 'AFC Champions League Two':
      return [grupos(8, [], '8 grupos de 4: 2 por grupo às oitavas.'), ...mataPadrao()]
    case 'AFC Challenge League':
      return [
        { ...grupos(5, [], 'Grupos: os melhores avançam às quartas.'),
          etapas: ['grupo-1', 'grupo-2', 'grupo-3'] },
        ...mataPadrao(false),
      ]
    case 'CAF Champions League':
    case 'CAF Confederation Cup':
      return [
        mata('pre1', 'Fase preliminar · 1ª fase', idaVolta('pre1'), ['pre1', 'grupos', 'primeira'],
          'Preliminares ida e volta até fechar os 16 dos grupos.'),
        mata('pre2', 'Fase preliminar · 2ª fase', idaVolta('pre2'), ['pre2'],
          'Entram os clubes com bye + vencedores da 1ª fase preliminar.'),
        grupos(4, [], '4 grupos de 4: 2 por grupo às quartas.'),
        mata('quartas', 'Quartas de final', idaVolta('quartas')),
        mata('semi', 'Semifinal', idaVolta('semi')),
        mata('final', 'Final', idaVolta('final')),
      ]
    case 'Concacaf Champions Cup':
      return [
        mata('primeira', 'Primeira fase', idaVolta('primeira'), ['primeira', 'grupos'],
          '22 clubes na primeira fase; 5 entram direto nas oitavas.'),
        ...mataPadrao(),
      ]
    case 'Concacaf Central American Cup':
    case 'Concacaf Caribbean Cup':
      return [grupos(4, []), ...mataPadrao(false)]
    case 'OFC Champions League':
      return [
        { ...grupos(2, [], '2 grupos de 4: 2 por grupo às semifinais.'),
          etapas: ['grupo-1', 'grupo-2', 'grupo-3'] },
        mata('semi', 'Semifinal', ['semi-unica']),
        mata('final', 'Final', ['final']),
      ]
    case 'OFC Pro League':
      return [
        faseLiga(7, 'Fase de liga: os 4 melhores vão às semifinais.'),
        mata('semi', 'Semifinal', ['semi-unica']),
        mata('final', 'Final', ['final']),
      ]
    case 'Intercontinental FIFA':
      return [
        mata('africa-asia-pacifico-1', 'África-Ásia-Pacífico · 1ª fase', ['africa-asia-pacifico-1'], ['OFC', 'AFC']),
        mata('africa-asia-pacifico-2', 'África-Ásia-Pacífico · 2ª fase', ['africa-asia-pacifico-2'], ['CAF']),
        mata('derbi-americas', 'Derbi das Américas', ['derbi-americas'], ['CONMEBOL', 'Concacaf'],
          'Campeão da Libertadores x campeão da Concacaf.'),
        mata('challenger', 'Challenger Cup', ['challenger']),
        mata('final', 'Final', ['final'], ['UEFA'],
          'Vencedor da Challenger Cup x campeão da Champions League.'),
      ]
    case 'Copa do Mundo de Clubes FIFA':
      return [
        { ...grupos(8, [], '8 grupos de 4: 2 avançam ao mata-mata em jogo único.'),
          etapas: ['grupo-1', 'grupo-2', 'grupo-3'] },
        mata('oitavas', 'Oitavas de final', ['oitavas-unica']),
        mata('quartas', 'Quartas de final', ['quartas-unica']),
        mata('semi', 'Semifinal', ['semi-unica']),
        mata('final', 'Final', ['final']),
      ]
    default:
      break
  }

  // Genérico: deriva das etapas gravadas nos jogos. Sem etapa de
  // mata-mata/grupos/fase de liga, é pontos corridos (ligas nacionais).
  const bases: string[] = []
  for (const j of jogos) {
    const d = j.divisao || ''
    const base = d.replace(/-(ida|volta|unica)$/, '')
    if (base && !bases.includes(base)) bases.push(base)
  }
  const ordemBase = (b: string) => {
    const ordem = ['pre1', 'pre2', 'pre3', 'primeira', 'fase-liga', 'grupo', 'playoff',
      'oitavas', 'quartas', 'semi', 'semifinal', 'final']
    const i = ordem.findIndex((o) => b === o || b.startsWith(`${o}-`))
    return i === -1 ? 99 : i
  }
  const deMataMata = bases.filter((b) =>
    /^(pre\d|primeira|playoff|oitavas|quartas|semi|semifinal|final|copa-)/.test(b))
  if (!deMataMata.length && !bases.some((b) => /^(grupo|fase-liga)-/.test(b))) {
    return [{
      id: 'pontos-corridos', titulo: 'Classificação', tipo: 'pontos-corridos',
      etapas: [], fasesEntrada: [],
    }]
  }
  return bases
    .sort((a, b) => ordemBase(a) - ordemBase(b))
    .map((base) => {
      if (base.startsWith('grupo-')) return grupos(8, [])
      if (base.startsWith('fase-liga-')) return faseLiga(8, '')
      return mata(base, nomeEtapaExibicao(base),
        [base, `${base}-ida`, `${base}-volta`, `${base}-unica`])
    })
    .filter((s, i, arr) => arr.findIndex((x) => x.id === s.id) === i)
}

/** Nome legível de uma etapa gravada em `divisao`. */
export function nomeEtapaExibicao(etapa: string): string {
  const nomes: Record<string, string> = {
    'pre1': '1ª fase preliminar', 'pre2': '2ª fase preliminar', 'pre3': '3ª fase preliminar',
    primeira: '1ª fase', playoff: 'Playoffs', oitavas: 'Oitavas de final',
    quartas: 'Quartas de final', semi: 'Semifinal', semifinal: 'Semifinal', final: 'Final',
    'africa-asia-pacifico-1': 'África-Ásia-Pacífico · 1ª fase',
    'africa-asia-pacifico-2': 'África-Ásia-Pacífico · 2ª fase',
    'derbi-americas': 'Derbi das Américas', challenger: 'Challenger Cup',
  }
  const grupo = etapa.match(/^grupo-(\d+)$/)
  if (grupo) return `Grupos · rodada ${grupo[1]}`
  const faseLigaM = etapa.match(/^fase-liga-(\d+)$/)
  if (faseLigaM) return `Fase de liga · rodada ${faseLigaM[1]}`
  const copa = etapa.match(/^copa-(1a|2a|3a)-fase(-ida|-volta)?$/)
  if (copa) {
    const perna = copa[2] === '-ida' ? ' (ida)' : copa[2] === '-volta' ? ' (volta)' : ''
    return `${copa[1].replace('a', 'ª')} fase${perna}`
  }
  if (etapa.startsWith('copa-')) return nomeEtapaExibicao(etapa.slice('copa-'.length))
  const base = etapa.replace(/-(ida|volta|unica)$/, '')
  // Jogo único não ganha sufixo: rodada 10 do Paulistão é só
  // "Semifinal", como o Bruno pediu (2026-12-29).
  const perna = etapa.endsWith('-ida') ? ' (ida)'
    : etapa.endsWith('-volta') ? ' (volta)' : ''
  return `${nomes[base] || base}${perna}`
}

/** A etapa gravada em `divisao` é fase de mata-mata/grupos (não divisão)? */
export function ehEtapaDeFase(divisao: string | null | undefined): boolean {
  return /^(pre\d|primeira|playoff|grupo-\d|fase-liga-\d|oitavas|quartas|semi|semifinal|final|copa-|africa-asia-pacifico|derbi-americas|challenger)/.test(divisao || '')
}

export type JogoRotuloFase = {
  competicao: string
  divisao?: string | null
  rodada: number
}

/**
 * Rótulo da rodada/fase DO JOGO, na contagem da própria competição
 * (Bruno, 2026-12-29): mata-mata e grupos mostram o nome da fase no
 * lugar do número; pontos corridos mostra a rodada daquela liga.
 * Estadual grava a chave da divisão em `divisao`, então a etapa vem
 * de fora (`etapaEstadual`: 'classificatoria' | 'quartas' |
 * 'semifinal' | 'final-ida' | 'final-volta' | 'encerrado').
 * Nunca vaza contador global: acabou o Paulistão, o Brasileirão
 * começa na rodada 1 e a Libertadores na pré-fase dela.
 */
export function rotuloFaseDoJogo(
  jogo: JogoRotuloFase, opcoes: { etapaEstadual?: string } = {}
): string {
  if (opcoes.etapaEstadual) {
    if (opcoes.etapaEstadual === 'classificatoria') {
      return `Fase classificatória · rodada ${jogo.rodada}`
    }
    if (opcoes.etapaEstadual === 'encerrado') return 'Encerrado'
    return nomeEtapaExibicao(opcoes.etapaEstadual)
  }
  if (ehEtapaDeFase(jogo.divisao)) return nomeEtapaExibicao(jogo.divisao || '')
  return `Rodada ${jogo.rodada}`
}

/** "Paulistão · Quartas de final", "Libertadores · 1ª fase preliminar (ida)". */
export function tituloCompeticaoFase(
  nomeCompeticao: string, jogo: JogoRotuloFase,
  opcoes: { etapaEstadual?: string } = {}
): string {
  return `${nomeCompeticao} · ${rotuloFaseDoJogo(jogo, opcoes)}`
}

/** Jogos de uma seção (por etapa gravada ou faixa de rodadas do estadual). */
export function jogosDaSecao(secao: SecaoExibicao, jogos: JogoExibicao[]): JogoExibicao[] {
  if (secao.rodadas) {
    const [ini, fim] = secao.rodadas
    return jogos.filter((j) => j.rodada >= ini && j.rodada <= fim)
  }
  if (!secao.etapas.length) return jogos
  return jogos.filter((j) => secao.etapas.includes(j.divisao || ''))
}

export type ConfrontoExibicao = {
  aId: string
  bId: string
  jogos: JogoExibicao[]
  agregadoA: number
  agregadoB: number
  vencedorId: string | null
  penaltis: boolean
}

/** Agrupa ida/volta (ou jogo único) em confrontos com agregado e vencedor. */
export function agruparConfrontos(
  jogos: JogoExibicao[], opcoes: { pernasEsperadas?: number } = {}
): ConfrontoExibicao[] {
  const mapa = new Map<string, JogoExibicao[]>()
  for (const j of jogos) {
    const chave = [j.mandante_id, j.visitante_id].sort().join('|')
    mapa.set(chave, [...(mapa.get(chave) || []), j])
  }
  return [...mapa.values()].map((doConfronto) => {
    const ordenados = [...doConfronto].sort((a, b) => a.rodada - b.rodada)
    const aId = ordenados[0].mandante_id
    const bId = ordenados[0].visitante_id
    let agregadoA = 0; let agregadoB = 0; let jogados = 0
    for (const j of ordenados) {
      if (j.gols_mandante == null || j.gols_visitante == null) continue
      jogados++
      if (j.mandante_id === aId) { agregadoA += j.gols_mandante; agregadoB += j.gols_visitante }
      else { agregadoA += j.gols_visitante; agregadoB += j.gols_mandante }
    }
    const penaltis = ordenados.find((j) => j.vencedor_penaltis_id)
    // Confronto completo empatado sem pênaltis gravados (bug Liga
    // Tinti 2026-12-29): quem decidiu em casa avançou nos pênaltis —
    // exibição consistente com o bracket, nunca vencedor em branco.
    const completo = !!opcoes.pernasEsperadas && jogados >= opcoes.pernasEsperadas
    const vencedorPenaltis = penaltis?.vencedor_penaltis_id ||
      (completo && agregadoA === agregadoB
        ? ordenados[ordenados.length - 1].mandante_id : null)
    const vencedorId = vencedorPenaltis ||
      (jogados && agregadoA !== agregadoB ? (agregadoA > agregadoB ? aId : bId) : null)
    return {
      aId, bId, jogos: ordenados, agregadoA, agregadoB, vencedorId,
      penaltis: !!vencedorPenaltis,
    }
  })
}

/** Inscritos que disputam a fase (pela fase de entrada), sem repetir clube. */
export function inscritosDaSecao(
  secao: SecaoExibicao, inscritos: InscritoExibicao[]
): InscritoExibicao[] {
  if (!secao.fasesEntrada.length) return []
  const vistos = new Set<string>()
  return inscritos.filter((cc) => {
    if (!secao.fasesEntrada.includes(cc.fase_entrada || '')) return false
    if (vistos.has(cc.clube_id)) return false
    vistos.add(cc.clube_id)
    return true
  })
}
