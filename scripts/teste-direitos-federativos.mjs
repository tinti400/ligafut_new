// Testes da lógica de divisão de direitos federativos (regra do Bruno).
// Rodar: node scripts/teste-direitos-federativos.mjs
import { calcularDivisaoDireitos } from '../src/utils/direitosFederativos.ts'

let falhas = 0
function confere(nome, obtido, esperado) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado)
  console.log(`${ok ? '✅' : '❌'} ${nome}`)
  if (!ok) { falhas++; console.log('   esperado:', JSON.stringify(esperado)); console.log('   obtido:  ', JSON.stringify(obtido)) }
}
const pag = (r) => Object.fromEntries(r.pagamentos.map(p => [p.id_time, p.valor]))
const donos = (r) => Object.fromEntries(r.novosDonos.map(d => [d.id_time, d.percentual]))

// 1) Venda parcial 80% A->B por 80mi: A recebe tudo, B 80 (jogador), A 20
let r = calcularDivisaoDireitos({ donos: [{ id_time: 'A', percentual: 100 }], idVendedor: 'A', idComprador: 'B', percentualVendido: 80, preco: 80_000_000 })
confere('1 venda 80 A->B pagamentos', pag(r), { A: 80_000_000 })
confere('1 venda 80 A->B donos', donos(r), { B: 80, A: 20 })
confere('1 jogador vai pro B', r.clubeDoJogador, 'B')

// 2) Revenda 100% B->C por 100mi: A 20mi, B 80mi, C 100
r = calcularDivisaoDireitos({ donos: [{ id_time: 'B', percentual: 80 }, { id_time: 'A', percentual: 20 }], idVendedor: 'B', idComprador: 'C', percentualVendido: 100, preco: 100_000_000 })
confere('2 revenda 100 B->C pagamentos', pag(r), { A: 20_000_000, B: 80_000_000 })
confere('2 revenda 100 B->C donos', donos(r), { C: 100 })
confere('2 jogador vai pro C', r.clubeDoJogador, 'C')

// 3) Revenda parcial 80% B->C por 80mi: A sai com 25% (20mi), B 75% (60mi) e fica 20, C 80
r = calcularDivisaoDireitos({ donos: [{ id_time: 'B', percentual: 80 }, { id_time: 'A', percentual: 20 }], idVendedor: 'B', idComprador: 'C', percentualVendido: 80, preco: 80_000_000 })
confere('3 revenda 80 B->C pagamentos', pag(r), { A: 20_000_000, B: 60_000_000 })
confere('3 revenda 80 B->C donos (só B e C)', donos(r), { C: 80, B: 20 })
confere('3 jogador vai pro C', r.clubeDoJogador, 'C')
confere('3 sócio A saiu', r.socioSaiu, true)

// 4) Venda 100% direto A->B
r = calcularDivisaoDireitos({ donos: [{ id_time: 'A', percentual: 100 }], idVendedor: 'A', idComprador: 'B', percentualVendido: 100, preco: 50_000_000 })
confere('4 venda 100 direto pagamentos', pag(r), { A: 50_000_000 })
confere('4 venda 100 direto donos', donos(r), { B: 100 })

// 5) Fatia menor que a do sócio (10% com sócio de 20%) é bloqueada: nunca 3 donos
r = calcularDivisaoDireitos({ donos: [{ id_time: 'B', percentual: 80 }, { id_time: 'A', percentual: 20 }], idVendedor: 'B', idComprador: 'C', percentualVendido: 10, preco: 10_000_000 })
confere('5 fatia < sócio bloqueada', r.ok, false)

// 6) Venda de 20% (minoritária) A->B: jogador fica no A, B vira sócio de 20
r = calcularDivisaoDireitos({ donos: [{ id_time: 'A', percentual: 100 }], idVendedor: 'A', idComprador: 'B', percentualVendido: 20, preco: 20_000_000 })
confere('6 venda 20 donos', donos(r), { A: 80, B: 20 })
confere('6 jogador fica no A', r.clubeDoJogador, 'A')

console.log(falhas === 0 ? '\nTODOS OS TESTES PASSARAM' : `\n${falhas} FALHA(S)`)
process.exit(falhas ? 1 : 0)
