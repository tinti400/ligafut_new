// Testes da exibição minuto a minuto da rodada (lógica pura).
// Roda com: node scripts/teste-manager-rodada-ao-vivo.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const src = readFileSync(new URL('../src/utils/managerRodadaAoVivo.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const dir = mkdtempSync(join(tmpdir(), 'ao-vivo-'))
const arquivo = join(dir, 'mod.mjs')
writeFileSync(arquivo, outputText)
const {
  agruparJogosAoVivo, gruposDoUsuario, separarGruposAoVivo,
  filtrarGruposPorBusca, placarParcial, eventosAoVivo,
  tabelaAoVivo, rotuloRelogio, eventoNotificaGol, eventosPorJogo,
  placarDosEventos, estadoRelogioAoVivo, avancarMinutoAoVivo, notificacoesDoLado, notificacoesDoJogo, selecionarJogosCompeticaoAoVivo,
} = await import(pathToFileURL(arquivo).href)

let ok = 0
const t = (nome, fn) => { fn(); ok++; console.log(`ok - ${nome}`) }

const jogo = (extra) => ({
  competicao: 'liga', divisao: 'A', rodada: 5,
  mandante_id: 'pal', visitante_id: 'fla',
  gols_mandante: 2, gols_visitante: 1,
  artilheiros: [
    { clube_id: 'pal', nome: 'Vitor Roque', minuto: 12 },
    { clube_id: 'fla', nome: 'Pedro', minuto: 40 },
    { clube_id: 'pal', nome: 'Flaco', minuto: 78 },
  ],
  ...extra,
})

t('placar parcial segue os minutos dos gols', () => {
  assert.deepEqual(placarParcial(jogo(), 0), { gols_mandante: 0, gols_visitante: 0 })
  assert.deepEqual(placarParcial(jogo(), 11), { gols_mandante: 0, gols_visitante: 0 })
  assert.deepEqual(placarParcial(jogo(), 12), { gols_mandante: 1, gols_visitante: 0 })
  assert.deepEqual(placarParcial(jogo(), 45), { gols_mandante: 1, gols_visitante: 1 })
  assert.deepEqual(placarParcial(jogo(), 90), { gols_mandante: 2, gols_visitante: 1 })
})

t('sem artilheiros gravados, distribui e fecha no placar final', () => {
  const sem = jogo({ artilheiros: null, gols_mandante: 3, gols_visitante: 0 })
  assert.equal(placarParcial(sem, 90).gols_mandante, 3)
  assert.equal(placarParcial(sem, 0).gols_mandante, 0)
  const parcial = placarParcial(sem, 45).gols_mandante
  assert.ok(parcial >= 1 && parcial <= 2)
})

t('eventos em ordem cronológica com placar do momento', () => {
  const outro = jogo({
    mandante_id: 'gre', visitante_id: 'int', gols_mandante: 1, gols_visitante: 0,
    artilheiros: [{ clube_id: 'gre', nome: 'Braithwaite', minuto: 30 }],
  })
  const ev = eventosAoVivo([jogo(), outro])
  assert.deepEqual(ev.map((e) => e.minuto), [12, 30, 40, 78])
  assert.equal(ev[3].placar_mandante, 2)
  assert.equal(ev[3].placar_visitante, 1)
})

t('agrupa por competição/divisão e prioriza a liga do usuário', () => {
  const jogos = [
    jogo(),
    jogo({ competicao: 'Libertadores', divisao: null }),
    jogo({ divisao: 'B', mandante_id: 'x', visitante_id: 'y' }),
    jogo({ competicao: 'Paulistão A1', divisao: null, mandante_id: 'z', visitante_id: 'w' }),
  ]
  assert.equal(agruparJogosAoVivo(jogos).length, 4)
  const meus = gruposDoUsuario(jogos, 'pal', 'A')
  assert.equal(meus[0].competicao, 'liga')
  assert.equal(meus[0].divisao, 'A')
  assert.equal(meus[1].competicao, 'Libertadores')
  assert.equal(meus.length, 2)
})

