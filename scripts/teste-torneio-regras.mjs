// Testes das regras do torneio individual FIFANIACOS (tabela, nivelamento,
// blocos, grupos, mata-mata ida/volta + jogo 3, código de inscrição).
// Rodar: node scripts/teste-torneio-regras.mjs
import {
  tabelaTorneio,
  gerarNivelamento,
  dividirBlocos,
  sortearGrupos,
  cruzamentoMataMata,
  gerarIdaVolta,
  vencedorAgregado,
  precisaJogo3,
  codigoInscricao,
} from '../src/utils/torneioRegras.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', JSON.stringify(esperado)); console.log('   obtido:  ', JSON.stringify(obtido)) }
}

const inscrito = (id, nome = id, extra = {}) => ({ id, nome, ...extra })
const jogo = (mandante_id, visitante_id, gols_mandante, gols_visitante, extra = {}) => ({
  fase: 'nivelamento', mandante_id, visitante_id, gols_mandante, gols_visitante, ...extra,
})
const wo = (mandante_id, visitante_id, wo_vencedor_id, extra = {}) => ({
  fase: 'nivelamento', mandante_id, visitante_id,
  gols_mandante: null, gols_visitante: null, status: 'wo', wo_vencedor_id, ...extra,
})

// ---------- tabelaTorneio ----------

// 1) Pontos e linha completa; jogo sem placar não conta
{
  const inscritos = [
    inscrito('a', 'Ana', { pote: 1, bloco: 2, grupo: 'A' }),
    inscrito('b', 'Beto', { pote: 3 }),
    inscrito('c', 'Caio'),
  ]
  const jogos = [
    jogo('a', 'b', 3, 1),
    jogo('b', 'c', 2, 2),
    jogo('a', 'c', null, null, { status: 'agendado' }),
  ]
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('1 ordem por pontos', tabela.map((l) => l.id), ['a', 'c', 'b'])
  confere('1 linha da Ana completa', tabela[0], {
    id: 'a', nome: 'Ana', pote: 1, bloco: 2, grupo: 'A',
    pts: 3, j: 1, v: 1, e: 0, d: 0, gp: 3, gc: 1, sg: 2, wo: 0,
  })
  confere('1 sem pote/bloco/grupo vira null', [tabela[1].pote, tabela[1].bloco, tabela[1].grupo], [null, null, null])
}

// 2) WO: vencedor ganha 3 pts/vitória, perdedor leva derrota + wo, sem gols
{
  const tabela = tabelaTorneio(
    [inscrito('a'), inscrito('b')],
    [wo('a', 'b', 'a')],
  )
  confere('2 WO vencedor', [tabela[0].id, tabela[0].pts, tabela[0].v, tabela[0].gp], ['a', 3, 1, 0])
  confere('2 WO perdedor', [tabela[1].id, tabela[1].pts, tabela[1].d, tabela[1].wo, tabela[1].gc], ['b', 0, 1, 1, 0])
  // WO com placar gravado conta os gols, mas quem decide é o wo_vencedor_id
  const comPlacar = tabelaTorneio(
    [inscrito('a'), inscrito('b')],
    [wo('a', 'b', 'b', { gols_mandante: 3, gols_visitante: 0 })],
  )
  confere('2 WO com placar: vencedor é o wo_vencedor_id', comPlacar[0].id, 'b')
  confere('2 WO com placar: gols contam', [comPlacar[1].gp, comPlacar[1].wo], [3, 1])
  // WO sem vencedor válido não conta
  const invalido = tabelaTorneio(
    [inscrito('a'), inscrito('b')],
    [wo('a', 'b', null), wo('a', 'b', 'zzz')],
  )
  confere('2 WO sem vencedor válido ignorado', invalido.map((l) => l.j), [0, 0])
}

