// Testes do sistema de moral (jogador, torcida, diretoria).
// Rodar: node scripts/teste-moral.mjs
import {
  moralJogador, pensamentoJogador, moralTorcida, moralDiretoria, razaoSalario,
} from '../src/utils/moral.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', JSON.stringify(esperado), '\n   obtido:  ', JSON.stringify(obtido)) }
}
const V = { golsPro: 2, golsContra: 0 }, E = { golsPro: 1, golsContra: 1 }, D = { golsPro: 0, golsContra: 2 }
const justo = { salario: 75000, valor: 10000000 } // 0,75%

// Jogador neutro, sem jogos: moral 50, sem pensamento
const neutro = { posicao: 'ATA', gols: 0, assistencias: 0, jogosTime: 0, resultados: [], ...justo }
confere('neutro = 50', moralJogador(neutro), 50)
confere('neutro sem pensamento', pensamentoJogador(neutro, 50).tipo, null)

// Artilheiro pede aumento: 5 gols, salário justo
const artilheiro = { ...neutro, gols: 5, assistencias: 1, jogosTime: 6, resultados: [V, V, E, V, D, V] }
const mArt = moralJogador(artilheiro)
confere('artilheiro moral alta (>70)', mArt > 70, true)
confere('artilheiro pede aumento', pensamentoJogador(artilheiro, mArt).tipo, 'pedido_aumento')
confere('texto cita gols', pensamentoJogador(artilheiro, mArt).texto.includes('5 gols'), true)

// Depois do aumento (+25% e bônus), para de pedir e fica feliz
const aumentado = { ...artilheiro, salario: 75000 * 1.25, moralBonus: 15 }
confere('aumentado não pede mais', pensamentoJogador(aumentado, moralJogador(aumentado)).tipo, 'feliz')

// Sumido da súmula + derrotas: quer sair
const sumido = { ...neutro, jogosTime: 10, resultados: [D, D, D, D, D] }
const mSum = moralJogador(sumido)
confere('sumido moral baixa (<=32)', mSum <= 32, true)
confere('sumido quer ser negociado', pensamentoJogador(sumido, mSum).tipo, 'quero_sair')

// Salário muito abaixo do justo: não se sente valorizado
const malPago = { ...neutro, salario: 30000 }
confere('razão salarial 0,4', razaoSalario(30000, 10000000), 0.4)
confere('mal pago pensamento', pensamentoJogador(malPago, moralJogador(malPago)).tipo, 'nao_valorizado')

// Pedido ignorado derruba mais 10
confere('ignorado -10', moralJogador({ ...artilheiro, pedidoIgnorado: true }), mArt - 10)

// Goleiro: clean sheets sobem, tomar muito gol derruba
const gkBom = { posicao: 'GOL', gols: 0, assistencias: 0, jogosTime: 5, resultados: [V, V, E, V, V], ...justo }
const gkRuim = { posicao: 'GOL', gols: 0, assistencias: 0, jogosTime: 5, resultados: [{golsPro:0,golsContra:4},{golsPro:1,golsContra:3},{golsPro:0,golsContra:3},{golsPro:2,golsContra:4},{golsPro:0,golsContra:2}], ...justo }
confere('goleiro seguro > goleiro vazado', moralJogador(gkBom) > moralJogador(gkRuim) + 20, true)

// Torcida
confere('torcida sem jogos = 50', moralTorcida([]), 50)
confere('torcida 5 vitórias alta', moralTorcida([V, V, V, V, V]) >= 90, true)
confere('torcida 5 derrotas baixa', moralTorcida([D, D, D, D, D]) <= 15, true)
confere('título sobe torcida', moralTorcida([E, E], 1) > moralTorcida([E, E]), true)

// Diretoria: metade de cima sobe, metade de baixo desce
const baseDir = { totalClubes: 8, jogosTime: 7, resultados: [V, E, V, D, V, E, V], contratacoesRecentes: [] }
confere('diretoria líder > 65', moralDiretoria({ ...baseDir, posicao: 1 }) > 65, true)
confere('diretoria lanterna < 35', moralDiretoria({ ...baseDir, posicao: 8 }) < 35, true)
confere('diretoria meio ~50', Math.abs(moralDiretoria({ ...baseDir, posicao: 4 }) - 50) <= 4, true)
confere('diretoria sem tabela = 50', moralDiretoria({ ...baseDir, posicao: null, jogosTime: 0 }), 50)

// Contratação recente que não rende derruba; que rende sobe
const semRender = { ...baseDir, posicao: 4, contratacoesRecentes: [{ posicao: 'ATA', gols: 0, assistencias: 0 }, { posicao: 'MEI', gols: 0, assistencias: 0 }] }
const rendendo = { ...baseDir, posicao: 4, contratacoesRecentes: [{ posicao: 'ATA', gols: 3, assistencias: 1 }, { posicao: 'MEI', gols: 1, assistencias: 2 }] }
confere('contratação sem render -8', moralDiretoria(semRender), moralDiretoria({ ...baseDir, posicao: 4 }) - 8)
confere('contratação rendendo +8', moralDiretoria(rendendo), moralDiretoria({ ...baseDir, posicao: 4 }) + 8)

// Goleiro contratado tomando muito gol derruba diretoria
const gkVazado = { posicao: 4, totalClubes: 8, jogosTime: 5, resultados: [{golsPro:0,golsContra:4},{golsPro:1,golsContra:3},{golsPro:0,golsContra:3},{golsPro:2,golsContra:4},{golsPro:0,golsContra:2}], contratacoesRecentes: [{ posicao: 'GOL', gols: 0, assistencias: 0 }] }
confere('GK vazado derruba diretoria', moralDiretoria(gkVazado) < moralDiretoria({ ...gkVazado, contratacoesRecentes: [] }), true)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
