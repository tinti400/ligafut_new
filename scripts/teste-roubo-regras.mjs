// Teste das regras do Evento Roubo — importa o código real (src/utils/rouboRegras.ts).
// Rodar: node scripts/teste-roubo-regras.mjs
import {
  ROUBO,
  validarRoubo,
  dividirPrecoRoubo,
  jogadorProtegidoRoubo,
  embaralharOrdemRoubo,
} from '../src/utils/rouboRegras.ts'

let falhas = 0
const t = (nome, cond) => {
  console.log(`${cond ? '✅' : '❌'} ${nome}`)
  if (!cond) falhas++
}

const base = {
  idTime: 'A', idAlvo: 'B', minhaVez: true, pausado: false,
  ativo: true, fase: 'acao', protegido: false,
  saldo: 38_000_000, valorJogador: 71_000_000, tamanhoElenco: 22,
  perdasDoAlvo: 0, limitePerda: 3, roubosContraAlvo: 0,
  roubosTotais: 0, limiteRoubosPorTime: 3,
}

t('defaults das regras 3/3/3', ROUBO.limitePerdaPadrao === 3 && ROUBO.limiteRoubosPorTimePadrao === 3 && ROUBO.bloqueiosPadrao === 3)
t('preço = 50% do valor (71mi → 35,5mi)', validarRoubo(base).ok && validarRoubo(base).preco === 35_500_000)
t('saldo insuficiente bloqueia', !validarRoubo({ ...base, saldo: 30_000_000 }).ok)
t('roubar de si mesmo bloqueia', !validarRoubo({ ...base, idAlvo: 'A' }).ok)
t('fora da vez bloqueia', !validarRoubo({ ...base, minhaVez: false }).ok)
t('pausado bloqueia', !validarRoubo({ ...base, pausado: true }).ok)
t('vítima no limite de perdas bloqueia', !validarRoubo({ ...base, perdasDoAlvo: 3 }).ok)
t('2 roubos contra mesmo alvo bloqueia', !validarRoubo({ ...base, roubosContraAlvo: 2 }).ok)
t('limite total do ladrão bloqueia', !validarRoubo({ ...base, roubosTotais: 3 }).ok)
t('elenco cheio 25 bloqueia', !validarRoubo({ ...base, tamanhoElenco: 25 }).ok)

// Correções frente C: proteção e fase/ativo na validação (não só na lista)
t('protegido no bloqueio não pode ser roubado', !validarRoubo({ ...base, protegido: true }).ok)
t('fase de bloqueio não rouba', !validarRoubo({ ...base, fase: 'bloqueio' }).ok)
t('evento inativo não rouba', !validarRoubo({ ...base, ativo: false }).ok)
t('evento finalizado não rouba', !validarRoubo({ ...base, fase: 'finalizado' }).ok)

t('proteção por id no bloqueio do alvo', jogadorProtegidoRoubo({
  jogadorId: 'j1', jogadorNome: 'Craque',
  bloqueiosDoAlvo: [{ id: 'j1', nome: 'Craque' }], bloqueiosPersistentes: {}, eventoNum: 2,
}))
t('proteção legada por nome (sem id)', jogadorProtegidoRoubo({
  jogadorId: 'j1', jogadorNome: 'Craque',
  bloqueiosDoAlvo: [{ nome: 'Craque' }], bloqueiosPersistentes: {}, eventoNum: 2,
}))
t('persistente vigente protege', jogadorProtegidoRoubo({
  jogadorId: 'j1', bloqueiosDoAlvo: [], bloqueiosPersistentes: { j1: 3 }, eventoNum: 3,
}))
t('persistente vencido não protege', !jogadorProtegidoRoubo({
  jogadorId: 'j1', bloqueiosDoAlvo: [], bloqueiosPersistentes: { j1: 2 }, eventoNum: 3,
}))
t('sem proteção libera', !jogadorProtegidoRoubo({
  jogadorId: 'j1', jogadorNome: 'Craque',
  bloqueiosDoAlvo: [{ id: 'j2', nome: 'Outro' }], bloqueiosPersistentes: {}, eventoNum: 1,
}))

// Ordem: sorteio puro, ninguém sempre primeiro
const ordem = embaralharOrdemRoubo(['Palmeiras', 'Santos', 'Boca', 'Grêmio'], () => 0.99)
t('embaralhar mantém todos os clubes', [...ordem].sort().join() === ['Boca', 'Grêmio', 'Palmeiras', 'Santos'].sort().join())
let palmeirasPrimeiro = 0
for (let i = 0; i < 400; i++) {
  if (embaralharOrdemRoubo(['Palmeiras', 'A', 'B', 'C'])[0] === 'Palmeiras') palmeirasPrimeiro++
}
t('Palmeiras não é sempre o primeiro', palmeirasPrimeiro > 40 && palmeirasPrimeiro < 200)

t('sem direitos: vítima recebe tudo', dividirPrecoRoubo(10_000_000, [], 'B')[0].valor === 10_000_000)
t('fracionado 80/20 divide o preço', (() => {
  const d = dividirPrecoRoubo(10_000_000, [{ id_time: 'B', percentual: 80 }, { id_time: 'C', percentual: 20 }], 'B')
  return d[0].valor === 8_000_000 && d[1].valor === 2_000_000
})())
t('divisão fecha exata com arredondamento',
  dividirPrecoRoubo(10_000_001, [{ id_time: 'B', percentual: 80 }, { id_time: 'C', percentual: 20 }], 'B')
    .reduce((a, x) => a + x.valor, 0) === 10_000_001)

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ Todos os testes do roubo passaram')
process.exit(falhas ? 1 : 0)
