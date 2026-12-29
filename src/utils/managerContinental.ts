// ProLiga Manager — Libertadores e Copa Sul-Americana.
//
// Pontapé inicial do universo: classificados REAIS de 2026, por país e
// fase de entrada (pesquisados na tabela oficial de vagas da CONMEBOL:
// Libertadores 47 clubes — campeões vigentes + BRA 7, ARG 6, demais 4;
// Sul-Americana 44 — ARG/BRA 6, demais 4). Da temporada seguinte em
// diante, cada liga classifica pelos pré-requisitos do país: ordem
// final da liga nacional + campeões continentais e da Copa do Brasil,
// com a fase de entrada de cada vaga igual à do regulamento.
//
// Formato real: Libertadores com 1ª/2ª/3ª fases preliminares ida e
// volta, grupos de 4 (2 avançam, 3º vai pros playoffs da Sul-Americana),
// oitavas/quartas/semi ida e volta e final única. Sul-Americana com
// 1ª fase em jogo único por país, grupos (1º direto às oitavas, 2º aos
// playoffs contra os terceiros da Libertadores), mata-mata ida e volta
// e final única. Perdedores da 3ª fase da Libertadores caem nos grupos
// da Sul-Americana, como no regulamento.

export type FaseEntradaContinental =
  | 'grupos' | 'pre2' | 'pre1' | 'primeira' | 'grupos-transferido' | 'playoff'

export type ClassificadoContinental2026 = {
  pais: string
  clube: string // nome do clube no universo Manager
  competicao: 'Libertadores' | 'Sul-Americana'
  faseEntrada: FaseEntradaContinental
  vaga: string
  criterio: string
}

const L = (
  pais: string, clube: string, faseEntrada: FaseEntradaContinental, vaga: string, criterio: string
): ClassificadoContinental2026 => ({ pais, clube, competicao: 'Libertadores', faseEntrada, vaga, criterio })
const S = (
  pais: string, clube: string, faseEntrada: FaseEntradaContinental, vaga: string, criterio: string
): ClassificadoContinental2026 => ({ pais, clube, competicao: 'Sul-Americana', faseEntrada, vaga, criterio })

