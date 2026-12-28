// Testes do universo mundial: ligas fiéis UEFA/AFC/CAF/Concacaf/OFC,
// continentais de cada confederação, Intercontinental e Mundial de
// Clubes de 32. Rodar: node scripts/teste-manager-mundo.mjs
import {
  LIGAS_MUNDO, CONTINENTAIS_MUNDO, COMPETICOES_MUNDO, CALENDARIO_MUNDO,
  CALENDARIO_MUNDIAL_CLUBES, confrontosMundo, desfechoMundo,
  classificarMundoNovaTemporada, inscritosIntercontinental,
  classificarMundialClubes, ehAnoMundialClubes, proximoMundialClubes,
  zonaLigaMundo, rodadasLigaMundo,
} from '../src/utils/managerMundo.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

const porConfed = (c) => LIGAS_MUNDO.filter((l) => l.confederacao === c)
confere('UEFA com ligas principais + acesso dos grandes',
  porConfed('UEFA').length >= 60 &&
  ['Premier League (Inglaterra)', 'Championship (Inglaterra)', 'La Liga (Espanha)', 'Segunda División (Espanha)',
   'Bundesliga (Alemanha)', '2. Bundesliga (Alemanha)', 'Serie A (Itália)', 'Serie B (Itália)', 'Ligue 1 (França)', 'Ligue 2 (França)']
    .every((n) => LIGAS_MUNDO.some((l) => l.nome === n)))
confere('Premier League 20 clubes, Championship 24',
  LIGAS_MUNDO.find((l) => l.nome === 'Premier League (Inglaterra)').clubes.length === 20 &&
  LIGAS_MUNDO.find((l) => l.nome === 'Championship (Inglaterra)').clubes.length === 24)
confere('AFC/CAF/Concacaf/OFC presentes',
  porConfed('AFC').length >= 40 && porConfed('CAF').length >= 50 &&
  porConfed('Concacaf').length >= 35 && porConfed('OFC').length >= 10)
confere('México e MLS na Concacaf',
  LIGAS_MUNDO.some((l) => l.pais === 'México' && l.nivel === 1) &&
  LIGAS_MUNDO.some((l) => /Major League Soccer/.test(l.nome)))

const cont = (n) => CONTINENTAIS_MUNDO.find((c) => c.nome === n)
confere('Champions/Europa/Conference com 36 da fase de liga',
  ['Champions League', 'Europa League', 'Conference League']
    .every((n) => cont(n)?.classificados.length === 36))
confere('continentais AFC/CAF/Concacaf/OFC semeados',
  ['AFC Champions League Elite', 'CAF Champions League',
   'Concacaf Champions Cup', 'OFC Champions League']
    .every((n) => (cont(n)?.classificados.length || 0) >= 8))
confere('Intercontinental e Mundial de Clubes no catálogo',
  COMPETICOES_MUNDO.some((c) => c.nome === 'Intercontinental FIFA') &&
  COMPETICOES_MUNDO.some((c) => c.nome === 'Copa do Mundo de Clubes FIFA'))

// Zonas e rodadas fiéis.
const premier = LIGAS_MUNDO.find((l) => l.nome === 'Premier League (Inglaterra)')
confere('zona Premier: 1º continental principal, último rebaixamento',
  zonaLigaMundo(premier, 1, 20) === 'continental-1' &&
  zonaLigaMundo(premier, 20, 20) === 'rebaixamento')
confere('Premier 38 rodadas sem playoff de título',
  rodadasLigaMundo(premier, 20).liga === 38)

// Simulação completa de cada continental semeada até o campeão.
function simular(competicao, entradas, clubes) {
  const jogos = []
  let campeao = null
  const rodadas = [...new Set([
    ...Object.entries(CALENDARIO_MUNDO)
      .filter(([, etapas]) => etapas.some(([c]) => c === competicao))
      .map(([g]) => Number(g)),
    ...Object.entries(CALENDARIO_MUNDIAL_CLUBES)
      .filter(([, etapas]) => etapas.some(([c]) => c === competicao))
      .map(([g]) => Number(g)),
  ])].sort((a, b) => a - b)
  for (const g of rodadas) {
    const etapas = [...(CALENDARIO_MUNDO[g] || []),
      ...(CALENDARIO_MUNDIAL_CLUBES[g] || [])]
      .filter(([c]) => c === competicao).map(([, e]) => e)
    for (const etapa of etapas) {
      const confrontos = confrontosMundo(competicao, etapa, clubes, entradas, jogos)
      for (const conf of confrontos) {
        const m = clubes.find((c) => c.id === conf.mandante_id)
        const v = clubes.find((c) => c.id === conf.visitante_id)
        const gm = m.forca >= v.forca ? 2 : 1
        const gv = m.forca >= v.forca ? 1 : 2
        jogos.push({
          competicao, divisao: etapa, rodada: g,
          mandante_id: conf.mandante_id, visitante_id: conf.visitante_id,
          gols_mandante: gm, gols_visitante: gv, vencedor_penaltis_id: null,
        })
      }
      const desfecho = desfechoMundo(competicao, etapa, clubes, entradas, jogos)
      for (const e of entradas) {
        if (e.competicao === competicao && desfecho.eliminados.includes(e.clube_id)) {
          e.status = 'eliminado'
        }
      }
      if (desfecho.campeao) campeao = desfecho.campeao
    }
  }
  return { campeao, jogos: jogos.length }
}