t('sem clube, cai no grupo da divisão selecionada', () => {
  const jogos = [jogo(), jogo({ divisao: 'B', mandante_id: 'x', visitante_id: 'y' })]
  const grupos = gruposDoUsuario(jogos, null, 'B')
  assert.equal(grupos[0].divisao, 'B')
})

t('tabela ao vivo mexe com o placar parcial e marca variação', () => {
  const clubes = [
    { id: 'pal', nome: 'Palmeiras' }, { id: 'fla', nome: 'Flamengo' },
    { id: 'gre', nome: 'Grêmio' }, { id: 'int', nome: 'Internacional' },
  ]
  const anteriores = [jogo({
    rodada: 4, mandante_id: 'fla', visitante_id: 'pal',
    gols_mandante: 1, gols_visitante: 0,
    artilheiros: [{ clube_id: 'fla', nome: 'Pedro', minuto: 20 }],
  })]
  const rodada = [
    jogo({ gols_mandante: 3, artilheiros: [
      { clube_id: 'pal', nome: 'Vitor Roque', minuto: 12 },
      { clube_id: 'fla', nome: 'Pedro', minuto: 40 },
      { clube_id: 'pal', nome: 'Flaco', minuto: 78 },
      { clube_id: 'pal', nome: 'Paulinho', minuto: 85 },
    ] }),
    jogo({ mandante_id: 'gre', visitante_id: 'int', gols_mandante: 0, gols_visitante: 0, artilheiros: [] }),
  ]
  const antes = tabelaAoVivo(clubes, anteriores, rodada, 0)
  assert.equal(antes[0].clube_id, 'fla')
  assert.equal(antes.find((l) => l.clube_id === 'pal').pontos, 0)
  const fim = tabelaAoVivo(clubes, anteriores, rodada, 90)
  const pal = fim.find((l) => l.clube_id === 'pal')
  assert.equal(pal.pontos, 3)
  assert.equal(pal.jogos, 2)
  assert.equal(fim[0].clube_id, 'pal') // 3 pts e saldo +1; Fla fica com 3 pts e saldo -1
  assert.ok(pal.posicao_anterior > 1)
})

t('rótulo do relógio', () => {
  assert.match(rotuloRelogio(0), /apita/)
  assert.match(rotuloRelogio(45), /intervalo/)
  assert.match(rotuloRelogio(90), /fim de jogo/)
  assert.match(rotuloRelogio(70), /2º tempo/)
})

t('ao vivo só competição com time online; resto é universo pesquisável', () => {
  const jogos = [
    jogo(), // liga A: pal x fla
    jogo({ competicao: 'Libertadores', divisao: null, mandante_id: 'gre', visitante_id: 'boc' }),
    jogo({ competicao: 'Premier League', divisao: null, mandante_id: 'ars', visitante_id: 'che' }),
    jogo({ divisao: 'B', mandante_id: 'x', visitante_id: 'y' }),
  ]
  // pal (meu) e gre online: liga A e Libertadores rodam ao vivo
  const { online, universo } = separarGruposAoVivo(jogos, ['gre'], 'pal')
  assert.deepEqual(online.map((g) => g.competicao), ['liga', 'Libertadores'])
  assert.equal(universo.length, 2)
  // busca sem acento acha competição do universo
  const achou = filtrarGruposPorBusca(universo, 'premier', (g) => g.competicao)
  assert.equal(achou.length, 1)
  assert.equal(achou[0].competicao, 'Premier League')
  assert.equal(filtrarGruposPorBusca(universo, '', (g) => g.competicao).length, 0)
  assert.equal(filtrarGruposPorBusca(universo, 'inexistente', (g) => g.competicao).length, 0)
})

