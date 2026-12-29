// Testes da página do clube estilo Brasfoot (próximo confronto com os
// dois clubes + elenco em lista ordenada).
// Rodar: node scripts/teste-manager-pagina-clube.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'pagina-clube-'))
for (const nome of ['managerPaginaClube', 'managerRegras']) {
  const src = readFileSync(new URL(`../src/utils/${nome}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  writeFileSync(join(dir, `${nome}.mjs`), outputText)
}
const { montarProximoConfronto, ordenarElencoBrasfoot, rotuloSituacao, formatarValorMi } =
  await import(pathToFileURL(join(dir, 'managerPaginaClube.mjs')).href)
const { gerarRodada } = await import(pathToFileURL(join(dir, 'managerRegras.mjs')).href)

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

// Próximo confronto: Palmeiras x Ferroviária no Paulista, com os dois clubes.
const grupo = [
  { id: 'pal', nome: 'Palmeiras', forca: 80 },
  { id: 'fer', nome: 'Ferroviária', forca: 70 },
  { id: 'cor', nome: 'Corinthians', forca: 78 },
  { id: 'sao', nome: 'São Paulo', forca: 77 },
]
let confronto = null
for (let rodada = 1; rodada <= 6 && !confronto; rodada++) {
  const c = montarProximoConfronto({
    clube: grupo[0], grupo, competicao: 'Campeonato Paulista', rodada, gerarRodada,
  })
  if (c && c.adversario.nome === 'Ferroviária') confronto = c
}
confere('acha Palmeiras x Ferroviária no Paulista', !!confronto)
confere('confronto traz mandante e visitante (dois escudos)',
  !!confronto && [confronto.mandante.nome, confronto.visitante.nome].sort().join('|') === 'Ferroviária|Palmeiras')
confere('competição e rodada no confronto',
  confronto?.competicao === 'Campeonato Paulista' && confronto.rodada >= 1)
confere('emCasa bate com o mandante',
  !!confronto && confronto.emCasa === (confronto.mandante.id === 'pal'))

// Folga / grupo pequeno → null (tela cai no texto, sem escudo inventado).
confere('grupo com 1 clube retorna null', montarProximoConfronto({
  clube: grupo[0], grupo: [grupo[0]], competicao: 'Paulista', rodada: 1, gerarRodada,
}) === null)
confere('clube fora do grupo retorna null', montarProximoConfronto({
  clube: { id: 'x', nome: 'Fora' }, grupo, competicao: 'Paulista', rodada: 1, gerarRodada,
}) === null)

// Elenco em lista: titulares por setor, banco, fora — ninguém escondido.
const elenco = [
  { id: '1', nome: 'Atacante fora', posicao: 'ATA', setor: 'ATA', overall: 90, titular: false, reserva: false, gols_temporada: 0, valor: 50 },
  { id: '2', nome: 'Goleiro titular', posicao: 'GOL', setor: 'GOL', overall: 80, titular: true, reserva: false, gols_temporada: 0, valor: 20 },
  { id: '3', nome: 'Meia banco', posicao: 'MEI', setor: 'MEI', overall: 85, titular: false, reserva: true, gols_temporada: 2, valor: 30 },
  { id: '4', nome: 'Zagueiro titular', posicao: 'ZAG', setor: 'DEF', overall: 82, titular: true, reserva: false, gols_temporada: 1, valor: 25 },
  { id: '5', nome: 'Atacante titular', posicao: 'ATA', setor: 'ATA', overall: 88, titular: true, reserva: false, gols_temporada: 5, valor: 60 },
]
const ordenado = ordenarElencoBrasfoot(elenco)
confere('lista mantém todos os jogadores', ordenado.length === elenco.length)
confere('titulares primeiro, goleiro na frente',
  ordenado[0].nome === 'Goleiro titular' && ordenado[1].nome === 'Zagueiro titular' &&
  ordenado[2].nome === 'Atacante titular')
confere('banco antes de fora do banco',
  ordenado[3].nome === 'Meia banco' && ordenado[4].nome === 'Atacante fora')
confere('não muta o elenco original', elenco[0].nome === 'Atacante fora')
confere('rótulos de situação',
  rotuloSituacao(elenco[1]) === '⭐ Titular' &&
  rotuloSituacao(elenco[2]) === '🪑 Banco' &&
  rotuloSituacao(elenco[0]) === 'Fora')

// Valor formatado pra tabela.
confere('valor com uma casa', formatarValorMi(12.5) === 'R$ 12,5 mi')
confere('valor grande sem casa', formatarValorMi(123.4) === 'R$ 123 mi')
confere('sem valor vira traço', formatarValorMi(null) === '—' && formatarValorMi(undefined) === '—')

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ página do clube Brasfoot ok')
process.exit(falhas ? 1 : 0)
