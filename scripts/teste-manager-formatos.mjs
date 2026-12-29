// Testes dos formatos reais: mata-mata estadual jogo a jogo, Copa do
// Brasil por fases e Brasileirão pelo regulamento.
// Rodar: node scripts/teste-manager-formatos.mjs
import {
  formatoEstadual, confrontosEstadual, campeaoEstadual, finalistasEstadual,
  confrontosCopaBrasil, participantesCopa, zonaBrasileirao,
  etapaPendenteEstadual, faseEstadualDoJogoReal,
  RODADAS_ESTADUAL,
} from '../src/utils/managerFormatos.ts'
import { tabelaManager } from '../src/utils/managerRegras.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

const clube = (id, nome, divisao, forca) => ({ id, nome, divisao, forca })

// --- Estadual: Paulistão A1 com 8 clubes, jogo a jogo até o campeão ---
function simulaEstadual(clubes, uf, nivel) {
  const formato = formatoEstadual(uf, nivel, clubes.length)
  const jogos = []
  for (let rodada = 1; rodada <= RODADAS_ESTADUAL; rodada++) {
    for (const conf of confrontosEstadual(clubes, jogos, formato, rodada)) {
      // Mais forte vence por 1x0; final empatada pra testar pênaltis.
      const empate = conf.final && conf.decisivo
      const forcaDe = (id) => clubes.find((c) => c.id === id)?.forca || 0
      const mandanteVence = forcaDe(conf.mandante_id) >= forcaDe(conf.visitante_id)
      jogos.push({
        competicao: 'estadual', rodada,
        mandante_id: conf.mandante_id, visitante_id: conf.visitante_id,
        gols_mandante: empate ? 1 : mandanteVence ? 1 : 0,
        gols_visitante: empate ? 1 : mandanteVence ? 0 : 1,
        vencedor_penaltis_id: empate ? conf.mandante_id : null,
      })
    }
  }
  return { formato, jogos }
}

const sp = Array.from({ length: 16 }, (_, i) => clube('sp' + i, 'SP ' + i, 'A', 85 - i))
const { formato: fSP, jogos: jogosSP } = simulaEstadual(sp, 'SP', 1)
confere('Paulistão A1: 16 reais, tabela única 8 rodadas + quartas/semi únicas + final ida/volta',
  fSP.tabelaUnica && fSP.rodadasClassificatoria === 8 && fSP.quartas === 'unica' &&
  fSP.semi === 'unica' && fSP.final === 'ida_volta')
confere('Paulistão A1: 8 jogos por clube na classificatória e quartas na rodada 9',
  jogosSP.filter((j) => j.rodada <= 8).length === 64 &&
  jogosSP.filter((j) => j.rodada === 9).length === 4 &&
  [1, 8, 9, 10, 11, 12].every((r) => jogosSP.some((j) => j.rodada === r)))
confere('Paulistão A1 coroa campeão (pênaltis na final empatada)',
  !!campeaoEstadual(jogosSP, fSP))
confere('finalistas do estadual são 2', finalistasEstadual(jogosSP, fSP).length === 2)

const spA2 = Array.from({ length: 16 }, (_, i) => clube('a2_' + i, 'A2 ' + i, 'B', 75 - i))
const { formato: fA2, jogos: jogosA2 } = simulaEstadual(spA2, 'SP', 2)
confere('Paulistão A2: 16 reais, turno único 15 rodadas + mata-mata ida/volta até a 21',
  !fA2.grupos && fA2.rodadasClassificatoria === 15 && fA2.quartas === 'ida_volta' &&
  jogosA2.filter((j) => j.rodada <= 15).length === 120 &&
  jogosA2.some((j) => j.rodada === 21) && !!campeaoEstadual(jogosA2, fA2))

const rj = Array.from({ length: 12 }, (_, i) => clube('rj' + i, 'RJ ' + i, 'A', 84 - i))
const { formato: fRJ, jogos: jogosRJ } = simulaEstadual(rj, 'RJ', 1)
confere('Carioca: Taça Guanabara grupos cruzados, semi ida/volta, final única',
  fRJ.grupos && fRJ.semi === 'ida_volta' && fRJ.final === 'unica' && !!campeaoEstadual(jogosRJ, fRJ))

