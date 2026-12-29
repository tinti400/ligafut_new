// Testes da escalação do técnico no ProLiga Manager (lógica pura).
// Roda com: node scripts/teste-manager-escalacao.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

let mod
try {
  mod = await import('../src/utils/managerEscalacao.ts')
} catch {
  const src = readFileSync(new URL('../src/utils/managerEscalacao.ts', import.meta.url), 'utf8')
    .replace(/export type [\\s\\S]*?\\n}\\n/g, '')
    .replace(/: [A-Za-z<>\\[\\]| ]+(?=[,)])/g, '')
    .replace(/: [A-Za-z]+(?= \\{)/g, '')
  const dir = mkdtempSync(join(tmpdir(), 'escalacao-'))
  const arquivo = join(dir, 'mod.mjs')
  writeFileSync(arquivo, src)
  mod = await import(pathToFileURL(arquivo).href)
}
const {
  slotsDaFormacao, penalidadePosicao, compativel, overallEfetivo,
  validarEscalacao, forcaDaEscalacao, autoEscalar, escalacaoSalva, MAX_RESERVAS,
  validarSubstituicoes, filtrarSubstituicoesValidas, MAX_SUBSTITUICOES,
  FORMACOES_MANAGER, coordenadasCampinho, trocarTitularReserva, posicionarJogadoresCampinho,
} = mod

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log('ok -', nome) }

// Elenco sintético no padrão real: 2 GOL, 8 DEF, 7 MEI, 6 ATA.
const setorDe = { GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF', VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA' }
const mk = (id, posicao, overall, extra = {}) =>
  ({ id, nome: id, posicao, setor: setorDe[posicao], overall, ...extra })
const elenco = [
  mk('gol1', 'GOL', 80), mk('gol2', 'GOL', 74),
  mk('ld1', 'LD', 78), mk('ld2', 'LD', 72),
  mk('zag1', 'ZAG', 82), mk('zag2', 'ZAG', 79), mk('zag3', 'ZAG', 76), mk('zag4', 'ZAG', 71),
  mk('le1', 'LE', 80), mk('le2', 'LE', 73),
  mk('vol1', 'VOL', 81), mk('vol2', 'VOL', 75),
  mk('mc1', 'MC', 80), mk('mc2', 'MC', 77), mk('mc3', 'MC', 72),
  mk('mei1', 'MEI', 83), mk('mei2', 'MEI', 74),
  mk('pe1', 'PE', 79), mk('pd1', 'PD', 78),
  mk('ata1', 'ATA', 84), mk('ata2', 'ATA', 80), mk('ata3', 'ATA', 76), mk('ata4', 'ATA', 70),
]

t('toda formação tem 11 slots e 1 goleiro', () => {
  for (const f of ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2']) {
    const slots = slotsDaFormacao(f)
    assert.equal(slots.length, 11, f)
    assert.equal(slots.filter((s) => s.posicao === 'GOL').length, 1, f)
  }
  assert.deepEqual(slotsDaFormacao('4-3-3').map((s) => s.rotulo),
    ['GOL', 'LD', 'ZAG 1', 'ZAG 2', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'ATA', 'PD'])
})

t('penalidade: exata 0, setor 1, vizinho 3, goleiro incompatível', () => {
  assert.equal(penalidadePosicao('ZAG', 'ZAG'), 0)
  assert.equal(penalidadePosicao('ZAG', 'LD'), 1)
  assert.equal(penalidadePosicao('VOL', 'ZAG'), 3)
  assert.equal(penalidadePosicao('MEI', 'ATA'), 3)
  assert.equal(penalidadePosicao('PE', 'MEI'), 3)
  assert.equal(penalidadePosicao('ATA', 'ZAG'), null)
  assert.equal(penalidadePosicao('ZAG', 'ATA'), null)
  assert.equal(penalidadePosicao('GOL', 'ATA'), null)
  assert.equal(penalidadePosicao('ATA', 'GOL'), null)
  assert.equal(compativel('MC', 'VOL'), true)
  assert.equal(overallEfetivo(mk('x', 'ZAG', 82), 'LD'), 81)
})

t('autoEscalar fecha XI válido em toda formação, com banco', () => {
  for (const f of ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2']) {
    const esc = autoEscalar(elenco, f)
    const v = validarEscalacao(elenco, esc)
    assert.equal(v.ok, true, `${f}: ${v.erros.join('; ')}`)
    assert.equal(esc.reservas.length, MAX_RESERVAS)
    assert.equal(new Set([...esc.titulares, ...esc.reservas]).size, 23)
  }
})