// 3) Menos WO vem antes do saldo: mesmo pts, quem tem WO fica atrás
{
  const inscritos = ['a', 'b', 'c', 'd'].map((id) => inscrito(id))
  const jogos = [
    wo('c', 'a', 'c'),          // a perde por WO
    jogo('a', 'd', 9, 0),       // a goleia: saldo enorme
    jogo('a', 'b', 1, 0),       // a 6 pts, wo 1
    jogo('b', 'c', 1, 0),
    jogo('b', 'd', 1, 0),       // b 6 pts, wo 0, saldo pequeno
  ]
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('3 menos WO antes do saldo', tabela.slice(0, 2).map((l) => l.id), ['b', 'a'])
}

// 4) Saldo vem antes de vitórias
{
  const inscritos = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => inscrito(id))
  const jogos = [
    jogo('a', 'c', 5, 0), jogo('a', 'd', 0, 0), jogo('a', 'e', 0, 0), jogo('a', 'f', 0, 0), // a: 6 pts, 1v, sg 5
    jogo('b', 'c', 1, 0), jogo('b', 'd', 1, 0), jogo('e', 'b', 1, 0),                        // b: 6 pts, 2v, sg 1
  ]
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('4 saldo antes de vitórias', tabela.slice(0, 2).map((l) => l.id), ['a', 'b'])
}

// 5) Vitórias vêm antes de gols pró
{
  const inscritos = ['a', 'b', 'c', 'd', 'e'].map((id) => inscrito(id))
  const jogos = [
    jogo('a', 'c', 2, 1), jogo('a', 'd', 1, 0), jogo('e', 'a', 1, 0),                        // a: 6 pts, 2v, sg 1, gp 3
    jogo('b', 'c', 4, 3), jogo('b', 'd', 0, 0), jogo('b', 'e', 0, 0), jogo('c', 'b', 0, 0),   // b: 6 pts, 1v, sg 1, gp 4
  ]
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('5 vitórias antes de gols pró', tabela.slice(0, 2).map((l) => l.id), ['a', 'b'])
}

// 6) Gols pró desempatam antes do confronto direto
{
  const inscritos = ['a', 'b', 'c', 'd'].map((id) => inscrito(id))
  const jogos = [
    jogo('b', 'a', 1, 0),  // b vence o confronto direto...
    jogo('a', 'c', 4, 2),  // ...mas a tem mais gols pró no total
    jogo('b', 'd', 1, 1),
    jogo('a', 'd', 0, 0),
  ]
  // a: 4 pts, sg 1, 1v, gp 4 | b: 4 pts, sg 1, 1v, gp 2
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('6 gols pró antes do confronto direto', tabela.slice(0, 2).map((l) => l.id), ['a', 'b'])
}

// 7) Confronto direto (pontos) antes do nome
{
  const inscritos = [
    inscrito('zeca', 'Zeca'), inscrito('abel', 'Abel'),
    inscrito('c', 'Caio'), inscrito('d', 'Davi'),
  ]
  const jogos = [
    jogo('zeca', 'abel', 1, 0),
    jogo('zeca', 'd', 0, 0),
    jogo('abel', 'c', 1, 0),
    jogo('abel', 'd', 0, 0),
  ]
  // zeca e abel: 4 pts, sg 1, 1v, gp 1 — zeca venceu o direto
  const tabela = tabelaTorneio(inscritos, jogos)
  confere('7 confronto direto antes do nome', tabela.slice(0, 2).map((l) => l.id), ['zeca', 'abel'])
}

// 8) Nome é o último critério; sem jogos, ordem alfabética
{
  const tabela = tabelaTorneio(
    [inscrito('2', 'Bruno'), inscrito('1', 'ana'), inscrito('3', 'Caio')],
    [],
  )
  confere('8 nome desempata', tabela.map((l) => l.nome), ['ana', 'Bruno', 'Caio'])
  confere('8 tabela vazia', tabelaTorneio([], []), [])
  // jogo com participante fora da lista / contra si mesmo é ignorado
  const estranhos = tabelaTorneio(
    [inscrito('a'), inscrito('b')],
    [jogo('a', 'fantasma', 5, 0), jogo('a', 'a', 5, 0)],
  )
  confere('8 jogos inválidos ignorados', estranhos.map((l) => l.j), [0, 0])
}

