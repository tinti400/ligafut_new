// Testes do seletor organizado de competições da aba Tabela.
// Rodar: node scripts/teste-manager-seletor-competicoes.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'seletor-competicoes-'))
const src = readFileSync(
  new URL('../src/utils/managerSeletorCompeticoes.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
writeFileSync(join(dir, 'managerSeletorCompeticoes.mjs'), outputText)
const { bandeiraDoPais, agruparCompeticoes, paisesDasCompeticoes, normalizarBusca } =
  await import(pathToFileURL(join(dir, 'managerSeletorCompeticoes.mjs')).href)

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

// Bandeiras
confere('bandeira do Brasil', bandeiraDoPais('Brasil') === '🇧🇷')
confere('bandeira da Argentina', bandeiraDoPais('Argentina') === '🇦🇷')
confere('bandeira da Espanha', bandeiraDoPais('Espanha') === '🇪🇸')
confere('Inglaterra tem bandeira própria', bandeiraDoPais('Inglaterra').includes('\u{1F3F4}'))
confere('país desconhecido cai no globo', bandeiraDoPais('Nárnia') === '🌍')
confere('sem país cai no globo', bandeiraDoPais(null) === '🌍')

// Todos os países das ligas do mundo têm bandeira mapeada.
const dados = JSON.parse(readFileSync(
  new URL('../src/utils/managerMundoDados.json', import.meta.url), 'utf8'))
const paisesMundo = [...new Set(dados.ligas.map((l) => l.pais))]
const semBandeira = paisesMundo.filter((p) => bandeiraDoPais(p) === '🌍')
confere(`todos os ${paisesMundo.length} países das ligas com bandeira`,
  semBandeira.length === 0)
if (semBandeira.length) console.log('   sem bandeira:', semBandeira.join(', '))

const opcoes = [
  { valor: 'liga', rotulo: 'Brasileirão', pais: 'Brasil', confederacao: 'CONMEBOL', icone: '🇧🇷' },
  { valor: 'Libertadores', rotulo: 'Libertadores', pais: 'América do Sul', confederacao: 'CONMEBOL', icone: '🌎' },
  { valor: 'liga:Liga Profesional', rotulo: 'Liga Profesional', pais: 'Argentina', confederacao: 'CONMEBOL', icone: '🇦🇷' },
  { valor: 'liga:Premier League', rotulo: 'Premier League', pais: 'Inglaterra', confederacao: 'UEFA', icone: bandeiraDoPais('Inglaterra') },
  { valor: 'liga:La Liga', rotulo: 'La Liga', pais: 'Espanha', confederacao: 'UEFA', icone: '🇪🇸' },
  { valor: 'Champions League', rotulo: 'Champions League', pais: 'Europa', confederacao: 'UEFA', icone: '🇪🇺' },
  { valor: 'Intercontinental FIFA', rotulo: 'Intercontinental FIFA', pais: 'Mundo', confederacao: 'FIFA', icone: '🌍' },
]

// Agrupamento confederação -> país, na ordem das confederações.
const grupos = agruparCompeticoes(opcoes)
confere('ordem das confederações CONMEBOL, UEFA, FIFA',
  grupos.map((g) => g.confederacao).join(',') === 'CONMEBOL,UEFA,FIFA')
confere('CONMEBOL agrupada por país com bandeira',
  grupos[0].paises.some((p) => p.pais === 'Brasil' && p.bandeira === '🇧🇷') &&
  grupos[0].paises.some((p) => p.pais === 'Argentina' && p.bandeira === '🇦🇷'))
confere('nenhuma opção some no agrupamento',
  grupos.flatMap((g) => g.paises.flatMap((p) => p.opcoes)).length === opcoes.length)

// Filtros
const soUefa = agruparCompeticoes(opcoes, { confederacao: 'UEFA' })
confere('filtro por confederação', soUefa.length === 1 && soUefa[0].confederacao === 'UEFA')
const soEspanha = agruparCompeticoes(opcoes, { pais: 'Espanha' })
confere('filtro por país',
  soEspanha.flatMap((g) => g.paises.flatMap((p) => p.opcoes))
    .map((o) => o.rotulo).join() === 'La Liga')
const buscaSemAcento = agruparCompeticoes(opcoes, { busca: 'brasileirao' })
confere('busca sem acento encontra Brasileirão',
  buscaSemAcento.flatMap((g) => g.paises.flatMap((p) => p.opcoes))
    .some((o) => o.rotulo === 'Brasileirão'))
const buscaPais = agruparCompeticoes(opcoes, { busca: 'argentina' })
confere('busca pelo país encontra a liga dele',
  buscaPais.flatMap((g) => g.paises.flatMap((p) => p.opcoes))
    .some((o) => o.rotulo === 'Liga Profesional'))
confere('busca sem resultado devolve vazio',
  agruparCompeticoes(opcoes, { busca: 'xyzzy' }).length === 0)
confere('normalizarBusca tira acento e caixa',
  normalizarBusca('São Paulo') === 'sao paulo')

// Países pro filtro, com bandeira e respeitando a confederação.
const paisesUefa = paisesDasCompeticoes(opcoes, 'UEFA')
confere('países da UEFA com bandeira',
  paisesUefa.map((p) => p.pais).join(',') === 'Espanha,Europa,Inglaterra' &&
  paisesUefa[0].bandeira === '🇪🇸')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
