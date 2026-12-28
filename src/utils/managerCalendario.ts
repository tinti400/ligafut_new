import { ligaDoPais } from './managerSulAmerica'
import { classificadoContinental2026, NOME_FASE_ENTRADA } from './managerContinental'
import {
  ehClubeMundo, ligaMundoDoClube, classificadoMundoInicial,
  COMPETICAO_POR_VAGA, regulamentoMundo,
} from './managerMundo'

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
  divisao_regional?: number | null
  pais?: string | null
  liga_pais?: string | null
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
  // Clubes reais das divisões regionais maiores (2026).
  'ABECAT': 'GO',
  'Aimoré': 'RS',
  'Altamira': 'PA',
  'Amazônia Independente': 'PA',
  'America-RJ': 'RJ',
  'Americano': 'RJ',
  'América de Morrinhos': 'GO',
  'Anapolina': 'GO',
  'Andraus': 'PR',
  'Apafut': 'RS',
  'Araruama': 'RJ',
  'Araucária': 'PR',
  'Araxá': 'MG',
  'Artsul': 'RJ',
  'Atlético Cearense': 'CE',
  'Atlético Itumbiara': 'GO',
  'Atlético Paraense': 'PA',
  'Atlético Tubarão': 'SC',
  'Atlético de Alagoinhas': 'BA',
  'Audax Rio': 'RJ',
  'Avenida': 'RS',
  'Aymorés': 'MG',
  'Azuriz': 'PR',
  'Bagé': 'RS',
  'Bahia de Feira': 'BA',
  'Bandeirante': 'SP',
  'Barbalha': 'CE',
  'Barcelona de Ilhéus': 'BA',
  'Barreiras': 'BA',
  'Batel': 'PR',
  'Belenense': 'PA',
  'Betim': 'MG',
  'Betim B': 'MG',
  'Blumenau': 'SC',
  'Boa Esporte': 'MG',
  'Bom Jesus': 'GO',
  'Bonsucesso': 'RJ',
  'Bragantino-PA': 'PA',
  'Brasil de Farroupilha': 'RS',
  'CRAC': 'GO',
  'Cabofriense': 'RJ',
  'Caeté': 'PA',
  'Caldense': 'MG',
  'Calouros do Ar': 'CE',
  'Camaçari': 'BA',
  'Camboriú': 'SC',
  'Cambé': 'PR',
  'Cametá': 'PA',
  'Campo Grande': 'RJ',
  'Canaã': 'PA',
  'Capitão Poço': 'PA',
  'Capivariano': 'SP',
  'Carajás': 'PA',
  'Carapebus': 'RJ',
  'Caravaggio': 'SC',
  'Cariri': 'CE',
  'Carlos Renaux': 'SC',
  'Castanhal': 'PA',
  'Catanduva': 'SP',
  'Caucaia': 'CE',
  'Caçador': 'SC',
  'Centro Oeste': 'GO',
  'City London': 'PR',
  'Coimbra': 'MG',
  'Concórdia': 'SC',
  'Crateús': 'CE',
  'Crato': 'CE',
  'Cruz Alta': 'RS',
  'Decisão': 'PE',
  'Democrata-GV': 'MG',
  'Democrata-SL': 'MG',
  'Desportivo Brasil': 'SP',
  'Duque de Caxias': 'RJ',
  'EC São Bernardo': 'SP',
  'ESMAC': 'PA',
  'Esporte Limoeiro': 'CE',
  'Esportivo': 'RS',
  'FC 1992': 'RS',
  'FC Acopiara': 'CE',
  'FC Cascavel': 'PR',
  'Feira': 'BA',
  'Fluminense de Feira': 'BA',
  'Fluminense de Joinville': 'SC',
  'Foz do Iguaçu': 'PR',
  'Francana': 'SP',
  'Funorte': 'MG',
  'Futebol Com Vida': 'RS',
  'GA Farroupilha': 'RS',
  'Galo Maringá': 'PR',
  'Galícia': 'BA',
  'Gavião Kyikatejê': 'PA',
  'Gaúcho': 'RS',
  'Glória': 'RS',
  'Goiatuba': 'GO',
  'Goiânia': 'GO',
  'Goytacaz': 'RJ',
  'Gramadense': 'RS',
  'Grapiúna': 'BA',
  'Grêmio Anápolis': 'GO',
  'Grêmio Prudente': 'SP',
  'Guarani de Juazeiro': 'CE',
  'Guarani de Palhoça': 'SC',
  'Guarani de Venâncio Aires': 'RS',
  'Guarani-MG': 'MG',
  'Guarany de Bagé': 'RS',
  'Guarany de Sobral': 'CE',
  'Hope Internacional': 'PR',
  'Horizonte': 'CE',
  'Icasa': 'CE',
  'Iguatu': 'CE',
  'Iguaçu': 'PR',
  'Independente': 'PA',
  'Inhumas': 'GO',
  'Inter de Lages': 'SC',
  'Inter de Minas': 'MG',
  'Inter de Santa Maria': 'RS',
  'Ipatinga': 'MG',
  'Iraty': 'PR',
  'Itabirito': 'MG',
  'Itapipoca': 'CE',
  'Itapirense': 'SP',
  'Itumbiara': 'GO',
  'Itupiranga': 'PA',
  'Izabelense': 'PA',
  'Jacobina': 'BA',
  'Jacuipense': 'BA',
  'Jaguar': 'PE',
  'Jaraguá': 'SC',
  'Jataiense': 'GO',
  'Jequié': 'BA',
  'Juazeirense': 'BA',
  'Juventus de Jaraguá': 'SC',
  'Lajeadense': 'RS',
  'Laranja Mecânica': 'PR',
  'Leônico': 'BA',
  'Linense': 'SP',
  'Macaé': 'RJ',
  'Maguary': 'PE',
  'Mamoré': 'MG',
  'Manchester Catarinense': 'SC',
  'Maracanã': 'CE',
  'Marajó': 'PA',
  'Maranguape': 'CE',
  'Marcílio Dias': 'SC',
  'Maricá': 'RJ',
  'Marília': 'SP',
  'Metropolitano': 'SC',
  'Mineiros': 'GO',
  'Monsoon': 'RS',
  'Morrinhos': 'GO',
  'Nacional de Muriaé': 'MG',
  'Nacional-PR': 'PR',
  'Nação Esportes': 'SC',
  'Niteroiense': 'RJ',
  'Noroeste': 'SP',
  'North': 'MG',
  'Nova Cidade': 'RJ',
  'Nova Iguaçu': 'RJ',
  'Nova Lavras': 'MG',
  'Novo Esporte': 'MG',
  'Novo Hamburgo': 'RS',
  'Novo Horizonte': 'GO',
  'Novo Horizonte-RS': 'RS',
  'Oeste Brasil': 'PR',
  'Olaria': 'RJ',
  'Osasco Sporting': 'SP',
  'PSTC': 'PR',
  'Pacatuba': 'CE',
  'Palmácia': 'CE',
  'Panambi': 'RS',
  'Paracatu': 'MG',
  'Paraense': 'PA',
  'Paragominas': 'PA',
  'Paranavaí': 'PR',
  'Paraná Clube': 'PR',
  'Parauapebas': 'PA',
  'Passo Fundo': 'RS',
  'Patriotas': 'PR',
  'Patrocinense': 'MG',
  'Paulista': 'SP',
  'Pedreira': 'PA',
  'Pelotas': 'RS',
  'Petrópolis': 'RJ',
  'Pinheirense': 'PA',
  'Porto': 'BA',
  'Porto-SC': 'SC',
  'Portuguesa Londrinense': 'PR',
  'Portuguesa Santista': 'SP',
  'Portuguesa-RJ': 'RJ',
  'Primavera': 'SP',
  'Prudentópolis': 'PR',
  'Pérolas Negras': 'RJ',
  'Quixadá': 'CE',
  'Real Clube': 'GO',
  'Real Tramandaí': 'RS',
  'Redenção': 'BA',
  'Resende': 'RJ',
  'Rio Branco': 'SP',
  'Rio Branco-PR': 'PR',
  'Rio Claro': 'SP',
  'Rio Grande': 'RS',
  'Rio Preto': 'SP',
  'Rio Verde': 'GO',
  'Riograndense': 'RS',
  'Rioverdense': 'GO',
  'Royal': 'GO',
  'SSA FC': 'BA',
  'Samas': 'PR',
  'Sampaio Corrêa-RJ': 'RJ',
  'Santa Catarina': 'SC',
  'Santa Cruz-RS': 'RS',
  'Santa Rosa': 'PA',
  'Santarritense': 'MG',
  'Santo André': 'SP',
  'Santos-PA': 'PA',
  'Serrano': 'RJ',
  'Sertãozinho': 'SP',
  'Siderúrgica': 'MG',
  'Sport Belém': 'PA',
  'Sport Club Campo Mourão': 'PR',
  'São Bento': 'SP',
  'São Cristóvão': 'RJ',
  'São Francisco': 'PA',
  'São Gonçalo EC': 'RJ',
  'São Joseense': 'PR',
  'São José-SP': 'SP',
  'São João del Rei EC': 'MG',
  'São Luiz': 'RS',
  'São Luís': 'GO',
  'São Paulo-RG': 'RS',
  'São Raimundo-PA': 'PA',
  'Taubaté': 'SP',
  'Tesla': 'PA',
  'Tianguá': 'CE',
  'Tirol': 'CE',
  'Toledo': 'PR',
  'Trindade': 'GO',
  'Tuna Luso': 'PA',
  'Tupy de Jussara': 'GO',
  'URT': 'MG',
  'Uberaba': 'MG',
  'União Barbarense': 'SP',
  'União Francisco Beltrão': 'PR',
  'União Frederiquense': 'RS',
  'União Paraense': 'PA',
  'União Suzano': 'SP',
  'União São João': 'SP',
  'Urumajó': 'PA',
  'Valeriodoce': 'MG',
  'Velo Clube': 'SP',
  'Venda Nova': 'MG',
  'Veranópolis': 'RS',
  'Vila Real': 'CE',
  'Vila Rica': 'PA',
  'Villa Nova': 'MG',
  'Vitória da Conquista': 'BA',
  'Vitória das Tabocas': 'PE',
  'Votuporanguense': 'SP',
  'Vênus': 'PA',
  'XV de Jaú': 'SP',
  'Águia de Marabá': 'PA',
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


