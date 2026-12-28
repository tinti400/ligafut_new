// ProLiga Manager — calendário real do futebol brasileiro.
// A temporada começa pelos estaduais (jan–mar), depois Brasileiro,
// Copa do Brasil e continentais correm juntos (abr–dez), como na vida
// real. Clube sem divisão nacional joga só o regional e busca a Série D
// pelo critério federativo: campanha no estadual.

export type ClubeCalendario = {
  id: string
  nome: string
  divisao: string
  forca: number
  uf?: string | null
}

/** UF real de cada clube do universo Brasil. */
export const UF_CLUBE: Record<string, string> = {
  Flamengo: 'RJ', Palmeiras: 'SP', 'São Paulo': 'SP', Corinthians: 'SP',
  'Atlético-MG': 'MG', Grêmio: 'RS', Internacional: 'RS', Fluminense: 'RJ',
  Botafogo: 'RJ', Santos: 'SP', Bahia: 'BA', Fortaleza: 'CE', Vasco: 'RJ',
  Cruzeiro: 'MG', Bragantino: 'SP', Vitória: 'BA', Juventude: 'RS',
  Ceará: 'CE', Sport: 'PE', Mirassol: 'SP',
  'América-MG': 'MG', 'Athletico-PR': 'PR', 'Atlético-GO': 'GO', Avaí: 'SC',
  'Botafogo-SP': 'SP', Chapecoense: 'SC', Coritiba: 'PR', CRB: 'AL',
  Criciúma: 'SC', Cuiabá: 'MT', Ferroviária: 'SP', Goiás: 'GO',
  'Grêmio Novorizontino': 'SP', 'Operário-PR': 'PR', Paysandu: 'PA',
  Remo: 'PA', 'Vila Nova': 'GO', 'Volta Redonda': 'RJ',
  'Athletic Club': 'MG', Amazonas: 'AM',
  ABC: 'RN', Anápolis: 'GO', 'Botafogo-PB': 'PB', Brusque: 'SC',
  Caxias: 'RS', Confiança: 'SE', CSA: 'AL', Figueirense: 'SC',
  Floresta: 'CE', Guarani: 'SP', Itabaiana: 'SE', Ituano: 'SP',
  Londrina: 'PR', Maringá: 'PR', Náutico: 'PE', 'Ponte Preta': 'SP',
  Retrô: 'PE', 'São Bernardo': 'SP', Tombense: 'MG', Ypiranga: 'RS',
  'Água Santa': 'SP', Aparecidense: 'GO', ASA: 'AL', 'Barra-SC': 'SC',
  'Brasil de Pelotas': 'RS', 'Capital-DF': 'DF', Ceilândia: 'DF',
  Central: 'PE', Goianésia: 'GO', 'Hercílio Luz': 'SC', Imperatriz: 'MA',
  Joinville: 'SC', Lagarto: 'SE', Luverdense: 'MT', Manauara: 'AM',
  Maranhão: 'MA', Mixto: 'MT', 'Monte Azul': 'SP', Parnahyba: 'PI',
  'Sampaio Corrêa': 'MA',
  Bangu: 'RJ', Boavista: 'RJ', Campinense: 'PB', Cianorte: 'PR',
  Ferroviário: 'CE', Gama: 'DF', 'Inter de Limeira': 'SP',
  'Juventus-SP': 'SP', Madureira: 'RJ', 'Moto Club': 'MA',
  'Nacional-AM': 'AM', 'Pouso Alegre': 'MG', Portuguesa: 'SP',
  'Rio Branco-AC': 'AC', 'Santa Cruz': 'PE', 'São José-RS': 'RS',
  Sergipe: 'SE', Treze: 'PB', Uberlândia: 'MG', 'XV de Piracicaba': 'SP',
}

export const ESTADUAL_POR_UF: Record<string, string> = {
  SP: 'Paulistão', RJ: 'Carioca', MG: 'Mineiro', RS: 'Gaúcho',
  PR: 'Paranaense', SC: 'Catarinense', BA: 'Baiano', CE: 'Cearense',
  PE: 'Pernambucano', GO: 'Goiano', PA: 'Paraense', AM: 'Amazonense',
  AL: 'Alagoano', PB: 'Paraibano', RN: 'Potiguar', SE: 'Sergipano',
  MA: 'Maranhense', PI: 'Piauiense', MT: 'Mato-grossense',
  DF: 'Candango', AC: 'Acreano',
}

export function ufDoClube(clube: ClubeCalendario): string {
  return clube.uf || UF_CLUBE[clube.nome] || ''
}

export function estadualDoClube(clube: ClubeCalendario): string {
  return ESTADUAL_POR_UF[ufDoClube(clube)] || 'Estadual'
}

/** Fases do ano, na ordem da vida real. */
export const FASES_CALENDARIO = [
  { id: 'estadual', nome: 'Estaduais', periodo: 'janeiro a março', rodadas: 7 },
  { id: 'nacional', nome: 'Brasileiro, Copa do Brasil e continentais', periodo: 'abril a dezembro', rodadas: 38 },
] as const

export type EntradaCalendario = {
  competicao: string
  tipo: 'estadual' | 'liga' | 'copa' | 'continental'
  periodo: string
  criterio: string
  status: 'classificado' | 'a_definir' | 'fora'
}

const NOME_SERIE: Record<string, string> = {
  A: 'Brasileirão Série A', B: 'Brasileirão Série B',
  C: 'Brasileirão Série C', D: 'Brasileirão Série D',
}

/**
 * Classificados continentais pelo critério real: posição no Brasileirão
 * da temporada anterior. Sem temporada anterior no universo, usa a
 * força dos clubes da Série A como retrato da campanha passada:
 * 8 primeiros Libertadores, 6 seguintes Sul-Americana.
 */
