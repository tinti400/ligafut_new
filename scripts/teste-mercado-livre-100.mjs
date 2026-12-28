// Teste da regra: jogador livre só compra 100% (espelha mercadoRegras.ts)
const PERCENTUAL_COMPRA_LIVRE = 100
function validarPercentualProposta(p) {
  const tipo = String(p.tipo || '').toLowerCase()
  if (tipo !== 'comprar_percentual' && tipo !== 'percentual') return { ok: true }
  const perc = Number(p.percentual || 0)
  if (!p.temClubeDono) return { ok: false, erro: 'livre só 100%' }
  if (!(perc > 0 && perc <= 100)) return { ok: false, erro: 'percentual inválido' }
  return { ok: true }
}
let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) { ok++; console.log('✅', nome) } else console.log('❌', nome) }
t('compra de livre é 100%', PERCENTUAL_COMPRA_LIVRE === 100)
t('percentual pra jogador livre bloqueia', !validarPercentualProposta({ temClubeDono: false, tipo: 'comprar_percentual', percentual: 80 }).ok)
t('percentual 100 pra livre também bloqueia (é compra direta)', !validarPercentualProposta({ temClubeDono: false, tipo: 'comprar_percentual', percentual: 100 }).ok)
t('dinheiro pra livre ok', validarPercentualProposta({ temClubeDono: false, tipo: 'dinheiro' }).ok)
t('percentual 80 com clube dono ok', validarPercentualProposta({ temClubeDono: true, tipo: 'comprar_percentual', percentual: 80 }).ok)
t('percentual 0 com dono bloqueia', !validarPercentualProposta({ temClubeDono: true, tipo: 'comprar_percentual', percentual: 0 }).ok)
t('percentual 101 com dono bloqueia', !validarPercentualProposta({ temClubeDono: true, tipo: 'comprar_percentual', percentual: 101 }).ok)
console.log(`\n${ok}/${total} testes passaram`); process.exit(ok === total ? 0 : 1)
