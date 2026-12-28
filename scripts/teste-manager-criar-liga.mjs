// Testes do fluxo criar liga escolhendo o clube (lógica pura).
// Roda com: node scripts/teste-manager-criar-liga.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const src = readFileSync(new URL('../src/utils/managerLigas.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const dir = mkdtempSync(join(tmpdir(), 'criar-liga-'))
const arquivo = join(dir, 'mod.mjs')
writeFileSync(arquivo, outputText)
const {
  DATA_INICIO_MANAGER, DATA_INICIO_MANAGER_BR, normalizarBuscaManager,
  paisesDosClubes, filtrarClubesEscolha,
} = await import(pathToFileURL(arquivo).href)

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log(`ok - ${nome}`) }

const clubes = [
  { id: 'pal', nome: 'Palmeiras', divisao: 'A', forca: 82, pais: 'Brasil', uf: 'SP' },
  { id: 'sao', nome: 'São Paulo', divisao: 'A', forca: 80, pais: 'Brasil', uf: 'SP' },
  { id: 'ars', nome: 'Arsenal', divisao: 'MUNDO', forca: 88, pais: 'Inglaterra', liga_pais: 'Premier League' },
  { id: 'boc', nome: 'Boca Juniors', divisao: 'SA', forca: 79, pais: 'Argentina', liga_pais: 'Liga Profesional' },
  { id: 'sem', nome: 'Santa Cruz', divisao: 'SEM', forca: 65, uf: 'PE' },
]

t('calendário starta em 01/01/2026', () => {
  assert.equal(DATA_INICIO_MANAGER, '2026-01-01')
  assert.equal(DATA_INICIO_MANAGER_BR, '01/01/2026')
})
t('busca sem acento encontra São Paulo', () => {
  assert.equal(normalizarBuscaManager('São Paulo'), 'sao paulo')
  assert.deepEqual(filtrarClubesEscolha(clubes, 'sao paulo', '').map((c) => c.id), ['sao'])
})
t('busca por liga encontra o clube inglês', () => {
  assert.deepEqual(filtrarClubesEscolha(clubes, 'premier', '').map((c) => c.id), ['ars'])
})
t('filtro por país e força desc', () => {
  assert.deepEqual(filtrarClubesEscolha(clubes, '', 'Brasil').map((c) => c.id), ['pal', 'sao', 'sem'])
})
t('clube sem país é Brasil e Brasil vem primeiro', () => {
  assert.deepEqual(paisesDosClubes(clubes), ['Brasil', 'Argentina', 'Inglaterra'])
})
t('limite da tela respeitado', () => {
  assert.equal(filtrarClubesEscolha(clubes, '', '', 2).length, 2)
})
t('busca vazia não quebra e sem resultado devolve vazio', () => {
  assert.equal(filtrarClubesEscolha(clubes, 'xyzzy', '').length, 0)
})

console.log(`\n${ok}/${ok} testes do criar liga passando`)
