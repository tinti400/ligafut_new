// Testes do universo sul-americano: cotas continentais reais, formatos
// por país e zonas de classificação/rebaixamento.
// Rodar: node scripts/teste-manager-sulamerica.mjs
import {
  LIGAS_SUL_AMERICA, ligaDoPais, ehClubeSulAmericano,
  classificadosContinentaisSulAmerica, zonaLigaSulAmerica, RODADAS_CONTINENTAL,
} from '../src/utils/managerSulAmerica.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

confere('9 ligas sul-americanas', LIGAS_SUL_AMERICA.length === 9)
confere('Argentina 6+6 vagas', ligaDoPais('Argentina').vagasLibertadores === 6 && ligaDoPais('Argentina').vagasSulAmericana === 6)
confere('demais países 4+4', LIGAS_SUL_AMERICA.filter((l) => l.pais !== 'Argentina')
  .every((l) => l.vagasLibertadores === 4 && l.vagasSulAmericana === 4))
confere('toda liga tem formato e critério', LIGAS_SUL_AMERICA.every((l) => l.formato.length > 40 && l.criterioContinental.length > 20))
confere('clube estrangeiro reconhecido', ehClubeSulAmericano({ pais: 'Uruguai' }) && !ehClubeSulAmericano({ pais: 'Brasil' }))

// Universo sintético: 16 clubes por país, força decrescente.
const clubes = []
for (const liga of LIGAS_SUL_AMERICA) {
  for (let i = 0; i < 16; i++) {
    clubes.push({ id: `${liga.pais}-${i}`, nome: `${liga.pais} ${i}`, pais: liga.pais, divisao: 'EXT', forca: 90 - i })
  }
}
const brasilLib = Array.from({ length: 7 }, (_, i) => `BRA-L${i}`)
const brasilSul = Array.from({ length: 6 }, (_, i) => `BRA-S${i}`)
const { libertadores, sulAmericana } = classificadosContinentaisSulAmerica(clubes, {
  brasilLibertadores: brasilLib, brasilSulAmericana: brasilSul,
})
confere('Libertadores 45 por cota nacional (+ campeões vigentes = 47)', libertadores.length === 45)
confere('Sul-Americana com 44 clubes (cota CONMEBOL)', sulAmericana.length === 44)
confere('ninguém nas duas competições', !libertadores.some((id) => sulAmericana.includes(id)))
confere('Argentina manda 6 pra Libertadores', libertadores.filter((id) => id.startsWith('Argentina')).length === 6)
confere('Uruguai manda 4+4', libertadores.filter((id) => id.startsWith('Uruguai')).length === 4 &&
  sulAmericana.filter((id) => id.startsWith('Uruguai')).length === 4)

// Ordem da tabela manda mais que força.
const ordem = { Chile: clubes.filter((c) => c.pais === 'Chile').map((c) => c.id).reverse() }
const comOrdem = classificadosContinentaisSulAmerica(clubes, { ordemPorPais: ordem })
confere('classificação segue a tabela do país', comOrdem.libertadores.includes('Chile-15') && !comOrdem.libertadores.includes('Chile-0'))

const chile = ligaDoPais('Chile')
confere('zona Libertadores Chile top4', zonaLigaSulAmerica(chile, 4, 16) === 'libertadores')
confere('zona Sul-Americana Chile 5-8', zonaLigaSulAmerica(chile, 8, 16) === 'sulamericana')
confere('zona rebaixamento Chile 2 últimos', zonaLigaSulAmerica(chile, 15, 16) === 'rebaixamento' && zonaLigaSulAmerica(chile, 14, 16) === null)
confere('continental tem 6 fases eliminatórias', RODADAS_CONTINENTAL.length === 6)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