// ---------- gerarNivelamento ----------

function conferirNivelamento(nome, inscritos, alvo) {
  const jogos = gerarNivelamento(inscritos)
  const grau = new Map(inscritos.map((i) => [i.id, 0]))
  const pares = new Set()
  let repetido = false
  let faseOk = true
  for (const j of jogos) {
    grau.set(j.mandante_id, grau.get(j.mandante_id) + 1)
    grau.set(j.visitante_id, grau.get(j.visitante_id) + 1)
    const chave = [j.mandante_id, j.visitante_id].sort().join('x')
    if (pares.has(chave)) repetido = true
    pares.add(chave)
    if (j.fase !== 'nivelamento' || j.mandante_id === j.visitante_id) faseOk = false
  }
  confere(`${nome}: todos com ${alvo} jogos`, [...grau.values()].every((g) => g === alvo), true)
  confere(`${nome}: sem par repetido`, repetido, false)
  confere(`${nome}: fase e lados ok`, faseOk, true)
  confere(`${nome}: total de jogos`, jogos.length, (inscritos.length * alvo) / 2)
  return jogos
}

function adversariosPorPote(inscritos, jogos) {
  const poteDe = new Map(inscritos.map((i) => [i.id, i.pote ?? null]))
  const contagem = new Map(inscritos.map((i) => [i.id, new Map()]))
  for (const j of jogos) {
    for (const [eu, outro] of [[j.mandante_id, j.visitante_id], [j.visitante_id, j.mandante_id]]) {
      const mapa = contagem.get(eu)
      mapa.set(poteDe.get(outro), (mapa.get(poteDe.get(outro)) ?? 0) + 1)
    }
  }
  return contagem
}

{
  // Regulamento cheio: 80 jogadores, 16 por pote → 10 jogos, 2 por pote
  const inscritos = []
  for (let pote = 1; pote <= 5; pote++) {
    for (let i = 1; i <= 16; i++) inscritos.push(inscrito(`p${pote}-${i}`, `Jogador ${pote}-${i}`, { pote }))
  }
  const jogos = conferirNivelamento('9 nivelamento 80 (5 potes x 16)', inscritos, 10)
  const porPote = adversariosPorPote(inscritos, jogos)
  confere(
    '9 exatamente 2 adversários de cada pote',
    [...porPote.values()].every((mapa) => [1, 2, 3, 4, 5].every((p) => mapa.get(p) === 2)),
    true,
  )
  const mandos = new Map(inscritos.map((i) => [i.id, 0]))
  jogos.forEach((j) => mandos.set(j.mandante_id, mandos.get(j.mandante_id) + 1))
  confere('9 metade dos jogos em casa', [...mandos.values()].every((m) => m === 5), true)
  confere('9 determinístico', gerarNivelamento(inscritos), jogos)
  confere('9 independe da ordem de entrada', gerarNivelamento([...inscritos].reverse()), jogos)
}

{
  // 20 jogadores, 4 por pote: ainda dá 2 por pote
  const inscritos = []
  for (let pote = 1; pote <= 5; pote++) {
    for (let i = 1; i <= 4; i++) inscritos.push(inscrito(`p${pote}-${i}`, `J${pote}-${i}`, { pote }))
  }
  const jogos = conferirNivelamento('10 nivelamento 20 (5 potes x 4)', inscritos, 10)
  const porPote = adversariosPorPote(inscritos, jogos)
  confere(
    '10 exatamente 2 de cada pote',
    [...porPote.values()].every((mapa) => [1, 2, 3, 4, 5].every((p) => mapa.get(p) === 2)),
    true,
  )
}

