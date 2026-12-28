// Testes Libertadores + Sul-Americana: classificados reais de 2026,
// formato completo simulado até os campeões e classificação da
// temporada seguinte pelos critérios de cada país.
// Rodar: node scripts/teste-manager-continental.mjs
import {
  LIBERTADORES_2026, SUL_AMERICANA_2026, CALENDARIO_CONTINENTAL,
  confrontosContinental, desfechoContinental, participantesGrupos,
  classificarContinentalNovaTemporada,
} from '../src/utils/managerContinental.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

// Semente real 2026
confere('Libertadores 2026 com 47 classificados', LIBERTADORES_2026.length === 47)
confere('Sul-Americana 2026 com 44 classificados', SUL_AMERICANA_2026.length === 44)
const conta = (lista, fase) => lista.filter((c) => c.faseEntrada === fase).length
confere('Liberta: 28 nos grupos, 13 na 2ª fase, 6 na 1ª',
  conta(LIBERTADORES_2026, 'grupos') === 28 &&
  conta(LIBERTADORES_2026, 'pre2') === 13 &&
  conta(LIBERTADORES_2026, 'pre1') === 6)
confere('Sula: 12 nos grupos (ARG/BRA), 32 na 1ª fase',
  conta(SUL_AMERICANA_2026, 'grupos') === 12 &&
  conta(SUL_AMERICANA_2026, 'primeira') === 32)
confere('Brasil na Liberta: Flamengo campeão + 7 vagas',
  LIBERTADORES_2026.filter((c) => c.pais === 'Brasil').length === 8)
confere('nenhum clube nas duas competições',
  !LIBERTADORES_2026.some((l) => SUL_AMERICANA_2026.some(
    (s) => s.clube === l.clube && s.pais === l.pais)))

// Simulação completa da temporada continental com a semente real.
const clubes = [...LIBERTADORES_2026, ...SUL_AMERICANA_2026].map((c, i) => ({
  id: `${c.pais}:${c.clube}`, nome: c.clube, pais: c.pais, forca: 90 - (i % 25),
}))
let entradas = [...LIBERTADORES_2026, ...SUL_AMERICANA_2026].map((c) => ({
  clube_id: `${c.pais}:${c.clube}`, competicao: c.competicao,
  status: 'classificado', fase_entrada: c.faseEntrada,
}))
const jogos = []
const campeoes = {}
let seed = 42
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }

for (const [chave, etapas] of Object.entries(CALENDARIO_CONTINENTAL)) {
  const rodada = Number(chave.split(':')[1])
  for (const [competicao, etapa] of [
    ['Libertadores', etapas.libertadores],
    ['Sul-Americana', etapas.sulAmericana],
  ]) {
    if (!etapa) continue
    const confrontos = confrontosContinental(competicao, etapa, clubes, entradas, jogos)
    for (const conf of confrontos) {
      const gm = Math.floor(rand() * 4); const gv = Math.floor(rand() * 4)
      // Pênaltis quando o agregado empata, igual ao registrar da página.
      let aggM = gm; let aggV = gv
      const ida = etapa.endsWith('-volta') ? jogos.find((j) => j.competicao === competicao &&
        j.divisao === etapa.replace('-volta', '-ida') &&
        j.mandante_id === conf.visitante_id && j.visitante_id === conf.mandante_id) : null
      if (ida) { aggM += ida.gols_visitante; aggV += ida.gols_mandante }
      jogos.push({
        competicao, divisao: etapa, rodada,
        mandante_id: conf.mandante_id, visitante_id: conf.visitante_id,
        gols_mandante: gm, gols_visitante: gv,
        vencedor_penaltis_id: conf.decisivo && aggM === aggV
          ? (rand() > 0.5 ? conf.mandante_id : conf.visitante_id) : null,
      })
    }
    const desfecho = desfechoContinental(competicao, etapa, clubes, entradas, jogos)
    for (const id of desfecho.eliminados) {
      entradas = entradas.map((e) => e.clube_id === id && e.competicao === competicao
        ? { ...e, status: 'eliminado' } : e)
    }
    for (const t of desfecho.transferidos) {
      entradas.push({
        clube_id: t.clube_id, competicao: 'Sul-Americana',
        status: 'classificado', fase_entrada: t.faseEntrada,
      })
    }
    if (desfecho.campeao) campeoes[competicao] = desfecho.campeao
    if (etapa === 'grupo-1') {
      confere(`${competicao}: grupos com 32 clubes e 16 jogos na rodada`,
        participantesGrupos(competicao, clubes, entradas, jogos).length === 32 &&
        confrontos.length === 16)
    }
  }
}
confere('Libertadores coroou campeão', !!campeoes['Libertadores'])
confere('Sul-Americana coroou campeão', !!campeoes['Sul-Americana'])
confere('perdedores da 3ª fase caíram nos grupos da Sula',
  entradas.filter((e) => e.fase_entrada === 'grupos-transferido').length === 4)
confere('terceiros da Liberta foram pros playoffs da Sula',
  entradas.filter((e) => e.fase_entrada === 'playoff').length === 8)
const jogosLib = jogos.filter((j) => j.competicao === 'Libertadores').length
const jogosSula = jogos.filter((j) => j.competicao === 'Sul-Americana').length
confere(`Liberta: 155 jogos no formato real (${jogosLib})`, jogosLib === 155)
confere(`Sula: 157 jogos no formato real (${jogosSula})`, jogosSula === 157)

// Temporada seguinte: critérios por país.
const ordemPorPais = {}
for (const pais of ['Brasil', 'Argentina', 'Bolívia', 'Chile', 'Colômbia', 'Equador', 'Paraguai', 'Peru', 'Uruguai', 'Venezuela']) {
  ordemPorPais[pais] = Array.from({ length: 20 }, (_, i) => `${pais}-${i + 1}`)
}
const nova = classificarContinentalNovaTemporada({
  ordemPorPais,
  campeaoLibertadoresId: 'Brasil-15',
  campeaoSulAmericanaId: 'Argentina-18',
  campeaoCopaBrasilId: 'Brasil-9',
})
const libNova = nova.filter((e) => e.competicao === 'Libertadores')
const sulaNova = nova.filter((e) => e.competicao === 'Sul-Americana')
confere('nova temporada: Liberta 47 (45 cotas + 2 campeões)', libNova.length === 47)
confere('nova temporada: Sula 44', sulaNova.length === 44)
confere('campeões direto nos grupos',
  libNova.find((e) => e.clube_id === 'Brasil-15')?.faseEntrada === 'grupos' &&
  libNova.find((e) => e.clube_id === 'Argentina-18')?.faseEntrada === 'grupos')
confere('campeão da Copa do Brasil é Brasil 1 nos grupos',
  libNova.find((e) => e.clube_id === 'Brasil-9')?.faseEntrada === 'grupos')
confere('Chile 3ª/4ª vagas na 2ª fase; Peru 4ª na 1ª fase',
  libNova.find((e) => e.clube_id === 'Chile-3')?.faseEntrada === 'pre2' &&
  libNova.find((e) => e.clube_id === 'Chile-4')?.faseEntrada === 'pre2' &&
  libNova.find((e) => e.clube_id === 'Peru-4')?.faseEntrada === 'pre1')
confere('Sula: ARG/BRA nos grupos, demais na 1ª fase',
  sulaNova.filter((e) => e.faseEntrada === 'grupos').length === 12 &&
  sulaNova.filter((e) => e.faseEntrada === 'primeira').length === 32)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes continentais passaram')
process.exit(falhas ? 1 : 0)
