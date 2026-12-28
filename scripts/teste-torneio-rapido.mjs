// Testes dos torneios rápidos: sorteio de clubes, pontos corridos,
// mata-mata com bye, Copa do Mundo (grupos + cruzamento).
// Rodar: node scripts/teste-torneio-rapido.mjs
import {
  sortearClubes, gerarPontosCorridos, gerarMataMata, proximaFaseMataMata,
  gerarCopaMundoGrupos, cruzamentoCopaMundo, vencedorJogoUnico,
} from '../src/utils/torneioRapidoRegras.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const parts = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), nome: 'Jogador ' + (i + 1) }))
const clubes = (n) => Array.from({ length: n }, (_, i) => ({ nome: 'Clube ' + (i + 1), jogadores: 25, overall: 80 - i }))

// Sorteio de clubes
const s1 = sortearClubes(parts(8), clubes(20), 'seed1')
confere('sorteio: 8 participantes, clubes sem repetir', s1.length === 8 && new Set(s1.map((s) => s.clube)).size === 8)
confere('sorteio: mesma seed repete', JSON.stringify(s1) === JSON.stringify(sortearClubes([...parts(8)].reverse(), [...clubes(20)].reverse(), 'seed1')))
confere('sorteio: seed diferente muda', JSON.stringify(s1) !== JSON.stringify(sortearClubes(parts(8), clubes(20), 'seed2')))
let erro = false
try { sortearClubes(parts(21), clubes(20), 'x') } catch { erro = true }
confere('sorteio: liga menor que participantes dá erro', erro)

// Pontos corridos
const pc = gerarPontosCorridos(parts(8), 'pc')
confere('pontos corridos 8: 28 jogos, 7 rodadas', pc.length === 28 && new Set(pc.map((j) => j.rodada)).size === 7)
const pares = new Set(pc.map((j) => [j.mandante_id, j.visitante_id].sort().join('x')))
confere('pontos corridos 8: todos os pares uma vez', pares.size === 28)
const pcImpar = gerarPontosCorridos(parts(5), 'pc')
confere('pontos corridos 5 (ímpar): 10 jogos', pcImpar.length === 10)

// Mata-mata
const mm8 = gerarMataMata(parts(8))
confere('mata-mata 8: quartas, 4 jogos, sem bye', mm8.jogos.length === 4 && mm8.jogos[0].fase === 'quartas' && mm8.avancamDireto.length === 0)
confere('mata-mata 8: 1º × 8º', mm8.jogos[0].mandante_id === 'p1' && mm8.jogos[0].visitante_id === 'p8')
const mm6 = gerarMataMata(parts(6))
confere('mata-mata 6: 2 jogos + 2 byes', mm6.jogos.length === 2 && mm6.avancamDireto.length === 2)
const semi = proximaFaseMataMata(parts(4))
confere('próxima fase: semifinal 2 jogos', semi.length === 2 && semi[0].fase === 'semifinal')
confere('vencedor jogo único: placar e pênaltis', vencedorJogoUnico({ mandante_id: 'a', visitante_id: 'b', gols_mandante: 2, gols_visitante: 1 }) === 'a'
  && vencedorJogoUnico({ mandante_id: 'a', visitante_id: 'b', gols_mandante: 1, gols_visitante: 1, wo_vencedor_id: 'b' }) === 'b'
  && vencedorJogoUnico({ mandante_id: 'a', visitante_id: 'b', gols_mandante: 1, gols_visitante: 1 }) === null)

// Copa do Mundo
const copa = gerarCopaMundoGrupos(parts(16), 'copa')
const porGrupo = {}
copa.grupos.forEach((g) => { porGrupo[g.grupo] = (porGrupo[g.grupo] || 0) + 1 })
confere('copa 16: 4 grupos de 4, 24 jogos', Object.keys(porGrupo).length === 4 && Object.values(porGrupo).every((n) => n === 4) && copa.jogos.length === 24)
const classificados = ['A', 'B', 'C', 'D'].flatMap((g) => [
  { id: '1' + g, nome: '1' + g, grupo: g, posicao: 1 },
  { id: '2' + g, nome: '2' + g, grupo: g, posicao: 2 },
])
const cruz = cruzamentoCopaMundo(classificados)
confere('copa cruzamento: quartas 1A×2B, 1B×2A, 1C×2D, 1D×2C',
  cruz.length === 4 && cruz[0].fase === 'quartas'
  && cruz[0].mandante_id === '1A' && cruz[0].visitante_id === '2B'
  && cruz[1].mandante_id === '1B' && cruz[1].visitante_id === '2A'
  && cruz[2].mandante_id === '1C' && cruz[2].visitante_id === '2D')
let erroCopa = false
try { gerarCopaMundoGrupos(parts(6), 'x') } catch { erroCopa = true }
confere('copa com menos de 8 dá erro', erroCopa)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
