// Testes das transferências do ProLiga Manager.
// Rodar: node scripts/teste-manager-transferencias.mjs
import {
  valorMercadoManager, precoJustoVendedor, decidirPropostaMaquina,
  validarPercentual, dividirPreco, necessidadeMaquina, ofertaMaquina,
  decidirContrapropostaMaquina,
} from '../src/utils/managerTransferencias.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

const elenco = (setorFraco = 'ATA') => [
  { id: 'g', clube_id: 'v', nome: 'Goleiro', posicao: 'GOL', setor: 'GOL', overall: 78, titular: true },
  ...Array.from({ length: 8 }, (_, i) => ({ id: 'd' + i, clube_id: 'v', nome: 'Def ' + i, posicao: 'ZAG', setor: 'DEF', overall: 78 - i, titular: i < 4 })),
  ...Array.from({ length: 7 }, (_, i) => ({ id: 'm' + i, clube_id: 'v', nome: 'Mei ' + i, posicao: 'MC', setor: 'MEI', overall: 78 - i, titular: i < 3 })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: 'a' + i, clube_id: 'v', nome: 'Ata ' + i, posicao: 'ATA', setor: 'ATA', overall: (setorFraco === 'ATA' ? 70 : 80) - i, titular: i < 3 })),
]
const vendedor = { id: 'v', nome: 'Vendedor', divisao: 'A', caixa: 480, moral_elenco: 50 }
const craque = { id: 'x', clube_id: 'v', nome: 'Craque', posicao: 'ATA', setor: 'ATA', overall: 82, titular: true }

confere('valor de mercado cresce com overall', valorMercadoManager(83) > valorMercadoManager(75) && valorMercadoManager(75) > valorMercadoManager(65))
confere('titular pede prêmio', precoJustoVendedor(craque, vendedor, elenco()) > valorMercadoManager(82))

const justo = precoJustoVendedor(craque, vendedor, elenco())
confere('proposta justa é aceita', decidirPropostaMaquina(craque, vendedor, elenco(), justo, 100).acao === 'aceitar')
confere('proposta baixa é recusada', decidirPropostaMaquina(craque, vendedor, elenco(), justo * 0.5, 100).acao === 'recusar')
const contra = decidirPropostaMaquina(craque, vendedor, elenco(), justo * 0.9, 100)
confere('proposta perto gera contraproposta no meio', contra.acao === 'contraproposta' && contra.valor > justo * 0.9 && contra.valor < justo)
confere('80% pelo preço de 80% é justo', decidirPropostaMaquina(craque, vendedor, elenco(), justo * 0.8, 80).acao === 'aceitar')

// Direitos: regra da Master Liga
confere('fatia menor que a do sócio bloqueada', !validarPercentual(20, 20).ok && !validarPercentual(10, 20).ok)
confere('fatia maior que a do sócio libera', validarPercentual(80, 20).ok)
const divisao = dividirPreco(100, 80, 20)
confere('sócio 20% leva 25% do preço, vendedor 75% e guarda 20%',
  divisao.socio === 25 && divisao.vendedor === 75 && divisao.percentualVendedorDepois === 20)
const divisao100 = dividirPreco(100, 100, 20)
confere('venda de 100%: sócio leva 20%, vendedor 80%, ninguém guarda',
  divisao100.socio === 20 && divisao100.vendedor === 80 && divisao100.percentualVendedorDepois === 0)
const divisaoSolo = dividirPreco(50, 80, 0)
confere('dono único vende 80% e guarda 20%', divisaoSolo.vendedor === 50 && divisaoSolo.percentualVendedorDepois === 20)

// Máquina compradora
const necess = necessidadeMaquina({ ...vendedor, forca: 76 }, elenco('ATA'))
confere('necessidade aponta o setor fraco', necess?.setor === 'ATA' && necess.overallMinimo >= 70)
const comprador = { id: 'c', nome: 'Comprador', divisao: 'A', caixa: 480, moral_elenco: 50 }
const oferta = ofertaMaquina(craque, comprador, vendedor, elenco())
confere('oferta da máquina perto do justo e dentro do caixa', !!oferta && oferta.valor <= comprador.caixa && oferta.valor >= justo * 0.8)
confere('sem caixa não oferta', ofertaMaquina(craque, { ...comprador, caixa: 3 }, vendedor, elenco()) === null)
confere('contraproposta dentro do teto é aceita',
  decidirContrapropostaMaquina(craque, comprador, vendedor, elenco(), justo * 1.05, 100).acao === 'aceitar')
confere('contraproposta cara é recusada',
  decidirContrapropostaMaquina(craque, comprador, vendedor, elenco(), justo * 1.5, 100).acao === 'recusar')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