/** Regionais maiores: 3 divisões de acesso. Pequenos: 2 onde há clubes. */
export const UF_REGIONAL_MAIOR = new Set(['SP','RJ','MG','RS','PR','SC','BA','CE','PE','GO','PA'])
export const DIVISOES_REGIONAIS: Record<string,string[]> = {
  SP:['Paulistão A1','Paulistão A2','Paulistão A3'],
  RJ:['Carioca Série A','Carioca Série A2','Carioca Série B1'],
  MG:['Mineiro Módulo I','Mineiro Módulo II','Mineiro Módulo III'],
  RS:['Gauchão Série A','Gauchão Série A2','Gauchão Série B'],
  PR:['Paranaense 1ª Divisão','Paranaense 2ª Divisão','Paranaense 3ª Divisão'],
  SC:['Catarinense Série A','Catarinense Série B','Catarinense Série C'],
  BA:['Baiano Série A','Baiano Série B','Baiano Série C'],
  CE:['Cearense Série A','Cearense Série B','Cearense Série C'],
  PE:['Pernambucano A1','Pernambucano A2','Pernambucano A3'],
  GO:['Goiano 1ª Divisão','Goiano Divisão de Acesso','Goiano 3ª Divisão'],
  PA:['Paraense Série A','Paraense Série B (A2)','Paraense Série C (A3)'],
}
export function qtdDivisoesRegionais(uf:string,totalClubes:number){
  if(totalClubes<4) return 1
  // 2026: Baiano só teve Série A e B; Pernambucano só a A1 (A2/A3 extintas).
  if(uf==='BA') return 2
  if(uf==='PE') return 1
  return UF_REGIONAL_MAIOR.has(uf)?3:2
}
export function nomesDivisoesRegionais(uf:string,totalClubes:number){
  const q=qtdDivisoesRegionais(uf,totalClubes)
  const base=DIVISOES_REGIONAIS[uf]||[`${ESTADUAL_POR_UF[uf]||'Estadual'} Série A`,`${ESTADUAL_POR_UF[uf]||'Estadual'} Série B`,`${ESTADUAL_POR_UF[uf]||'Estadual'} Série C`]
  return base.slice(0,q)
}
/** Divisão regional persistida; sem ela, distribui por força no estado. */
export function divisaoRegionalDoClube(clube:ClubeCalendario,clubes:ClubeCalendario[]){
  const uf=ufDoClube(clube); const doEstado=clubes.filter(c=>ufDoClube(c)===uf)
  const q=qtdDivisoesRegionais(uf,doEstado.length)
  if(clube.divisao_regional && clube.divisao_regional>=1) return Math.min(clube.divisao_regional,q)
  const ordenados=[...doEstado].sort((a,b)=>b.forca-a.forca||a.nome.localeCompare(b.nome))
  const pos=ordenados.findIndex(c=>c.id===clube.id)
  return Math.min(q, Math.floor(Math.max(0,pos)*q/Math.max(1,ordenados.length))+1)
}
export function competicaoRegionalDoClube(clube:ClubeCalendario,clubes:ClubeCalendario[]){
  const uf=ufDoClube(clube); const total=clubes.filter(c=>ufDoClube(c)===uf).length
  return nomesDivisoesRegionais(uf,total)[divisaoRegionalDoClube(clube,clubes)-1]
}
export function ehCompeticaoEstadual(competicao:string){
  return Object.values(ESTADUAL_POR_UF).some(n=>competicao===n||competicao.startsWith(n+' ')||competicao.startsWith(n.replace('Paulistão','Paulistão')))
    || Object.values(DIVISOES_REGIONAIS).flat().includes(competicao)
}
/** Regulamento resumido fiel ao desenho real de cada regional. */
export function regulamentoRegional(uf:string,totalClubes:number){
  const divisoes=nomesDivisoesRegionais(uf,totalClubes)
  const especifico:Record<string,string>={
    SP:'A1: 16 clubes em tabela única (8 jogos), 8 melhores nas quartas, 2 últimos caem pra A2. A2/A3: 16 clubes em turno único (15 rodadas), 8 melhores no mata-mata ida e volta, 2 finalistas sobem e 2 últimos caem.',
    RJ:'Série A (Taça Guanabara): grupos cruzados, quartas dentro do grupo, semifinal ida e volta e final única; últimos disputam permanência e caem pra A2. A2/B1: acesso dos finalistas/melhores campanhas.',
    MG:'Módulo I: 12 clubes em 3 grupos cruzados (8 rodadas), líderes e melhor 2º na semifinal ida e volta, final única e 2 rebaixados ao Módulo II. Módulo II/III: turno único e mata-mata, com acesso dos finalistas.',
    RS:'Série A: grupos cruzados, quartas em jogo único, semifinal/final ida e volta e quadrangular do rebaixamento pra A2. A2/B: acesso dos melhores.',
  }
  return `${divisoes.join(' · ')}. ${especifico[uf]||'Fase classificatória e mata-mata; melhores campanhas sobem de divisão e piores caem, conforme o regulamento federativo.'} Desempate: vitórias, saldo, gols marcados.`
}
/** Acesso/rebaixamento regional: 2 sobem / 2 caem entre divisões vizinhas. */
export function movimentoRegional(nivel:number,qtdDivisoes:number,posicao:number,total:number){
  if(nivel>1 && posicao<=2) return 'acesso'
  if(nivel<qtdDivisoes && posicao>total-2) return 'rebaixamento'
  return null
}

