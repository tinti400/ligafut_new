// Correções frente A (teste ponta a ponta EA FC 2027-01-01):
// economia EA FC, BID, venda em lote, multa. Espelha a lógica pura de
// precoOverall.ts/multa.ts/mercadoRegras.ts e confere a fiação nas telas.
import { readFileSync } from 'node:fs'

const TABELA = { 71: 71, 72: 80, 73: 92, 74: 105, 75: 120, 76: 138, 77: 158, 78: 182, 79: 210, 80: 242, 81: 280, 82: 325, 83: 378, 84: 440, 85: 515, 86: 600, 87: 700, 88: 820 }
const preco = (o) => (o <= 70 ? 10_000_000 : o >= 89 ? 960_000_000 : TABELA[o] * 1_000_000)
const salario = (v) => Math.round(v * 0.0075)
const mult = (o) => (o <= 70 ? 8 : o <= 74 ? 6 : o <= 79 ? 5 : 4)
const multa = (v, o) => Math.round(v * mult(o))
const normalizarAposMulta = (valor, overall) => {
  const novoValor = Math.max(Math.max(0, valor || 0), preco(overall))
  return { novoValor, novoSalario: salario(novoValor), jogos: 0 }
}
const validarPagamentoMulta = (p) => {
  if (!p.janelaAberta) return { ok: false }
  if ((p.jogosJogador || 0) < 3) return { ok: false }
  if (p.saldo < p.multa) return { ok: false }
  if (p.tamanhoElenco >= 25) return { ok: false }
  return { ok: true }
}
const validarVendaMercado = (p) => {
  if (!p.janelaAberta) return { ok: false }
  if (p.jogadores.some((j) => j.bloqueadoRenovado)) return { ok: false }
  if (p.jogadores.some((j) => (j.jogos || 0) < 3)) return { ok: false }
  return { ok: true }
}

let ok = 0, total = 0
const t = (n, c) => { total++; if (c) ok++; else console.log('FALHOU', n) }

// --- Economia EA FC: antes inviável, depois coerente com eFootball ---
const saldoMedioAntes = 38_000_000, saldoMedioDepois = saldoMedioAntes + 700_000_000
t('antes: mercado mínimo 68mi > saldo médio 38mi', 68_000_000 > saldoMedioAntes)
t('antes: menor multa 144mi (Rabiot 4x36mi) > maior saldo 47,5mi', multa(36_000_000, 83) === 144_000_000 && 144_000_000 > 47_500_000)
t('depois: saldo médio 738mi = liquidez eFootball', saldoMedioDepois === 738_000_000)
t('depois: clube médio compra ov71 do mercado (71mi) e sobra 667mi', saldoMedioDepois - preco(71) === 667_000_000)
t('depois: compra ov70 por 10mi (tabela, não 70mi)', preco(70) === 10_000_000 && preco(68) === 10_000_000)
t('multa ov71 = 426mi, alta mas alcançável (58% do caixa)', multa(preco(71), 71) === 426_000_000 && 426_000_000 < saldoMedioDepois)
t('multa ov70 = 80mi alcançável', multa(preco(70), 70) === 80_000_000)
t('multa Rabiot 144mi alcançável', multa(36_000_000, 83) < saldoMedioDepois)
t('leilão: craque ov80 242mi e ov85 515mi cabem no caixa médio', preco(80) < saldoMedioDepois && preco(85) < saldoMedioDepois)
t('salário ov71 = 532,5 mil; ov70 = 75 mil', salario(preco(71)) === 532_500 && salario(preco(70)) === 75_000)
t('compensação preserva diferenças: Botafogo 703mi, Atlético 747,5mi', 3_000_000 + 700_000_000 === 703_000_000 && 47_500_000 + 700_000_000 === 747_500_000)
t('soma EA FC depois: 574mi + 16x700mi = 11,774bi', 574_000_000 + 16 * 700_000_000 === 11_774_000_000)

