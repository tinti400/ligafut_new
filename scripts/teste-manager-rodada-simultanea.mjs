// Testes da rodada simultânea do ProLiga Manager (lógica pura).
// Roda com: npx tsx scripts/teste-manager-rodada-simultanea.mjs
// (ou transpila o util, como os outros testes do Manager).
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Transpila o TS removendo tipos de forma simples via esbuild se houver;
// senão usa tsx. Aqui: import direto quando rodado com tsx.
let mod
try {
  mod = await import('../src/utils/managerRodadaSimultanea.ts')
} catch {
  const src = readFileSync(new URL('../src/utils/managerRodadaSimultanea.ts', import.meta.url), 'utf8')
    .replace(/export type [\s\S]*?\n}\n/g, '')
    .replace(/: [A-Za-z<>\[\]| ]+(?=[,)])/g, '')
    .replace(/: [A-Za-z]+(?= \{)/g, '')
  const dir = mkdtempSync(join(tmpdir(), 'rodada-'))
  const arquivo = join(dir, 'mod.mjs')
  writeFileSync(arquivo, src)
  mod = await import(pathToFileURL(arquivo).href)
}
const {
  todosConfirmaram, prazoVencido, estadoRodada, podeSimular, simulacaoTravada,
  tempoRestanteMs, formatarTempoRestante, escalacaoMaquina, gerarJornalRodada,
} = mod

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log('ok -', nome) }

const agora = new Date('2026-12-28T12:00:00Z')
const rodada = (status, prazo) => ({
  id: 'r1', universo_id: 'u1', temporada: 2026, fase: 'estadual', rodada: 1,
  status, prazo_em: prazo, prazo_horas: 24, auto_abrir_proxima: true,
  aberta_em: '2026-12-28T00:00:00Z',
})
const futuro = '2026-12-29T12:00:00Z'
const passado = '2026-12-28T11:00:00Z'

t('todos confirmaram só com todos os humanos', () => {
  assert.equal(todosConfirmaram(2, 3), false)
  assert.equal(todosConfirmaram(3, 3), true)
  assert.equal(todosConfirmaram(0, 0), true)
})

t('aguardando: nem todos prontos, prazo no futuro — não simula', () => {
  assert.equal(estadoRodada(rodada('aberta', futuro), 1, 3, agora), 'aguardando')
  assert.equal(podeSimular(rodada('aberta', futuro), 1, 3, agora), false)
})

t('pronta: todos confirmaram antes do prazo — simula', () => {
  assert.equal(estadoRodada(rodada('aberta', futuro), 3, 3, agora), 'pronta')
  assert.equal(podeSimular(rodada('aberta', futuro), 3, 3, agora), true)
})

t('vencida: prazo passou com gente sem confirmar — simula mesmo assim', () => {
  assert.equal(prazoVencido(passado, agora), true)
  assert.equal(estadoRodada(rodada('aberta', passado), 1, 3, agora), 'vencida')
  assert.equal(podeSimular(rodada('aberta', passado), 1, 3, agora), true)
})

t('sem humanos: rodada já nasce pronta', () => {
  assert.equal(estadoRodada(rodada('aberta', futuro), 0, 0, agora), 'pronta')
})

t('simulando recente não simula de novo; travada há 5+ min retoma', () => {
  const recente = { ...rodada('simulando', passado), reivindicada_em: '2026-12-28T11:58:00Z' }
  const travada = { ...rodada('simulando', passado), reivindicada_em: '2026-12-28T11:50:00Z' }
  assert.equal(simulacaoTravada(recente, agora), false)
  assert.equal(podeSimular(recente, 3, 3, agora), false)
  assert.equal(simulacaoTravada(travada, agora), true)
  assert.equal(estadoRodada(travada, 1, 3, agora), 'pronta')
  assert.equal(podeSimular(travada, 1, 3, agora), true)
  assert.equal(podeSimular(rodada('simulada', passado), 3, 3, agora), false)
  assert.equal(estadoRodada(null, 0, 0, agora), 'sem_rodada')
})

t('start solo vence o prazo no ato: aberta com prazo vencido simula já', () => {
  // Banco: único técnico online => prazo_em = now() no start, mesmo
  // com outros humanos sem confirmar e data do calendário futura.
  assert.equal(podeSimular(rodada('aberta', passado), 1, 4, agora), true)
})

t('tempo restante formatado', () => {
  assert.equal(tempoRestanteMs(passado, agora), 0)
  assert.equal(formatarTempoRestante(0), 'prazo vencido')
  assert.equal(formatarTempoRestante(26 * 3600 * 1000), '1d 2h 0min')
  assert.equal(formatarTempoRestante(90 * 60 * 1000), '1h 30min')
  assert.equal(formatarTempoRestante(45 * 1000), '45s')
})

t('máquina escala sozinha conforme a força', () => {
  assert.equal(escalacaoMaquina(82).tatica, 'pressao_total')
  assert.equal(escalacaoMaquina(75).tatica, 'ofensiva')
  assert.equal(escalacaoMaquina(65).tatica, 'defensiva')
  assert.equal(escalacaoMaquina(65).formacao, '5-3-2')
})

t('máquina tem identidade por clube, sem todo forte em pressão total', () => {
  const taticasFortes = new Set()
  for (let i = 0; i < 200; i++) {
    const e = escalacaoMaquina(82, 50, 'clube-forte-' + i)
    taticasFortes.add(e.tatica)
    // Determinístico: mesmo clube, mesma identidade.
    assert.deepEqual(escalacaoMaquina(82, 50, 'clube-forte-' + i), e)
  }
  assert.ok(taticasFortes.has('pressao_total'))
  assert.ok(taticasFortes.has('ofensiva'))
  assert.ok(taticasFortes.has('equilibrada'))
  const taticasFracas = new Set()
  for (let i = 0; i < 200; i++) taticasFracas.add(escalacaoMaquina(65, 50, 'clube-fraco-' + i).tatica)
  assert.ok(taticasFracas.has('defensiva') && taticasFracas.has('equilibrada'))
})

t('jornal sai com manchete, goleada e média de gols', () => {
  const jornal = gerarJornalRodada('Estaduais', 1, [
    { competicao: 'Paulistão', mandante: 'Palmeiras', visitante: 'Santos', gols_mandante: 4, gols_visitante: 0 },
    { competicao: 'Carioca', mandante: 'Flamengo', visitante: 'Botafogo', gols_mandante: 2, gols_visitante: 2 },
  ])
  assert.match(jornal, /Jornal da rodada/)
  assert.match(jornal, /Palmeiras 4 x 0 Santos/)
  assert.match(jornal, /8 gols/)
})

console.log(`\n${ok} testes da rodada simultânea passaram`)