/** Classificados reais da Libertadores 2026 (47), por fase de entrada. */
export const LIBERTADORES_2026: ClassificadoContinental2026[] = [
  // Campeões vigentes + Argentina (6 vagas)
  L('Brasil', 'Flamengo', 'grupos', 'Campeão vigente', 'Campeão da Libertadores 2025'),
  L('Argentina', 'Lanús', 'grupos', 'Campeão Sul-Americana', 'Campeão da Sul-Americana 2025'),
  L('Argentina', 'Platense', 'grupos', 'Argentina 1', 'Campeão do Apertura 2025'),
  L('Argentina', 'Estudiantes La Plata', 'grupos', 'Argentina 2', 'Campeão do Clausura 2025'),
  L('Argentina', 'Independiente Rivadavia', 'grupos', 'Argentina 3', 'Campeão da Copa Argentina 2025'),
  L('Argentina', 'Rosario Central', 'grupos', 'Argentina 4', 'Melhor da tabela anual 2025 não classificado'),
  L('Argentina', 'Boca Juniors', 'grupos', 'Argentina 5', '2º melhor da tabela anual 2025 não classificado'),
  L('Argentina', 'Argentinos Juniors', 'pre2', 'Argentina 6', '3º melhor da tabela anual 2025 não classificado'),
  // Brasil (7 vagas)
  L('Brasil', 'Corinthians', 'grupos', 'Brasil 1', 'Campeão da Copa do Brasil 2025'),
  L('Brasil', 'Palmeiras', 'grupos', 'Brasil 2', 'Vice-campeão do Brasileirão 2025'),
  L('Brasil', 'Cruzeiro', 'grupos', 'Brasil 3', '3º do Brasileirão 2025'),
  L('Brasil', 'Mirassol', 'grupos', 'Brasil 4', '4º do Brasileirão 2025'),
  L('Brasil', 'Fluminense', 'grupos', 'Brasil 5', '5º do Brasileirão 2025'),
  L('Brasil', 'Botafogo', 'pre2', 'Brasil 6', '6º do Brasileirão 2025'),
  L('Brasil', 'Bahia', 'pre2', 'Brasil 7', '7º do Brasileirão 2025'),
  // Bolívia
  L('Bolívia', 'Always Ready', 'grupos', 'Bolívia 1', 'Campeão boliviano 2025'),
  L('Bolívia', 'Bolívar', 'grupos', 'Bolívia 2', 'Vice-campeão boliviano 2025'),
  L('Bolívia', 'Nacional Potosí', 'pre2', 'Bolívia 3', 'Campeão da Copa Bolívia 2025'),
  L('Bolívia', 'The Strongest', 'pre1', 'Bolívia 4', 'Melhor não classificado do campeonato 2025'),
  // Chile
  L('Chile', 'Coquimbo Unido', 'grupos', 'Chile 1', 'Campeão chileno 2025'),
  L('Chile', 'Universidad Católica', 'grupos', 'Chile 2', 'Vice-campeão chileno 2025'),
  L('Chile', "O'Higgins", 'pre2', 'Chile 3', '3º do campeonato chileno 2025'),
  L('Chile', 'Huachipato', 'pre2', 'Chile 4', 'Campeão da Copa Chile 2025'),
  // Colômbia
  L('Colômbia', 'Santa Fe', 'grupos', 'Colômbia 1', 'Campeão do Apertura 2025'),
  L('Colômbia', 'Junior', 'grupos', 'Colômbia 2', 'Campeão do Finalización 2025'),
  L('Colômbia', 'Deportes Tolima', 'pre2', 'Colômbia 3', 'Melhor da reclasificación não classificado'),
  L('Colômbia', 'Independiente Medellín', 'pre2', 'Colômbia 4', '2º melhor da reclasificación não classificado'),
  // Equador
  L('Equador', 'Independiente del Valle', 'grupos', 'Equador 1', 'Campeão equatoriano 2025'),
  L('Equador', 'LDU Quito', 'grupos', 'Equador 2', 'Vice-campeão equatoriano 2025'),
  L('Equador', 'Barcelona SC', 'pre2', 'Equador 3', 'Melhor não classificado do campeonato 2025'),
  L('Equador', 'Universidad Católica (Equador)', 'pre1', 'Equador 4', 'Campeão da Copa Equador 2025'),
  // Paraguai
  L('Paraguai', 'Cerro Porteño', 'grupos', 'Paraguai 1', 'Campeão paraguaio com melhor campanha acumulada'),
  L('Paraguai', 'Libertad', 'grupos', 'Paraguai 2', 'Campeão paraguaio com 2ª campanha acumulada'),
  L('Paraguai', 'Guaraní (Paraguai)', 'pre2', 'Paraguai 3', 'Melhor da acumulada não classificado'),
  L('Paraguai', '2 de Mayo', 'pre1', 'Paraguai 4', 'Vice-campeão da Copa Paraguai 2025'),
  // Peru
  L('Peru', 'Universitario', 'grupos', 'Peru 1', 'Campeão peruano 2025'),
  L('Peru', 'Cusco', 'grupos', 'Peru 2', 'Vice-campeão peruano 2025'),
  L('Peru', 'Sporting Cristal', 'pre2', 'Peru 3', '3º do campeonato peruano 2025'),
  L('Peru', 'Alianza Lima', 'pre1', 'Peru 4', '4º do campeonato peruano 2025'),
  // Uruguai
  L('Uruguai', 'Nacional', 'grupos', 'Uruguai 1', 'Campeão uruguaio 2025'),
  L('Uruguai', 'Peñarol', 'grupos', 'Uruguai 2', 'Vice-campeão uruguaio 2025'),
  L('Uruguai', 'Liverpool', 'pre2', 'Uruguai 3', 'Melhor da tabela anual não classificado'),
  L('Uruguai', 'Juventud', 'pre1', 'Uruguai 4', '2º melhor da tabela anual não classificado'),
  // Venezuela
  L('Venezuela', 'Universidad Central (UCV)', 'grupos', 'Venezuela 1', 'Campeão venezuelano 2025'),
  L('Venezuela', 'Deportivo La Guaira', 'grupos', 'Venezuela 2', '1º da tabela acumulada 2025'),
  L('Venezuela', 'Carabobo', 'pre2', 'Venezuela 3', 'Vice-campeão venezuelano 2025'),
  L('Venezuela', 'Deportivo Táchira', 'pre1', 'Venezuela 4', 'Melhor da acumulada não classificado'),
]