{
  // Menos potes: 3 potes x 10 → alvo continua 10, pelo menos 2 de cada pote
  const inscritos = []
  for (let pote = 1; pote <= 3; pote++) {
    for (let i = 1; i <= 10; i++) inscritos.push(inscrito(`p${pote}-${i}`, `J${pote}-${i}`, { pote }))
  }
  const jogos = conferirNivelamento('11 nivelamento 30 (3 potes)', inscritos, 10)
  const porPote = adversariosPorPote(inscritos, jogos)
  confere(
    '11 pelo menos 2 de cada pote existente',
    [...porPote.values()].every((mapa) => [1, 2, 3].every((p) => (mapa.get(p) ?? 0) >= 2)),
    true,
  )
}

{
  // Sem pote, poucos jogadores e casos de borda
  const semPote = Array.from({ length: 16 }, (_, i) => inscrito(`j${i}`))
  conferirNivelamento('12 nivelamento 16 sem pote', semPote, 10)
  const onze = Array.from({ length: 11 }, (_, i) => inscrito(`j${i}`))
  conferirNivelamento('12 nivelamento 11 = todos contra todos', onze, 10)
  const oito = Array.from({ length: 8 }, (_, i) => inscrito(`j${i}`))
  conferirNivelamento('12 nivelamento 8 = todos contra todos', oito, 7)
  confere('12 um jogador, nenhum jogo', gerarNivelamento([inscrito('a')]), [])
  confere('12 nenhum jogador', gerarNivelamento([]), [])
  confere('12 dois jogadores, um jogo', gerarNivelamento([inscrito('a'), inscrito('b')]).length, 1)
  // Potes desiguais: grau alvo se mantém mesmo sem dar 2 por pote
  const desiguais = [
    ...Array.from({ length: 40 }, (_, i) => inscrito(`a${i}`, `A${i}`, { pote: 1 })),
    ...Array.from({ length: 10 }, (_, i) => inscrito(`b${i}`, `B${i}`, { pote: 2 })),
    ...Array.from({ length: 10 }, (_, i) => inscrito(`c${i}`, `C${i}`, { pote: 3 })),
  ]
  conferirNivelamento('12 nivelamento potes desiguais (60)', desiguais, 10)
}

// ---------- dividirBlocos ----------

{
  const tabela = Array.from({ length: 35 }, (_, i) => ({ id: `j${i + 1}` }))
  const blocos = dividirBlocos(tabela)
  confere('13 blocos de 16', [16, 16, 3].map((_, b) => blocos.filter((x) => x.bloco === b + 1).length), [16, 16, 3])
  confere('13 posição geral 1-based', [blocos[0], blocos[15], blocos[16], blocos[34]], [
    { id: 'j1', bloco: 1, posicao: 1 },
    { id: 'j16', bloco: 1, posicao: 16 },
    { id: 'j17', bloco: 2, posicao: 17 },
    { id: 'j35', bloco: 3, posicao: 35 },
  ])
  confere('13 tabela vazia', dividirBlocos([]), [])
}

// ---------- sortearGrupos ----------