for (const uf of ['MG', 'RS']) {
  const clubes = Array.from({ length: 12 }, (_, i) => clube(uf + i, uf + ' ' + i, 'A', 83 - i))
  const { formato, jogos } = simulaEstadual(clubes, uf, 1)
  confere(`${uf}: 12 reais, grupos cruzados + mata-mata coroa campeão`,
    formato.grupos && !!campeaoEstadual(jogos, formato))
}
const mg = Array.from({ length: 12 }, (_, i) => clube('mg' + i, 'MG ' + i, 'A', 83 - i))
const { formato: fMG, jogos: jogosMG } = simulaEstadual(mg, 'MG', 1)
confere('Mineiro: 3 grupos, 8 rodadas classificatórias, semi ida/volta e final única',
  fMG.grupos3 && fMG.rodadasClassificatoria === 8 &&
  jogosMG.filter((j) => j.rodada <= 8).length === 48 &&
  jogosMG.filter((j) => j.rodada === 9).length === 2 &&
  jogosMG.filter((j) => j.rodada === 11).length === 1)

// Divisão pequena (4 clubes): cai direto na semifinal.
const pequeno = Array.from({ length: 4 }, (_, i) => clube('pq' + i, 'PQ ' + i, 'SEM', 65 - i))
const { formato: fPq, jogos: jogosPq } = simulaEstadual(pequeno, 'SE', 1)
confere('regional pequeno simplificado também coroa campeão',
  !!campeaoEstadual(jogosPq, fPq))

// Divisão de 7 clubes em grupos (Cearense Série C / Goiano 3ª, Liga
// Tinti rodada 7): grupo de 3 não tem 4º pra quartas — semifinal
// cruzada, nunca confronto com clube undefined.
for (const [uf, nivel] of [['CE', 3], ['GO', 3]]) {
  const sete = Array.from({ length: 7 }, (_, i) => clube(uf + i, uf + ' ' + i, 'SEM', 64 - i))
  const { formato: f7, jogos: jogos7 } = simulaEstadual(sete, uf, nivel)
  confere(`${uf} nível ${nivel} com 7 clubes: nenhum confronto sem clube e coroa campeão`,
    jogos7.length > 0 &&
    jogos7.every((j) => j.mandante_id && j.visitante_id && j.mandante_id !== j.visitante_id) &&
    !!campeaoEstadual(jogos7, f7))
}

// Liga Tinti 2026-12-29: quartas empatadas sem pênaltis gravados
// (São Paulo 3x3 Mirassol) travavam semi/final pra sempre. O bracket
// avança quem decidiu em casa e a semi atrasada joga na rodada 13,
// final ida/volta nas seguintes — fluxo completo até o campeão.
{
  const clubes = Array.from({ length: 16 }, (_, i) => clube('lt' + i, 'LT ' + i, 'A', 85 - i))
  const formato = formatoEstadual('SP', 1, 16)
  const jogos = []
  const jogar = (rodada, empateSemPenaltis = false) => {
    for (const conf of confrontosEstadual(clubes, jogos, formato, rodada)) {
      jogos.push({
        competicao: 'Paulistão A1', divisao: 'SP-1', rodada,
        mandante_id: conf.mandante_id, visitante_id: conf.visitante_id,
        gols_mandante: empateSemPenaltis ? 3 : 2,
        gols_visitante: empateSemPenaltis ? 3 : 0,
        vencedor_penaltis_id: null,
      })
    }
  }
  for (let r = 1; r <= 8; r++) jogar(r)
  jogar(9, true) // quartas todas 3x3 sem pênaltis gravados
  confere('quartas empatadas sem pênaltis: semi é a etapa pendente',
    etapaPendenteEstadual(clubes, jogos, formato) === 'semifinal')
  // Rodadas 10–12 passaram sem semi (estado real da Liga Tinti):
  confere('semi atrasada gera na rodada 13, não some',
    confrontosEstadual(clubes, jogos, formato, 13).length === 2 &&
    confrontosEstadual(clubes, jogos, formato, 13)[0].fase === 'semifinal')
  jogar(13); jogar(14); jogar(15)
  confere('final ida/volta atrasadas coroam campeão',
    jogos.filter((j) => j.rodada === 14).length === 1 &&
    jogos.filter((j) => j.rodada === 15).length === 1 &&
    !!campeaoEstadual(jogos, formato) &&
    finalistasEstadual(jogos, formato).length === 2)
  confere('fase real do jogo atrasado: 13 semi, 14/15 final ida/volta',
    faseEstadualDoJogoReal(formato, jogos, 13) === 'semifinal' &&
    faseEstadualDoJogoReal(formato, jogos, 14) === 'final-ida' &&
    faseEstadualDoJogoReal(formato, jogos, 15) === 'final-volta')
}

