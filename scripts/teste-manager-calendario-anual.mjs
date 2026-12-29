// Testes do calendário anual pronto do ProLiga Manager.
// Rodar: node scripts/teste-manager-calendario-anual.mjs
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Transpila os utils e reescreve imports sem extensão (padrão dos testes).
const dir = mkdtempSync(join(tmpdir(), 'calendario-anual-'))
for (const nome of ['managerSulAmerica', 'managerContinental', 'managerFormatos',
  'managerMundo', 'managerCalendario', 'managerCalendarioAnual']) {
  const src = readFileSync(new URL(`../src/utils/${nome}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  writeFileSync(join(dir, `${nome}.mjs`),
    outputText.replace(/from '(\.\/manager\w+)'/g, "from '$1.mjs'"))
}
copyFileSync(new URL('../src/utils/managerMundoDados.json', import.meta.url),
  join(dir, 'managerMundoDados.json'))
const {
  gerarCalendarioAnual, calendarioAnualDoClube, proximoStart,
  dataDaRodada, datasJogadas, statusDaData, RODADAS_ANO,
} = await import(pathToFileURL(join(dir, 'managerCalendarioAnual.mjs')).href)

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

const ano = gerarCalendarioAnual(2026)
confere('ano inteiro pronto: 59 datas', ano.length === 59 && RODADAS_ANO === 59)
confere('estaduais jan–mar, nacional abr–dez',
  ano[0].data === '2026-01-10' && ano[20].data === '2026-03-31' &&
  ano[21].data === '2026-04-04' && ano[58].data === '2026-12-19')
confere('datas em ordem crescente, sem repetir',
  ano.every((d, i) => i === 0 || d.data > ano[i - 1].data))
confere('todas as competições no calendário',
  ['Estaduais', 'Brasileirão', 'Copa do Brasil', 'Libertadores', 'Sul-Americana',
   'Intercontinental FIFA', 'Ligas sul-americanas']
    .every((nome) => ano.some((d) => d.competicoes.join(' ').includes(nome))))
confere('mata-mata com vaga a definir',
  ano.some((d) => d.competicoes.some((c) => c.includes('Libertadores · final (vaga a definir)'))) &&
  ano.some((d) => d.competicoes.some((c) => c.includes('Copa do Brasil · final (volta) (vaga a definir)'))))
confere('2026 sem Mundial de Clubes, 2029 com',
  !ano.some((d) => d.competicoes.join(' ').includes('Copa do Mundo de Clubes')) &&
  gerarCalendarioAnual(2029).some((d) =>
    d.competicoes.join(' ').includes('Copa do Mundo de Clubes FIFA')))
confere('dataDaRodada bate com a agenda',
  dataDaRodada(2026, 1) === ano[0].data && dataDaRodada(2026, 59) === ano[58].data)

const inicio = { fase_atual: 'estadual', rodada_fase: 0, rodada_atual: 0 }
confere('start inicial é a rodada 1 dos estaduais',
  proximoStart(2026, inicio).ordem === 1 && statusDaData(1, inicio) === 'atual')
const aposRodada1 = { fase_atual: 'estadual', rodada_fase: 1, rodada_atual: 0 }
confere('depois da rodada 1, start é a rodada 2 (sem ativar nada)',
  proximoStart(2026, aposRodada1).titulo === 'Estaduais · rodada 2' &&
  statusDaData(1, aposRodada1) === 'concluido')
const nacional = { fase_atual: 'nacional', rodada_fase: 5, rodada_atual: 5 }
confere('nacional: 21 + rodada atual jogadas',
  datasJogadas(nacional) === 26 && proximoStart(2026, nacional).titulo === 'Brasileiro · rodada 6')
const fim = { fase_atual: 'nacional', rodada_fase: 38, rodada_atual: 38 }
confere('ano completo não tem próximo start', proximoStart(2026, fim) === null)

const clubes = [
  { id: 'pal', nome: 'Palmeiras', divisao: 'A', forca: 88, uf: 'SP' },
  ...Array.from({ length: 19 }, (_, i) => ({ id: 'a' + i, nome: 'Clube A' + i, divisao: 'A', forca: 80 - i })),
  { id: 'santa', nome: 'Santa Cruz', divisao: 'SEM', forca: 58, uf: 'PE' },
]
const agendaPal = calendarioAnualDoClube(clubes[0], clubes, 2026, aposRodada1)
confere('agenda do Palmeiras cobre o ano todo',
  agendaPal.length >= 55 && agendaPal[0].doClube.some((c) => c.startsWith('Paulistão')))
confere('Palmeiras vê Libertadores, Copa e Brasileirão nas datas',
  agendaPal.some((d) => d.doClube.some((c) => c.startsWith('Libertadores'))) &&
  agendaPal.some((d) => d.doClube.some((c) => c.startsWith('Copa do Brasil'))) &&
  agendaPal.some((d) => d.doClube.includes('Brasileirão Série A')))
confere('Intercontinental só como vaga de campeão',
  agendaPal.some((d) => d.doClube.some((c) => c.includes('Intercontinental') && c.includes('campeão'))))
const agendaSanta = calendarioAnualDoClube(clubes.at(-1), clubes, 2026, inicio)
confere('clube sem divisão: estadual + copa a definir, sem Brasileirão',
  agendaSanta.some((d) => d.doClube.some((c) => c.startsWith('Pernambucano'))) &&
  !agendaSanta.some((d) => d.doClube.some((c) => c.startsWith('Brasileirão'))))

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes do calendário anual passaram')
process.exit(falhas ? 1 : 0)
