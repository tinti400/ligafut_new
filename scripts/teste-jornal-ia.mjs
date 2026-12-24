// Testes jornal IA, seleção da rodada, odds fictícias e olheiro.
// Rodar: node scripts/teste-jornal-ia.mjs
import {
  gerarJornalRodada, notaJogadorRodada, selecaoDaRodada, oddsFicticias,
  notaMediaCampeonato, grupoPosicao, mensagemOlheiro,
} from '../src/utils/jornalIA.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', JSON.stringify(esperado), '\n   obtido:  ', JSON.stringify(obtido)) }
}

// Jornal: manchete de goleada, matéria por jogo, estável
const jogos = [
  { mandante: 'Palmeiras', visitante: 'Santos', golsMandante: 4, golsVisitante: 0, artilheirosMandante: ['Larson', 'Larson', 'Zé', 'Rui'], moralTorcidaMandante: 80, moralTorcidaVisitante: 30 },
  { mandante: 'Flamengo', visitante: 'Grêmio', golsMandante: 1, golsVisitante: 1, artilheirosMandante: ['A'], artilheirosVisitante: ['B'] },
  { mandante: 'Fortaleza', visitante: 'Fluminense', golsMandante: 0, golsVisitante: 0 },
  { mandante: 'Bragantino', visitante: 'Internacional', golsMandante: 2, golsVisitante: 1, artilheirosMandante: ['C', 'D'], artilheirosVisitante: ['E'] },
]
const j1 = gerarJornalRodada(3, jogos)
const j2 = gerarJornalRodada(3, jogos)
confere('jornal estável (mesma rodada, mesmo texto)', j1, j2)
confere('manchete cita goleada', j1.manchete.includes('Palmeiras'), true)
confere('uma matéria por jogo', j1.materias.length, 4)
confere('matéria cita artilheiro', j1.materias[0].texto.includes('Larson'), true)
confere('tem entrevista de torcedor em algum jogo', j1.materias.some((m) => m.entrevista?.fala), true)
confere('0x0 reconhecido', j1.materias[2].titulo.includes('0'), true)

// Nota da rodada
const craque = { id: '1', nome: 'Craque', posicao: 'ATA', clube: 'X', gols: 2, assistencias: 1, golsSofridosTime: 0, resultado: 'vitoria', overall: 72 }
confere('nota craque alta', notaJogadorRodada(craque) >= 9, true)
const goleiroClean = { id: '2', nome: 'Paredão', posicao: 'GOL', clube: 'X', gols: 0, assistencias: 0, golsSofridosTime: 0, resultado: 'vitoria', overall: 71 }
const goleiroVazado = { ...goleiroClean, id: '3', golsSofridosTime: 4, resultado: 'derrota' }
confere('goleiro clean sheet > vazado', notaJogadorRodada(goleiroClean) > notaJogadorRodada(goleiroVazado), true)

// Seleção 4-3-3 sem repetir
const posicoes = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'ATA', 'PE', 'ATA', 'MC']
const candidatos = posicoes.map((posicao, i) => ({
  id: String(i), nome: `J${i}`, posicao, clube: 'X', gols: i % 3, assistencias: 0,
  golsSofridosTime: 1, resultado: 'vitoria', overall: 70 + i,
}))
const selecao = selecaoDaRodada(candidatos)
confere('seleção tem 11 slots', selecao.length, 11)
confere('seleção completa', selecao.every((s) => s.jogador), true)
confere('sem jogador repetido', new Set(selecao.map((s) => s.jogador.id)).size, 11)
confere('goleiro no slot GOL', selecao[0].jogador.posicao, 'GOL')

// Odds fictícias
const forte = { overallMedio: 74, moralMedia: 70, formaPontos: 13 }
const fraco = { overallMedio: 69, moralMedia: 35, formaPontos: 2 }
const odds = oddsFicticias(forte, fraco)
confere('favorito odd menor', odds.mandante < odds.visitante, true)
confere('odds plausíveis', [odds.mandante, odds.empate, odds.visitante].every((o) => o >= 1.05 && o <= 15), true)
const equilibrado = oddsFicticias({ overallMedio: 70 }, { overallMedio: 70 })
confere('equilibrado: mandante leve favorito', equilibrado.mandante < equilibrado.visitante, true)

// Olheiro: média de desempenho no campeonato
const artilheiro = { posicao: 'ATA', jogosTime: 10, gols: 8, assistencias: 3, cleanSheets: 2, golsSofridosTime: 12, vitoriasTime: 7, empatesTime: 2, overall: 72 }
const apagado = { posicao: 'ATA', jogosTime: 10, gols: 0, assistencias: 0, cleanSheets: 2, golsSofridosTime: 12, vitoriasTime: 7, empatesTime: 2, overall: 72 }
confere('média artilheiro > apagado', notaMediaCampeonato(artilheiro) > notaMediaCampeonato(apagado) + 1, true)
const golClean = { posicao: 'GOL', jogosTime: 10, gols: 0, assistencias: 0, cleanSheets: 6, golsSofridosTime: 5, vitoriasTime: 6, empatesTime: 3, overall: 71 }
const golVazado = { ...golClean, cleanSheets: 0, golsSofridosTime: 25, vitoriasTime: 1, empatesTime: 2 }
confere('média goleiro clean > vazado', notaMediaCampeonato(golClean) > notaMediaCampeonato(golVazado), true)
confere('grupo posição', [grupoPosicao('GOL'), grupoPosicao('ZAG'), grupoPosicao('MC'), grupoPosicao('PD')], ['GOL', 'DEF', 'MEI', 'ATA'])
const msg = mensagemOlheiro({
  nome: 'Larson', posicao: 'MC', clube: 'Flamengo', notaMedia: 7.85, mediaPosicao: 6.4,
  gols: 5, assistencias: 4, jogosTime: 9, moral: 30, pensamentoTipo: 'quero_sair', razaoPreco: 0.8,
})
confere('mensagem cita média', msg.includes('7,85'), true)
confere('mensagem cita insatisfação como bônus', msg.includes('insatisfeito'), true)
confere('mensagem sugere negociar', msg.includes('negociar'), true)

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ Todos os testes passaram')
process.exit(falhas ? 1 : 0)
