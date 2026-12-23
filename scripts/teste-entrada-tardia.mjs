// Testes da entrada tardia de clubes em dupla, sem rodadas extras:
// os confrontos não disputados são redistribuídos com os times novos,
// placar lançado fica fixo na rodada dele.
// Rodar: node scripts/teste-entrada-tardia.mjs
import { redistribuirJogosEntradaTardia, ehDuploTurno, ERRO_DUPLA } from '../src/utils/entradaTardia.ts'

let falhas = 0
function confere(nome, ok, detalhe = '') {
  console.log(`${ok ? '✅' : '❌'} ${nome}${ok ? '' : ' — ' + detalhe}`)
  if (!ok) falhas++
}

const antigos8 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
const novos2 = ['I', 'J']
const todos10 = [...antigos8, ...novos2]

// Exemplo do Bruno: 8 times, rodada 1 disputada, entram 2 -> 10 times, 18 rodadas
const rodada1 = [
  { rodada: 1, mandante: 'A', visitante: 'B' },
  { rodada: 1, mandante: 'C', visitante: 'D' },
  { rodada: 1, mandante: 'E', visitante: 'F' },
  { rodada: 1, mandante: 'G', visitante: 'H' },
]
const r = redistribuirJogosEntradaTardia(antigos8, novos2, true, rodada1)
confere('8+2 ida/volta: 18 rodadas no total', r.totalRodadas === 18, `veio ${r.totalRodadas}`)
confere('jogos gerados: 90 - 4 disputados = 86', r.jogosGerados === 86, `veio ${r.jogosGerados}`)
confere(
  'rodada 1: só o jogo dos novos entra (I x J), placares intactos fora da geração',
  r.rodadas[0].length === 1 &&
    [r.rodadas[0][0].mandante, r.rodadas[0][0].visitante].sort().join('') === 'IJ',
  JSON.stringify(r.rodadas[0]),
)
confere(
  'rodadas 2-18 cheias, sem folga (5 jogos cada)',
  r.rodadas.slice(1).every((rodada) => rodada.length === 5),
  r.rodadas.map((x) => x.length).join(','),
)
confere('nenhum clube joga 2x na mesma rodada', r.rodadas.every((rodada) => {
  const ids = rodada.flatMap((j) => [j.mandante, j.visitante])
  return new Set(ids).size === ids.length
}))
// Cada par se enfrenta ida e volta exatamente uma vez, contando o disputado
const todosJogos = [...rodada1, ...r.rodadas.flat()]
let paresOk = true
for (const a of todos10) {
  for (const b of todos10) {
    if (a === b) continue
    if (todosJogos.filter((j) => j.mandante === a && j.visitante === b).length !== 1) paresOk = false
  }
}
confere('cada mando acontece exatamente 1 vez (90 jogos)', paresOk && todosJogos.length === 90)

// Nenhuma rodada jogada: regenera do zero, novos desde a rodada 1
const doZero = redistribuirJogosEntradaTardia(antigos8, novos2, true, [])
confere('sem placar: 18 rodadas cheias desde a 1ª', doZero.totalRodadas === 18 && doZero.rodadas.every((x) => x.length === 5))
confere('sem placar: novos jogam na rodada 1', doZero.rodadas[0].some((j) => novos2.includes(j.mandante) || novos2.includes(j.visitante)))

// Só ida: 8+2 = 9 rodadas
const soIda = redistribuirJogosEntradaTardia(antigos8, novos2, false, rodada1)
confere('só ida: 9 rodadas, 41 jogos gerados', soIda.totalRodadas === 9 && soIda.jogosGerados === 41, `${soIda.totalRodadas}/${soIda.jogosGerados}`)

// Duas duplas de uma vez (4 novos), sem placar
const quatro = redistribuirJogosEntradaTardia(['A', 'B', 'C', 'D'], ['E', 'F', 'G', 'H'], true, [])
confere('4+4 ida/volta: 14 rodadas cheias', quatro.totalRodadas === 14 && quatro.rodadas.every((x) => x.length === 4))

// Várias rodadas disputadas antes da entrada: placar preservado, sem repetir confronto
const tresRodadas = [
  ...rodada1,
  { rodada: 2, mandante: 'A', visitante: 'C' },
  { rodada: 2, mandante: 'B', visitante: 'D' },
  { rodada: 2, mandante: 'E', visitante: 'G' },
  { rodada: 2, mandante: 'F', visitante: 'H' },
  { rodada: 3, mandante: 'A', visitante: 'D' },
  { rodada: 3, mandante: 'B', visitante: 'C' },
  { rodada: 3, mandante: 'E', visitante: 'H' },
  { rodada: 3, mandante: 'F', visitante: 'G' },
]
const tardia = redistribuirJogosEntradaTardia(antigos8, novos2, true, tresRodadas)
const jogosTardia = [...tresRodadas, ...tardia.rodadas.flat()]
let paresTardiaOk = jogosTardia.length === 90
for (const a of todos10) {
  for (const b of todos10) {
    if (a === b) continue
    if (jogosTardia.filter((j) => j.mandante === a && j.visitante === b).length !== 1) paresTardiaOk = false
  }
}
confere('entrada após 3 rodadas: 90 jogos sem repetir confronto', paresTardiaOk, `total ${jogosTardia.length}, rodadas ${tardia.totalRodadas}`)
confere('entrada após 3 rodadas: nenhum clube 2x na rodada', tardia.rodadas.every((rodada, i) => {
  const ocupados = tresRodadas.filter((j) => j.rodada === i + 1).flatMap((j) => [j.mandante, j.visitante])
  const ids = [...ocupados, ...rodada.flatMap((j) => [j.mandante, j.visitante])]
  return new Set(ids).size === ids.length
}))

// Ímpar bloqueia com a explicação combinada
for (const qtd of [['I'], ['I', 'J', 'K'], []]) {
  try {
    redistribuirJogosEntradaTardia(antigos8, qtd, true, [])
    confere(`${qtd.length} clube(s) bloqueado`, false, 'não lançou erro')
  } catch (e) {
    confere(`${qtd.length} clube(s) bloqueado`, e.message === ERRO_DUPLA, e.message)
  }
}

// Já incluído não entra de novo
try {
  redistribuirJogosEntradaTardia(antigos8, ['A', 'I'], true, [])
  confere('clube já no campeonato bloqueado', false, 'não lançou erro')
} catch (e) {
  confere('clube já no campeonato bloqueado', /já incluído/.test(e.message), e.message)
}

// Detecção de turno/returno
confere('detecta ida+volta', ehDuploTurno([{ mandante: 'A', visitante: 'B' }, { mandante: 'B', visitante: 'A' }]) === true)
confere('detecta só ida', ehDuploTurno([{ mandante: 'A', visitante: 'B' }, { mandante: 'C', visitante: 'D' }]) === false)

console.log(falhas === 0 ? '\nTodos os testes passaram.' : `\n${falhas} falha(s).`)
process.exit(falhas === 0 ? 0 : 1)
