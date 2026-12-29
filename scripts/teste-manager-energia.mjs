// Testes de energia/craque/bônus/salário do ProLiga Manager.
// Rodar: node scripts/teste-manager-energia.mjs
import {
  ENERGIA_INICIAL, desgasteEnergia, energiaAposJogo, recuperarEnergia,
  fatorRendimentoEnergia, overallEfetivo, mediaOverallElenco, ehCraque,
  craquesDoElenco, bonusArtilheiro, salarioMensalJogador, folhaMensal,
  deveDescontarSalario, mesesSalarioDevidos, diasEntreDatas,
  faixaEtariaJogador, RECUPERACAO_POR_DIA_FAIXA,
} from '../src/utils/managerEnergia.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const perto = (a, b, tol = 0.011) => Math.abs(a - b) <= tol

// Energia inicial e desgaste
confere('energia inicial = 100', ENERGIA_INICIAL === 100)
confere('titular de linha 90 min perde 30 (100 → 70)',
  desgasteEnergia(90, { posicao: 'ATA', faixa: 'media' }) === 30 && energiaAposJogo(100, 90, { setor: 'ATA', faixa: 'media' }) === 70)
confere('reserva proporcional: 30 min perde 10, 45 min perde 15',
  desgasteEnergia(30, { posicao: 'MC', faixa: 'media' }) === 10 && desgasteEnergia(45, { posicao: 'MC', faixa: 'media' }) === 15)
confere('não jogou = não desgasta', desgasteEnergia(0, { posicao: 'ATA' }) === 0)
confere('goleiro desgasta bem menos (12 em 90 min, setor ou posição)',
  desgasteEnergia(90, { setor: 'GOL' }) === 12 && desgasteEnergia(90, { posicao: 'GL' }) === 12)
confere('pressão total cansa mais, defensiva menos (34,5 / 27 em 90 min)',
  perto(desgasteEnergia(90, { posicao: 'ATA', tatica: 'pressao_total', faixa: 'media' }), 34.5) &&
  perto(desgasteEnergia(90, { posicao: 'ATA', tatica: 'defensiva', faixa: 'media' }), 27))
confere('energia nunca fica negativa nem passa de 100',
  energiaAposJogo(10, 90, { posicao: 'ATA', faixa: 'media' }) === 0 && recuperarEnergia(95, 3, { faixa: 'media' }) === 100)
confere('energia ausente (null) é tratada como 100',
  energiaAposJogo(null, 90, { posicao: 'ATA', faixa: 'media' }) === 70 && recuperarEnergia(null, 2, { faixa: 'media' }) === 100)

// Recuperação por faixa etária seguindo o calendário (Bruno,
// 2026-12-29): jovem aguenta 3 em 3, média cansa um pouco,
// veterano 35+ cansa muito, goleiro cansa pouco.
confere('recuperação por faixa: jovem +16, média +9, veterano +5, goleiro +12',
  RECUPERACAO_POR_DIA_FAIXA.jovem === 16 && RECUPERACAO_POR_DIA_FAIXA.media === 9 &&
  RECUPERACAO_POR_DIA_FAIXA.veterano === 5 && RECUPERACAO_POR_DIA_FAIXA.goleiro === 12)
confere('jovem aguenta 3 em 3 dias: joga 90, 3 dias depois volta ao topo',
  recuperarEnergia(energiaAposJogo(100, 90, { posicao: 'ATA', faixa: 'jovem' }), 3, { faixa: 'jovem' }) === 100)
confere('idade média cansa um pouco no 3 em 3: não volta ao topo',
  recuperarEnergia(energiaAposJogo(100, 90, { posicao: 'ATA', faixa: 'media' }), 3, { faixa: 'media' }) === 97)
confere('veterano 35+ cansa muito no 3 em 3 e desgasta mais',
  desgasteEnergia(90, { posicao: 'ATA', faixa: 'veterano' }) === 34.5 &&
  recuperarEnergia(energiaAposJogo(100, 90, { posicao: 'ATA', faixa: 'veterano' }), 3, { faixa: 'veterano' }) === 80.5)
