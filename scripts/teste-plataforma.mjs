// Testes da lógica da plataforma (espelha src/utils/plataforma.ts)
const REGIOES = ['Sudeste', 'Sul', 'Nordeste', 'Centro-Oeste', 'Norte']
const BASES = [{ id: 'ea_fc' }, { id: 'efootball' }]
function filtrarLigas(ligas, filtro) {
  const busca = (filtro.busca || '').trim().toLowerCase()
  return ligas.filter((l) => {
    if (!l.ativa) return false
    if (filtro.regiao && filtro.regiao !== 'Todas' && l.regiao !== filtro.regiao) return false
    if (filtro.base && filtro.base !== 'Todas' && l.base !== filtro.base) return false
    if (busca && !l.nome.toLowerCase().includes(busca)) return false
    return true
  })
}
function solicitacaoDuplicada(existentes, nova) {
  const usuario = (nova.usuario || '').trim().toLowerCase()
  const contato = (nova.contato || '').replace(/\D/g, '')
  return existentes.some((s) => {
    if (s.liga_id !== nova.liga_id || s.status !== 'pendente') return false
    if (usuario && (s.usuario || '').trim().toLowerCase() === usuario) return true
    if (contato && (s.contato || '').replace(/\D/g, '') === contato) return true
    return false
  })
}
function validarNovaLiga(d) {
  if (!d.nome.trim()) return 'nome'
  if (!BASES.some((b) => b.id === d.base)) return 'base'
  if (!REGIOES.includes(d.regiao)) return 'regiao'
  if (d.vagas < 0 || d.vagas > 64) return 'vagas'
  if (d.preco < 0) return 'preco'
  return null
}

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }

const ligas = [
  { id: '1', nome: 'ProLiga FC', base: 'ea_fc', regiao: 'Sudeste', ativa: true },
  { id: '2', nome: 'Liga do Nordeste', base: 'efootball', regiao: 'Nordeste', ativa: true },
  { id: '3', nome: 'Gaúcha Master', base: 'efootball', regiao: 'Sul', ativa: true },
  { id: '4', nome: 'Fechada', base: 'ea_fc', regiao: 'Sudeste', ativa: false },
]
t('filtro região Sudeste', filtrarLigas(ligas, { regiao: 'Sudeste' }).length === 1)
t('filtro base eFootball', filtrarLigas(ligas, { base: 'efootball' }).length === 2)
t('filtro região+base', filtrarLigas(ligas, { regiao: 'Sul', base: 'efootball' })[0].id === '3')
t('filtro sem resultado', filtrarLigas(ligas, { regiao: 'Norte' }).length === 0)
t('busca por nome', filtrarLigas(ligas, { busca: 'nordeste' }).length === 1)
t('inativa fora da vitrine', filtrarLigas(ligas, {}).length === 3)

const sols = [
  { liga_id: '1', usuario: 'bruno', contato: '11 99999-0000', status: 'pendente' },
  { liga_id: '1', usuario: 'outro', contato: null, status: 'recusada' },
]
t('duplicada por usuário', solicitacaoDuplicada(sols, { liga_id: '1', usuario: 'Bruno' }))
t('duplicada por contato formatado', solicitacaoDuplicada(sols, { liga_id: '1', contato: '(11) 999990000' }))
t('recusada não bloqueia', !solicitacaoDuplicada(sols, { liga_id: '1', usuario: 'outro' }))
t('outra liga não bloqueia', !solicitacaoDuplicada(sols, { liga_id: '2', usuario: 'bruno' }))

t('liga válida', validarNovaLiga({ nome: 'X', base: 'efootball', regiao: 'Norte', vagas: 16, preco: 0 }) === null)
t('base inválida', validarNovaLiga({ nome: 'X', base: 'fifa', regiao: 'Sul', vagas: 16, preco: 0 }) === 'base')
t('região inválida', validarNovaLiga({ nome: 'X', base: 'ea_fc', regiao: 'Leste', vagas: 16, preco: 0 }) === 'regiao')


// ── Planos de administrador (espelha PLANOS/bloqueioPlano) ──
const PLANOS = [
  { id: 'basico', nome: 'Básico', limiteLigas: 1 },
  { id: 'medio', nome: 'Médio', limiteLigas: 3 },
  { id: 'premium', nome: 'Premium', limiteLigas: 6 },
]
const planoInfo = (plano) => PLANOS.find((p) => p.id === plano) || PLANOS[0]
const bloqueioPlano = (plano, qtd) =>
  qtd < planoInfo(plano).limiteLigas ? null : `limite ${planoInfo(plano).nome}`

t('basico 0 ligas pode criar', bloqueioPlano('basico', 0) === null)
t('basico 1 liga bloqueia', bloqueioPlano('basico', 1) !== null)
t('medio 2 ligas pode criar', bloqueioPlano('medio', 2) === null)
t('medio 3 ligas bloqueia', bloqueioPlano('medio', 3) !== null)
t('premium 5 ligas pode criar', bloqueioPlano('premium', 5) === null)
t('premium 6 ligas bloqueia', bloqueioPlano('premium', 6) !== null)
t('plano desconhecido cai no basico', bloqueioPlano('xyz', 1) !== null)
t('sem plano cai no basico', bloqueioPlano(null, 0) === null && bloqueioPlano(null, 1) !== null)
console.log(`\n${ok}/${total} testes da plataforma`)
if (ok !== total) process.exit(1)
