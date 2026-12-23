// Testes da entrada tardia de clubes em dupla.
// Rodar: node scripts/teste-entrada-tardia.mjs
import { gerarRodadasEntradaTardia, ehDuploTurno, ERRO_DUPLA } from '../src/utils/entradaTardia.ts'

let falhas = 0
function confere(nome, ok, detalhe = '') {
  console.log(`${ok ? '✅' : '❌'} ${nome}${ok ? '' : ' — ' + detalhe}`)
  if (!ok) falhas++
}

const antigos = ['A', 'B', 'C', 'D']
const novos = ['E', 'F']

// Ida e volta: 4 antigos + 2 novos
const rodadas = gerarRodadasEntradaTardia(antigos, novos, true)
const jogos = rodadas.flat()
confere('ida+volta: 18 jogos (9 pares × 2)', jogos.length === 18, `veio ${jogos.length}`)

// Cada novo enfrenta todos os antigos e o outro novo, ida e volta
for (const novo of novos) {
  for (const outro of [...antigos, ...novos.filter((n) => n !== novo)]) {
    const ida = jogos.filter((j) => j.mandante === novo && j.visitante === outro).length
    const volta = jogos.filter((j) => j.mandante === outro && j.visitante === novo).length
    confere(`${novo} x ${outro}: 1 em casa + 1 fora`, ida === 1 && volta === 1, `${ida}/${volta}`)
  }
}

// Nenhum jogo entre dois antigos, nenhum clube 2x na mesma rodada
confere('sem jogo antigo x antigo', jogos.every((j) => novos.includes(j.mandante) || novos.includes(j.visitante)))
confere('nenhum clube joga 2x na rodada', rodadas.every((r) => {
  const ids = r.flatMap((j) => [j.mandante, j.visitante])
  return new Set(ids).size === ids.length
}))

// Só ida
const soIda = gerarRodadasEntradaTardia(antigos, novos, false).flat()
confere('só ida: 9 jogos', soIda.length === 9, `veio ${soIda.length}`)

// Duas duplas de uma vez (4 novos)
const quatro = gerarRodadasEntradaTardia(antigos, ['E', 'F', 'G', 'H'], false).flat()
confere('4 novos só ida: 22 jogos (4×4 + 6)', quatro.length === 22, `veio ${quatro.length}`)

// Ímpar bloqueia com a explicação combinada
for (const qtd of [['E'], ['E', 'F', 'G'], []]) {
  try {
    gerarRodadasEntradaTardia(antigos, qtd, true)
    confere(`${qtd.length} clube(s) bloqueado`, false, 'não lançou erro')
  } catch (e) {
    confere(`${qtd.length} clube(s) bloqueado`, e.message === ERRO_DUPLA, e.message)
  }
}

// Já incluído não entra de novo
try {
  gerarRodadasEntradaTardia(antigos, ['A', 'E'], true)
  confere('clube já no campeonato bloqueado', false, 'não lançou erro')
} catch (e) {
  confere('clube já no campeonato bloqueado', /já incluído/.test(e.message), e.message)
}

// Detecção de turno/returno
confere('detecta ida+volta', ehDuploTurno([{ mandante: 'A', visitante: 'B' }, { mandante: 'B', visitante: 'A' }]) === true)
confere('detecta só ida', ehDuploTurno([{ mandante: 'A', visitante: 'B' }, { mandante: 'C', visitante: 'D' }]) === false)

console.log(falhas === 0 ? '\nTodos os testes passaram.' : `\n${falhas} falha(s).`)
process.exit(falhas === 0 ? 0 : 1)
