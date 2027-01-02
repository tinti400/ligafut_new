// Testes das regras da Copa (chaveamento, agregado, pênaltis, premiação).
// Rodar: node scripts/teste-copa-regras.mjs
import {
  ordenarGrupo,
  vencedorConfronto,
  vencedoresDaFase,
  simularPenaltis,
  premiacaoCopaJogo,
  COPA_PREMIOS,
  liquidacaoCopaJogo,
} from '../src/utils/copaRegras.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', JSON.stringify(esperado)); console.log('   obtido:  ', JSON.stringify(obtido)) }
}

// 1) Ordenação do grupo: vitórias antes do saldo (critério BR)
const grupo = [
  { id: 'A', pts: 10, j: 6, v: 2, e: 4, d: 0, gp: 9, gc: 3, sg: 6 },
  { id: 'B', pts: 10, j: 6, v: 3, e: 1, d: 2, gp: 6, gc: 5, sg: 1 },
  { id: 'C', pts: 10, j: 6, v: 3, e: 1, d: 2, gp: 8, gc: 5, sg: 3 },
]
confere('1 grupo: pts→vitórias→saldo→GP', ordenarGrupo(grupo).map((r) => r.id), ['C', 'B', 'A'])

// 2) Quartas ida/volta: agregado decide
const ida = { id_time1: 'A', id_time2: 'B', gols_time1: 2, gols_time2: 0, jogo_tipo: 'ida', ordem: 1, confronto_id: 'quartas_1' }
const volta = { id_time1: 'B', id_time2: 'A', gols_time1: 1, gols_time2: 1, jogo_tipo: 'volta', ordem: 1, confronto_id: 'quartas_1' }
confere('2 agregado 3x1 avança A', vencedorConfronto([ida, volta]), 'A')

// 3) Agregado empatado sem pênaltis gravados: indeciso (null), nunca chuta
const voltaEmpate = { ...volta, gols_time1: 2, gols_time2: 0 }
confere('3 agregado 2x2 sem pênaltis = null', vencedorConfronto([ida, voltaEmpate]), null)

// 4) Agregado empatado com pênaltis gravados na volta: vencedor dos pênaltis avança
confere('4 agregado 2x2, pênaltis pro B', vencedorConfronto([ida, { ...voltaEmpate, vencedor_id: 'B' }]), 'B')

// 5) Final jogo único empatada com pênaltis: campeão sai dos pênaltis
const final = { id_time1: 'C', id_time2: 'D', gols_time1: 1, gols_time2: 1, jogo_tipo: 'unico', ordem: 1, confronto_id: 'final_1', vencedor_id: 'D' }
confere('5 final 1x1 pênaltis = D campeão', vencedorConfronto([final]), 'D')

// 6) Confronto incompleto não avança ninguém
confere('6 volta sem placar = null', vencedorConfronto([ida, { ...volta, gols_time1: null, gols_time2: null }]), null)

// 7) Vencedores da fase respeitam a ordem dos confrontos (chaveamento certo)
const fase = [
  { id_time1: 'E', id_time2: 'F', gols_time1: 0, gols_time2: 1, jogo_tipo: 'ida', ordem: 2, confronto_id: 'quartas_2' },
  { id_time1: 'F', id_time2: 'E', gols_time1: 0, gols_time2: 0, jogo_tipo: 'volta', ordem: 2, confronto_id: 'quartas_2' },
  ida, volta,
]
confere('7 ordem dos classificados', vencedoresDaFase(fase), ['A', 'F'])

// 8) Pênaltis simulados sempre têm vencedor e placar coerente
let penOk = true
for (let i = 0; i < 500; i++) {
  const p = simularPenaltis()
  if (p.pen1 === p.pen2) penOk = false
  if ((p.pen1 > p.pen2) !== (p.vencedor === 1)) penOk = false
}
confere('8 pênaltis: 500 disputas, sempre vencedor', penOk, true)

// 9) Premiação por jogo conforme tabela
confere('9 vitória 2x0', premiacaoCopaJogo(2, 0), COPA_PREMIOS.vitoria + 2 * COPA_PREMIOS.golMarcado)
confere('9 empate 1x1', premiacaoCopaJogo(1, 1), COPA_PREMIOS.empate + COPA_PREMIOS.golMarcado - COPA_PREMIOS.golSofrido)
confere('9 derrota 0x3', premiacaoCopaJogo(0, 3), COPA_PREMIOS.derrota - 3 * COPA_PREMIOS.golSofrido)

// 10) Liquidação com piso zero: eliminado nos grupos não fica negativo
// Caixa 2mi + participação 3mi + premiação derrota 2,42mi = 7,42mi disponíveis;
// folha 11,76mi cobra só 7,42mi e registra 4,34mi de dívida.
const liq = liquidacaoCopaJogo({ saldoAntes: 2_000_000, participacao: 3_000_000, premiacao: 2_420_000, salarios: 11_760_000 })
confere('10 piso zero: saldo depois', liq.saldoDepois, 0)
confere('10 piso zero: salário cobrado', liq.salarioCobrado, 7_420_000)
confere('10 piso zero: dívida registrada', liq.salarioPendente, 4_340_000)
confere('10 piso zero: delta fecha', liq.delta, 5_420_000 - 7_420_000)

// 11) Caixa folgado: folha inteira, sem dívida (delta = créditos - folha)
const liq2 = liquidacaoCopaJogo({ saldoAntes: 100_000_000, participacao: 3_000_000, premiacao: 8_800_000, salarios: 11_760_000 })
confere('11 sem dívida com caixa', [liq2.salarioCobrado, liq2.salarioPendente, liq2.saldoDepois], [11_760_000, 0, 100_040_000])

// 12) Já negativo por outros débitos: copa não afunda mais por salário
const liq3 = liquidacaoCopaJogo({ saldoAntes: -5_000_000, participacao: 3_000_000, premiacao: 2_420_000, salarios: 11_760_000 })
confere('12 já negativo: piso zero, cobra só o que passa do zero', [liq3.salarioCobrado, liq3.saldoDepois], [420_000, 0])

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ Todos os testes da copa passaram')
process.exit(falhas ? 1 : 0)
