// Testes de moedas/Pix sem pagamento real: pacotes, decisão do webhook,
// assinatura HMAC e gasto. Rodar: node scripts/teste-moedas-pix.mjs
import { PACOTES_MOEDAS, pacotePorValor, decidirWebhookPix, podeGastarMoedas, COINS_PER_BRL } from '../src/utils/moeda.ts'
import { assinarWebhookMP, verificarAssinaturaWebhookMP } from '../src/utils/pixAssinatura.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', esperado, 'obtido:', obtido) }
}

// Pacotes: preço exibido = cobrado, bônus aplicado
confere('pacote R$5 sem bônus', pacotePorValor(5).moedas, 5 * COINS_PER_BRL)
confere('pacote R$20 +10%', pacotePorValor(20).moedas, Math.round(20 * COINS_PER_BRL * 1.1))
confere('pacote R$100 +25%', pacotePorValor(100).moedas, Math.round(100 * COINS_PER_BRL * 1.25))
confere('valor fora dos pacotes rejeitado', pacotePorValor(7), null)
confere('valor zero rejeitado', pacotePorValor(0), null)
confere('destaque é o de R$20', PACOTES_MOEDAS.find(p => p.destaque).valorBRL, 20)

// Webhook: decisão idempotente / falha fechado
confere('sem assinatura rejeita', decidirWebhookPix({ assinaturaValida: false, paid: true, statusAtual: 'waiting' }), 'rejeitar')
confere('não pago ignora', decidirWebhookPix({ assinaturaValida: true, paid: false, statusAtual: 'waiting' }), 'ignorar')
confere('já pago não credita de novo', decidirWebhookPix({ assinaturaValida: true, paid: true, statusAtual: 'paid' }), 'idempotente')
confere('pago pendente credita', decidirWebhookPix({ assinaturaValida: true, paid: true, statusAtual: 'waiting' }), 'creditar')

// Assinatura HMAC
const secret = 'segredo-teste', ts = '1700000000', requestId = 'req-1', dataId = '12345'
const v1 = assinarWebhookMP({ secret, dataId, requestId, ts })
confere('assinatura válida aceita', verificarAssinaturaWebhookMP({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret }), true)
confere('assinatura errada rejeita', verificarAssinaturaWebhookMP({ signature: `ts=${ts},v1=${'0'.repeat(64)}`, requestId, dataId, secret }), false)
confere('sem segredo rejeita (falha fechado)', verificarAssinaturaWebhookMP({ signature: `ts=${ts},v1=${v1}`, requestId, dataId, secret: undefined }), false)
confere('sem header rejeita', verificarAssinaturaWebhookMP({ signature: null, requestId, dataId, secret }), false)
confere('assinatura curta não quebra', verificarAssinaturaWebhookMP({ signature: `ts=${ts},v1=abc`, requestId, dataId, secret }), false)

// Gasto
confere('gasto com saldo', podeGastarMoedas(100, 100), true)
confere('gasto sem saldo bloqueia', podeGastarMoedas(50, 100), false)
confere('gasto zero/negativo bloqueia', podeGastarMoedas(100, 0), false)

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
