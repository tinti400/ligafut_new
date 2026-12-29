// Testes do motor minuto a minuto de uma partida ao vivo (lógica pura).
// Roda com: node scripts/teste-manager-partida-ao-vivo.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Transpila os utils e reescreve imports sem extensão (padrão dos testes).
const dir = mkdtempSync(join(tmpdir(), 'partida-ao-vivo-'))
for (const nome of ['managerRegras', 'managerPartidaAoVivo']) {
  const src = readFileSync(new URL(`../src/utils/${nome}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  writeFileSync(join(dir, `${nome}.mjs`),
    outputText.replace(/from '(\.\/manager\w+)'/g, "from '$1.mjs'"))
}
const {
  criarPartidaAoVivo, avancarMinuto, substituicao, jogadoresEmCampoAoVivo,
  golsEsperadosAoVivo, probabilidadeGolPorMinuto, MAX_SUBSTITUICOES_AO_VIVO,
} = await import(pathToFileURL(join(dir, 'managerPartidaAoVivo.mjs')).href)

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log(`ok - ${nome}`) }

// Rand pseudo-aleatório com semente (mulberry32: o LCG dos outros testes
// enviesa a média aqui, porque o motor consome sorteios em padrão fixo
// por minuto e o LCG correlaciona sorteios vizinhos).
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

const clube = (id, forca = 75, extra = {}) =>
  ({ id, nome: id, divisao: 'A', forca, ...extra })

const POSICOES_XI = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA']
const elenco = (clubeId, extra = {}) => [
  ...POSICOES_XI.map((posicao, i) => ({
    id: `${clubeId}-t${i}`, clube_id: clubeId, nome: `${clubeId} titular ${i}`,
    posicao, overall: 75, titular: true, ...extra,
  })),
  ...Array.from({ length: 7 }, (_, i) => ({
    id: `${clubeId}-b${i}`, clube_id: clubeId, nome: `${clubeId} banco ${i}`,
    posicao: i === 0 ? 'ATA' : 'MC', overall: 72, reserva: true, ...extra,
  })),
]

const novaPartida = (extraM = {}, extraV = {}) => criarPartidaAoVivo({
  mandante: clube('casa', 75, extraM),
  visitante: clube('fora', 75, extraV),
  elencoMandante: elenco('casa'),
  elencoVisitante: elenco('fora'),
})

const jogarAte = (estado, minuto, rand) => {
  let atual = estado
  while (atual.minuto < minuto && !atual.encerrada) {
    atual = avancarMinuto(atual, rand).estado
  }
  return atual
}

t('estado inicial: minuto 0, 0x0, 11 em campo de cada lado', () => {
  const estado = novaPartida()
  assert.equal(estado.minuto, 0)
  assert.equal(estado.encerrada, false)
  assert.equal(estado.gols_mandante + estado.gols_visitante, 0)
  assert.equal(jogadoresEmCampoAoVivo(estado, 'casa').length, 11)
  assert.equal(jogadoresEmCampoAoVivo(estado, 'fora').length, 11)
  assert.equal(jogadoresEmCampoAoVivo(estado, 'ninguem').length, 0)
  // formação/tática padrão resolvidas no clube do estado
  assert.equal(estado.mandante.clube.formacao, '4-4-2')
  assert.equal(estado.mandante.clube.tatica, 'equilibrada')
})

t('gols esperados replicam managerRegras: iguais = 1,45 x 1,18', () => {
  const casa = clube('casa', 75, { formacao: '4-4-2', tatica: 'equilibrada' })
  const fora = clube('fora', 75, { formacao: '4-4-2', tatica: 'equilibrada' })
  assert.ok(Math.abs(golsEsperadosAoVivo(casa, fora, true) - 1.45) < 1e-9)
  assert.ok(Math.abs(golsEsperadosAoVivo(fora, casa, false) - 1.18) < 1e-9)
  assert.ok(Math.abs(probabilidadeGolPorMinuto(1.45) - 1.45 / 90) < 1e-12)
})

t('média de gols em massa ~2,6/jogo e mandante marca mais', () => {
  const rand = randSemeado(20261229)
  const N = 3000
  let golsCasa = 0, golsFora = 0, chances = 0
  for (let i = 0; i < N; i++) {
    const fim = jogarAte(novaPartida(), 90, rand)
    assert.equal(fim.encerrada, true)
    // placar acumulado bate com a lista de gols e com chances convertidas
    assert.equal(fim.gols.length, fim.gols_mandante + fim.gols_visitante)
    assert.equal(fim.chances.filter((c) => c.converteu).length, fim.gols.length)
    assert.ok(fim.gols.every((g) => g.cenario && g.narracao && g.minuto >= 1 && g.minuto <= 90))
    golsCasa += fim.gols_mandante
    golsFora += fim.gols_visitante
    chances += fim.chances.length
  }
  const media = (golsCasa + golsFora) / N
  console.log(`   média ${(media).toFixed(2)} gols/jogo ` +
    `(${(golsCasa / N).toFixed(2)} x ${(golsFora / N).toFixed(2)}), ` +
    `${(chances / N).toFixed(1)} chances/jogo em ${N} jogos`)
  assert.ok(media > 2.4 && media < 2.85, `média ${media}`)
  assert.ok(golsCasa > golsFora)
  assert.ok(chances / N > 10 && chances / N < 22)
})

t('estado imutável: avançar não mexe no estado anterior', () => {
  const rand = randSemeado(7)
  const antes = jogarAte(novaPartida(), 30, rand)
  const foto = JSON.stringify(antes)
  const { estado: depois } = avancarMinuto(antes, rand)
  assert.equal(JSON.stringify(antes), foto)
  assert.equal(depois.minuto, antes.minuto + 1)
})

t('substituição muda quem pode marcar, valendo do minuto seguinte', () => {
  const rand = randSemeado(42)
  let golsSaiAntes = 0, golsEntraDepois = 0
  for (let i = 0; i < 300; i++) {
    // casa-t10 é o ATA titular; casa-b0 é o ATA do banco.
    let estado = jogarAte(novaPartida(), 45, rand)
    const troca = substituicao(estado, 'casa', 'casa-t10', 'casa-b0')
    assert.equal(troca.ok, true)
    assert.equal(troca.evento.minuto, 46) // vale do minuto seguinte
    estado = jogarAte(troca.estado, 90, rand)
    for (const gol of estado.gols) {
      if (gol.jogador_id === 'casa-t10') {
        assert.ok(gol.minuto <= 45, `quem saiu marcou aos ${gol.minuto}`)
        golsSaiAntes++
      }
      if (gol.jogador_id === 'casa-b0') {
        assert.ok(gol.minuto >= 46, `quem entrou marcou aos ${gol.minuto}`)
        golsEntraDepois++
      }
    }
    // quem saiu não volta; quem entrou já está em campo
    const volta = substituicao(troca.estado, 'casa', 'casa-b0', 'casa-t10')
    assert.equal(volta.ok, false)
    assert.equal(volta.estado, troca.estado) // inválida não altera o estado
  }
  assert.ok(golsSaiAntes > 0, 'titular marca antes de sair')
  assert.ok(golsEntraDepois > 0, 'reserva marca depois de entrar')
})

t('expulso não marca depois da expulsão nem volta', () => {
  const rand = randSemeado(99)
  let expulsoes = 0, estadoComExpulso = null, expulso = null
  for (let i = 0; i < 400; i++) {
    let estado = novaPartida(
      { tatica: 'pressao_total' }, { tatica: 'pressao_total' })
    while (!estado.encerrada) {
      estado = avancarMinuto(estado, rand).estado
      if (!estadoComExpulso && !estado.encerrada) {
        const achou = [...estado.mandante.jogadores, ...estado.visitante.jogadores]
          .find((j) => j.expulso)
        if (achou) { estadoComExpulso = estado; expulso = achou }
      }
    }
    const vermelhos = estado.eventos.filter((e) => e.tipo === 'cartao_vermelho')
    expulsoes += vermelhos.length
    for (const vermelho of vermelhos) {
      assert.ok(estado.gols.every((g) =>
        g.jogador_id !== vermelho.jogador_id || g.minuto < vermelho.minuto),
      `expulso ${vermelho.nome} marcou depois dos ${vermelho.minuto}`)
      assert.ok(estado.chances.every((c) =>
        c.jogador_id !== vermelho.jogador_id || c.minuto < vermelho.minuto))
    }
  }
  assert.ok(expulsoes > 0, 'houve expulsões na amostra')
  assert.ok(estadoComExpulso && expulso, 'capturou um estado com expulso')
  const lado = expulso.clube_id === 'casa'
    ? estadoComExpulso.mandante : estadoComExpulso.visitante
  const emCampo = lado.jogadores.find((j) => j.em_campo)
  // expulso não volta no lugar de quem está em campo...
  assert.equal(
    substituicao(estadoComExpulso, expulso.clube_id, emCampo.id, expulso.id).ok,
    false)
  // ...nem pode ser o substituído
  const banco = lado.jogadores.find((j) => !j.em_campo && !j.saiu && !j.expulso)
  assert.equal(
    substituicao(estadoComExpulso, expulso.clube_id, expulso.id, banco.id).ok,
    false)
})

t('máximo de 5 substituições por time', () => {
  let estado = novaPartida()
  for (let i = 0; i < MAX_SUBSTITUICOES_AO_VIVO; i++) {
    const troca = substituicao(estado, 'casa', `casa-t${i + 1}`, `casa-b${i}`)
    assert.equal(troca.ok, true, `troca ${i + 1}`)
    estado = troca.estado
  }
  assert.equal(estado.mandante.substituicoes_usadas, 5)
  const sexta = substituicao(estado, 'casa', 'casa-t10', 'casa-b5')
  assert.equal(sexta.ok, false)
  assert.match(sexta.motivo, /limite/)
  assert.equal(sexta.estado, estado)
  // o outro time continua podendo substituir
  assert.equal(substituicao(estado, 'fora', 'fora-t10', 'fora-b0').ok, true)
})

t('energia cai por minuto jogado; banco não perde', () => {
  const rand = randSemeado(1234)
  let estado = criarPartidaAoVivo({
    mandante: clube('casa'), visitante: clube('fora'),
    elencoMandante: elenco('casa').map((j) =>
      j.id === 'casa-t10' ? { ...j, energia: 80 } : j),
    elencoVisitante: elenco('fora'),
  })
  estado = jogarAte(estado, 45, rand)
  const troca = substituicao(estado, 'casa', 'casa-t10', 'casa-b0')
  assert.equal(troca.ok, true)
  estado = jogarAte(troca.estado, 90, rand)
  const por = (id) => estado.mandante.jogadores.find((j) => j.id === id)
  // saiu aos 45' com energia inicial 80: perdeu ~45 minutos, parou aí
  assert.equal(por('casa-t10').minutos_jogados, 45)
  assert.ok(por('casa-t10').energia < 80 && por('casa-t10').energia > 55)
  // entrou no 2º tempo: jogou 45', energia maior que a de quem jogou 90'
  assert.equal(por('casa-b0').minutos_jogados, 45)
  assert.ok(por('casa-b0').energia > por('casa-t9').energia)
  assert.equal(por('casa-t9').minutos_jogados, 90)
  assert.ok(por('casa-t9').energia < 75)
  // banco que nunca entrou: energia intacta
  assert.equal(por('casa-b6').energia, 100)
  assert.equal(por('casa-b6').minutos_jogados, 0)
  // goleiro perde bem menos que jogador de linha
  assert.ok(por('casa-t0').energia > por('casa-t9').energia)
})

t('encerrada: avançar e substituir não fazem nada', () => {
  const rand = randSemeado(5)
  const fim = jogarAte(novaPartida(), 90, rand)
  const depois = avancarMinuto(fim, rand)
  assert.equal(depois.estado, fim)
  assert.deepEqual(depois.eventos, [])
  assert.equal(substituicao(fim, 'casa', 'casa-t10', 'casa-b0').ok, false)
})

t('eventos do minuto e acumulados em ordem, placar coerente', () => {
  const rand = randSemeado(2026)
  let estado = novaPartida()
  let golsVistos = 0
  while (!estado.encerrada) {
    const { estado: novo, eventos } = avancarMinuto(estado, rand)
    assert.ok(eventos.every((e) => e.minuto === novo.minuto))
    golsVistos += eventos.filter((e) => e.tipo === 'gol').length
    estado = novo
  }
  assert.equal(golsVistos, estado.gols_mandante + estado.gols_visitante)
  const minutos = estado.eventos.map((e) => e.minuto)
  assert.deepEqual(minutos, [...minutos].sort((a, b) => a - b))
})

t('campinho: posição escalada preservada e substituto herda o slot', () => {
  const estado = criarPartidaAoVivo({
    mandante: clube('casa', 75, { formacao: '4-3-3' }),
    visitante: clube('fora', 75, { formacao: '4-4-2' }),
    elencoMandante: elenco('casa').map((j) => j.id === 'casa-t10'
      ? { ...j, posicao_escalacao: 'ATA' } : j),
    elencoVisitante: elenco('fora'),
  })
  assert.equal(
    estado.mandante.jogadores.find((j) => j.id === 'casa-t10').posicao_escalacao,
    'ATA')
  const troca = substituicao(estado, 'casa', 'casa-t10', 'casa-b0')
  assert.equal(troca.ok, true)
  assert.equal(
    troca.estado.mandante.jogadores.find((j) => j.id === 'casa-b0').posicao_escalacao,
    'ATA')
  // posse/bola sempre dentro do campo e com narração
  let atual = estado
  const rand = randSemeado(31415)
  while (!atual.encerrada) {
    atual = avancarMinuto(atual, rand).estado
    assert.ok(atual.posse.x >= 0 && atual.posse.x <= 100)
    assert.ok(atual.posse.y >= 0 && atual.posse.y <= 100)
    assert.ok(atual.posse.narracao.length > 5)
  }
})

console.log(`\n${ok} testes passaram`)