t('autoEscalar põe os melhores: goleiro e craques titulares', () => {
  const esc = autoEscalar(elenco, '4-3-3')
  assert.equal(esc.titulares[0], 'gol1')
  for (const craque of ['zag1', 'le1', 'vol1', 'mei1', 'ata1']) {
    assert.ok(esc.titulares.includes(craque), craque)
  }
})

t('validar barra repetido, falta, incompatível e 2 goleiros', () => {
  const boa = autoEscalar(elenco, '4-4-2')
  const repetida = { ...boa, titulares: [...boa.titulares] }
  repetida.titulares[10] = repetida.titulares[9]
  assert.equal(validarEscalacao(elenco, repetida).ok, false)

  const faltando = { ...boa, titulares: [...boa.titulares] }
  faltando.titulares[3] = null
  assert.ok(validarEscalacao(elenco, faltando).erros.some((e) => e.includes('Falta')))

  const goleiroAtaque = { ...boa, titulares: [...boa.titulares] }
  goleiroAtaque.titulares[9] = 'gol2'
  assert.equal(validarEscalacao(elenco, goleiroAtaque).ok, false)

  const bancoRepetido = { ...boa, reservas: [boa.titulares[0]] }
  assert.equal(validarEscalacao(elenco, bancoRepetido).ok, false)

  const bancoGrande = { ...boa, reservas: [...boa.reservas, 'extra'] }
  assert.equal(validarEscalacao(elenco, bancoGrande).ok, false)
})

t('força cai quando improvisa fora da posição', () => {
  const natural = autoEscalar(elenco, '4-3-3')
  const improvisada = { ...natural, titulares: [...natural.titulares] }
  // Troca o LD natural por um volante improvisado de overall parecido.
  const slots = slotsDaFormacao('4-3-3')
  improvisada.titulares[slots.findIndex((s) => s.posicao === 'LD')] = 'vol2' // 75 - 3 = 72 efetivo
  improvisada.titulares[slots.findIndex((s) => s.posicao === 'LE')] = 'mc3' // 72 - 3 = 69 efetivo
  improvisada.reservas = natural.reservas.filter((id) => id !== 'vol2' && id !== 'mc3')
  assert.ok(forcaDaEscalacao(elenco, improvisada) < forcaDaEscalacao(elenco, natural))
})

t('escalacaoSalva respeita titular/reserva/posição gravados', () => {
  const salvo = elenco.map((j) => ({ ...j, titular: false, reserva: false, posicao_escalacao: null }))
  const xi = autoEscalar(elenco, '4-2-3-1')
  const slots = slotsDaFormacao('4-2-3-1')
  xi.titulares.forEach((id, i) => {
    const j = salvo.find((x) => x.id === id)
    j.titular = true
    j.posicao_escalacao = slots[i].posicao
  })
  xi.reservas.slice(0, 7).forEach((id) => { salvo.find((x) => x.id === id).reserva = true })
  const lida = escalacaoSalva(salvo, '4-2-3-1')
  assert.deepEqual(lida.titulares, xi.titulares)
  assert.deepEqual(lida.reservas, xi.reservas.slice(0, 7))
  assert.equal(validarEscalacao(salvo, lida).ok, true)
})

t('escalacaoSalva sem posição gravada ainda fecha XI válido', () => {
  const legado = elenco.map((j, i) => ({ ...j, titular: i % 2 === 0, reserva: i % 2 === 1 }))
  const lida = escalacaoSalva(legado, '5-3-2')
  assert.equal(validarEscalacao(legado, lida).ok, true, validarEscalacao(legado, lida).erros.join('; '))
})

