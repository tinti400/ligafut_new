// Teste da regra: gol de goleiro só nos acréscimos, empate ou vitória apertada.
import assert from 'node:assert'

const ehMinutoAcrescimo = (m) => Number.isFinite(m) && m > 90 && m <= 99
const placarPermite = (pro, contra) => pro - contra === 0 || pro - contra === 1
const validar = ({ minuto, golsTime, golsAdversario }) =>
  ehMinutoAcrescimo(minuto) && placarPermite(golsTime, golsAdversario)

let n = 0
const t = (nome, cond) => { assert(cond, nome); n++ }

t('empate 1x1 aos 90+3 ok', validar({ minuto: 93, golsTime: 1, golsAdversario: 1 }))
t('vitória 2x1 aos 90+5 ok', validar({ minuto: 95, golsTime: 2, golsAdversario: 1 }))
t('empate 0x0 impossível (sem gol)', !placarPermite(0, 1))
t('minuto 90 não é acréscimo', !validar({ minuto: 90, golsTime: 1, golsAdversario: 1 }))
t('minuto 45 bloqueado', !validar({ minuto: 45, golsTime: 1, golsAdversario: 1 }))
t('vitória larga 3x0 bloqueada', !validar({ minuto: 93, golsTime: 3, golsAdversario: 0 }))
t('vitória 3x1 bloqueada', !validar({ minuto: 93, golsTime: 3, golsAdversario: 1 }))
t('derrota 1x2 bloqueada', !validar({ minuto: 93, golsTime: 1, golsAdversario: 2 }))
t('empate 3x3 aos 90+1 ok', validar({ minuto: 91, golsTime: 3, golsAdversario: 3 }))

console.log(`teste-gol-goleiro: ${n}/${n} ok`)