// --- Copa do Brasil: 100 clubes, fases até o campeão ---
const universo = [
  ...Array.from({ length: 20 }, (_, i) => clube('A' + i, 'A ' + i, 'A', 85 - i)),
  ...Array.from({ length: 20 }, (_, i) => clube('B' + i, 'B ' + i, 'B', 75 - i)),
  ...Array.from({ length: 20 }, (_, i) => clube('C' + i, 'C ' + i, 'C', 68 - i)),
  ...Array.from({ length: 20 }, (_, i) => clube('D' + i, 'D ' + i, 'D', 62 - i)),
  ...Array.from({ length: 20 }, (_, i) => clube('S' + i, 'S ' + i, 'SEM', 56 - i)),
]
const libertadores = universo.slice(0, 8).map((c) => c.id)
const { diretos, iniciais, fora } = participantesCopa(universo, libertadores)
confere('Copa: 12 diretos na 3ª fase, 80 nas fases iniciais, 8 fora',
  diretos.length === 12 && iniciais.length === 80 && fora.length === 8)
confere('Copa: classificados à Libertadores entram direto',
  libertadores.every((id) => diretos.some((c) => c.id === id)))

const jogosCopa = []
for (const rodada of [2, 4, 8, 10, 14, 16, 20, 22, 26, 28, 32, 34]) {
  for (const conf of confrontosCopaBrasil(universo, jogosCopa, rodada, libertadores)) {
    jogosCopa.push({
      competicao: 'Copa do Brasil', divisao: conf.fase, rodada,
      mandante_id: conf.mandante_id, visitante_id: conf.visitante_id,
      gols_mandante: 2, gols_visitante: 0, vencedor_penaltis_id: null,
    })
  }
}
const porFase = (fase) => jogosCopa.filter((j) => j.divisao === fase).length
confere('Copa 1ª fase: 40 jogos únicos', porFase('copa-1a-fase') === 40)
confere('Copa 2ª fase: 20 jogos únicos', porFase('copa-2a-fase') === 20)
confere('Copa 3ª fase: 16 confrontos ida e volta',
  porFase('copa-3a-fase-ida') === 16 && porFase('copa-3a-fase-volta') === 16)
confere('Copa oitavas/quartas/semi/final ida e volta',
  porFase('copa-oitavas-ida') === 8 && porFase('copa-quartas-ida') === 4 &&
  porFase('copa-semifinal-ida') === 2 && porFase('copa-final-ida') === 1 &&
  porFase('copa-final-volta') === 1)
const finalCopa = jogosCopa.filter((j) => j.divisao === 'copa-final-volta')
confere('Copa coroa campeão na final volta', finalCopa.length === 1)

// --- Brasileirão: zonas e desempate oficial ---
confere('Série A: G4 Libertadores, G6 pré, Sula, Z4 cai',
  zonaBrasileirao(4, 20, 'A') === 'libertadores' &&
  zonaBrasileirao(6, 20, 'A') === 'pre-libertadores' &&
  zonaBrasileirao(12, 20, 'A') === 'sul-americana' &&
  zonaBrasileirao(17, 20, 'A') === 'rebaixamento')
confere('Série B: 4 sobem, 4 caem',
  zonaBrasileirao(4, 20, 'B') === 'acesso' && zonaBrasileirao(20, 20, 'B') === 'rebaixamento')

// Empate em pontos/vitórias/saldo/gols: confronto direto decide.
const x = clube('x', 'Xis', 'A', 80); const y = clube('y', 'Ypsilon', 'A', 80)
const z = clube('z', 'Zeta', 'A', 80)
const jogosLiga = [
  { mandante_id: 'x', visitante_id: 'y', gols_mandante: 2, gols_visitante: 1 },
  { mandante_id: 'y', visitante_id: 'x', gols_mandante: 1, gols_visitante: 1 },
  { mandante_id: 'x', visitante_id: 'z', gols_mandante: 0, gols_visitante: 1 },
  { mandante_id: 'y', visitante_id: 'z', gols_mandante: 1, gols_visitante: 0 },
]
const tab = tabelaManager([x, y, z], jogosLiga)
const posX = tab.findIndex((l) => l.clube_id === 'x')
const posY = tab.findIndex((l) => l.clube_id === 'y')
confere('desempate por confronto direto quando tudo empata',
  tab[posX].pontos === tab[posY].pontos && posX < posY)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes de formatos passaram')
process.exit(falhas ? 1 : 0)
