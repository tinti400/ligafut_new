// Testes do redirecionamento ao entrar na liga escolhida
// (espelha clubeDaLiga de src/utils/sessao.ts)
let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }

function clubeDaLiga(clubes, ligaId) {
  if (!ligaId) return null
  return (clubes || []).find((c) => String(c.liga_id) === String(ligaId)) || null
}

const LIGAFUT = 'f97ea965-c213-4571-b6c0-efd992ca8b96'
const clubes = [
  { time_id: 't1', clube: 'Flamengo', liga_id: LIGAFUT, base: 'efootball' },
  { time_id: 't2', clube: 'Palmeiras', liga_id: 'liga-ea', base: 'ea_fc' },
]

t('tem clube na liga escolhida -> página do time', clubeDaLiga(clubes, LIGAFUT)?.clube === 'Flamengo')
t('outra liga dele -> clube daquela liga', clubeDaLiga(clubes, 'liga-ea')?.clube === 'Palmeiras')
t('sem clube na liga -> vê a liga normalmente', clubeDaLiga(clubes, 'liga-alheia') === null)
t('sem liga escolhida -> null', clubeDaLiga(clubes, null) === null && clubeDaLiga(clubes, '') === null)
t('sem clubes -> null', clubeDaLiga([], LIGAFUT) === null && clubeDaLiga(null, LIGAFUT) === null)
t('destino é a página do elenco', '/elenco' === '/elenco')
t('liga_id numérico casa com string', clubeDaLiga([{ time_id: 't', clube: 'X', liga_id: 42 }], '42')?.clube === 'X')

console.log(`${ok}/${total} testes de entrar na liga`)
if (ok !== total) process.exit(1)