{
  const bloco = Array.from({ length: 16 }, (_, i) =>
    inscrito(`j${String(i + 1).padStart(2, '0')}`, `Jogador ${i + 1}`, { bloco: 1 }))
  const sorteio = sortearGrupos(bloco, 'fifaniacos-2026')
  const tamanhos = ['A', 'B', 'C', 'D'].map((g) => sorteio.grupos.filter((x) => x.grupo === g).length)
  confere('14 grupos A-D de 4', tamanhos, [4, 4, 4, 4])
  confere('14 todos sorteados uma vez', new Set(sorteio.grupos.map((g) => g.id)).size, 16)
  confere('14 jogos todos-contra-todos (6 por grupo)', sorteio.jogos.length, 24)
  const grupoDe = new Map(sorteio.grupos.map((g) => [g.id, g.grupo]))
  confere(
    '14 jogo só dentro do grupo, fase grupos',
    sorteio.jogos.every((j) =>
      j.fase === 'grupos' && j.bloco === 1 &&
      grupoDe.get(j.mandante_id) === j.grupo && grupoDe.get(j.visitante_id) === j.grupo),
    true,
  )
  const pares = new Set(sorteio.jogos.map((j) => [j.mandante_id, j.visitante_id].sort().join('x')))
  confere('14 sem par repetido', pares.size, 24)
  confere('14 mesma seed, mesmo sorteio', sortearGrupos(bloco, 'fifaniacos-2026'), sorteio)
  confere('14 independe da ordem de entrada', sortearGrupos([...bloco].reverse(), 'fifaniacos-2026'), sorteio)
  const outraSeed = sortearGrupos(bloco, 'outra-seed')
  confere('14 seed diferente muda o sorteio', JSON.stringify(outraSeed.grupos) !== JSON.stringify(sorteio.grupos), true)

  // Resto distribui: 18 → 5,5,4,4 e jogos 10+10+6+6
  const bloco18 = Array.from({ length: 18 }, (_, i) => inscrito(`j${i}`, `J${i}`, { bloco: 2 }))
  const sorteio18 = sortearGrupos(bloco18, 'seed-18')
  confere(
    '14 resto distribui (18 → 5,5,4,4)',
    ['A', 'B', 'C', 'D'].map((g) => sorteio18.grupos.filter((x) => x.grupo === g).length),
    [5, 5, 4, 4],
  )
  confere('14 jogos com resto', sorteio18.jogos.length, 32)

  // Pouca gente: só os grupos necessários
  const sorteio3 = sortearGrupos(bloco.slice(0, 3), 'seed-3')
  confere('14 três jogadores, três grupos de 1', sorteio3.grupos.map((g) => g.grupo).sort(), ['A', 'B', 'C'])
  confere('14 grupo de 1 não gera jogo', sorteio3.jogos, [])
  confere('14 bloco vazio', sortearGrupos([], 'seed'), { grupos: [], jogos: [] })
}

// ---------- cruzamentoMataMata + gerarIdaVolta ----------

const classificado = (id, grupo, posicao, pts, sg = 0, gp = 0) => ({ id, grupo, posicao, pts, sg, gp })

{
  const classificados = [
    classificado('a1', 'A', 1, 9, 5, 8), classificado('a2', 'A', 2, 6, 2, 5),
    classificado('b1', 'B', 1, 7, 3, 6), classificado('b2', 'B', 2, 5, 1, 4),
    classificado('c1', 'C', 1, 6, 2, 5), classificado('c2', 'C', 2, 4, 0, 3),
    classificado('d1', 'D', 1, 4, 1, 4), classificado('d2', 'D', 2, 3, -1, 2),
    classificado('a3', 'A', 3, 9, 9, 9), // 3º colocado: fora do mata-mata
  ]
  confere('15 melhor 1º x pior 2º etc.', cruzamentoMataMata(classificados), [
    { confronto: 'quartas_1', mandante_id: 'a1', visitante_id: 'd2' },
    { confronto: 'quartas_2', mandante_id: 'b1', visitante_id: 'c2' },
    { confronto: 'quartas_3', mandante_id: 'c1', visitante_id: 'b2' },
    { confronto: 'quartas_4', mandante_id: 'd1', visitante_id: 'a2' },
  ])
}