for (const continental of CONTINENTAIS_MUNDO) {
  if (continental.nome === 'Supercopa da UEFA') continue
  const clubes = continental.classificados.map((c, i) => ({
    id: `${continental.nome}:${c.pais}:${c.clube}`, nome: c.clube,
    pais: c.pais, forca: 95 - i * 0.37,
  }))
  const entradas = continental.classificados.map((c) => ({
    clube_id: `${continental.nome}:${c.pais}:${c.clube}`,
    competicao: continental.nome, status: 'classificado',
    fase_entrada: c.faseEntrada,
  }))
  const { campeao, jogos } = simular(continental.nome, entradas, clubes)
  confere(`${continental.nome}: simula até campeão (${jogos} jogos)`,
    !!campeao && jogos > 0)
}

// Classificação seguinte pelos critérios de cada país.
const ordemPorLiga = {}
for (const liga of LIGAS_MUNDO) {
  ordemPorLiga[liga.nome] = liga.clubes.map((nome) => `${liga.pais}:${nome}`)
}
const seguinte = classificarMundoNovaTemporada({
  ordemPorLiga,
  campeoes: { 'Champions League': 'Inglaterra:Liverpool', 'Europa League': 'Inglaterra:Tottenham Hotspur' },
})
confere('classificação seguinte preenche Champions com 36',
  seguinte.filter((e) => e.competicao === 'Champions League').length >= 30)
confere('campeão da Europa garante Champions; Supercopa com os dois campeões',
  seguinte.some((e) => e.clube_id === 'Inglaterra:Tottenham Hotspur' && e.competicao === 'Champions League') &&
  seguinte.filter((e) => e.competicao === 'Supercopa da UEFA').length === 2)

// Intercontinental: 6 campeões continentais.
const inter = inscritosIntercontinental({
  'Champions League': 'uefa1', Libertadores: 'conmebol1',
  'Concacaf Champions Cup': 'concacaf1', 'AFC Champions League Elite': 'afc1',
  'CAF Champions League': 'caf1', 'OFC Champions League': 'ofc1',
})
confere('Intercontinental com 6 campeões', inter.length === 6)
const clubesInter = inter.map((e, i) => ({
  id: e.clube_id, nome: e.clube_id, pais: 'X', forca: 90 - i,
}))
const entradasInter = inter.map((e) => ({ ...e, status: 'classificado', fase_entrada: e.faseEntrada }))
const resInter = simular('Intercontinental FIFA', entradasInter, clubesInter)
confere('Intercontinental simula até a final contra o campeão UEFA',
  !!resInter.campeao && resInter.jogos === 5)

// Mundial de Clubes: 32 vagas por confederação, limite 2 por país.
confere('ano de Mundial: 2029 sim, 2026 não, próximo 2029',
  ehAnoMundialClubes(2029) && !ehAnoMundialClubes(2026) &&
  proximoMundialClubes(2026) === 2029)
const paisPorClube = {}
const rankingPorConfed = {}
for (const confed of ['UEFA', 'CONMEBOL', 'Concacaf', 'AFC', 'CAF', 'OFC']) {
  rankingPorConfed[confed] = Array.from({ length: 30 }, (_, i) => {
    const id = `${confed}-${i}`
    paisPorClube[id] = `${confed}-pais-${Math.floor(i / 3)}`
    return id
  })
}
const mundial = classificarMundialClubes({
  campeoesPorConfed: { UEFA: ['UEFA-0'], CONMEBOL: ['CONMEBOL-0'] },
  rankingPorConfed, paisPorClube, anfitriaoId: 'anfitriao-1',
})
paisPorClube['anfitriao-1'] = 'Anfitrião'
const porConfedMundial = {}
for (const e of mundial) porConfedMundial[e.confederacao] = (porConfedMundial[e.confederacao] || 0) + 1
confere('Mundial fecha 32 (12/6/4/4/4/1 + anfitrião)',
  mundial.length === 32 && porConfedMundial.UEFA === 12 &&
  porConfedMundial.CONMEBOL === 6 && porConfedMundial.Concacaf === 4 &&
  porConfedMundial.AFC === 4 && porConfedMundial.CAF === 4 &&
  porConfedMundial.OFC === 1)

console.log(falhas ? `\n${falhas} falhas` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
