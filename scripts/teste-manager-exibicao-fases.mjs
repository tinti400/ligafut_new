// Testes da exibição por fase das competições (Bruno, 2026-12-29):
// Libertadores fase por fase, nada de pontos corridos pra todas.
// Rodar: node scripts/teste-manager-exibicao-fases.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'exibicao-fases-'))
const src = readFileSync(
  new URL('../src/utils/managerExibicaoFases.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
writeFileSync(join(dir, 'managerExibicaoFases.mjs'), outputText)
const {
  secoesDaCompeticao, jogosDaSecao, agruparConfrontos, inscritosDaSecao,
  nomeEtapaExibicao, rotuloFaseDoJogo, tituloCompeticaoFase,
} = await import(pathToFileURL(join(dir, 'managerExibicaoFases.mjs')).href)

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const ids = (comp, jogos, opcoes) => secoesDaCompeticao(comp, jogos, opcoes).map((s) => s.id)

// Libertadores: pré 1, 2, 3, grupos, mata-mata — nunca pontos corridos.
const lib = secoesDaCompeticao('Libertadores')
confere('Libertadores fase por fase na ordem',
  JSON.stringify(lib.map((s) => s.id)) ===
  JSON.stringify(['pre1', 'pre2', 'pre3', 'grupos', 'oitavas', 'quartas', 'semi', 'final']))
confere('Libertadores sem seção de pontos corridos',
  !lib.some((s) => s.tipo === 'pontos-corridos'))
confere('pré-fases são mata-mata ida/volta',
  lib[0].tipo === 'mata-mata' && lib[0].etapas.join() === 'pre1-ida,pre1-volta')
confere('grupos da Libertadores: 8 grupos',
  lib[3].tipo === 'grupos' && lib[3].qtdGrupos === 8)

// Sul-Americana: 1ª fase, grupos, playoffs, mata-mata.
confere('Sul-Americana fase por fase',
  JSON.stringify(ids('Sul-Americana')) ===
  JSON.stringify(['primeira', 'grupos', 'playoff', 'oitavas', 'quartas', 'semi', 'final']))

// Copa do Brasil: 1ª, 2ª, 3ª fases e mata-mata.
confere('Copa do Brasil fase por fase',
  JSON.stringify(ids('Copa do Brasil')) ===
  JSON.stringify(['copa-1a-fase', 'copa-2a-fase', 'copa-3a-fase', 'copa-oitavas',
    'copa-quartas', 'copa-semifinal', 'copa-final']))

// UEFA: fase de liga (tabela única é o formato) + playoffs + mata-mata.
const ucl = secoesDaCompeticao('Champions League')
confere('Champions: fase de liga, playoffs e mata-mata',
  ucl[0].tipo === 'fase-liga' && ucl[1].id === 'playoff' && ucl.at(-1).id === 'final')
confere('Conference: fase de liga de 6 rodadas',
  secoesDaCompeticao('Conference League')[0].etapas.length === 6)

// CAF com preliminares; Concacaf com primeira fase; Mundial com grupos.
confere('CAF: preliminares antes dos grupos',
  JSON.stringify(ids('CAF Champions League').slice(0, 3)) ===
  JSON.stringify(['pre1', 'pre2', 'grupos']))
confere('Concacaf: primeira fase antes das oitavas',
  ids('Concacaf Champions Cup')[0] === 'primeira')
confere('Mundial de Clubes: grupos e mata-mata único',
  ids('Copa do Mundo de Clubes FIFA')[0] === 'grupos' &&
  secoesDaCompeticao('Copa do Mundo de Clubes FIFA')[1].etapas.join() === 'oitavas-unica')
confere('Intercontinental: etapas nomeadas na ordem',
  JSON.stringify(ids('Intercontinental FIFA')) ===
  JSON.stringify(['africa-asia-pacifico-1', 'africa-asia-pacifico-2',
    'derbi-americas', 'challenger', 'final']))
confere('OFC Champions: grupos, semi e final',
  JSON.stringify(ids('OFC Champions League')) ===
  JSON.stringify(['grupos', 'semi', 'final']))

// Liga nacional sem etapas de mata-mata: pontos corridos (formato real).
const liga = secoesDaCompeticao('Premier League (Inglaterra)', [
  { divisao: 'Inglaterra', rodada: 1, mandante_id: 'a', visitante_id: 'b', gols_mandante: 1, gols_visitante: 0 },
])
confere('liga nacional continua pontos corridos',
  liga.length === 1 && liga[0].tipo === 'pontos-corridos')

// Estadual: classificatória por rodada + quartas/semi/final.
const paulista = secoesDaCompeticao('Paulistão', [], {
  estadual: {
    rodadasClassificatoria: 8, grupos: false,
    etapasMataMata: [
      { fase: 'quartas', rodada: 9 }, { fase: 'semifinal', rodada: 10 },
      { fase: 'final-ida', rodada: 11 }, { fase: 'final-volta', rodada: 12 },
    ],
  },
})
confere('Paulista: classificatória, quartas, semi e final',
  JSON.stringify(paulista.map((s) => s.id)) ===
  JSON.stringify(['classificatoria', 'quartas', 'semifinal', 'final']))
confere('jogos do estadual filtram por faixa de rodada',
  jogosDaSecao(paulista[1], [
    { divisao: 'SP-1', rodada: 9, mandante_id: 'a', visitante_id: 'b', gols_mandante: 2, gols_visitante: 0 },
    { divisao: 'SP-1', rodada: 3, mandante_id: 'a', visitante_id: 'b', gols_mandante: 1, gols_visitante: 1 },
  ]).length === 1)

// Mata-mata atrasado (Liga Tinti): quartas na 9, semi na 13, final
// 14/15 — seções pegam os jogos reais, nada de semi/final vazias.
const jogosAtrasados = [9, 13, 14, 15].map((rodada) => ({
  divisao: 'SP-1', rodada, mandante_id: 'a', visitante_id: 'b',
  gols_mandante: 1, gols_visitante: 0,
}))
const paulistaAtrasado = secoesDaCompeticao('Paulistão A1', jogosAtrasados, {
  estadual: {
    rodadasClassificatoria: 8, grupos: false,
    etapasMataMata: [
      { fase: 'quartas', rodada: 9 }, { fase: 'semifinal', rodada: 10 },
      { fase: 'final-ida', rodada: 11 }, { fase: 'final-volta', rodada: 12 },
    ],
  },
})
confere('semi/final atrasadas aparecem nas seções certas',
  jogosDaSecao(paulistaAtrasado[2], jogosAtrasados)[0]?.rodada === 13 &&
  jogosDaSecao(paulistaAtrasado[3], jogosAtrasados).length === 2)
// Confronto único empatado sem pênaltis gravados: vencedor consistente.
const empateSemPenaltis = agruparConfrontos([
  { divisao: 'SP-1', rodada: 9, mandante_id: 'sao', visitante_id: 'mir', gols_mandante: 3, gols_visitante: 3 },
], { pernasEsperadas: 1 })
confere('empate decisivo sem pênaltis gravados tem vencedor',
  empateSemPenaltis[0].vencedorId === 'sao' && empateSemPenaltis[0].penaltis)

// Quem disputa cada pré-fase (fase de entrada dos inscritos).
const inscritos = [
  { clube_id: 'a', status: 'classificado', fase_entrada: 'pre1' },
  { clube_id: 'b', status: 'classificado', fase_entrada: 'pre1' },
  { clube_id: 'c', status: 'classificado', fase_entrada: 'pre2' },
  { clube_id: 'd', status: 'classificado', fase_entrada: 'grupos' },
]
confere('inscritos da pré-fase 1 são só quem entra nela',
  inscritosDaSecao(lib[0], inscritos).map((i) => i.clube_id).join() === 'a,b')
confere('inscritos dos grupos são os diretos',
  inscritosDaSecao(lib[3], inscritos).map((i) => i.clube_id).join() === 'd')

// Confronto ida/volta: agregado e vencedor; pênaltis decidem empate.
const confrontos = agruparConfrontos([
  { divisao: 'pre1-ida', rodada: 4, mandante_id: 'a', visitante_id: 'b', gols_mandante: 1, gols_visitante: 0 },
  { divisao: 'pre1-volta', rodada: 6, mandante_id: 'b', visitante_id: 'a', gols_mandante: 2, gols_visitante: 2 },
  { divisao: 'pre1-ida', rodada: 4, mandante_id: 'c', visitante_id: 'd', gols_mandante: 0, gols_visitante: 0 },
  { divisao: 'pre1-volta', rodada: 6, mandante_id: 'd', visitante_id: 'c', gols_mandante: 1, gols_visitante: 1, vencedor_penaltis_id: 'd' },
])
confere('agregado ida/volta e vencedor',
  confrontos[0].agregadoA === 3 && confrontos[0].agregadoB === 2 &&
  confrontos[0].vencedorId === 'a')
confere('empate no agregado decide nos pênaltis',
  confrontos[1].vencedorId === 'd' && confrontos[1].penaltis)

// Nomes de etapa legíveis.
confere('nome da etapa preliminar',
  nomeEtapaExibicao('pre2-volta') === '2ª fase preliminar (volta)')
confere('nome da etapa da Copa do Brasil',
  nomeEtapaExibicao('copa-3a-fase-ida') === '3ª fase (ida)')
confere('nome da rodada de grupos',
  nomeEtapaExibicao('grupo-4') === 'Grupos · rodada 4')

// Nome da fase no lugar do número, contagem da própria competição
// (Bruno, 2026-12-29): Paulistão 9 quartas, 10 semi, 11/12 final.
confere('Paulistão rodada 9 = Quartas de final',
  tituloCompeticaoFase('Paulistão Série A1',
    { competicao: 'Paulistão Série A1', divisao: 'SP-1', rodada: 9 },
    { etapaEstadual: 'quartas' }) === 'Paulistão Série A1 · Quartas de final')
confere('Paulistão rodada 10 = Semifinal, 11/12 = Final ida/volta',
  rotuloFaseDoJogo({ competicao: 'Paulistão Série A1', rodada: 10 },
    { etapaEstadual: 'semifinal' }) === 'Semifinal' &&
  rotuloFaseDoJogo({ competicao: 'Paulistão Série A1', rodada: 11 },
    { etapaEstadual: 'final-ida' }) === 'Final (ida)' &&
  rotuloFaseDoJogo({ competicao: 'Paulistão Série A1', rodada: 12 },
    { etapaEstadual: 'final-volta' }) === 'Final (volta)')
confere('classificatória estadual mantém rodada da própria competição',
  rotuloFaseDoJogo({ competicao: 'Paulistão Série A1', rodada: 5 },
    { etapaEstadual: 'classificatoria' }) === 'Fase classificatória · rodada 5')
confere('Libertadores pré-fase com nome próprio, sem contador global',
  tituloCompeticaoFase('Libertadores',
    { competicao: 'Libertadores', divisao: 'pre1-ida', rodada: 4 }) ===
    'Libertadores · 1ª fase preliminar (ida)' &&
  tituloCompeticaoFase('Libertadores',
    { competicao: 'Libertadores', divisao: 'grupo-1', rodada: 23 }) ===
    'Libertadores · Grupos · rodada 1')
confere('Copa do Brasil oitavas e UEFA playoff/fase de liga',
  rotuloFaseDoJogo({ competicao: 'Copa do Brasil', divisao: 'copa-oitavas-volta', rodada: 16 }) === 'Oitavas de final (volta)' &&
  rotuloFaseDoJogo({ competicao: 'Champions League', divisao: 'playoff-ida', rodada: 44 }) === 'Playoffs (ida)' &&
  rotuloFaseDoJogo({ competicao: 'Champions League', divisao: 'fase-liga-3', rodada: 16 }) === 'Fase de liga · rodada 3')
confere('pontos corridos conta a rodada da liga (Brasileirão do zero)',
  rotuloFaseDoJogo({ competicao: 'liga', divisao: 'A', rodada: 1 }) === 'Rodada 1')
confere('jogo único sem sufixo: semifinal é só Semifinal',
  nomeEtapaExibicao('semi-unica') === 'Semifinal' &&
  nomeEtapaExibicao('final-ida') === 'Final (ida)')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