{
  // Campanha desempata por saldo e depois gols pró
  const classificados = [
    classificado('a1', 'A', 1, 7, 2, 9),
    classificado('b1', 'B', 1, 7, 4, 5), // mesmo pts, saldo maior: melhor 1º
    classificado('a2', 'A', 2, 4, 0, 3),
    classificado('b2', 'B', 2, 4, 0, 6), // mesmo pts/saldo, mais gols: melhor 2º
  ]
  confere('15 campanha: saldo e gols pró; 2 grupos = semifinal', cruzamentoMataMata(classificados), [
    { confronto: 'semifinal_1', mandante_id: 'b1', visitante_id: 'a2' },
    { confronto: 'semifinal_2', mandante_id: 'a1', visitante_id: 'b2' },
  ])
}

{
  // Cruzamento natural repetiria todos os grupos: troca simples resolve
  const classificados = [
    classificado('a1', 'A', 1, 9), classificado('a2', 'A', 2, 3),
    classificado('b1', 'B', 1, 8), classificado('b2', 'B', 2, 4),
    classificado('c1', 'C', 1, 7), classificado('c2', 'C', 2, 5),
    classificado('d1', 'D', 1, 6), classificado('d2', 'D', 2, 6),
  ]
  const confrontos = cruzamentoMataMata(classificados)
  const grupoDe = new Map(classificados.map((c) => [c.id, c.grupo]))
  confere(
    '15 evita mesmo grupo com troca simples',
    confrontos.every((c) => grupoDe.get(c.mandante_id) !== grupoDe.get(c.visitante_id)),
    true,
  )
  confere(
    '15 mandantes seguem sendo os primeiros por campanha',
    confrontos.map((c) => c.mandante_id),
    ['a1', 'b1', 'c1', 'd1'],
  )
  confere(
    '15 visitantes seguem sendo os segundos',
    confrontos.map((c) => c.visitante_id).sort(),
    ['a2', 'b2', 'c2', 'd2'],
  )
  confere('15 sem classificados', cruzamentoMataMata([]), [])
}

{
  const confrontos = [
    { confronto: 'quartas_1', mandante_id: 'a1', visitante_id: 'd2' },
    { confronto: 'quartas_2', mandante_id: 'b1', visitante_id: 'c2' },
  ]
  confere('16 ida e volta gerados', gerarIdaVolta(confrontos, 'quartas'), [
    { fase: 'quartas', mandante_id: 'a1', visitante_id: 'd2', confronto: 'quartas_1', etapa: 'ida' },
    { fase: 'quartas', mandante_id: 'd2', visitante_id: 'a1', confronto: 'quartas_1', etapa: 'volta' },
    { fase: 'quartas', mandante_id: 'b1', visitante_id: 'c2', confronto: 'quartas_2', etapa: 'ida' },
    { fase: 'quartas', mandante_id: 'c2', visitante_id: 'b1', confronto: 'quartas_2', etapa: 'volta' },
  ])
}

// ---------- vencedorAgregado / precisaJogo3 ----------

const perna = (mandante_id, visitante_id, gm, gv, etapa) => ({
  fase: 'quartas', confronto: 'quartas_1', etapa,
  mandante_id, visitante_id, gols_mandante: gm, gols_visitante: gv,
})

