// Testes do cache persistente do pacote do universo (lógica pura).
// Roda com: node scripts/teste-manager-cache.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const src = readFileSync(new URL('../src/utils/managerCacheUniverso.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const dir = mkdtempSync(join(tmpdir(), 'cache-manager-'))
const arquivo = join(dir, 'mod.mjs')
writeFileSync(arquivo, outputText)
const { cacheServe, lerPacoteCacheado, salvarPacoteCacheado } =
  await import(pathToFileURL(arquivo).href)

let ok = 0
const t = async (nome, fn) => { await fn(); ok++; console.log(`ok - ${nome}`) }

const cache = { universoId: 'u1', versao: 7, salvoEm: 1, pacote: { ok: true } }

await t('cache serve só na mesma versão do universo', () => {
  assert.equal(cacheServe(cache, 7), true)
  assert.equal(cacheServe(cache, 8), false) // mudou: baixa o pacote
  assert.equal(cacheServe(null, 7), false)
})

await t('versão desconhecida não invalida o cache (sem tela travada)', () => {
  assert.equal(cacheServe(cache, null), true)
  assert.equal(cacheServe(null, null), false)
})

await t('sem IndexedDB (Node), ler/salvar não quebram', async () => {
  assert.equal(await lerPacoteCacheado('u1'), null)
  await salvarPacoteCacheado('u1', 7, { ok: true })
})

console.log(`\n${ok} testes de cache passaram`)