confere('goleiro cansa pouco em qualquer faixa',
  desgasteEnergia(90, { setor: 'GOL', faixa: 'veterano' }) === 12 &&
  recuperarEnergia(88, 1, { setor: 'GOL', faixa: 'veterano' }) === 100)
confere('idade real manda quando existe (20 jovem, 38 veterano, sem estimativa)',
  faixaEtariaJogador({ idade: 20 }).faixa === 'jovem' &&
  faixaEtariaJogador({ idade: 20 }).estimada === false &&
  faixaEtariaJogador({ idade: 38 }).faixa === 'veterano' &&
  faixaEtariaJogador({ idade: 28 }).faixa === 'media')
confere('sem idade real: faixa estimada marcada, determinística',
  faixaEtariaJogador({ id: 'abc', nome: 'Fulano' }).estimada === true &&
  faixaEtariaJogador({ id: 'abc', nome: 'Fulano' }).faixa ===
    faixaEtariaJogador({ id: 'abc', nome: 'Fulano' }).faixa &&
  faixaEtariaJogador({ id: 'abc' }).rotulo.includes('~') ===
    (faixaEtariaJogador({ id: 'abc' }).faixa !== 'media' ||
     faixaEtariaJogador({ id: 'abc' }).rotulo.includes('~')))
confere('distribuição estimada de elenco: jovem/média/veterano plausível',
  (() => {
    const faixas = Array.from({ length: 1000 }, (_, i) =>
      faixaEtariaJogador({ id: `jogador-${i}` }).faixa)
    const pct = (f) => faixas.filter((x) => x === f).length / 10
    return pct('jovem') > 15 && pct('jovem') < 35 &&
      pct('media') > 50 && pct('media') < 70 &&
      pct('veterano') > 5 && pct('veterano') < 25
  })())
confere('diasEntreDatas conta dias de calendário',
  diasEntreDatas('2026-01-04', '2026-01-07') === 3 &&
  diasEntreDatas('2026-01-30', '2026-02-02') === 3 &&
  diasEntreDatas('2026-02-02', '2026-01-30') === 0)

// Fator de rendimento
confere('fator: 100 → 1, 50 → 0,92, 20 → 0,82, 0 → 0,75',
  fatorRendimentoEnergia(100) === 1 && perto(fatorRendimentoEnergia(50), 0.92) &&
  perto(fatorRendimentoEnergia(20), 0.82) && perto(fatorRendimentoEnergia(0), 0.75))
confere('fator intermediário interpola (70 → 0,952; 85 → 0,976)',
  perto(fatorRendimentoEnergia(70), 0.952, 0.001) && perto(fatorRendimentoEnergia(85), 0.976, 0.001))
confere('overall efetivo: 80 cansado (50) rende 73,6; descansado rende 80',
  perto(overallEfetivo(80, 50), 73.6) && overallEfetivo(80, 100) === 80)

// Craque / estrelinha
confere('média do elenco', mediaOverallElenco([{ overall: 70 }, { overall: 80 }]) === 75 &&
  mediaOverallElenco([]) === null)
confere('clube fraco: média 62, jogador 68 é craque (média+6); 67 não',
  ehCraque(68, 62) && !ehCraque(67, 62))
confere('clube forte: média 79, só 82+ é craque (80/81 não viram estrela)',
  ehCraque(82, 79) && !ehCraque(81, 79) && !ehCraque(80, 79))
confere('clube médio: média 76, 80 é craque (≥80 e média+3); 79 não',
  ehCraque(80, 76) && !ehCraque(79, 76))
confere('sem média conhecida: só 83+',
  ehCraque(83, null) && !ehCraque(82, null) && ehCraque(85, undefined))
{
  const elenco = [
    { id: 'craque', overall: 86 },
    ...Array.from({ length: 10 }, (_, i) => ({ id: 't' + i, overall: 76 })),
    ...Array.from({ length: 12 }, (_, i) => ({ id: 'r' + i, overall: 72 })),
  ]
  const craques = craquesDoElenco(elenco)
  confere('craquesDoElenco marca só o destaque', craques.size === 1 && craques.has('craque'))
}

