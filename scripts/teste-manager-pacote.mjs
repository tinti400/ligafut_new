// Testes do pacote do universo (decodificação dos arrays compactos).
// Roda com: node scripts/teste-manager-pacote.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const src = readFileSync(new URL('../src/utils/managerClient.ts', import.meta.url), 'utf8')
  // O teste não precisa do cliente Supabase, só da lógica pura.
  .replace(/import \{ createClient \}.*$/m, 'const createClient = () => ({})')
  .replace(/from '@\/lib\/supabaseLiga'/, '')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const dir = mkdtempSync(join(tmpdir(), 'pacote-'))
const arquivo = join(dir, 'mod.mjs')
writeFileSync(arquivo, outputText)
const { decodificarPacoteUniverso } = await import(pathToFileURL(arquivo).href)

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log(`ok - ${nome}`) }

const bruto = {
  ok: true,
  universo: { id: 'u1', nome: 'Liga Tinti', temporada: 2026, rodada_atual: 0 },
  competicoes: [{ id: 'c1', nome: 'Paulistão A1' }],
  clubes: [
    ['pal', 'Palmeiras', 'A', 80, 507, 54, 54, '4-3-3', 'equilibrada', 'adm', 'adm-id', true, 'SP', 1, 'Brasil', null, []],
    ['cor', 'Corinthians', 'A', 78, 400, 50, 50, '4-4-2', 'equilibrada', null, null, true, 'SP', 1, 'Brasil', null, []],
  ],
  jogos: [
    ['j1', 'Paulistão A1', 'SP-1', 2, 1, 0, 1, 4, null,
      [{ jogador_id: 'x', clube_id: 'pal', nome: 'Vitor Roque', posicao: 'ATA', minuto: 30 }],
      'jogado'],
  ],
  elencos: [
    ['e1', 0, 'Vitor Roque', 'ATA', 82, true, false, 'ATA', 3, false],
    ['e2', 0, 'Weverton', 'GOL', 80, true, false, 'GOL', 0, false],
    ['e3', 1, 'Depay', 'PE', 83, true, false, null, 1, true],
  ],
  clube_competicoes: [[0, 'Libertadores', 'classificado', 'campeão', 'grupos']],
  calendario: [{ id: 'a1', ordem: 1 }],
  rodadas: [{ id: 'r4', fase: 'estadual', rodada: 4, status: 'aberta' }],
  confirmacoes: [{ id: 'cf1', rodada_id: 'r4', clube_id: 'pal' }],
  propostas: [],
  eventos: [],
}

t('pacote inválido devolve null', () => {
  assert.equal(decodificarPacoteUniverso(null), null)
  assert.equal(decodificarPacoteUniverso({ ok: false }), null)
  assert.equal(decodificarPacoteUniverso({ ok: true }), null)
})

t('clubes decodificados com índice referenciado', () => {
  const p = decodificarPacoteUniverso(bruto)
  assert.equal(p.clubes.length, 2)
  assert.equal(p.clubes[0].nome, 'Palmeiras')
  assert.equal(p.clubes[0].dono_manager_id, 'adm-id')
  assert.equal(p.clubes[0].universo_id, 'u1')
  assert.equal(p.clubes[1].pais, 'Brasil')
})

t('jogos ligam mandante/visitante pelo índice', () => {
  const p = decodificarPacoteUniverso(bruto)
  assert.equal(p.jogos[0].mandante_id, 'cor')
  assert.equal(p.jogos[0].visitante_id, 'pal')
  assert.equal(p.jogos[0].gols_visitante, 4)
  assert.equal(p.jogos[0].artilheiros[0].nome, 'Vitor Roque')
  assert.equal(p.jogos[0].temporada, 2026)
})

t('elencos com setor derivado e origem', () => {
  const p = decodificarPacoteUniverso(bruto)
  assert.equal(p.elencos[0].clube_id, 'pal')
  assert.equal(p.elencos[0].setor, 'ATA')
  assert.equal(p.elencos[1].setor, 'GOL')
  assert.equal(p.elencos[2].clube_id, 'cor')
  assert.equal(p.elencos[2].origem_tipo, 'complemento_regional')
  assert.equal(p.elencos[0].origem_tipo, 'clube_real')
  assert.equal(p.elencos[0].gols_temporada, 3)
})

t('clube_competicoes, rodadas e confirmações passam', () => {
  const p = decodificarPacoteUniverso(bruto)
  assert.equal(p.clubeCompeticoes[0].clube_id, 'pal')
  assert.equal(p.clubeCompeticoes[0].competicao, 'Libertadores')
  assert.equal(p.rodadas[0].status, 'aberta')
  assert.equal(p.confirmacoes[0].clube_id, 'pal')
})

console.log(`\n${ok} testes do pacote passaram`)
