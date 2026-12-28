// Testes das várias ligas do Manager (lógica pura, sem banco).
import assert from 'node:assert'

// Espelho de src/utils/managerLigas.ts (scripts .mjs não importam TS).
const rotulo = (p) => (p === 'admin_manager' ? '👑 ADM do Manager' : '🎩 Técnico')
function resumir(ligas, clubes, eu) {
  return ligas.map((liga) => {
    const daLiga = clubes.filter((c) => c.universo_id === liga.id)
    return {
      ...liga,
      tecnicos: daLiga.filter((c) => c.dono_manager_id).length,
      vagas: daLiga.filter((c) => !c.dono_manager_id && c.aberto_humano).length,
      meuClube: eu ? daLiga.find((c) => c.dono_manager_id === eu) || null : null,
    }
  })
}

assert.equal(rotulo('admin_manager'), '👑 ADM do Manager')
assert.equal(rotulo('tecnico'), '🎩 Técnico')
assert.equal(rotulo(null), '🎩 Técnico')

const ligas = [
  { id: 'l1', nome: 'Brasil', temporada: 2026, rodada_atual: 3, status: 'ativo' },
  { id: 'l2', nome: 'Brasil 2', temporada: 2026, rodada_atual: 0, status: 'ativo' },
]
const clubes = [
  { id: 'c1', universo_id: 'l1', nome: 'Palmeiras', divisao: 'A', dono_manager_id: 'eu', aberto_humano: true },
  { id: 'c2', universo_id: 'l1', nome: 'Flamengo', divisao: 'A', dono_manager_id: 'outro', aberto_humano: true },
  { id: 'c3', universo_id: 'l1', nome: 'Santos', divisao: 'A', dono_manager_id: null, aberto_humano: true },
  { id: 'c4', universo_id: 'l1', nome: 'Fechado', divisao: 'A', dono_manager_id: null, aberto_humano: false },
  { id: 'c5', universo_id: 'l2', nome: 'Palmeiras', divisao: 'A', dono_manager_id: 'eu', aberto_humano: true },
]
const r = resumir(ligas, clubes, 'eu')
assert.equal(r[0].tecnicos, 2)
assert.equal(r[0].vagas, 1) // fechado não conta vaga
assert.equal(r[0].meuClube.nome, 'Palmeiras')
assert.equal(r[1].meuClube.nome, 'Palmeiras') // mesmo técnico, outra liga: pode
assert.equal(r.filter((l) => l.meuClube).length, 2) // várias ligas ao mesmo tempo
const semEu = resumir(ligas, clubes, null)
assert.equal(semEu[0].meuClube, null)

console.log('teste-manager-ligas: 9/9 ok')