/** Classificados reais da Sul-Americana 2026 (44), por fase de entrada. */
export const SUL_AMERICANA_2026: ClassificadoContinental2026[] = [
  // Argentina e Brasil entram direto nos grupos (6 vagas cada)
  S('Argentina', 'River Plate', 'grupos', 'Argentina 1', 'Melhor da tabela anual 2025 fora da Libertadores'),
  S('Argentina', 'Racing Club', 'grupos', 'Argentina 2', '2º melhor da tabela anual 2025 fora da Libertadores'),
  S('Argentina', 'Deportivo Riestra', 'grupos', 'Argentina 3', '3º melhor da tabela anual 2025 fora da Libertadores'),
  S('Argentina', 'San Lorenzo', 'grupos', 'Argentina 4', '4º melhor da tabela anual 2025 fora da Libertadores'),
  S('Argentina', 'Tigre', 'grupos', 'Argentina 5', '5º melhor da tabela anual 2025 fora da Libertadores'),
  S('Argentina', 'Barracas Central', 'grupos', 'Argentina 6', '6º melhor da tabela anual 2025 fora da Libertadores'),
  S('Brasil', 'São Paulo', 'grupos', 'Brasil 1', 'Melhor do Brasileirão 2025 fora da Libertadores'),
  S('Brasil', 'Grêmio', 'grupos', 'Brasil 2', '2º melhor do Brasileirão 2025 fora da Libertadores'),
  S('Brasil', 'Bragantino', 'grupos', 'Brasil 3', '3º melhor do Brasileirão 2025 fora da Libertadores'),
  S('Brasil', 'Atlético-MG', 'grupos', 'Brasil 4', '4º melhor do Brasileirão 2025 fora da Libertadores'),
  S('Brasil', 'Santos', 'grupos', 'Brasil 5', '5º melhor do Brasileirão 2025 fora da Libertadores'),
  S('Brasil', 'Vasco', 'grupos', 'Brasil 6', '6º melhor do Brasileirão 2025 fora da Libertadores'),
  // Demais países: 1ª fase em jogo único contra clube do mesmo país
  S('Bolívia', 'San Antonio Bulo Bulo', 'primeira', 'Bolívia 1', 'Melhor boliviano fora da Libertadores'),
  S('Bolívia', 'Blooming', 'primeira', 'Bolívia 2', '2º melhor boliviano fora da Libertadores'),
  S('Bolívia', 'Independiente Petrolero', 'primeira', 'Bolívia 3', '3º melhor boliviano fora da Libertadores'),
  S('Bolívia', 'Guabirá', 'primeira', 'Bolívia 4', '4º melhor boliviano fora da Libertadores'),
  S('Chile', 'Universidad de Chile', 'primeira', 'Chile 1', 'Melhor chileno fora da Libertadores'),
  S('Chile', 'Audax Italiano', 'primeira', 'Chile 2', '2º melhor chileno fora da Libertadores'),
  S('Chile', 'Palestino', 'primeira', 'Chile 3', '3º melhor chileno fora da Libertadores'),
  S('Chile', 'Cobresal', 'primeira', 'Chile 4', '4º melhor chileno fora da Libertadores'),
  S('Colômbia', 'Atlético Nacional', 'primeira', 'Colômbia 1', 'Campeão da Copa Colômbia 2025'),
  S('Colômbia', 'América de Cali', 'primeira', 'Colômbia 2', '2º melhor da reclasificación fora da Libertadores'),
  S('Colômbia', 'Atlético Bucaramanga', 'primeira', 'Colômbia 3', '3º melhor da reclasificación fora da Libertadores'),
  S('Colômbia', 'Millonarios', 'primeira', 'Colômbia 4', '4º melhor da reclasificación fora da Libertadores'),
  S('Equador', 'Orense SC', 'primeira', 'Equador 1', 'Melhor equatoriano fora da Libertadores'),
  S('Equador', 'Libertad FC', 'primeira', 'Equador 2', '2º melhor equatoriano fora da Libertadores'),
  S('Equador', 'Macará', 'primeira', 'Equador 3', 'Vencedor do hexagonal da Sul-Americana'),
  S('Equador', 'Deportivo Cuenca', 'primeira', 'Equador 4', 'Vice do hexagonal da Sul-Americana'),
  S('Paraguai', 'Sportivo Trinidense', 'primeira', 'Paraguai 1', 'Melhor da acumulada fora da Libertadores'),
  S('Paraguai', 'Nacional (Paraguai)', 'primeira', 'Paraguai 2', '2º melhor da acumulada fora da Libertadores'),
  S('Paraguai', 'Recoleta', 'primeira', 'Paraguai 3', '3º melhor da acumulada fora da Libertadores'),
  S('Paraguai', 'Olimpia', 'primeira', 'Paraguai 4', '4º melhor da acumulada fora da Libertadores'),
  S('Peru', 'Alianza Atlético', 'primeira', 'Peru 1', 'Melhor do acumulado fora da Libertadores'),
  S('Peru', 'Melgar', 'primeira', 'Peru 2', '2º melhor do acumulado fora da Libertadores'),
  S('Peru', 'Deportivo Garcilaso', 'primeira', 'Peru 3', '3º melhor do acumulado fora da Libertadores'),
  S('Peru', 'Cienciano', 'primeira', 'Peru 4', '4º melhor do acumulado fora da Libertadores'),
  S('Uruguai', 'Defensor Sporting', 'primeira', 'Uruguai 1', 'Melhor da tabela anual fora da Libertadores'),
  S('Uruguai', 'Boston River', 'primeira', 'Uruguai 2', '2º melhor da tabela anual fora da Libertadores'),
  S('Uruguai', 'Racing Montevideo', 'primeira', 'Uruguai 3', '3º melhor da tabela anual fora da Libertadores'),
  S('Uruguai', 'Montevideo City Torque', 'primeira', 'Uruguai 4', '4º melhor da tabela anual fora da Libertadores'),
  S('Venezuela', 'Academia Puerto Cabello', 'primeira', 'Venezuela 1', 'Vice-campeão do Clausura 2025'),
  S('Venezuela', 'Monagas', 'primeira', 'Venezuela 2', '2º melhor da acumulada fora da Libertadores'),
  S('Venezuela', 'Caracas', 'primeira', 'Venezuela 3', '3º melhor da acumulada fora da Libertadores'),
  S('Venezuela', 'Metropolitanos', 'primeira', 'Venezuela 4', '4º melhor da acumulada fora da Libertadores'),
]

export const CLASSIFICADOS_CONTINENTAIS_2026 = [...LIBERTADORES_2026, ...SUL_AMERICANA_2026]

export function classificadoContinental2026(
  clube: { nome: string; pais?: string | null }
): ClassificadoContinental2026 | null {
  const pais = clube.pais || 'Brasil'
  return CLASSIFICADOS_CONTINENTAIS_2026.find((c) => c.clube === clube.nome && c.pais === pais) || null
}