t('sem online detectado, tela abre no maior grupo e resto pesquisável', () => {
  const jogos = [
    jogo(),
    jogo({ mandante_id: 'gre', visitante_id: 'int' }),
    jogo({ competicao: 'Premier League', divisao: null, mandante_id: 'ars', visitante_id: 'che' }),
  ]
  const { online, universo } = separarGruposAoVivo(jogos, [], null)
  assert.equal(online.length, 1)
  assert.equal(online[0].competicao, 'liga')
  assert.equal(universo.length, 1)
})

t('sem jogo do meu clube, ao vivo abre na competição dele, não na Champions', () => {
  const jogos = [
    ...Array.from({ length: 18 }, (_, i) => jogo({
      competicao: 'Champions League', divisao: 'fase-liga-2',
      mandante_id: 'ucl' + i, visitante_id: 'uclx' + i,
    })),
    jogo({ competicao: 'Paulistão A1', divisao: 'SP-1', mandante_id: 'cor', visitante_id: 'san' }),
  ]
  const { online } = separarGruposAoVivo(jogos, [], 'pal', 'Paulistão A1')
  assert.equal(online[0].competicao, 'Paulistão A1')
})

t('notificação de gol só de clube com técnico online', () => {
  const eventos = eventosAoVivo([jogo()])
  const golPal = eventos.find((e) => e.gol.clube_id === 'pal')
  const golFla = eventos.find((e) => e.gol.clube_id === 'fla')
  // ninguém online: nenhum banner, placar/lista seguem normais
  assert.equal(eventoNotificaGol(golPal, [], null), false)
  assert.equal(eventoNotificaGol(golFla, [], null), false)
  // fla online: só gol do fla notifica
  assert.equal(eventoNotificaGol(golFla, ['fla'], null), true)
  assert.equal(eventoNotificaGol(golPal, ['fla'], null), false)
  // meu clube sempre notifica
  assert.equal(eventoNotificaGol(golPal, [], 'pal'), true)
})

t('placar dos eventos agrupados bate com placar parcial', () => {
  const j = jogo()
  const porJogo = eventosPorJogo(eventosAoVivo([j]))
  for (const minuto of [0, 12, 39, 40, 90]) {
    assert.deepEqual(
      placarDosEventos(j, porJogo.get(j), minuto), placarParcial(j, minuto))
  }
})

t('relógio solo/replay começa do 0 e nunca abre no fim', () => {
  const agora = Date.now()
  const velho = new Date(agora - 10 * 60 * 1000).toISOString()
  // solo online: livre do 0', mesmo com início velho
  assert.deepEqual(estadoRelogioAoVivo('ao_vivo', 1, velho, agora),
    { compartilhado: false, minutoInicial: 0 })
  // replay: livre do 0'
  assert.deepEqual(estadoRelogioAoVivo('replay', 5, velho, agora),
    { compartilhado: false, minutoInicial: 0 })
  // 2+ online e giro velho: não abre no 90', vira exibição livre
  assert.deepEqual(estadoRelogioAoVivo('ao_vivo', 2, velho, agora),
    { compartilhado: false, minutoInicial: 0 })
  // 2+ online e giro agora: compartilhado no minuto decorrido
  const recente = new Date(agora - 30 * 1000).toISOString()
  const estado = estadoRelogioAoVivo('ao_vivo', 2, recente, agora)
  assert.equal(estado.compartilhado, true)
  assert.ok(Math.abs(estado.minutoInicial - 30) < 0.01)
})

t('velocidades 1x/2x/4x avançam o relógio no ritmo certo', () => {
  // 1x: 90 minutos de jogo em ~90 segundos reais
  assert.equal(avancarMinutoAoVivo(0, 90, 1), 90)
  assert.equal(avancarMinutoAoVivo(0, 45, 1), 45)
  // 2x e 4x: metade e um quarto do tempo real
  assert.equal(avancarMinutoAoVivo(0, 45, 2), 90)
  assert.equal(avancarMinutoAoVivo(0, 22.5, 4), 90)
  assert.equal(avancarMinutoAoVivo(10, 5, 2), 20)
  // teto no 90' e nunca anda pra trás
  assert.equal(avancarMinutoAoVivo(89, 10, 4), 90)
  assert.equal(avancarMinutoAoVivo(30, -5, 1), 30)
})

