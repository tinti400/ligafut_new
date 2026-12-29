// Testes da janela de pênaltis estilo Brasfoot (lógica pura).
// Roda com: node scripts/teste-manager-penaltis.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'penaltis-'))
const src = readFileSync(new URL('../src/utils/managerPenaltis.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
writeFileSync(join(dir, 'managerPenaltis.mjs'), outputText)
const {
  criarDisputaPenaltis, executarCobrancaPenalti, cobradoresDisponiveis,
  chanceErroPenalti, chanceDefesaPenalti, sortearZonaPenalti, ZONAS_PENALTI,
} = await import(pathToFileURL(join(dir, 'managerPenaltis.mjs')).href)

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log(`ok - ${nome}`) }

const randSemeado = (sementeInicial) => {
  let semente = sementeInicial >>> 0
  return () => {
    semente = (semente + 0x6d2b79f5) >>> 0
    let z = semente
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// Rand roteirizado: valores na ordem em que o motor consome
// (erro? defesa? trave?). 0.99 = nunca erra/defende; 0 = sempre.
const randRoteiro = (valores) => {
  let i = 0
  return () => valores[Math.min(i++, valores.length - 1)]
}

const entrada = (clubeId, extra = {}) => ({
  clube_id: clubeId,
  jogador_id: `${clubeId}-cobrador`,
  nome: `Cobrador ${clubeId}`,
  posicao: 'ATA',
  overall_cobrador: 80,
  zona: 'direita_baixo',
  zona_goleiro: 'direita_baixo',
  goleiro_id: 'gol-adversario',
  goleiro_nome: 'Goleirão',
  overall_goleiro: 78,
  ...extra,
})

const GOL = () => randRoteiro([0.99, 0.99])
const DEFESA = () => randRoteiro([0.99, 0])
const FORA = () => randRoteiro([0, 0.99])

t('disputa começa 0x0, mandante bate primeiro, alterna a vez', () => {
  let e = criarDisputaPenaltis('casa', 'fora')
  assert.equal(e.vez_clube_id, 'casa')
  assert.equal(e.encerrada, false)
  e = executarCobrancaPenalti(e, entrada('casa'), GOL()).estado
  assert.equal(e.gols_mandante, 1)
  assert.equal(e.vez_clube_id, 'fora')
  e = executarCobrancaPenalti(e, entrada('fora'), DEFESA()).estado
  assert.equal(e.gols_visitante, 0)
  assert.equal(e.vez_clube_id, 'casa')
  assert.equal(e.cobrancas.length, 2)
  assert.equal(e.cobrancas[1].resultado, 'defesa')
})

t('cobrança fora da vez e depois do fim é recusada sem alterar', () => {
  const e = criarDisputaPenaltis('casa', 'fora')
  const r = executarCobrancaPenalti(e, entrada('fora'), GOL())
  assert.equal(r.cobranca, null)
  assert.equal(r.estado, e)
})

t('decisão antecipada: 3x0 com 2 cobranças restantes encerra', () => {
  let e = criarDisputaPenaltis('casa', 'fora')
  // 3 rodadas: casa marca todas, fora perde todas -> 3x0 e só
  // restam 2 cobranças pro fora na série: acabou sem bater o resto.
  for (const [clube, rand] of [
    ['casa', GOL()], ['fora', DEFESA()], ['casa', GOL()],
    ['fora', DEFESA()], ['casa', GOL()],
  ]) e = executarCobrancaPenalti(e, entrada(clube), rand).estado
  assert.equal(e.encerrada, false) // fora ainda alcança o empate
  e = executarCobrancaPenalti(e, entrada('fora'), DEFESA()).estado
  assert.equal(e.encerrada, true)
  assert.equal(e.vencedor_id, 'casa')
  assert.equal(e.cobrancas.length, 6)
  assert.equal(e.vez_clube_id, null)
})

t('série de 5 empatada vai pra morte súbita e decide com cobranças iguais', () => {
  let e = criarDisputaPenaltis('casa', 'fora')
  for (let i = 0; i < 5; i++) {
    e = executarCobrancaPenalti(e, entrada('casa'), GOL()).estado
    e = executarCobrancaPenalti(e, entrada('fora'), GOL()).estado
  }
  assert.equal(e.encerrada, false)
  assert.equal(e.morte_subita, true)
  assert.equal(e.gols_mandante, 5)
  // Morte súbita: casa marca, fora ainda tem a dele — não encerra.
  e = executarCobrancaPenalti(e, entrada('casa'), GOL()).estado
  assert.equal(e.encerrada, false)
  e = executarCobrancaPenalti(e, entrada('fora'), FORA()).estado
  assert.equal(e.encerrada, true)
  assert.equal(e.vencedor_id, 'casa')
})

t('visitante também vence (série completa desigual)', () => {
  let e = criarDisputaPenaltis('casa', 'fora')
  for (let i = 0; i < 4; i++) {
    e = executarCobrancaPenalti(e, entrada('casa'), GOL()).estado
    e = executarCobrancaPenalti(e, entrada('fora'), GOL()).estado
  }
  e = executarCobrancaPenalti(e, entrada('casa'), DEFESA()).estado
  assert.equal(e.encerrada, false) // 4x4, fora ainda bate
  e = executarCobrancaPenalti(e, entrada('fora'), GOL()).estado
  assert.equal(e.encerrada, true)
  assert.equal(e.vencedor_id, 'fora')
})

t('probabilidades: ângulo erra mais e defende menos; meio o inverso', () => {
  assert.ok(chanceErroPenalti('esquerda_alto', 80) > chanceErroPenalti('direita_baixo', 80))
  assert.ok(chanceErroPenalti('direita_baixo', 80) > chanceErroPenalti('meio_baixo', 80))
  assert.ok(chanceDefesaPenalti('meio_baixo', 'meio_baixo', 80, 78) >
    chanceDefesaPenalti('direita_baixo', 'direita_baixo', 80, 78))
  assert.ok(chanceDefesaPenalti('direita_baixo', 'direita_baixo', 80, 78) >
    chanceDefesaPenalti('direita_alto', 'direita_alto', 80, 78))
  // Goleiro longe não pega; cobrador melhor erra menos.
  assert.ok(chanceDefesaPenalti('direita_baixo', 'esquerda_alto', 80, 78) < 0.05)
  assert.ok(chanceErroPenalti('direita_baixo', 90) < chanceErroPenalti('direita_baixo', 65))
  assert.ok(chanceDefesaPenalti('direita_baixo', 'direita_baixo', 80, 90) >
    chanceDefesaPenalti('direita_baixo', 'direita_baixo', 80, 65))
})

t('calibração: conversão geral perto de 75% com zonas sorteadas', () => {
  const rand = randSemeado(42)
  let gols = 0; const total = 20000
  for (let i = 0; i < total; i++) {
    const e = criarDisputaPenaltis('casa', 'fora')
    const r = executarCobrancaPenalti(e, entrada('casa', {
      zona: sortearZonaPenalti(rand),
      zona_goleiro: sortearZonaPenalti(rand),
      overall_cobrador: 78, overall_goleiro: 78,
    }), rand)
    if (r.cobranca.resultado === 'gol') gols++
  }
  const taxa = gols / total
  assert.ok(taxa > 0.68 && taxa < 0.83, `conversão ${taxa}`)
})

t('cobradores disponíveis: quem já bateu sai da fila; fila recomeça', () => {
  let e = criarDisputaPenaltis('casa', 'fora')
  const emCampo = [{ id: 'a' }, { id: 'b' }]
  e = executarCobrancaPenalti(e, entrada('casa', { jogador_id: 'a' }), GOL()).estado
  assert.deepEqual(cobradoresDisponiveis(e, 'casa', emCampo).map((j) => j.id), ['b'])
  e = executarCobrancaPenalti(e, entrada('fora'), GOL()).estado
  e = executarCobrancaPenalti(e, entrada('casa', { jogador_id: 'b' }), GOL()).estado
  assert.deepEqual(cobradoresDisponiveis(e, 'casa', emCampo).map((j) => j.id), ['a', 'b'])
})

t('narração e zonas: 6 zonas, texto com nome e resultado', () => {
  assert.equal(ZONAS_PENALTI.length, 6)
  const e = criarDisputaPenaltis('casa', 'fora')
  const r = executarCobrancaPenalti(e, entrada('casa'), GOL())
  assert.match(r.cobranca.narracao, /Cobrador casa/)
  assert.match(r.cobranca.narracao, /GOL/)
  const r2 = executarCobrancaPenalti(r.estado, entrada('fora'), DEFESA())
  assert.match(r2.cobranca.narracao, /DEFESAÇA/)
})

console.log(`\n${ok} testes de pênaltis passando`)