// Bônus artilheiro
confere('bônus: 0 gol = 0; 1 gol na A = R$ 0,15 mi e +3 de moral',
  bonusArtilheiro(0).valorMi === 0 && bonusArtilheiro(0).moralBonus === 0 &&
  perto(bonusArtilheiro(1, 'A').valorMi, 0.15) && bonusArtilheiro(1, 'A').moralBonus === 3)
confere('hat-trick na A = R$ 0,45 mi e +9 de moral; moral tem teto +10',
  perto(bonusArtilheiro(3, 'A').valorMi, 0.45) && bonusArtilheiro(3, 'A').moralBonus === 9 &&
  bonusArtilheiro(5, 'A').moralBonus === 10)
confere('bônus escala com a divisão (SEM paga menos que A)',
  perto(bonusArtilheiro(2, 'SEM').valorMi, 0.04) && bonusArtilheiro(2, 'SEM').valorMi < bonusArtilheiro(2, 'A').valorMi)

// Salário mensal (2% do valor de mercado do Manager, R$ mi)
confere('salário por overall: 65 → 0,05; 70 → 0,16; 75 → 0,49; 80 → 1,49; 85 → 4,54',
  perto(salarioMensalJogador(65), 0.05) && perto(salarioMensalJogador(70), 0.16) &&
  perto(salarioMensalJogador(75), 0.49) && perto(salarioMensalJogador(80), 1.49) &&
  perto(salarioMensalJogador(85), 4.54))
confere('salário gravado em R$ mi manda (contrato negociado)',
  salarioMensalJogador({ overall: 80, salario: 2.5 }) === 2.5)
confere('salário na escala antiga da Master Liga (> 50) é ignorado e recalculado',
  perto(salarioMensalJogador({ overall: 80, salario: 1815000 }), 1.49))
{
  const elencoA = Array.from({ length: 23 }, () => ({ overall: 76 }))
  const elencoSem = Array.from({ length: 23 }, () => ({ overall: 63 }))
  confere(`folha: elenco média 76 ≈ R$ 14 mi/mês (${folhaMensal(elencoA)})`,
    folhaMensal(elencoA) > 12 && folhaMensal(elencoA) < 16)
  confere(`folha: elenco média 63 (SEM) é leve (${folhaMensal(elencoSem)} mi/mês)`,
    folhaMensal(elencoSem) > 0.5 && folhaMensal(elencoSem) < 1.5)
  confere('folha de elenco vazio = 0', folhaMensal([]) === 0)
}

// Desconto no dia 5
confere('cruza o dia 5 desconta (04 → 05, 01 → 10)',
  deveDescontarSalario('2026-01-04', '2026-01-05') &&
  deveDescontarSalario('2026-01-01', '2026-01-10'))
confere('depois do dia 5 não desconta de novo (05 → 06, 06 → 20)',
  !deveDescontarSalario('2026-01-05', '2026-01-06') &&
  !deveDescontarSalario('2026-01-06', '2026-01-20'))
confere('antes do dia 5 não desconta (01 → 04)',
  !deveDescontarSalario('2026-01-01', '2026-01-04'))
confere('virada de mês cruzando o dia 5 desconta (28/01 → 06/02)',
  deveDescontarSalario('2026-01-28', '2026-02-06'))
confere('meses devidos: referência YYYY-MM pra anti-duplicidade',
  JSON.stringify(mesesSalarioDevidos('2026-01-04', '2026-01-05')) === '["2026-01"]' &&
  JSON.stringify(mesesSalarioDevidos('2026-01-28', '2026-02-06')) === '["2026-02"]')
confere('avanço que pula meses cobra todos, sem duplicar',
  JSON.stringify(mesesSalarioDevidos('2026-01-01', '2026-04-10')) ===
    '["2026-01","2026-02","2026-03","2026-04"]')
confere('datas iguais/invertidas/inválidas não descontam',
  !deveDescontarSalario('2026-01-05', '2026-01-05') &&
  !deveDescontarSalario('2026-02-10', '2026-01-10') &&
  !deveDescontarSalario(null, '2026-01-10') &&
  !deveDescontarSalario('2026-01-01', 'lixo'))

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