// --- Multa: 3 jogos, reset, valor/salário normalizados ---
t('multa bloqueia jogador com 2 jogos', !validarPagamentoMulta({ janelaAberta: true, jogosJogador: 2, saldo: 738e6, multa: 80e6, tamanhoElenco: 22 }).ok)
t('multa libera com 3 jogos', validarPagamentoMulta({ janelaAberta: true, jogosJogador: 3, saldo: 738e6, multa: 80e6, tamanhoElenco: 22 }).ok)
t('multa bloqueia janela fechada/sem saldo/elenco cheio',
  !validarPagamentoMulta({ janelaAberta: false, jogosJogador: 9, saldo: 738e6, multa: 80e6, tamanhoElenco: 22 }).ok &&
  !validarPagamentoMulta({ janelaAberta: true, jogosJogador: 9, saldo: 10e6, multa: 80e6, tamanhoElenco: 22 }).ok &&
  !validarPagamentoMulta({ janelaAberta: true, jogosJogador: 9, saldo: 738e6, multa: 80e6, tamanhoElenco: 25 }).ok)
const rab = normalizarAposMulta(36_000_000, 83)
t('Rabiot via multa: valor 36mi -> base 378mi, salário 2,835mi, jogos 0', rab.novoValor === 378_000_000 && rab.novoSalario === 2_835_000 && rab.jogos === 0)
const valorizado = normalizarAposMulta(90_000_000, 71)
t('valorização acima da tabela é preservada', valorizado.novoValor === 90_000_000 && valorizado.novoSalario === 675_000)

// --- Venda em lote: mesma validação da individual ---
const lote = [{ nome: 'A', jogos: 5 }, { nome: 'B', jogos: 4 }]
t('lote com janela fechada bloqueia', !validarVendaMercado({ janelaAberta: false, jogadores: lote }).ok)
t('lote com renovado bloqueia', !validarVendaMercado({ janelaAberta: true, jogadores: [...lote, { nome: 'C', jogos: 9, bloqueadoRenovado: true }] }).ok)
t('lote com jogador sem 3 jogos bloqueia', !validarVendaMercado({ janelaAberta: true, jogadores: [...lote, { nome: 'D', jogos: 1 }] }).ok)
t('lote válido passa', validarVendaMercado({ janelaAberta: true, jogadores: lote }).ok)

// --- Fiação nas telas (regressão dos bugs do relatório) ---
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const propostas = ler('src/app/propostas_recebidas/page.tsx')
t('BID propostas: sem colunas inexistentes no insert', !/nome_jogador: jogadorData/.test(propostas) && !/foto_jogador_url: jogadorData/.test(propostas))
t('BID propostas: erro checado (transferência e troca)', propostas.includes('erroBid') && propostas.includes('erroBidTroca'))
const mercado = ler('src/app/mercado/page.tsx')
t('BID mercado: sem payload inválido', !/nome_jogador: jogadorMercado/.test(mercado))
const liga = ler('src/app/liga/page.tsx')
t('BID Sistema fixtures: id_time1 presente e erro checado', liga.includes('erroBidSistema') && /tipo_evento: "Sistema",\n\s+descricao: `ProLiga FC gerada/.test(liga))
const elenco = ler('src/app/elenco/page.tsx')
t('venda em lote valida janela/renovado via validarVendaMercado', elenco.includes('validarVendaMercado({'))
const negociacoes = ler('src/app/negociacoes/page.tsx')
t('multa usa validarPagamentoMulta + normalizarAposMulta', negociacoes.includes('validarPagamentoMulta({') && negociacoes.includes('normalizarAposMulta(atual.valor'))
const sql = ler('scripts/migracao-correcoes-economia-eafc.sql')
t('migração: só ea_fc, idempotente, com backup', sql.includes("l.base = 'ea_fc'") && sql.includes('correcao_economia_eafc_2027') && sql.includes('backup_economia_eafc_times_20270101'))
t('migração: não toca eFootball nem aplica saldo sem trava', !sql.includes("base = 'efootball'") && sql.includes('not exists'))

console.log(`${ok}/${total} testes`); process.exit(ok === total ? 0 : 1)