export const NOME_FASE_ENTRADA: Record<FaseEntradaContinental, string> = {
  grupos: 'fase de grupos',
  pre2: '2ª fase preliminar',
  pre1: '1ª fase preliminar',
  primeira: '1ª fase',
  'grupos-transferido': 'fase de grupos (vindo da Libertadores)',
  playoff: 'playoffs (3º da Libertadores)',
}

/**
 * Calendário continental no ano do universo: preliminares e 1ª fase da
 * Sul-Americana durante os estaduais (fev–mar, como na vida real),
 * grupos abr–mai, playoffs jul, mata-mata ago–out e finais em novembro.
 * Chave: `${faseCalendario}:${rodada}` -> etapa por competição.
 */
export const CALENDARIO_CONTINENTAL: Record<string, { libertadores?: string; sulAmericana?: string }> = {
  'estadual:4': { libertadores: 'pre1-ida' },
  'estadual:6': { libertadores: 'pre1-volta' },
  'estadual:8': { libertadores: 'pre2-ida' },
  'estadual:10': { libertadores: 'pre2-volta' },
  'estadual:12': { libertadores: 'pre3-ida', sulAmericana: 'primeira' },
  'estadual:14': { libertadores: 'pre3-volta' },
  'nacional:2': { libertadores: 'grupo-1', sulAmericana: 'grupo-1' },
  'nacional:4': { libertadores: 'grupo-2', sulAmericana: 'grupo-2' },
  'nacional:6': { libertadores: 'grupo-3', sulAmericana: 'grupo-3' },
  'nacional:8': { libertadores: 'grupo-4', sulAmericana: 'grupo-4' },
  'nacional:10': { libertadores: 'grupo-5', sulAmericana: 'grupo-5' },
  'nacional:12': { libertadores: 'grupo-6', sulAmericana: 'grupo-6' },
  'nacional:18': { sulAmericana: 'playoff-ida' },
  'nacional:20': { sulAmericana: 'playoff-volta' },
  'nacional:22': { libertadores: 'oitavas-ida', sulAmericana: 'oitavas-ida' },
  'nacional:24': { libertadores: 'oitavas-volta', sulAmericana: 'oitavas-volta' },
  'nacional:26': { libertadores: 'quartas-ida', sulAmericana: 'quartas-ida' },
  'nacional:28': { libertadores: 'quartas-volta', sulAmericana: 'quartas-volta' },
  'nacional:30': { libertadores: 'semi-ida', sulAmericana: 'semi-ida' },
  'nacional:32': { libertadores: 'semi-volta', sulAmericana: 'semi-volta' },
  'nacional:34': { sulAmericana: 'final' },
  'nacional:36': { libertadores: 'final' },
}

export const NOME_ETAPA_CONTINENTAL: Record<string, string> = {
  'pre1-ida': '1ª fase preliminar (ida)', 'pre1-volta': '1ª fase preliminar (volta)',
  'pre2-ida': '2ª fase preliminar (ida)', 'pre2-volta': '2ª fase preliminar (volta)',
  'pre3-ida': '3ª fase preliminar (ida)', 'pre3-volta': '3ª fase preliminar (volta)',
  primeira: '1ª fase',
  'playoff-ida': 'Playoffs (ida)', 'playoff-volta': 'Playoffs (volta)',
  'grupo-1': 'Grupos · rodada 1', 'grupo-2': 'Grupos · rodada 2',
  'grupo-3': 'Grupos · rodada 3', 'grupo-4': 'Grupos · rodada 4',
  'grupo-5': 'Grupos · rodada 5', 'grupo-6': 'Grupos · rodada 6',
  'oitavas-ida': 'Oitavas de final (ida)', 'oitavas-volta': 'Oitavas de final (volta)',
  'quartas-ida': 'Quartas de final (ida)', 'quartas-volta': 'Quartas de final (volta)',
  'semi-ida': 'Semifinal (ida)', 'semi-volta': 'Semifinal (volta)',
  final: 'Final',
}

export type ClubeContinentalInfo = { id: string; nome: string; pais?: string | null; forca: number }
export type EntradaContinental = {
  clube_id: string
  competicao: string
  status: string
  fase_entrada?: string | null
}
export type JogoContinental = {
  competicao: string
  divisao?: string | null
  rodada: number
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  vencedor_penaltis_id?: string | null
}
export type ConfrontoContinental = { mandante_id: string; visitante_id: string; decisivo: boolean }

const porForca = (a: ClubeContinentalInfo, b: ClubeContinentalInfo) =>
  b.forca - a.forca || a.nome.localeCompare(b.nome)

function vivosDaCompeticao(
  competicao: string, clubes: ClubeContinentalInfo[], entradas: EntradaContinental[]
) {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  return entradas
    .filter((e) => e.competicao === competicao && e.status === 'classificado')
    .map((e) => ({ clube: porId.get(e.clube_id)!, fase: (e.fase_entrada || 'grupos') as FaseEntradaContinental }))
    .filter((x) => x.clube)
}