/** Fases do ano, na ordem da vida real. */
export const FASES_CALENDARIO = [
  { id: 'estadual', nome: 'Estaduais', periodo: 'janeiro a março', rodadas: 21 },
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
export function classificadosContinentais(
  clubes: ClubeCalendario[],
  opcoes: { ordemSerieA?: string[]; campeaoCopaId?: string | null } = {}
) {
  // Regulamento: G4 direto + 5º/6º na pré-Libertadores + campeão da Copa
  // do Brasil; Sul-Americana pros seguintes. Sem tabela da temporada
  // anterior, a força da Série A é o retrato da campanha passada.
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const serieA = (opcoes.ordemSerieA?.length
    ? opcoes.ordemSerieA.map((id) => porId.get(id)).filter(Boolean) as ClubeCalendario[]
    : clubes.filter((c) => c.divisao === 'A')
      .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome)))
  const libertadores: string[] = []
  const empurrar = (id?: string | null) => {
    if (id && porId.has(id) && !libertadores.includes(id) && libertadores.length < 8) libertadores.push(id)
  }
  serieA.slice(0, 6).forEach((c) => empurrar(c.id)) // G4 + G6 (pré)
  empurrar(opcoes.campeaoCopaId) // campeão da Copa do Brasil
  serieA.forEach((c) => empurrar(c.id))
  const sulAmericana = serieA.filter((c) => !libertadores.includes(c.id)).slice(0, 6).map((c) => c.id)
  return { libertadores, sulAmericana }
}

