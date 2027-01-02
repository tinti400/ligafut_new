// Testes da lógica comercial (espelha src/utils/comercial.ts + PLANOS).
// Sem rede, sem banco, sem cobrança: só as decisões puras.
const PLANOS = [
  { id: 'basico', nome: 'Básico', limiteLigas: 1, precoBRL: 19.9 },
  { id: 'medio', nome: 'Médio', limiteLigas: 3, precoBRL: 49.9 },
  { id: 'premium', nome: 'Premium', limiteLigas: 6, precoBRL: 99.9 },
]
const planoInfo = (plano) =>
  plano === 'vitalicio'
    ? { id: 'vitalicio', nome: 'Vitalício (Fundador)', limiteLigas: 6, precoBRL: 0 }
    : PLANOS.find((p) => p.id === plano) || PLANOS[0]

function rotuloPeriodo(d) {
  if (!d || d <= 0) return 'período a definir'
  return d === 1 ? 'válido por 1 dia após a validação' : `válido por ${d} dias após a validação`
}
function cobrancaPronta(c) {
  if (!c?.cobranca_ativa) return false
  if (!c.periodo_dias || c.periodo_dias <= 0) return false
  const d = String(c.whatsapp_cobranca || '').replace(/\D/g, '')
  return d.length >= 12 && d.length <= 13
}
function statusPlano(a, agora = new Date()) {
  if (a?.fundador || a?.plano === 'vitalicio') return { tipo: 'vitalicio' }
  const venc = a?.plano_vencimento ? new Date(a.plano_vencimento) : null
  if (!venc || Number.isNaN(venc.getTime())) return { tipo: 'ativo_sem_vencimento' }
  return venc.getTime() >= agora.getTime() ? { tipo: 'ativo' } : { tipo: 'vencido' }
}
const planoEfetivo = (a, agora) =>
  statusPlano(a, agora).tipo === 'vencido' ? 'basico' : a?.plano || 'basico'
function calcularVencimento(atual, dias, agora = new Date()) {
  const v = atual ? new Date(atual) : null
  const base = v && !Number.isNaN(v.getTime()) && v.getTime() > agora.getTime() ? v : agora
  return new Date(base.getTime() + dias * 86400000)
}
const vagasRestantes = (v, p) => Math.max(0, Math.floor(v || 0) - Math.max(0, Math.floor(p || 0)))
function decidirValidacaoPlano({ statusAtual, ehCriador }) {
  if (!ehCriador) return 'sem-permissao'
  if (statusAtual !== 'pendente') return 'idempotente'
  return 'validar'
}

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }
const AGORA = new Date('2027-01-02T12:00:00Z')

// Preços/limites de Bruno
t('basico 19,90/1', planoInfo('basico').precoBRL === 19.9 && planoInfo('basico').limiteLigas === 1)
t('medio 49,90/3', planoInfo('medio').precoBRL === 49.9 && planoInfo('medio').limiteLigas === 3)
t('premium 99,90/6', planoInfo('premium').precoBRL === 99.9 && planoInfo('premium').limiteLigas === 6)
t('vitalicio teto premium sem preco', planoInfo('vitalicio').limiteLigas === 6 && planoInfo('vitalicio').precoBRL === 0)

// Período não definido é honesto; cobrança só com os três requisitos
t('periodo nulo = a definir', rotuloPeriodo(null) === 'período a definir')
t('periodo 30 rotulo', rotuloPeriodo(30).includes('30 dias'))
t('cobranca desligada nao pronta', !cobrancaPronta({ cobranca_ativa: false, periodo_dias: 30, whatsapp_cobranca: '5511951178128' }))
t('sem periodo nao pronta', !cobrancaPronta({ cobranca_ativa: true, periodo_dias: null, whatsapp_cobranca: '5511951178128' }))
t('sem whatsapp nao pronta', !cobrancaPronta({ cobranca_ativa: true, periodo_dias: 30, whatsapp_cobranca: null }))
t('completa pronta', cobrancaPronta({ cobranca_ativa: true, periodo_dias: 30, whatsapp_cobranca: '5511951178128' }))

// Status/vencimento
t('fundador vitalicio mesmo sem plano', statusPlano({ plano: 'basico', fundador: true }, AGORA).tipo === 'vitalicio')
t('legado sem vencimento nao derruba', statusPlano({ plano: 'premium', plano_vencimento: null }, AGORA).tipo === 'ativo_sem_vencimento')
t('ativo ate data futura', statusPlano({ plano: 'medio', plano_vencimento: '2027-02-01T00:00:00Z' }, AGORA).tipo === 'ativo')
t('vencido cai pro basico', planoEfetivo({ plano: 'premium', plano_vencimento: '2026-12-01T00:00:00Z' }, AGORA) === 'basico')
t('fundador nunca vence', planoEfetivo({ plano: 'vitalicio', fundador: true, plano_vencimento: '2020-01-01T00:00:00Z' }, AGORA) === 'vitalicio')
t('renovacao estende do vencimento futuro',
  calcularVencimento('2027-01-12T12:00:00Z', 30, AGORA).toISOString() === '2027-02-11T12:00:00.000Z')
t('vencido renova de hoje',
  calcularVencimento('2026-12-01T00:00:00Z', 30, AGORA).toISOString() === '2027-02-01T12:00:00.000Z')

// Fundadores: contador honesto
t('10 vagas 0 preenchidas = 10', vagasRestantes(10, 0) === 10)
t('10 vagas 3 preenchidas = 7', vagasRestantes(10, 3) === 7)
t('nunca negativa', vagasRestantes(10, 12) === 0)

// Validação: só criador, idempotente
t('nao criador sem permissao', decidirValidacaoPlano({ statusAtual: 'pendente', ehCriador: false }) === 'sem-permissao')
t('criador valida pendente', decidirValidacaoPlano({ statusAtual: 'pendente', ehCriador: true }) === 'validar')
t('pago nao ativa de novo', decidirValidacaoPlano({ statusAtual: 'pago', ehCriador: true }) === 'idempotente')
t('recusado nao ativa', decidirValidacaoPlano({ statusAtual: 'recusado', ehCriador: true }) === 'idempotente')

console.log(`\n${ok}/${total} testes do comercial`)
if (ok !== total) process.exit(1)
