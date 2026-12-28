// Testes do carrossel/contato (espelha ligasComVagas e linkWhatsAppAdm
// de src/utils/plataforma.ts)
let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }

const nomeBase = (b) => (b === 'ea_fc' ? 'EA FC' : 'eFootball')
function ligasComVagas(ligas, base) {
  return ligas
    .filter((l) => l.ativa && Number(l.vagas || 0) > 0 && (!base || l.base === base))
    .sort((a, b) => Number(b.vagas || 0) - Number(a.vagas || 0))
}
function linkWhatsAppAdm(liga, nomeJogador) {
  const digitos = (liga.whatsapp_opcional || '').replace(/\D/g, '')
  if (digitos.length < 10 || digitos.length > 13) return null
  const numero = digitos.startsWith('55') ? digitos : `55${digitos}`
  const texto = `Oi! Sou ${nomeJogador || 'jogador do ProLiga FC'} e tenho interesse na liga ${liga.nome} (${nomeBase(liga.base)}). Vi que ela está sem vagas — se abrir uma, me avisa?`
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

const ligas = [
  { id: '1', nome: 'A', base: 'ea_fc', vagas: 0, ativa: true },
  { id: '2', nome: 'B', base: 'efootball', vagas: 8, ativa: true },
  { id: '3', nome: 'C', base: 'efootball', vagas: 2, ativa: true },
  { id: '4', nome: 'D', base: 'efootball', vagas: 5, ativa: false },
]
t('carrossel só com vagas e ativas', ligasComVagas(ligas).map((l) => l.id).join() === '2,3')
t('carrossel filtra base', ligasComVagas(ligas, 'ea_fc').length === 0)
t('ordenado por vagas desc', ligasComVagas(ligas, 'efootball')[0].vagas === 8)

t('whatsapp com DDD ganha 55', linkWhatsAppAdm({ nome: 'X', base: 'ea_fc', whatsapp_opcional: '(11) 98765-4321' }, 'Bruno').startsWith('https://wa.me/5511987654321?text='))
t('whatsapp já com 55 mantém', linkWhatsAppAdm({ nome: 'X', base: 'ea_fc', whatsapp_opcional: '+55 11 98765-4321' }).startsWith('https://wa.me/5511987654321'))
t('sem whatsapp = null (registro no sistema)', linkWhatsAppAdm({ nome: 'X', base: 'ea_fc', whatsapp_opcional: null }) === null)
t('número curto = null', linkWhatsAppAdm({ nome: 'X', base: 'ea_fc', whatsapp_opcional: '123' }) === null)
t('texto cita liga e jogador', decodeURIComponent(linkWhatsAppAdm({ nome: 'Liga Teste', base: 'efootball', whatsapp_opcional: '11987654321' }, 'Bruno')).includes('Bruno') )

console.log(`${ok}/${total} testes de ligas abertas`)
if (ok !== total) process.exit(1)