{
  const ida = perna('a', 'b', 2, 0, 'ida')
  const volta = perna('b', 'a', 1, 1, 'volta')
  confere('17 agregado 3x1 avança a', vencedorAgregado([ida, volta]), 'a')
  confere('17 agregado decidido não precisa jogo 3', precisaJogo3([ida, volta]), false)

  const voltaEmpate = perna('b', 'a', 2, 0, 'volta')
  confere('17 agregado 2x2 sem jogo 3 = null', vencedorAgregado([ida, voltaEmpate]), null)
  confere('17 agregado 2x2 precisa jogo 3', precisaJogo3([ida, voltaEmpate]), true)

  const jogo3 = perna('a', 'b', 1, 0, 'jogo3')
  confere('17 jogo 3 decide', vencedorAgregado([ida, voltaEmpate, jogo3]), 'a')
  confere('17 com jogo 3 não pede outro', precisaJogo3([ida, voltaEmpate, jogo3]), false)
  const jogo3Empate = perna('a', 'b', 1, 1, 'jogo3')
  confere('17 jogo 3 empatado não decide', vencedorAgregado([ida, voltaEmpate, jogo3Empate]), null)
  confere('17 jogo 3 já criado não pede outro', precisaJogo3([ida, voltaEmpate, jogo3Empate]), false)
  const jogo3Pendente = perna('a', 'b', null, null, 'jogo3')
  confere('17 jogo 3 pendente: ainda null', vencedorAgregado([ida, voltaEmpate, jogo3Pendente]), null)
  confere('17 jogo 3 pendente: não pede outro', precisaJogo3([ida, voltaEmpate, jogo3Pendente]), false)

  confere('17 só ida jogada = null', vencedorAgregado([ida]), null)
  confere('17 só ida não precisa jogo 3', precisaJogo3([ida]), false)
  const voltaPendente = perna('b', 'a', null, null, 'volta')
  confere('17 volta pendente = null', vencedorAgregado([ida, voltaPendente]), null)
  confere('17 volta pendente não precisa jogo 3', precisaJogo3([ida, voltaPendente]), false)
  confere('17 confronto vazio', [vencedorAgregado([]), precisaJogo3([])], [null, false])
}

{
  // WO decide, mesmo contra o agregado e mesmo com a outra perna pendente
  const ida = perna('a', 'b', 2, 0, 'ida')
  const voltaWo = { ...perna('b', 'a', null, null, 'volta'), status: 'wo', wo_vencedor_id: 'b' }
  confere('18 WO na volta decide', vencedorAgregado([ida, voltaWo]), 'b')
  confere('18 WO não precisa jogo 3', precisaJogo3([ida, voltaWo]), false)
  const idaWo = { ...perna('a', 'b', null, null, 'ida'), status: 'wo', wo_vencedor_id: 'a' }
  const voltaPendente = perna('b', 'a', null, null, 'volta')
  confere('18 WO na ida decide sem volta', vencedorAgregado([idaWo, voltaPendente]), 'a')
  const jogo3Wo = { ...perna('a', 'b', null, null, 'jogo3'), status: 'wo', wo_vencedor_id: 'b' }
  confere('18 WO no jogo 3 decide', vencedorAgregado([ida, perna('b', 'a', 2, 0, 'volta'), jogo3Wo]), 'b')
  // WO dos dois lados com vencedores diferentes não decide sozinho
  const voltaWoA = { ...perna('b', 'a', null, null, 'volta'), status: 'wo', wo_vencedor_id: 'a' }
  const idaWoB = { ...perna('a', 'b', null, null, 'ida'), status: 'wo', wo_vencedor_id: 'b' }
  confere('18 WO dos dois lados = null', vencedorAgregado([idaWoB, voltaWoA]), null)
  confere('18 WO dos dois lados pede jogo 3', precisaJogo3([idaWoB, voltaWoA]), true)
}

// ---------- codigoInscricao ----------

{
  let formatoOk = true
  const vistos = new Set()
  for (let i = 0; i < 1000; i++) {
    const codigo = codigoInscricao()
    if (!/^[A-Z2-9]{6}$/.test(codigo) || /[0O1IL]/.test(codigo)) formatoOk = false
    vistos.add(codigo)
  }
  confere('19 código: 6 alfanuméricos sem ambíguos', formatoOk, true)
  confere('19 códigos variam', vistos.size > 900, true)
  // rng injetável: sequência fixa gera código fixo
  const valores = [0, 0.5, 0.99, 0.25, 0.75, 0.1]
  let indice = 0
  const codigo = codigoInscricao(() => valores[indice++])
  confere('19 rng injetável é determinístico', codigo.length, 6)
  indice = 0
  confere('19 mesmo rng, mesmo código', codigoInscricao(() => valores[indice++]), codigo)
}

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ Todos os testes do torneio passaram')
process.exit(falhas ? 1 : 0)
