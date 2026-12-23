// Testes de valorização (incl. goleiro) e prêmios finais da copa.
// Rodar: node scripts/teste-valorizacao-premios.mjs
import {
  VALORIZACAO,
  ehGoleiro,
  ehDefensorOuGoleiro,
  fatorGolsAssistencias,
  fatorDefensivo,
  aplicarFator,
} from '../src/utils/valorizacao.ts'
import { COPA_PREMIOS_FINAIS, premiosFinaisCopa } from '../src/utils/copaRegras.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) {
    falhas++
    console.log('   esperado:', JSON.stringify(esperado))
    console.log('   obtido:  ', JSON.stringify(obtido))
  }
}
const perto = (a, b) => Math.abs(a - b) < 0.000001

// 1) Gol de linha +1%, assistência +0,5%
confere('1 gol linha = +1%', perto(fatorGolsAssistencias('ATA', 1, 0), 1.01), true)
confere('2 assist linha = +1,0025%', perto(fatorGolsAssistencias('MEI', 0, 2), 1.005 ** 2), true)
confere('1 gol + 1 assist linha', perto(fatorGolsAssistencias('PD', 1, 1), 1.01 * 1.005), true)

// 2) Goleiro valoriza mais: gol +3%, assistência +1,5%
confere('ehGoleiro GOL', ehGoleiro('GOL'), true)
confere('ehGoleiro ATA', ehGoleiro('ATA'), false)
confere('gol goleiro = +3%', perto(fatorGolsAssistencias('GOL', 1, 0), 1.03), true)
confere('assist goleiro = +1,5%', perto(fatorGolsAssistencias('GOL', 0, 1), 1.015), true)
confere(
  'gol goleiro > gol linha',
  fatorGolsAssistencias('GOL', 1, 0) > fatorGolsAssistencias('ATA', 1, 0),
  true,
)

// 3) Defensivo: clean sheet +0,5%, 1-2 sofridos +0,1%, 6+ -0,5%, 3-5 neutro
confere('clean sheet +0,5%', fatorDefensivo(0), 1.005)
confere('2 sofridos +0,1%', fatorDefensivo(2), 1.001)
confere('4 sofridos neutro', fatorDefensivo(4), 1)
confere('6 sofridos -0,5%', fatorDefensivo(6), 0.995)
confere('ZAG é defensor', ehDefensorOuGoleiro('ZAG'), true)
confere('MEI não é defensor', ehDefensorOuGoleiro('MEI'), false)

// 4) Aplicar/estornar volta ao valor original (jogador de R$ 71 mi, gol de goleiro)
const v = 71_000_000
const valorizado = aplicarFator(v, fatorGolsAssistencias('GOL', 1, 0))
confere('71mi + gol goleiro = 73,13mi', valorizado, 73_130_000)
confere('estorno volta a 71mi', aplicarFator(valorizado, 1.03, 'estornar'), v)
confere('valor 0 não quebra', aplicarFator(0, 1.03), 0)

// 5) Prêmios finais: campeão 50mi, vice 25mi, semifinalistas 10mi
const semi = [
  { id_time1: 'A', id_time2: 'B', gols_time1: 2, gols_time2: 0, jogo_tipo: 'ida', ordem: 1, confronto_id: 'semi_1' },
  { id_time1: 'B', id_time2: 'A', gols_time1: 0, gols_time2: 1, jogo_tipo: 'volta', ordem: 1, confronto_id: 'semi_1' },
  { id_time1: 'C', id_time2: 'D', gols_time1: 1, gols_time2: 1, jogo_tipo: 'ida', ordem: 2, confronto_id: 'semi_2' },
  { id_time1: 'D', id_time2: 'C', gols_time1: 2, gols_time2: 0, jogo_tipo: 'volta', ordem: 2, confronto_id: 'semi_2' },
]
const final = { id_time1: 'A', id_time2: 'D', gols_time1: 3, gols_time2: 1, jogo_tipo: 'unico', ordem: 1, confronto_id: 'final_1' }
confere('prêmios finais completos', premiosFinaisCopa(semi, final), [
  { id_time: 'A', colocacao: 'campeao', valor: COPA_PREMIOS_FINAIS.campeao },
  { id_time: 'D', colocacao: 'vice', valor: COPA_PREMIOS_FINAIS.vice },
  { id_time: 'B', colocacao: 'semifinalista', valor: COPA_PREMIOS_FINAIS.semifinalista },
  { id_time: 'C', colocacao: 'semifinalista', valor: COPA_PREMIOS_FINAIS.semifinalista },
])
confere('valores padrão 50/25/10 mi', COPA_PREMIOS_FINAIS, {
  campeao: 50_000_000,
  vice: 25_000_000,
  semifinalista: 10_000_000,
})

// 6) Final empatada sem pênaltis: nenhum prêmio (não inventa campeão)
confere(
  'final empatada sem vencedor = sem prêmio',
  premiosFinaisCopa(semi, { ...final, gols_time1: 1, gols_time2: 1 }),
  [],
)
// 7) Final nos pênaltis: vencedor_id decide campeão/vice
confere(
  'final nos pênaltis paga campeão e vice',
  premiosFinaisCopa(semi, { ...final, gols_time1: 1, gols_time2: 1, vencedor_id: 'D' }).slice(0, 2),
  [
    { id_time: 'D', colocacao: 'campeao', valor: 50_000_000 },
    { id_time: 'A', colocacao: 'vice', valor: 25_000_000 },
  ],
)
// 8) Semis incompletas: só campeão/vice, sem semifinalista inventado
confere(
  'semi incompleta não inventa semifinalista',
  premiosFinaisCopa(semi.slice(0, 2), final).map((p) => p.colocacao),
  ['campeao', 'vice'],
)

console.log(falhas === 0 ? '\nTodos os testes passaram ✅' : `\n${falhas} teste(s) falharam ❌`)
process.exit(falhas === 0 ? 0 : 1)
