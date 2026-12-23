// Teste da lógica do Leilão de Jogadores (espelha src/utils/leilaoRegras.ts)
const INC = 2_000_000, JANELA = 15, EXT = 15, LIMITE = 25
function validarLance(a) {
  if (a.status !== 'ativo') return { ok: false }
  if (a.restanteSeg <= 0) return { ok: false }
  if (!a.idTime) return { ok: false }
  if (a.idTimeVencedorAtual && a.idTimeVencedorAtual === a.idTime) return { ok: false }
  if (!isFinite(a.novoValor) || a.novoValor < a.valorAtual + INC) return { ok: false }
  if (a.saldo !== null && a.novoValor > a.saldo) return { ok: false }
  return { ok: true, estender: a.restanteSeg < JANELA }
}
function fimAposLance(fimMs, agoraMs) {
  return fimMs - agoraMs < JANELA * 1000 ? agoraMs + EXT * 1000 : fimMs
}
function decidirFinalizacao(a) {
  if (!a.idTimeVencedor) return { tipo: 'sem_lance' }
  if (a.tamanhoElencoVencedor >= LIMITE) return { tipo: 'elenco_cheio' }
  return { tipo: 'vencedor', valorFinal: a.valorAtual, percentual: 100 }
}
let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) { ok++; console.log('✅', nome) } else console.log('❌', nome) }
const base = { valorAtual: 30_000_000, novoValor: 32_000_000, saldo: 38_000_000, idTime: 'A', idTimeVencedorAtual: 'B', restanteSeg: 60, status: 'ativo' }
t('lance mínimo exato +2mi aceito', validarLance(base).ok && !validarLance(base).estender)
t('incremento abaixo de 2mi bloqueia', !validarLance({ ...base, novoValor: 31_000_000 }).ok)
t('saldo insuficiente bloqueia', !validarLance({ ...base, novoValor: 40_000_000 }).ok)
t('liderando não dá lance contra si', !validarLance({ ...base, idTimeVencedorAtual: 'A' }).ok)
t('leilão encerrado bloqueia', !validarLance({ ...base, restanteSeg: 0 }).ok)
t('status não ativo bloqueia', !validarLance({ ...base, status: 'concluido' }).ok)
t('anti-snipe: lance a 10s estende', validarLance({ ...base, restanteSeg: 10 }).estender === true)
t('anti-snipe: novo fim = agora+15s', fimAposLance(10_000, 0) === 15_000)
t('sem anti-snipe fora da janela', fimAposLance(60_000, 0) === 60_000)
t('finalização sem lance não debita', decidirFinalizacao({ idTimeVencedor: null, valorAtual: 30_000_000, tamanhoElencoVencedor: 0 }).tipo === 'sem_lance')
t('vencedor entra 100% pelo valor final', (() => { const r = decidirFinalizacao({ idTimeVencedor: 'A', valorAtual: 36_000_000, tamanhoElencoVencedor: 22 }); return r.tipo === 'vencedor' && r.percentual === 100 && r.valorFinal === 36_000_000 })())
t('elenco cheio 25 bloqueia entrega', decidirFinalizacao({ idTimeVencedor: 'A', valorAtual: 36_000_000, tamanhoElencoVencedor: 25 }).tipo === 'elenco_cheio')
console.log(`\n${ok}/${total} testes passaram`); process.exit(ok === total ? 0 : 1)