t('substituições planejadas: valida sai titular, entra banco, minuto e teto', () => {
  const esc = autoEscalar(elenco, '4-4-2')
  const sai = esc.titulares.find(Boolean)
  const entra = esc.reservas[0]
  assert.equal(validarSubstituicoes(elenco, esc,
    [{ sai_id: sai, entra_id: entra, minuto: 60 }]).ok, true)
  // quem sai tem que ser titular
  assert.equal(validarSubstituicoes(elenco, esc,
    [{ sai_id: entra, entra_id: esc.reservas[1], minuto: 60 }]).ok, false)
  // quem entra tem que estar no banco
  const fora = elenco.find((j) => !esc.titulares.includes(j.id) && !esc.reservas.includes(j.id))
  if (fora) {
    assert.equal(validarSubstituicoes(elenco, esc,
      [{ sai_id: sai, entra_id: fora.id, minuto: 60 }]).ok, false)
  }
  // minuto fora da faixa e repetição
  assert.equal(validarSubstituicoes(elenco, esc,
    [{ sai_id: sai, entra_id: entra, minuto: 0 }]).ok, false)
  assert.equal(validarSubstituicoes(elenco, esc, [
    { sai_id: sai, entra_id: entra, minuto: 60 },
    { sai_id: sai, entra_id: esc.reservas[1], minuto: 70 },
  ]).ok, false)
  // filtro descarta o que a escalação não sustenta
  const filtradas = filtrarSubstituicoesValidas(elenco, esc, [
    { sai_id: sai, entra_id: entra, minuto: 60 },
    { sai_id: entra, entra_id: esc.reservas[1], minuto: 70 },
  ])
  assert.equal(filtradas.length, 1)
  assert.equal(MAX_SUBSTITUICOES, 5)
})

t('13 formações disponíveis, todas com 11 slots, 1 goleiro e XI válido', () => {
  assert.equal(FORMACOES_MANAGER.length, 13)
  for (const f of FORMACOES_MANAGER) {
    const slots = slotsDaFormacao(f)
    assert.equal(slots.length, 11, f)
    assert.equal(slots.filter((x) => x.posicao === 'GOL').length, 1, f)
    const esc = autoEscalar(elenco, f)
    assert.equal(validarEscalacao(elenco, esc).ok, true, f)
  }
})

t('campinho: coordenadas dentro do campo, goleiro embaixo, ataque em cima', () => {
  for (const f of FORMACOES_MANAGER) {
    const coords = coordenadasCampinho(f)
    assert.equal(coords.length, 11, f)
    for (const c of coords) {
      assert.ok(c.x > 0 && c.x < 100 && c.y > 0 && c.y < 100, f)
    }
    assert.equal(coords[0].y, 92, f) // goleiro
    assert.ok(coords[10].y < 20, f) // último slot é ataque
  }
  // 4-2-3-1: linha de 2 volantes centrada
  const c = coordenadasCampinho('4-2-3-1')
  assert.deepEqual([c[5].x, c[6].x], [100 / 3, 200 / 3])
})

t('troca titular x reserva clicando: entra, sai pro banco, incompatível não troca', () => {
  const esc = autoEscalar(elenco, '4-3-3')
  const slotAta = slotsDaFormacao('4-3-3').findIndex((x) => x.posicao === 'ATA')
  const reservaAta = esc.reservas
    .map((id) => elenco.find((j) => j.id === id))
    .find((j) => j.posicao === 'ATA')
  const titularAntes = esc.titulares[slotAta]
  const nova = trocarTitularReserva(elenco, esc, slotAta, reservaAta.id)
  assert.equal(nova.titulares[slotAta], reservaAta.id)
  assert.ok(nova.reservas.includes(titularAntes))
  assert.ok(!nova.reservas.includes(reservaAta.id))
  assert.equal(validarEscalacao(elenco, nova).ok, true)
  // atacante no gol: null, nada muda
  assert.equal(trocarTitularReserva(elenco, esc, 0, reservaAta.id), null)
  // quem já é titular não "entra" de novo
  assert.equal(trocarTitularReserva(elenco, esc, slotAta, titularAntes), null)
})


t('campinho ao vivo: 11 encaixados nos slots, posição salva manda', () => {
  const esc = autoEscalar(elenco, '4-3-3')
  const slots = slotsDaFormacao('4-3-3')
  const titulares = esc.titulares.map((id, i) => ({
    ...elenco.find((j) => j.id === id), posicao_escalacao: slots[i].posicao,
  })).reverse() // ordem do banco não pode bagunçar o desenho
  const posicionados = posicionarJogadoresCampinho(titulares, '4-3-3')
  assert.equal(posicionados.length, 11)
  assert.equal(new Set(posicionados.map((p) => p.slot.rotulo)).size, 11)
  for (const p of posicionados) {
    assert.equal(p.slot.posicao, p.jogador.posicao_escalacao)
    assert.ok(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100)
  }
  assert.equal(posicionados.find((p) => p.slot.posicao === 'GOL').y, 92)
  assert.ok(posicionados.filter((p) => p.slot.setor === 'ATA')
    .every((p) => p.y < 20))
})

console.log(`\n${ok} testes de escalação passaram`)
