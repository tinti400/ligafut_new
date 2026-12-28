// ProLiga Manager — universo sul-americano.
// Ligas reais dos 9 países da CONMEBOL além do Brasil, cada uma com seu
// formato, e as cotas reais de vagas na Libertadores e na Sul-Americana:
// Libertadores 45 por cota nacional (BRA 7, ARG 6, demais 4; +2 campeões vigentes = 47) e Sul-Americana 44
// (ARG/BRA 6, demais 4), sem contar os campeões vigentes.

export type LigaSulAmerica = {
  pais: string
  competicao: string
  formato: string
  criterioContinental: string
  rodadasLiga: number
  rodadasPlayoff: number
  vagasLibertadores: number
  vagasSulAmericana: number
  rebaixados: number
}

export const LIGAS_SUL_AMERICA: LigaSulAmerica[] = [
  {
    pais: 'Argentina', competicao: 'Liga Profesional (Argentina)',
    formato: 'Apertura e Clausura em zonas com playoffs (oitavas, quartas, semi e final); tabela anual define vagas continentais e rebaixamento por promedios e tabela anual.',
    criterioContinental: 'Campeões do Apertura/Clausura e Copa Argentina + melhores da tabela anual: 6 vagas na Libertadores e 6 na Sul-Americana.',
    rodadasLiga: 29, rodadasPlayoff: 3, vagasLibertadores: 6, vagasSulAmericana: 6, rebaixados: 2,
  },
  {
    pais: 'Uruguai', competicao: 'Primera División (Uruguai)',
    formato: 'Apertura, Intermedio e Clausura; os campeões dos torneios curtos e o melhor da tabela anual disputam a definição do Campeonato Uruguayo.',
    criterioContinental: 'Tabela anual e campeões dos torneios curtos: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 30, rodadasPlayoff: 3, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 3,
  },
  {
    pais: 'Paraguai', competicao: 'Primera División (Paraguai)',
    formato: 'Apertura e Clausura em pontos corridos (ida e volta em cada torneio); tabela acumulada define vagas continentais e rebaixamento por promedio.',
    criterioContinental: 'Campeões do Apertura/Clausura + tabela acumulada: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 38, rodadasPlayoff: 0, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Chile', competicao: 'Primera División (Chile)',
    formato: 'Pontos corridos em ida e volta (30 rodadas); campeão é o líder da tabela, 2 últimos rebaixados.',
    criterioContinental: 'Posição na tabela e Copa Chile: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 30, rodadasPlayoff: 0, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Colômbia', competicao: 'Primera A (Colômbia)',
    formato: 'Apertura e Clausura: fase de todos contra todos, quadrangulares semifinais e final ida e volta; tabela de reclasificación define vagas continentais.',
    criterioContinental: 'Campeões dos dois semestres e Copa Colômbia + reclasificación: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 35, rodadasPlayoff: 3, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Peru', competicao: 'Liga 1 (Peru)',
    formato: 'Apertura e Clausura em pontos corridos; campeões dos torneios e melhores do acumulado disputam os playoffs pelo título.',
    criterioContinental: 'Tabela acumulada e campeões dos torneios curtos: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 34, rodadasPlayoff: 3, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Equador', competicao: 'LigaPro (Equador)',
    formato: 'Fase inicial de todos contra todos e hexagonais (título, Sul-Americana e rebaixamento); campeão sai do hexagonal principal.',
    criterioContinental: 'Hexagonal do título e Copa Equador: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 30, rodadasPlayoff: 0, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Bolívia', competicao: 'División Profesional (Bolívia)',
    formato: 'Pontos corridos em ida e volta (30 rodadas) com torneio seriado paralelo; tabela acumulada define vagas e rebaixamento.',
    criterioContinental: 'Posição na tabela acumulada: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 30, rodadasPlayoff: 0, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 2,
  },
  {
    pais: 'Venezuela', competicao: 'Liga FUTVE (Venezuela)',
    formato: 'Apertura e Clausura com fase regular e hexagonal final em cada torneio; final absoluta entre os campeões.',
    criterioContinental: 'Tabela acumulada e campeões dos torneios curtos: 4 vagas na Libertadores e 4 na Sul-Americana.',
    rodadasLiga: 26, rodadasPlayoff: 3, vagasLibertadores: 4, vagasSulAmericana: 4, rebaixados: 1,
  },
]

export const PAISES_SUL_AMERICA = LIGAS_SUL_AMERICA.map((l) => l.pais)

export function ligaDoPais(pais?: string | null): LigaSulAmerica | null {
  return LIGAS_SUL_AMERICA.find((l) => l.pais === pais) || null
}

export function ehClubeSulAmericano(clube: { pais?: string | null }): boolean {
  return !!clube.pais && clube.pais !== 'Brasil' && !!ligaDoPais(clube.pais)
}

/** Rodadas continentais no calendário nacional: fases eliminatórias até a final. */
export const RODADAS_CONTINENTAL = [4, 8, 12, 16, 20, 24]

export type ClubeContinental = {
  id: string
  nome: string
  pais?: string | null
  divisao: string
  forca: number
}

/**
 * Classificados continentais do universo inteiro pelas cotas reais da
 * CONMEBOL. `ordemPorPais` traz a ordem final da liga de cada país
 * (tabela da temporada anterior); sem ela, a força é o retrato da
 * campanha passada. Brasil entra pelo critério do Brasileirão/Copa
 * (ids já resolvidos em `brasilLibertadores`/`brasilSulAmericana`).
 */
export function classificadosContinentaisSulAmerica(
  clubes: ClubeContinental[],
  opcoes: {
    ordemPorPais?: Record<string, string[]>
    brasilLibertadores?: string[]
    brasilSulAmericana?: string[]
  } = {}
) {
  const libertadores: string[] = []
  const sulAmericana: string[] = []
  const empurrar = (lista: string[], id?: string | null) => {
    if (id && !libertadores.includes(id) && !sulAmericana.includes(id)) lista.push(id)
  }
  ;(opcoes.brasilLibertadores || []).slice(0, 7).forEach((id) => empurrar(libertadores, id))
  ;(opcoes.brasilSulAmericana || []).slice(0, 6).forEach((id) => empurrar(sulAmericana, id))
  for (const liga of LIGAS_SUL_AMERICA) {
    const doPais = clubes.filter((c) => c.pais === liga.pais)
    const porId = new Map(doPais.map((c) => [c.id, c]))
    const ordem = (opcoes.ordemPorPais?.[liga.pais]?.length
      ? opcoes.ordemPorPais[liga.pais].map((id) => porId.get(id)).filter(Boolean) as ClubeContinental[]
      : [...doPais].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome)))
    ordem.slice(0, liga.vagasLibertadores).forEach((c) => empurrar(libertadores, c.id))
    ordem.slice(liga.vagasLibertadores, liga.vagasLibertadores + liga.vagasSulAmericana)
      .forEach((c) => empurrar(sulAmericana, c.id))
  }
  return { libertadores, sulAmericana }
}

/** Zona da tabela de uma liga sul-americana: continental ou rebaixamento. */
export function zonaLigaSulAmerica(liga: LigaSulAmerica, posicao: number, total: number): string | null {
  if (posicao <= liga.vagasLibertadores) return 'libertadores'
  if (posicao <= liga.vagasLibertadores + liga.vagasSulAmericana) return 'sulamericana'
  if (posicao > total - liga.rebaixados) return 'rebaixamento'
  return null
}
