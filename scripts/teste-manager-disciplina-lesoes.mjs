// Testes de disciplina e lesões (Bruno, 2026-12-29): 3 amarelos ou
// vermelho suspendem do próximo jogo; lesões por calendário com
// gravidade aleatória; motor ao vivo com posse/bola e machucado.
// Roda com: node scripts/teste-manager-disciplina-lesoes.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'disciplina-'))
for (const nome of ['managerDisciplina', 'managerRegras', 'managerPartidaAoVivo', 'managerRodadaAoVivo']) {
  const src = readFileSync(new URL(`../src/utils/${nome}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  writeFileSync(join(dir, `${nome}.mjs`),
    outputText.replace(/from '(\.\/manager\w+)'/g, "from '$1.mjs'"))
}
const disciplina = await import(pathToFileURL(join(dir, 'managerDisciplina.mjs')).href)
const regras = await import(pathToFileURL(join(dir, 'managerRegras.mjs')).href)
const aoVivo = await import(pathToFileURL(join(dir, 'managerPartidaAoVivo.mjs')).href)
const rodada = await import(pathToFileURL(join(dir, 'managerRodadaAoVivo.mjs')).href)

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
const jogo = (rodadaJogo, eventos, competicao = 'Paulistão') => ({
  competicao, temporada: 2026, rodada: rodadaJogo,
  mandante_id: 'pal', visitante_id: 'adv',
  gols_mandante: 1, gols_visitante: 0, eventos_partida: eventos,
})
const amarelo = (id, minuto = 30) => ({
  tipo: 'cartao_amarelo', clube_id: 'pal', jogador_id: id, nome: id, minuto,
})

t('3 amarelos suspendem do próximo jogo e zeram depois de cumprir', () => {
  const jogos = [jogo(1, [amarelo('a')]), jogo(2, [amarelo('a')]), jogo(3, [amarelo('a')])]
  const pendentes = disciplina.suspensosPendentes(jogos, 'pal', 'Paulistão')
  assert.equal(pendentes.size, 1)
  assert.match(pendentes.get('a').detalhe, /3 amarelos/)
  const depois = [...jogos, jogo(4, [])]
  assert.equal(disciplina.suspensosPendentes(depois, 'pal', 'Paulistão').size, 0)
})

t('vermelho suspende do próximo jogo; outra competição não', () => {
  const jogos = [jogo(1, [{
    tipo: 'cartao_vermelho', clube_id: 'pal', jogador_id: 'b', nome: 'b', minuto: 70,
  }])]
  assert.equal(disciplina.suspensosPendentes(jogos, 'pal', 'Paulistão').size, 1)
  assert.equal(disciplina.suspensosPendentes(jogos, 'pal', 'Libertadores').size, 0)
})

t('amarelo do segundo amarelo não acumula pra suspensão por 3', () => {
  const jogos = [
    jogo(1, [amarelo('a')]), jogo(2, [amarelo('a')]),
    jogo(3, [amarelo('a', 80), {
      tipo: 'cartao_vermelho', clube_id: 'pal', jogador_id: 'a', nome: 'a',
      minuto: 80, segundo_amarelo: true,
    }]),
    jogo(4, []), // cumpriu a do vermelho
    jogo(5, [amarelo('a')]), // esse é o 3º acumulado de verdade
  ]
  const pendentes = disciplina.suspensosPendentes(jogos, 'pal', 'Paulistão')
  assert.match(pendentes.get('a').detalhe, /3 amarelos/)
})

t('lesão ativa pelo calendário até a data de retorno', () => {
  const jogos = [jogo(1, [{
    tipo: 'lesao', clube_id: 'pal', jogador_id: 'c', nome: 'c', minuto: 20,
    lesao_rotulo: 'lesão muscular', dias_fora: 21, retorno_data: '2026-02-10',
  }], 'Libertadores')]
  assert.equal(disciplina.lesionadosAtivos(jogos, 'pal', '2026-02-09').size, 1)
  assert.equal(disciplina.lesionadosAtivos(jogos, 'pal', '2026-02-10').size, 0)
  // Lesão vale em qualquer competição.
  const ind = disciplina.indisponiveisParaPartida(jogos, 'pal', 'Paulistão', '2026-02-01')
  assert.equal(ind.get('c').motivo, 'lesionado')
})

t('gravidades de lesão: leve comum, gravíssima 6/8/10 meses rara', () => {
  const rand = randSemeado(42)
  const contagem = { leve: 0, media: 0, grave: 0, gravissima: 0 }
  for (let i = 0; i < 4000; i++) {
    const lesao = disciplina.sortearLesao('Jogador', rand)
    contagem[lesao.tipo]++
    if (lesao.tipo === 'leve') assert.ok(lesao.dias_fora >= 5 && lesao.dias_fora <= 10)
    if (lesao.tipo === 'media') assert.ok(lesao.dias_fora >= 14 && lesao.dias_fora <= 28)
    if (lesao.tipo === 'grave') assert.ok(lesao.dias_fora >= 60 && lesao.dias_fora <= 90)
    if (lesao.tipo === 'gravissima') assert.ok([180, 240, 300].includes(lesao.dias_fora))
    assert.ok(lesao.narracao.includes('Jogador'))
  }
  assert.ok(contagem.leve > contagem.media && contagem.media > contagem.grave)
  assert.ok(contagem.gravissima > 80 && contagem.gravissima < 340, JSON.stringify(contagem))
})

t('adicionarDias cruza mês e ano', () => {
  assert.equal(disciplina.adicionarDias('2026-01-28', 7), '2026-02-04')
  assert.equal(disciplina.adicionarDias('2026-12-20', 180), '2027-06-18')
})

const elenco = (clubeId, forca) => Array.from({ length: 18 }, (_, i) => ({
  id: `${clubeId}-${i}`, clube_id: clubeId, nome: `Jogador ${i}`,
  posicao: ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'ATA', 'PD'][i] || 'MC',
  overall: forca, titular: i < 11, reserva: i >= 11,
}))

t('simularPartida gera lesão rara e lesionado não marca depois', () => {
  const rand = randSemeado(7)
  let lesoes = 0
  for (let i = 0; i < 600; i++) {
    const partida = regras.simularPartida(
      { id: 'pal', nome: 'Palmeiras', divisao: 'A', forca: 78 },
      { id: 'adv', nome: 'Rival', divisao: 'A', forca: 76 },
      elenco('pal', 78), elenco('adv', 76), [], [], rand)
    for (const evento of partida.eventos.filter((e) => e.tipo === 'lesao')) {
      lesoes++
      assert.ok(evento.dias_fora >= 5 && evento.narracao)
      assert.ok(!partida.artilheiros.some((g) =>
        g.jogador_id === evento.jogador_id && g.minuto >= evento.minuto))
    }
  }
  // ~0,22 por time por jogo: 600 jogos, 2 times => ~264 lesões.
  assert.ok(lesoes > 150 && lesoes < 420, `lesões=${lesoes}`)
})

t('motor ao vivo: posse/bola andam, narração existe, machucado não finaliza', () => {
  const rand = randSemeado(99)
  let estado = aoVivo.criarPartidaAoVivo({
    mandante: { id: 'pal', nome: 'Palmeiras', divisao: 'A', forca: 80, formacao: '4-3-3' },
    visitante: { id: 'adv', nome: 'Rival', divisao: 'A', forca: 74, formacao: '4-4-2' },
    elencoMandante: elenco('pal', 80), elencoVisitante: elenco('adv', 74),
  })
  const posicoesBola = new Set()
  let narracoes = 0
  while (!estado.encerrada) {
    const resultado = aoVivo.avancarMinuto(estado, rand)
    estado = resultado.estado
    posicoesBola.add(`${Math.round(estado.posse.x)},${Math.round(estado.posse.y)}`)
    assert.ok(estado.posse.x >= 0 && estado.posse.x <= 100)
    assert.ok(estado.posse.y >= 0 && estado.posse.y <= 100)
    assert.ok(estado.posse.narracao.length > 5)
    narracoes += resultado.eventos.filter((e) => e.tipo === 'posse').length
    for (const chance of estado.chances) {
      const machucado = [...estado.mandante.jogadores, ...estado.visitante.jogadores]
        .find((j) => j.id === chance.jogador_id)
      const lesao = estado.eventos.find((e) =>
        e.tipo === 'lesao' && e.jogador_id === chance.jogador_id)
      if (lesao) assert.ok(chance.minuto <= lesao.minuto, 'machucado finalizou depois')
      assert.ok(machucado)
    }
  }
  assert.ok(posicoesBola.size > 20, `bola quase não andou: ${posicoesBola.size}`)
  assert.equal(narracoes, 90)
})

t('notificação de lesão embaixo do escudo', () => {
  const notificacoes = rodada.notificacoesDoLado({
    competicao: 'Paulistão', rodada: 1, mandante_id: 'pal', visitante_id: 'adv',
    gols_mandante: 0, gols_visitante: 0, artilheiros: [],
    eventos_partida: [{
      tipo: 'lesao', clube_id: 'pal', jogador_id: 'x', nome: 'Craque',
      minuto: 33, lesao_rotulo: 'lesão muscular', dias_fora: 21,
    }],
  }, 'pal', 90)
  assert.equal(notificacoes.length, 1)
  assert.match(notificacoes[0].texto, /🩹 Craque 33'.*21 dias fora/)
})

console.log(`\n${ok} testes de disciplina/lesões passaram`)
