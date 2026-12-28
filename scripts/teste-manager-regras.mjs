// Testes do motor ProLiga Manager. Rodar: node scripts/teste-manager-regras.mjs
import { simularJogo, gerarRodada, tabelaManager, acessoRebaixamento, moralPosJogo, premiacaoJogo } from '../src/utils/managerRegras.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const clube = (id, forca = 75, extra = {}) => ({ id, nome: id, divisao: 'A', forca, ...extra })

// Simulação determinística com rand fixo
const r1 = simularJogo(clube('a', 85), clube('b', 70), () => 0.5)
confere('simulação devolve gols inteiros >= 0', Number.isInteger(r1.gols_mandante) && r1.gols_mandante >= 0 && r1.gols_visitante >= 0)

// Time muito mais forte vence mais em muitas simulações (rand pseudo-aleatório com semente)
let semente = 42
const rand = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648 }
let vitoriasForte = 0, vitoriasFraco = 0
for (let i = 0; i < 400; i++) {
  const j = simularJogo(clube('forte', 88), clube('fraco', 68), rand)
  if (j.gols_mandante > j.gols_visitante) vitoriasForte++
  if (j.gols_visitante > j.gols_mandante) vitoriasFraco++
}
confere(`forte vence mais que fraco (${vitoriasForte} x ${vitoriasFraco})`, vitoriasForte > vitoriasFraco * 2)

// Tática ofensiva gera mais gols esperados que defensiva
let golsOf = 0, golsDef = 0
for (let i = 0; i < 400; i++) {
  golsOf += simularJogo(clube('a', 75, { tatica: 'ofensiva' }), clube('b', 75), rand).gols_mandante
  golsDef += simularJogo(clube('a', 75, { tatica: 'defensiva' }), clube('b', 75), rand).gols_mandante
}
confere(`ofensiva marca mais que defensiva (${golsOf} x ${golsDef})`, golsOf > golsDef)

// Rodada: 20 clubes = 10 jogos, ninguém repete
const clubes20 = Array.from({ length: 20 }, (_, i) => clube('c' + i))
for (const rodada of [1, 2, 19, 20, 38]) {
  const jogos = gerarRodada(clubes20, rodada)
  const ids = jogos.flatMap((j) => [j.mandante.id, j.visitante.id])
  confere(`rodada ${rodada}: 10 jogos sem repetir clube`, jogos.length === 10 && new Set(ids).size === 20)
}
// Turno completo: cada par se enfrenta uma vez em 19 rodadas
const pares = new Set()
for (let r = 1; r <= 19; r++) for (const j of gerarRodada(clubes20, r)) pares.add([j.mandante.id, j.visitante.id].sort().join('-'))
confere('turno: 190 confrontos únicos', pares.size === 190)

// Tabela
const tab = tabelaManager([clube('a'), clube('b'), clube('c')], [
  { mandante_id: 'a', visitante_id: 'b', gols_mandante: 2, gols_visitante: 0 },
  { mandante_id: 'c', visitante_id: 'a', gols_mandante: 1, gols_visitante: 1 },
])
confere('tabela: líder com 4 pontos', tab[0].clube_id === 'a' && tab[0].pontos === 4 && tab[0].saldo === 2)

// Acesso/rebaixamento
const mk = (prefixo) => Array.from({ length: 20 }, (_, i) => ({ clube_id: prefixo + i, nome: prefixo + i, pontos: 60 - i, jogos: 38, vitorias: 0, empates: 0, derrotas: 0, gols_pro: 0, gols_contra: 0, saldo: 0 }))
const nova = acessoRebaixamento({ A: mk('a'), B: mk('b'), C: mk('c'), D: mk('d'), SEM: mk('s') })
confere('último da A cai pra B', nova['a19'] === 'B')
confere('campeão da B sobe pra A', nova['b0'] === 'A')
confere('campeão SEM sobe pra D', nova['s0'] === 'D')
confere('meio da tabela fica', nova['c10'] === 'C')

confere('moral limitada 0-100', moralPosJogo(99, 'vitoria') === 100 && moralPosJogo(2, 'derrota') === 0)
confere('premiação A vitória > SEM vitória', premiacaoJogo('A', 'vitoria') > premiacaoJogo('SEM', 'vitoria'))

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