/**
 * Calendário do clube na temporada, na ordem real do ano.
 * Ex.: Palmeiras → Paulistão, Libertadores, Copa do Brasil, Brasileirão A.
 * Clube sem divisão → só o estadual, com a vaga na Série D a definir
 * pela campanha no regional (critério federativo).
 */
export function calendarioDoClube(
  clube: ClubeCalendario,
  clubes: ClubeCalendario[],
  opcoes: { ordemSerieA?: string[]; campeaoCopaId?: string | null;
    ordemPorPais?: Record<string, string[]>; temporada?: number } = {}
): EntradaCalendario[] {
  // Clube do mundo (UEFA/AFC/CAF/Concacaf/OFC): liga nacional fiel +
  // continental pelas vagas do país; pontapé inicial com o classificado
  // real do ciclo atual quando houver.
  if (ehClubeMundo(clube)) {
    const liga = ligaMundoDoClube(clube)!
    const entradas: EntradaCalendario[] = [{
      competicao: liga.nome, tipo: 'liga',
      periodo: liga.confederacao === 'UEFA' ? 'agosto a maio' : 'temporada nacional',
      criterio: `${liga.formato} Acesso: ${liga.acesso || '—'} Rebaixamento: ${liga.rebaixamento || '—'} ${liga.criterioContinental}`,
      status: 'classificado',
    }]
    const inicial = classificadoMundoInicial(clube)
    if (inicial) {
      entradas.push({ competicao: inicial.competicao, tipo: 'continental',
        periodo: 'setembro a maio',
        criterio: `${inicial.criterio} (classificado real do ciclo atual) · ${regulamentoMundo(inicial.competicao)}`,
        status: 'classificado' })
    } else if (liga.nivel === 1) {
      const doPais = clubes.filter((c) => c.liga_pais === liga.nome)
      const ordem = [...doPais].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
      const pos = ordem.findIndex((c) => c.id === clube.id) + 1
      let acumulado = 0
      for (const [chave, qtd] of Object.entries(liga.vagas || {})) {
        acumulado += qtd
        if (pos > 0 && pos <= acumulado && COMPETICAO_POR_VAGA[chave]) {
          entradas.push({ competicao: COMPETICAO_POR_VAGA[chave], tipo: 'continental',
            periodo: 'setembro a maio',
            criterio: `${liga.criterioContinental} · ${regulamentoMundo(COMPETICAO_POR_VAGA[chave])}`,
            status: 'classificado' })
          break
        }
      }
    }
    return entradas
  }
  // Clube sul-americano: liga do país com o formato dele + continental
  // pelas cotas reais da CONMEBOL.
  if (clube.pais && clube.pais !== 'Brasil') {
    const liga = ligaDoPais(clube.pais)
    const entradas: EntradaCalendario[] = [{
      competicao: clube.liga_pais || liga?.competicao || `Liga (${clube.pais})`,
      tipo: 'liga', periodo: 'fevereiro a dezembro',
      criterio: liga ? `${liga.formato} ${liga.criterioContinental}` : 'Liga nacional do país',
      status: 'classificado',
    }]
    const real2026 = opcoes.temporada === 2026 ? classificadoContinental2026(clube) : null
    if (real2026) {
      entradas.push({ competicao: real2026.competicao, tipo: 'continental',
        periodo: 'fevereiro a novembro',
        criterio: `${real2026.vaga} · entra na ${NOME_FASE_ENTRADA[real2026.faseEntrada]} · ${real2026.criterio} (classificado real de 2026)`,
        status: 'classificado' })
    } else if (liga) {
      const doPais = clubes.filter((c) => c.pais === clube.pais)
      const porId = new Map(doPais.map((c) => [c.id, c]))
      const ordem = (opcoes.ordemPorPais?.[clube.pais]?.length
        ? opcoes.ordemPorPais[clube.pais].map((id) => porId.get(id)).filter(Boolean) as ClubeCalendario[]
        : [...doPais].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome)))
      const pos = ordem.findIndex((c) => c.id === clube.id) + 1
      if (pos > 0 && pos <= liga.vagasLibertadores) {
        entradas.push({ competicao: 'Libertadores', tipo: 'continental',
          periodo: 'fevereiro a novembro', criterio: liga.criterioContinental, status: 'classificado' })
      } else if (pos > 0 && pos <= liga.vagasLibertadores + liga.vagasSulAmericana) {
        entradas.push({ competicao: 'Sul-Americana', tipo: 'continental',
          periodo: 'março a novembro', criterio: liga.criterioContinental, status: 'classificado' })
      }
    }
    return entradas
  }
  const { libertadores, sulAmericana } = classificadosContinentais(clubes, opcoes)
  const entradas: EntradaCalendario[] = [{
    competicao: competicaoRegionalDoClube(clube, clubes),
    tipo: 'estadual',
    periodo: 'janeiro a março',
    criterio: `${regulamentoRegional(ufDoClube(clube), clubes.filter((c) => ufDoClube(c) === ufDoClube(clube)).length)}`,
    status: 'classificado',
  }]
  const real2026 = opcoes.temporada === 2026 ? classificadoContinental2026(clube) : null
  if (real2026) {
    entradas.push({
      competicao: real2026.competicao, tipo: 'continental',
      periodo: 'fevereiro a novembro',
      criterio: `${real2026.vaga} · entra na ${NOME_FASE_ENTRADA[real2026.faseEntrada]} · ${real2026.criterio} (classificado real de 2026)`,
      status: 'classificado',
    })
  } else if (libertadores.includes(clube.id)) {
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