t('notificação embaixo de cada escudo: gol/cartão/sub do lado certo', () => {
  const j = jogo({
    artilheiros: [
      { clube_id: 'pal', nome: 'Flaco', minuto: 12, cenario: 'penalti' },
      { clube_id: 'fla', nome: 'Arrascaeta', minuto: 30, cenario: 'falta' },
      { clube_id: 'pal', nome: 'Estêvão', minuto: 70, cenario: 'contra_ataque' },
    ],
    eventos_partida: [
      { tipo: 'cartao_amarelo', clube_id: 'pal', jogador_id: 'x', nome: 'Aníbal', minuto: 20 },
      { tipo: 'cartao_vermelho', clube_id: 'fla', jogador_id: 'y', nome: 'Léo Pereira', minuto: 55, segundo_amarelo: true },
      { tipo: 'substituicao', clube_id: 'pal', jogador_id: 'z', nome: 'Rony', minuto: 65, sai_nome: 'Flaco', entra_nome: 'Rony' },
    ],
  })
  const pal = notificacoesDoLado(j, 'pal', 90)
  const fla = notificacoesDoLado(j, 'fla', 90)
  assert.deepEqual(pal.map((n) => n.tipo), ['gol', 'cartao_amarelo', 'substituicao', 'gol'])
  assert.ok(pal[0].texto.includes('de pênalti'))
  assert.deepEqual(fla.map((n) => n.tipo), ['gol', 'cartao_vermelho'])
  assert.ok(fla[0].texto.includes('de falta'))
  assert.ok(fla[1].texto.includes('2º amarelo'))
  // até o minuto da exibição: aos 25' só gol de pênalti e amarelo do Palmeiras
  assert.equal(notificacoesDoLado(j, 'pal', 25).length, 2)
  assert.equal(notificacoesDoJogo(j).length, 6)
})


t('lista do ao vivo: todos os jogos do campeonato, meu primeiro, com fallback', () => {
  const jogos = [
    jogo({ competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 8, mandante_id: 'cap', visitante_id: 'pal' }),
    jogo({ competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 8, mandante_id: 'cor', visitante_id: 'san' }),
    jogo({ competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 8, mandante_id: 'sao', visitante_id: 'mir' }),
    jogo({ competicao: 'Paulista Série A2', divisao: 'SP-2', rodada: 8, mandante_id: 'a', visitante_id: 'b' }),
    jogo({ competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 7, mandante_id: 'x', visitante_id: 'y' }),
  ]
  const lista = selecionarJogosCompeticaoAoVivo(jogos, {
    competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 8,
    mandanteId: 'cap', visitanteId: 'pal', meuClubeId: 'pal',
  })
  assert.equal(lista.length, 3)
  assert.equal(lista[0].mandante_id, 'cap')
  // divisão que não casa não pode esconder o campeonato inteiro
  const fallback = selecionarJogosCompeticaoAoVivo(jogos, {
    competicao: 'Paulista Série A1', divisao: 'A1', rodada: 8,
    mandanteId: 'cap', visitanteId: 'pal', meuClubeId: 'pal',
  })
  assert.equal(fallback.length, 3)
  // meu confronto entra mesmo se ainda não veio na lista provisória
  const semMeu = selecionarJogosCompeticaoAoVivo(jogos.slice(1, 3), {
    competicao: 'Paulista Série A1', divisao: 'SP-1', rodada: 8,
    mandanteId: 'cap', visitanteId: 'pal', meuClubeId: 'pal',
  })
  assert.equal(semMeu.length, 3)
  assert.equal(semMeu[0].visitante_id, 'pal')
})

console.log(`\n${ok} testes passaram`)