export function classificadosContinentais(clubes: ClubeCalendario[]) {
  const serieA = clubes.filter((c) => c.divisao === 'A')
    .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
  return {
    libertadores: serieA.slice(0, 8).map((c) => c.id),
    sulAmericana: serieA.slice(8, 14).map((c) => c.id),
  }
}

/**
 * Calendário do clube na temporada, na ordem real do ano.
 * Ex.: Palmeiras → Paulistão, Libertadores, Copa do Brasil, Brasileirão A.
 * Clube sem divisão → só o estadual, com a vaga na Série D a definir
 * pela campanha no regional (critério federativo).
 */
export function calendarioDoClube(
  clube: ClubeCalendario,
  clubes: ClubeCalendario[]
): EntradaCalendario[] {
  const { libertadores, sulAmericana } = classificadosContinentais(clubes)
  const entradas: EntradaCalendario[] = [{
    competicao: estadualDoClube(clube),
    tipo: 'estadual',
    periodo: 'janeiro a março',
    criterio: `Clube de ${ufDoClube(clube)} disputa o estadual do seu estado`,
    status: 'classificado',
  }]
  if (libertadores.includes(clube.id)) {
    entradas.push({
      competicao: 'Libertadores', tipo: 'continental',
      periodo: 'abril a novembro',
      criterio: 'Vaga pela posição no Brasileirão da temporada anterior',
      status: 'classificado',
    })
  } else if (sulAmericana.includes(clube.id)) {
    entradas.push({
      competicao: 'Sul-Americana', tipo: 'continental',
      periodo: 'abril a novembro',
      criterio: 'Vaga pela posição no Brasileirão da temporada anterior',
      status: 'classificado',
    })
  }
  if (clube.divisao === 'A' || clube.divisao === 'B') {
    entradas.push({
      competicao: 'Copa do Brasil', tipo: 'copa',
      periodo: 'fevereiro a novembro',
      criterio: `Clube da Série ${clube.divisao} entra direto na Copa do Brasil`,
      status: 'classificado',
    })
  } else {
    entradas.push({
      competicao: 'Copa do Brasil', tipo: 'copa',
      periodo: 'fevereiro a novembro',
      criterio: 'Vaga pelo estadual: campeão e melhores campanhas do estado',
      status: 'a_definir',
    })
  }
  if (clube.divisao !== 'SEM') {
    entradas.push({
      competicao: NOME_SERIE[clube.divisao], tipo: 'liga',
      periodo: 'abril a dezembro',
      criterio: clube.divisao === 'D'
        ? 'Vaga federativa conquistada no estadual da temporada anterior'
        : 'Divisão nacional conquistada em campo na temporada anterior',
      status: 'classificado',
    })
  } else {
    entradas.push({
      competicao: 'Brasileirão Série D', tipo: 'liga',
      periodo: 'abril a setembro (próxima temporada)',
      criterio: 'Sem divisão nacional: só joga o regional. Acesso à Série D pela campanha no estadual (critério federativo)',
      status: 'a_definir',
    })
  }
  return entradas
}

export type LinhaEstadual = {
  clube_id: string
  pontos: number
  vitorias: number
  saldo: number
  gols_pro: number
}

/**
 * Acesso à Série D pelo critério real: clubes sem divisão nacional
 * sobem pela campanha no estadual. As 4 vagas vão pros melhores
 * campanhas entre os SEM, respeitando 1 vaga por estado antes de
 * abrir pra segunda vaga do mesmo estado (distribuição federativa).
 */
export function vagasSerieD(
  clubes: ClubeCalendario[],
  tabelaEstadual: LinhaEstadual[],
  vagas = 4
): string[] {
  const semDivisao = new Map(
    clubes.filter((c) => c.divisao === 'SEM').map((c) => [c.id, c])
  )
  const ordenados = tabelaEstadual
    .filter((l) => semDivisao.has(l.clube_id))
    .sort((a, b) =>
      b.pontos - a.pontos || b.vitorias - a.vitorias ||
      b.saldo - a.saldo || b.gols_pro - a.gols_pro
    )
  const escolhidos: string[] = []
  const estadosUsados = new Set<string>()
  for (const l of ordenados) {
    if (escolhidos.length >= vagas) break
    const uf = ufDoClube(semDivisao.get(l.clube_id)!)
    if (estadosUsados.has(uf)) continue
    estadosUsados.add(uf)
    escolhidos.push(l.clube_id)
  }
  for (const l of ordenados) {
    if (escolhidos.length >= vagas) break
    if (!escolhidos.includes(l.clube_id)) escolhidos.push(l.clube_id)
  }
  return escolhidos
}

/** Próxima fase depois de simular uma rodada do calendário. */
export function avancarCalendario(
  faseAtual: string,
  rodadaFase: number
): { fase: string; rodadaFase: number; faseConcluida: string | null } {
  const fase = FASES_CALENDARIO.find((f) => f.id === faseAtual) || FASES_CALENDARIO[0]
  const proxima = rodadaFase + 1
  if (proxima <= fase.rodadas) {
    return { fase: fase.id, rodadaFase: proxima, faseConcluida: null }
  }
  const idx = FASES_CALENDARIO.findIndex((f) => f.id === fase.id)
  const seguinte = FASES_CALENDARIO[idx + 1]
  if (!seguinte) return { fase: fase.id, rodadaFase: fase.rodadas, faseConcluida: fase.id }
  return { fase: seguinte.id, rodadaFase: 1, faseConcluida: fase.id }
}
