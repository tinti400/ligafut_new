// Identidade visual: os 100 clubes do Manager têm cores reais mapeadas.
// Rodar: node scripts/teste-identidade-clube.mjs
import { readFileSync } from 'node:fs'
import { identidadeDoClube, CORES_CLUBE } from '../src/utils/identidadeClube.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

const migracao = readFileSync(new URL('./migracao-manager.sql', import.meta.url), 'utf8')
const clubes = [...migracao.matchAll(/\('([^']+)',\s*'(A|B|C|D|SEM)',\s*\d+,/g)].map((m) => m[1])
confere(`semente do Manager tem 100 clubes (${clubes.length})`, clubes.length === 100)
const semCor = clubes.filter((c) => !identidadeDoClube(c).temTema)
confere(`todos os 100 com cores reais${semCor.length ? ' — faltam: ' + semCor.join(', ') : ''}`, semCor.length === 0)
confere('mapa de cores tem exatamente os 100 do Manager', Object.keys(CORES_CLUBE).length === 100)
confere('Palmeiras: verde + escudo cadastrado + lema',
  identidadeDoClube('Palmeiras').primaria === '#006437' &&
  !!identidadeDoClube('Palmeiras').escudo &&
  identidadeDoClube('Palmeiras').lema.includes('Palestra'))
confere('clube sem escudo cadastrado usa brasão neutro com sigla',
  identidadeDoClube('XV de Piracicaba').escudo === null &&
  identidadeDoClube('XV de Piracicaba').sigla === 'XDP')
confere('desconhecido cai no neutro elegante', identidadeDoClube('Time Inventado').temTema === false)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