/** Vencedor de um confronto ida/volta (ou jogo único) já disputado. */
export function vencedorDoConfronto(
  jogos: JogoContinental[], competicao: string, etapas: string[], aId: string, bId: string
): string | null {
  const doConfronto = jogos.filter((j) =>
    j.competicao === competicao && etapas.includes(j.divisao || '') &&
    ((j.mandante_id === aId && j.visitante_id === bId) ||
     (j.mandante_id === bId && j.visitante_id === aId)))
  if (!doConfronto.length) return null
  const ultimo = doConfronto[doConfronto.length - 1]
  if (ultimo.vencedor_penaltis_id) return ultimo.vencedor_penaltis_id
  let aggA = 0; let aggB = 0
  for (const j of doConfronto) {
    if (j.gols_mandante == null || j.gols_visitante == null) continue
    if (j.mandante_id === aId) { aggA += j.gols_mandante; aggB += j.gols_visitante }
    else { aggA += j.gols_visitante; aggB += j.gols_mandante }
  }
  if (aggA === aggB) return null
  return aggA > aggB ? aId : bId
}

/** Vencedores de uma etapa eliminatória já disputada, na ordem dos jogos de ida. */
function vencedoresDaEtapa(
  competicao: string, etapaBase: string, jogos: JogoContinental[]
): { vencedor: string; perdedor: string }[] {
  const idas = jogos.filter((j) => j.competicao === competicao && j.divisao === `${etapaBase}-ida`)
  const unicos = jogos.filter((j) => j.competicao === competicao && j.divisao === etapaBase)
  const base = idas.length ? idas : unicos
  const resultado: { vencedor: string; perdedor: string }[] = []
  for (const j of base) {
    const vencedor = vencedorDoConfronto(
      jogos, competicao, [`${etapaBase}-ida`, `${etapaBase}-volta`, etapaBase],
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

/** Pareamento por ranking: 1º x último, 2º x penúltimo... (ida na casa do pior). */
function parearPorRanking(clubes: ClubeContinentalInfo[]): ConfrontoContinental[] {
  const ordenados = [...clubes].sort(porForca)
  const confrontos: ConfrontoContinental[] = []
  for (let i = 0; i < Math.floor(ordenados.length / 2); i++) {
    confrontos.push({
      mandante_id: ordenados[ordenados.length - 1 - i].id,
      visitante_id: ordenados[i].id,
      decisivo: false,
    })
  }
  return confrontos
}

function voltaDe(
  competicao: string, etapaBase: string, jogos: JogoContinental[]
): ConfrontoContinental[] {
  return jogos
    .filter((j) => j.competicao === competicao && j.divisao === `${etapaBase}-ida`)
    .map((j) => ({ mandante_id: j.visitante_id, visitante_id: j.mandante_id, decisivo: true }))
}

/**
 * Sorteio dos grupos: potes por força (ranking), distribuição em
 * serpentina evitando clube do mesmo país no grupo quando possível.
 * Determinístico: o mesmo conjunto de classificados gera os mesmos grupos.
 */
export function sortearGruposContinental(
  participantes: ClubeContinentalInfo[]
): ClubeContinentalInfo[][] {
  const ordenados = [...participantes].sort(porForca)
  const grupos: ClubeContinentalInfo[][] = Array.from({ length: 8 }, () => [])
  ordenados.forEach((clube, i) => {
    const pote = Math.floor(i / 8)
    const ordemGrupos = pote % 2 === 0
      ? [0, 1, 2, 3, 4, 5, 6, 7]
      : [7, 6, 5, 4, 3, 2, 1, 0]
    const pais = clube.pais || 'Brasil'
    const escolhido =
      ordemGrupos.find((g) => grupos[g].length === pote && !grupos[g].some((c) => (c.pais || 'Brasil') === pais)) ??
      ordemGrupos.find((g) => grupos[g].length === pote) ??
      grupos.findIndex((g) => g.length < 4)
    grupos[escolhido].push(clube)
  })
  return grupos
}

/** Participantes da fase de grupos de cada competição. */
export function participantesGrupos(
  competicao: string, clubes: ClubeContinentalInfo[],
  entradas: EntradaContinental[], jogos: JogoContinental[]
): ClubeContinentalInfo[] {
  const vivos = vivosDaCompeticao(competicao, clubes, entradas)
  if (competicao === 'Libertadores') {
    const diretos = vivos.filter((v) => v.fase === 'grupos').map((v) => v.clube)
    const daPre = vencedoresDaEtapa(competicao, 'pre3', jogos).map((r) => r.vencedor)
    const porId = new Map(clubes.map((c) => [c.id, c]))
    return [...diretos, ...daPre.map((id) => porId.get(id)!).filter(Boolean)]
      .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
  }
  // Sul-Americana: diretos (ARG/BRA) + vencedores da 1ª fase +
  // perdedores da 3ª fase da Libertadores transferidos.
  const diretos = vivos.filter((v) => v.fase === 'grupos' || v.fase === 'grupos-transferido')
    .map((v) => v.clube)
  const daPrimeira = vencedoresDaEtapa(competicao, 'primeira', jogos).map((r) => r.vencedor)
  const porId = new Map(clubes.map((c) => [c.id, c]))
  return [...diretos, ...daPrimeira.map((id) => porId.get(id)!).filter(Boolean)]
    .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
}

export type LinhaGrupoContinental = {
  clube_id: string; pontos: number; vitorias: number; saldo: number; gols_pro: number
}

/** Tabela de um grupo continental (desempate CONMEBOL: vitórias, saldo, gols). */
export function tabelaGrupoContinental(
  grupo: ClubeContinentalInfo[], competicao: string, jogos: JogoContinental[]
): LinhaGrupoContinental[] {
  const mapa = new Map(grupo.map((c) => [c.id, {
    clube_id: c.id, pontos: 0, vitorias: 0, saldo: 0, gols_pro: 0,
  }]))
  for (const j of jogos) {
    if (j.competicao !== competicao || !(j.divisao || '').startsWith('grupo-')) continue
    const m = mapa.get(j.mandante_id); const v = mapa.get(j.visitante_id)
    if (!m || !v || j.gols_mandante == null || j.gols_visitante == null) continue
    m.gols_pro += j.gols_mandante; m.saldo += j.gols_mandante - j.gols_visitante
    v.gols_pro += j.gols_visitante; v.saldo += j.gols_visitante - j.gols_mandante
    if (j.gols_mandante > j.gols_visitante) { m.pontos += 3; m.vitorias++ }
    else if (j.gols_mandante < j.gols_visitante) { v.pontos += 3; v.vitorias++ }
    else { m.pontos++; v.pontos++ }
  }
  const forca = new Map(grupo.map((c) => [c.id, c.forca]))
  return [...mapa.values()].sort((a, b) =>
    b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
    b.gols_pro - a.gols_pro || (forca.get(b.clube_id) || 0) - (forca.get(a.clube_id) || 0))
}

/** Classificação final dos 8 grupos: [1º, 2º, 3º, 4º] de cada grupo. */
export function classificacaoGrupos(
  competicao: string, clubes: ClubeContinentalInfo[],
  entradas: EntradaContinental[], jogos: JogoContinental[]
): string[][] {
  const participantes = participantesGrupos(competicao, clubes, entradas, jogos)
  return sortearGruposContinental(participantes)
    .map((grupo) => tabelaGrupoContinental(grupo, competicao, jogos).map((l) => l.clube_id))
}

/**
 * Confrontos de uma etapa continental. `jogos` são os já disputados na
 * temporada (pra derivar vencedores das etapas anteriores).
 */
export function confrontosContinental(
  competicao: 'Libertadores' | 'Sul-Americana', etapa: string,
  clubes: ClubeContinentalInfo[], entradas: EntradaContinental[],
  jogos: JogoContinental[]
): ConfrontoContinental[] {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const vivos = vivosDaCompeticao(competicao, clubes, entradas)
  const jaJogou = jogos.some((j) => j.competicao === competicao && j.divisao === etapa)
  if (jaJogou) return []

  if (etapa.endsWith('-volta') && etapa !== 'final') {
    return voltaDe(competicao, etapa.replace('-volta', ''), jogos)
  }

  if (competicao === 'Libertadores' && etapa === 'pre1-ida') {
    return parearPorRanking(vivos.filter((v) => v.fase === 'pre1').map((v) => v.clube))
  }
  if (competicao === 'Libertadores' && etapa === 'pre2-ida') {
    const entrantes = vivos.filter((v) => v.fase === 'pre2').map((v) => v.clube)
    const daPre1 = vencedoresDaEtapa(competicao, 'pre1', jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    return parearPorRanking([...entrantes, ...daPre1])
  }
  if (competicao === 'Libertadores' && etapa === 'pre3-ida') {
    const vencedores = vencedoresDaEtapa(competicao, 'pre2', jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    return parearPorRanking(vencedores)
  }
  if (competicao === 'Sul-Americana' && etapa === 'primeira') {
    // Jogo único contra clube do mesmo país: 1x4 e 2x3 de cada federação.
    const confrontos: ConfrontoContinental[] = []
    const porPais = new Map<string, ClubeContinentalInfo[]>()
    for (const v of vivos.filter((x) => x.fase === 'primeira')) {
      const pais = v.clube.pais || 'Brasil'
      porPais.set(pais, [...(porPais.get(pais) || []), v.clube])
    }
    for (const doPais of porPais.values()) {
      const ordenados = [...doPais].sort(porForca)
      for (let i = 0; i < Math.floor(ordenados.length / 2); i++) {
        confrontos.push({
          mandante_id: ordenados[i].id,
          visitante_id: ordenados[ordenados.length - 1 - i].id,
          decisivo: true,
        })
      }
    }
    return confrontos
  }
  if (etapa.startsWith('grupo-')) {
    const rodadaGrupo = Number(etapa.replace('grupo-', ''))
    const participantes = participantesGrupos(competicao, clubes, entradas, jogos)
    if (participantes.length < 32) return []
    const grupos = sortearGruposContinental(participantes)
    // Tabela do grupo ida e volta: rodadas 1-3 turno, 4-6 returno invertido.
    const paresTurno: [number, number][][] = [
      [[0, 3], [1, 2]], [[2, 0], [3, 1]], [[0, 1], [2, 3]],
    ]
    const turno = (rodadaGrupo - 1) % 3
    const returno = rodadaGrupo > 3
    const confrontos: ConfrontoContinental[] = []
    for (const grupo of grupos) {
      for (const [a, b] of paresTurno[turno]) {
        if (!grupo[a] || !grupo[b]) continue
        confrontos.push(returno
          ? { mandante_id: grupo[b].id, visitante_id: grupo[a].id, decisivo: false }
          : { mandante_id: grupo[a].id, visitante_id: grupo[b].id, decisivo: false })
      }
    }
    return confrontos
  }
  if (competicao === 'Sul-Americana' && etapa === 'playoff-ida') {
    // Vices dos grupos da Sul-Americana x terceiros da Libertadores.
    const grupos = classificacaoGrupos(competicao, clubes, entradas, jogos)
    const vices = grupos.map((g) => g[1]).filter(Boolean)
    const terceiros = vivos.filter((v) => v.fase === 'playoff').map((v) => v.clube.id)
    return vices.map((vice, i) => ({
      mandante_id: terceiros[terceiros.length - 1 - i] || vice,
      visitante_id: vice,
      decisivo: false,
    })).filter((c) => c.mandante_id !== c.visitante_id)
  }
  if (etapa === 'oitavas-ida') {
    if (competicao === 'Libertadores') {
      const grupos = classificacaoGrupos(competicao, clubes, entradas, jogos)
      // 1º de um grupo x 2º do grupo espelhado (A x H, B x G...).
      return grupos.map((g, i) => ({
        mandante_id: grupos[7 - i][1], visitante_id: g[0], decisivo: false,
      })).filter((c) => c.mandante_id && c.visitante_id)
    }
    const grupos = classificacaoGrupos(competicao, clubes, entradas, jogos)
    const lideres = grupos.map((g) => g[0]).filter(Boolean)
    const dosPlayoffs = vencedoresDaEtapa(competicao, 'playoff', jogos).map((r) => r.vencedor)
    return lideres.map((lider, i) => ({
      mandante_id: dosPlayoffs[dosPlayoffs.length - 1 - i] || lider,
      visitante_id: lider,
      decisivo: false,
    })).filter((c) => c.mandante_id !== c.visitante_id)
  }
  if (etapa === 'quartas-ida' || etapa === 'semi-ida') {
    const anterior = etapa === 'quartas-ida' ? 'oitavas' : 'quartas'
    const vencedores = vencedoresDaEtapa(competicao, anterior, jogos)
      .map((r) => porId.get(r.vencedor)!).filter(Boolean)
    return parearPorRanking(vencedores)
  }
  if (etapa === 'final') {
    const finalistas = vencedoresDaEtapa(competicao, 'semi', jogos).map((r) => r.vencedor)
    if (finalistas.length < 2) return []
    return [{ mandante_id: finalistas[0], visitante_id: finalistas[1], decisivo: true }]
  }
  return []
}

export type DesfechoContinental = {
  eliminados: string[]
  transferidos: { clube_id: string; para: 'Sul-Americana'; faseEntrada: FaseEntradaContinental }[]
  campeao: string | null
}

/**
 * Desfecho de uma etapa decisiva já disputada (inclui os jogos novos):
 * quem cai, quem transfere pra Sul-Americana e quem é campeão.
 */
export function desfechoContinental(
  competicao: 'Libertadores' | 'Sul-Americana', etapa: string,
  clubes: ClubeContinentalInfo[], entradas: EntradaContinental[],
  jogos: JogoContinental[]
): DesfechoContinental {
  const vazio: DesfechoContinental = { eliminados: [], transferidos: [], campeao: null }
  if (etapa === 'grupo-6') {
    const grupos = classificacaoGrupos(competicao, clubes, entradas, jogos)
    if (competicao === 'Libertadores') {
      return {
        eliminados: grupos.flatMap((g) => [g[2], g[3]]).filter(Boolean),
        transferidos: grupos.map((g) => g[2]).filter(Boolean)
          .map((id) => ({ clube_id: id, para: 'Sul-Americana' as const, faseEntrada: 'playoff' as const })),
        campeao: null,
      }
    }
    return { eliminados: grupos.flatMap((g) => [g[2], g[3]]).filter(Boolean), transferidos: [], campeao: null }
  }
  const base = etapa.replace(/-(ida|volta)$/, '')
  const decisiva = etapa.endsWith('-volta') || etapa === 'primeira' || etapa === 'final'
  if (!decisiva) return vazio
  const resultados = vencedoresDaEtapa(competicao, base === 'final' ? 'final' : base, jogos)
  if (etapa === 'final') {
    const jogo = jogos.find((j) => j.competicao === competicao && j.divisao === 'final')
    if (!jogo) return vazio
    const campeao = vencedorDoConfronto(jogos, competicao, ['final'], jogo.mandante_id, jogo.visitante_id)
    return {
      eliminados: campeao ? [campeao === jogo.mandante_id ? jogo.visitante_id : jogo.mandante_id] : [],
      transferidos: [], campeao,
    }
  }
  const eliminados = resultados.map((r) => r.perdedor)
  const transferidos = competicao === 'Libertadores' && base === 'pre3'
    ? eliminados.map((id) => ({
      clube_id: id, para: 'Sul-Americana' as const, faseEntrada: 'grupos-transferido' as const,
    }))
    : []
  return { eliminados, transferidos, campeao: null }
}

/**
 * Classificação continental da temporada seguinte pelos pré-requisitos
 * reais de cada país: campeões da Libertadores/Sul-Americana direto nos
 * grupos; Brasil com campeão da Copa do Brasil + ordem da Série A
 * (vagas 1–5 grupos, 6–7 pré); Argentina 1–5 grupos e 6ª pré; Chile e
 * Colômbia 3ª/4ª vagas na 2ª fase; demais países 3ª na 2ª fase e 4ª na
 * 1ª fase. Sul-Americana: próximos da ordem de cada país (ARG/BRA nos
 * grupos, demais na 1ª fase).
 */
export function classificarContinentalNovaTemporada(opcoes: {
  ordemPorPais: Record<string, string[]> // ids na ordem final da liga (Brasil = Série A)
  campeaoLibertadoresId?: string | null
  campeaoSulAmericanaId?: string | null
  campeaoCopaBrasilId?: string | null
}): { clube_id: string; competicao: 'Libertadores' | 'Sul-Americana'; faseEntrada: FaseEntradaContinental; criterio: string }[] {
  const resultado: ReturnType<typeof classificarContinentalNovaTemporada> = []
  const jaLib = new Set<string>()
  const jaSula = new Set<string>()
  const porPais: Record<string, { lib: number; sula: number }> = {
    Brasil: { lib: 7, sula: 6 }, Argentina: { lib: 6, sula: 6 },
    Bolívia: { lib: 4, sula: 4 }, Chile: { lib: 4, sula: 4 }, Colômbia: { lib: 4, sula: 4 },
    Equador: { lib: 4, sula: 4 }, Paraguai: { lib: 4, sula: 4 }, Peru: { lib: 4, sula: 4 },
    Uruguai: { lib: 4, sula: 4 }, Venezuela: { lib: 4, sula: 4 },
  }
  const faseLib = (pais: string, vaga: number): FaseEntradaContinental => {
    if (pais === 'Brasil' || pais === 'Argentina') return vaga <= 5 ? 'grupos' : 'pre2'
    if (pais === 'Chile' || pais === 'Colômbia') return vaga <= 2 ? 'grupos' : 'pre2'
    return vaga <= 2 ? 'grupos' : vaga === 3 ? 'pre2' : 'pre1'
  }
  for (const [id, rotulo] of [
    [opcoes.campeaoLibertadoresId, 'Campeão da Libertadores'],
    [opcoes.campeaoSulAmericanaId, 'Campeão da Sul-Americana'],
  ] as const) {
    if (id && !jaLib.has(id)) {
      jaLib.add(id)
      resultado.push({ clube_id: id, competicao: 'Libertadores', faseEntrada: 'grupos', criterio: rotulo })
    }
  }
  for (const [pais, cotas] of Object.entries(porPais)) {
    let ordem = [...(opcoes.ordemPorPais[pais] || [])]
    if (pais === 'Brasil' && opcoes.campeaoCopaBrasilId) {
      ordem = [opcoes.campeaoCopaBrasilId, ...ordem.filter((id) => id !== opcoes.campeaoCopaBrasilId)]
    }
    let vaga = 0
    for (const id of ordem) {
      if (vaga >= cotas.lib) break
      if (jaLib.has(id)) continue
      vaga++
      jaLib.add(id)
      resultado.push({
        clube_id: id, competicao: 'Libertadores', faseEntrada: faseLib(pais, vaga),
        criterio: pais === 'Brasil' && id === opcoes.campeaoCopaBrasilId
          ? 'Campeão da Copa do Brasil'
          : `${pais} ${vaga}: campanha na liga nacional`,
      })
    }
    let vagaSula = 0
    for (const id of ordem) {
      if (vagaSula >= cotas.sula) break
      if (jaLib.has(id) || jaSula.has(id)) continue
      vagaSula++
      jaSula.add(id)
      resultado.push({
        clube_id: id, competicao: 'Sul-Americana',
        faseEntrada: pais === 'Brasil' || pais === 'Argentina' ? 'grupos' : 'primeira',
        criterio: `${pais} ${vagaSula} (Sul-Americana): campanha na liga nacional`,
      })
    }
  }
  return resultado
}

export function regulamentoContinental(competicao: 'Libertadores' | 'Sul-Americana'): string {
  return competicao === 'Libertadores'
    ? 'Libertadores: 47 clubes. 1ª, 2ª e 3ª fases preliminares ida e volta (perdedores da 3ª caem nos grupos da Sul-Americana); 8 grupos de 4 — 2 avançam às oitavas e o 3º vai pros playoffs da Sul-Americana; oitavas, quartas e semi ida e volta, final única. Campeão garante vaga nos grupos da edição seguinte.'
    : 'Sul-Americana: 44 clubes. Argentina e Brasil direto nos grupos; demais países na 1ª fase em jogo único contra clube do mesmo país, mais os 4 perdedores da 3ª fase da Libertadores. 8 grupos de 4 — líder direto às oitavas, vice aos playoffs contra os terceiros da Libertadores; mata-mata ida e volta e final única. Campeão garante vaga nos grupos da Libertadores seguinte.'
}
