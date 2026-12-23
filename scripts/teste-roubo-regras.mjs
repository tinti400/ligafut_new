// Teste da lógica do Evento Roubo (espelha src/utils/rouboRegras.ts)
const PCT = 0.5, LIM_ALVO = 2, LIM_ELENCO = 25
const preco = (v) => Math.floor(Math.max(0, v || 0) * PCT)
function validar(a) {
  if (!a.idTime || a.idTime === a.idAlvo) return { ok: false }
  if (!a.minhaVez || a.pausado) return { ok: false }
  if (a.perdasDoAlvo >= a.limitePerda) return { ok: false }
  if (a.roubosContraAlvo >= LIM_ALVO) return { ok: false }
  if (a.roubosTotais >= a.limiteRoubosPorTime) return { ok: false }
  if (a.tamanhoElenco >= LIM_ELENCO) return { ok: false }
  const p = preco(a.valorJogador)
  if (p > a.saldo) return { ok: false }
  return { ok: true, preco: p }
}
function dividir(p, donos, vitima) {
  const v = donos.filter((d) => d.id_time && d.percentual > 0)
  if (!v.length) return [{ id_time: vitima, valor: p }]
  let rest = p
  return v.map((d, i) => { const valor = i === v.length - 1 ? rest : Math.floor((p * d.percentual) / 100); rest -= valor; return { id_time: d.id_time, valor } })
}
let ok = 0, total = 0
const t = (n, c) => { total++; if (c) { ok++; console.log('✅', n) } else console.log('❌', n) }
const base = { idTime: 'A', idAlvo: 'B', minhaVez: true, pausado: false, saldo: 38_000_000, valorJogador: 71_000_000, tamanhoElenco: 22, perdasDoAlvo: 0, limitePerda: 3, roubosContraAlvo: 0, roubosTotais: 0, limiteRoubosPorTime: 3 }
t('preço = 50% do valor (71mi → 35,5mi)', validar(base).ok && validar(base).preco === 35_500_000)
t('saldo insuficiente bloqueia', !validar({ ...base, saldo: 30_000_000 }).ok)
t('roubar de si mesmo bloqueia', !validar({ ...base, idAlvo: 'A' }).ok)
t('fora da vez bloqueia', !validar({ ...base, minhaVez: false }).ok)
t('pausado bloqueia', !validar({ ...base, pausado: true }).ok)
t('vítima no limite de perdas bloqueia', !validar({ ...base, perdasDoAlvo: 3 }).ok)
t('2 roubos contra mesmo alvo bloqueia', !validar({ ...base, roubosContraAlvo: 2 }).ok)
t('limite total do ladrão bloqueia', !validar({ ...base, roubosTotais: 3 }).ok)
t('elenco cheio 25 bloqueia', !validar({ ...base, tamanhoElenco: 25 }).ok)
t('sem direitos: vítima recebe tudo', dividir(10_000_000, [], 'B')[0].valor === 10_000_000)
t('fracionado 80/20 divide o preço', (() => { const d = dividir(10_000_000, [{ id_time: 'B', percentual: 80 }, { id_time: 'C', percentual: 20 }], 'B'); return d[0].valor === 8_000_000 && d[1].valor === 2_000_000 })())
t('divisão fecha exata com arredondamento', dividir(10_000_001, [{ id_time: 'B', percentual: 80 }, { id_time: 'C', percentual: 20 }], 'B').reduce((a, x) => a + x.valor, 0) === 10_000_001)
console.log(`\n${ok}/${total} testes passaram`); process.exit(ok === total ? 0 : 1)
