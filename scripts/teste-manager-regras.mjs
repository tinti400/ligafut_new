// Testes do motor ProLiga Manager. Rodar: node scripts/teste-manager-regras.mjs
import { simularJogo, gerarRodada, tabelaManager, acessoRebaixamento, moralPosJogo, premiacaoJogo, forcaDoElenco, sortearArtilheiros, sortearCenarioGol, sortearCartoes, simularPartida, ROTULO_CENARIO_GOL } from '../src/utils/managerRegras.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const clube = (id, forca = 75, extra = {}) => ({ id, nome: id, divisao: 'A', forca, ...extra })

// Simulação determinística com rand fixo
const r1 = simularJogo(clube('a', 85), clube('b', 70), () => 0.5)
confere('simulação devolve gols inteiros >= 0', Number.isInteger(r1.gols_mandante) && r1.gols_mandante >= 0 && r1.gols_visitante >= 0)

// Time muito mais forte vence mais em muitas simulações (rand pseudo-aleatório com semente)
let semente = 42
const rand = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648 }
let vitoriasForte = 0, vitoriasFraco = 0
for (let i = 0; i < 400; i++) {
  const j = simularJogo(clube('forte', 88), clube('fraco', 68), rand)
  if (j.gols_mandante > j.gols_visitante) vitoriasForte++
  if (j.gols_visitante > j.gols_mandante) vitoriasFraco++
}
confere(`forte vence mais que fraco (${vitoriasForte} x ${vitoriasFraco})`, vitoriasForte > vitoriasFraco * 2)

// Tática ofensiva gera mais gols esperados que defensiva
let golsOf = 0, golsDef = 0
for (let i = 0; i < 400; i++) {
  golsOf += simularJogo(clube('a', 75, { tatica: 'ofensiva' }), clube('b', 75), rand).gols_mandante
  golsDef += simularJogo(clube('a', 75, { tatica: 'defensiva' }), clube('b', 75), rand).gols_mandante
}
confere(`ofensiva marca mais que defensiva (${golsOf} x ${golsDef})`, golsOf > golsDef)

// Rodada: 20 clubes = 10 jogos, ninguém repete
const clubes20 = Array.from({ length: 20 }, (_, i) => clube('c' + i))
for (const rodada of [1, 2, 19, 20, 38]) {
  const jogos = gerarRodada(clubes20, rodada)
  const ids = jogos.flatMap((j) => [j.mandante.id, j.visitante.id])
  confere(`rodada ${rodada}: 10 jogos sem repetir clube`, jogos.length === 10 && new Set(ids).size === 20)
}
// Turno completo: cada par se enfrenta uma vez em 19 rodadas
const pares = new Set()
for (let r = 1; r <= 19; r++) for (const j of gerarRodada(clubes20, r)) pares.add([j.mandante.id, j.visitante.id].sort().join('-'))
confere('turno: 190 confrontos únicos', pares.size === 190)

// Tabela
const tab = tabelaManager([clube('a'), clube('b'), clube('c')], [
  { mandante_id: 'a', visitante_id: 'b', gols_mandante: 2, gols_visitante: 0 },
  { mandante_id: 'c', visitante_id: 'a', gols_mandante: 1, gols_visitante: 1 },
])
confere('tabela: líder com 4 pontos', tab[0].clube_id === 'a' && tab[0].pontos === 4 && tab[0].saldo === 2)

// Acesso/rebaixamento
const mk = (prefixo) => Array.from({ length: 20 }, (_, i) => ({ clube_id: prefixo + i, nome: prefixo + i, pontos: 60 - i, jogos: 38, vitorias: 0, empates: 0, derrotas: 0, gols_pro: 0, gols_contra: 0, saldo: 0 }))
const nova = acessoRebaixamento({ A: mk('a'), B: mk('b'), C: mk('c'), D: mk('d'), SEM: mk('s') })
confere('último da A cai pra B', nova['a19'] === 'B')
confere('campeão da B sobe pra A', nova['b0'] === 'A')
confere('campeão SEM sobe pra D', nova['s0'] === 'D')
confere('meio da tabela fica', nova['c10'] === 'C')

confere('moral limitada 0-100', moralPosJogo(99, 'vitoria') === 100 && moralPosJogo(2, 'derrota') === 0)
confere('premiação A vitória > SEM vitória', premiacaoJogo('A', 'vitoria') > premiacaoJogo('SEM', 'vitoria'))

// Elenco real: força é média dos titulares; artilheiro sai do elenco
const elenco = [
  { id: 'g1', clube_id: 'a', nome: 'Goleiro Real', posicao: 'GOL', overall: 80, titular: true },
  ...Array.from({ length: 10 }, (_, i) => ({ id: 't' + i, clube_id: 'a', nome: 'Titular ' + i, posicao: i < 4 ? 'ZAG' : i < 7 ? 'MC' : 'ATA', overall: 80, titular: true })),
  { id: 'b1', clube_id: 'a', nome: 'Banco', posicao: 'ATA', overall: 60, titular: false },
]
confere('força do elenco = média dos titulares (80)', forcaDoElenco(elenco) === 80)
let semente2 = 7
const rand2 = () => { semente2 = (semente2 * 1103515245 + 12345) % 2147483648; return semente2 / 2147483648 }
const gols = sortearArtilheiros(elenco, 200, rand2)
confere('artilheiros: 200 gols, todos do elenco, minuto 1-90',
  gols.length === 200 && gols.every((g) => elenco.some((j) => j.id === g.jogador_id) && g.minuto >= 1 && g.minuto <= 90))
const golsAtacantes = gols.filter((g) => g.posicao === 'ATA').length
const golsGoleiro = gols.filter((g) => g.posicao === 'GOL').length
confere(`atacante marca muito mais que goleiro (${golsAtacantes} x ${golsGoleiro})`, golsAtacantes > golsGoleiro * 10)
confere('sem gols = sem artilheiro', sortearArtilheiros(elenco, 0, rand2).length === 0)

// Substituição planejada: t9 (ATA titular) sai aos 60, b1 entra.
// Quem saiu não marca de 60 em diante; quem entrou só marca de 60 em diante.
let semente3 = 42
const rand3 = () => { semente3 = (semente3 * 1103515245 + 12345) % 2147483648; return semente3 / 2147483648 }
const elencoSub = elenco.map((j) => j.id === 'b1' ? { ...j, reserva: true } : j)
const golsSub = sortearArtilheiros(elencoSub, 500, rand3,
  [{ sai_id: 't9', entra_id: 'b1', minuto: 60 }])
confere('substituição: quem saiu não marca depois dos 60',
  golsSub.every((g) => g.jogador_id !== 't9' || g.minuto < 60))
confere('substituição: quem entrou só marca dos 60 em diante',
  golsSub.every((g) => g.jogador_id !== 'b1' || g.minuto >= 60))

// Cenários de gol (Bruno, 2026-12-29): pênalti, falta, escanteio…
let semente4 = 99
const rand4 = () => { semente4 = (semente4 * 1103515245 + 12345) % 2147483648; return semente4 / 2147483648 }
const cenarios = new Set()
for (let i = 0; i < 600; i++) {
  const c = sortearCenarioGol('Craque', rand4)
  cenarios.add(c.cenario)
  if (!ROTULO_CENARIO_GOL[c.cenario] || !c.narracao.includes('Craque')) break
}
confere('cenários: todos os 6 aparecem com narração', cenarios.size === 6)
confere('gol sorteado já vem com cenário e narração',
  sortearArtilheiros(elenco, 50, rand4).every((g) => g.cenario && g.narracao))

// Cartões: amarelos existem, segundo amarelo vira vermelho, expulso
// não recebe mais cartão nem marca gol depois da expulsão.
let amarelosTot = 0, vermelhosTot = 0, segundoAmarelo = 0
for (let i = 0; i < 300; i++) {
  const cartoes = sortearCartoes(elenco, rand4, [], 'pressao_total')
  amarelosTot += cartoes.filter((c) => c.tipo === 'cartao_amarelo').length
  vermelhosTot += cartoes.filter((c) => c.tipo === 'cartao_vermelho').length
  segundoAmarelo += cartoes.filter((c) => c.segundo_amarelo).length
  const expulsos = cartoes.filter((c) => c.tipo === 'cartao_vermelho')
  for (const exp of expulsos) {
    const depois = cartoes.filter((c) => c.jogador_id === exp.jogador_id && c.minuto > exp.minuto)
    if (depois.length) throw new Error('expulso recebeu cartão depois')
  }
}
confere(`cartões: amarelos frequentes (${amarelosTot}/300 jogos)`, amarelosTot > 300)
confere(`cartões: vermelho existe mas é raro (${vermelhosTot}/300, 2º amarelo ${segundoAmarelo})`,
  vermelhosTot > 0 && vermelhosTot < 150)
const golsExpulso = sortearArtilheiros(elenco, 500, rand4, [], [{ jogador_id: 't9', minuto: 30 }])
confere('expulso não marca depois da expulsão',
  golsExpulso.every((g) => g.jogador_id !== 't9' || g.minuto < 30))

// Partida completa: eventos de cartão/substituição e placar coerente
const elencoV = elenco.map((j) => ({ ...j, id: 'v' + j.id, clube_id: 'b' }))
const partida = simularPartida(clube('a', 80), clube('b', 75), elenco, elencoV,
  [{ sai_id: 't9', entra_id: 'b1', minuto: 60 }], [], rand4)
confere('partida: artilheiros batem com o placar',
  partida.artilheiros.length === partida.gols_mandante + partida.gols_visitante)
confere('partida: substituição vira evento',
  partida.eventos.some((e) => e.tipo === 'substituicao' && e.entra_id === 'b1' && e.sai_id === 't9'))
confere('partida: eventos ordenados por minuto',
  partida.eventos.every((e, i, arr) => i === 0 || arr[i - 1].minuto <= e.minuto))


// Calibração de gols (Bruno, 2026-12-29): média realista em massa,
// sem polarizar forte x forte (era 5,4/jogo) nem fraco x fraco (1,0).
{
  let semente5 = 2026
  const rand5 = () => { semente5 = (semente5 * 1103515245 + 12345) % 2147483648; return semente5 / 2147483648 }
  const media = (mandante, visitante, n = 20000) => {
    let total = 0, empates = 0, zeroZero = 0, quatroMais = 0
    for (let i = 0; i < n; i++) {
      const j = simularJogo(mandante, visitante, rand5)
      total += j.gols_mandante + j.gols_visitante
      if (j.gols_mandante === j.gols_visitante) empates++
      if (j.gols_mandante + j.gols_visitante === 0) zeroZero++
      if (j.gols_mandante + j.gols_visitante >= 4) quatroMais++
    }
    return { media: total / n, empates: empates / n, zeroZero: zeroZero / n, quatroMais: quatroMais / n }
  }
  const iguais = media(clube('a', 75), clube('b', 75))
  confere(`calibração: iguais equilibrados ~2,6 gols/jogo (${iguais.media.toFixed(2)})`,
    iguais.media > 2.4 && iguais.media < 2.85)
  confere(`calibração: empate e 0x0 realistas (${(iguais.empates * 100).toFixed(0)}% / ${(iguais.zeroZero * 100).toFixed(0)}%)`,
    iguais.empates > 0.2 && iguais.empates < 0.3 && iguais.zeroZero > 0.04 && iguais.zeroZero < 0.11)
  const fortes = media(
    clube('a', 80, { tatica: 'pressao_total', formacao: '4-3-3' }),
    clube('b', 80, { tatica: 'pressao_total', formacao: '4-3-3' }))
  confere(`calibração: pressão x pressão não explode (${fortes.media.toFixed(2)}/jogo)`,
    fortes.media > 2.9 && fortes.media < 3.7)
  const fracos = media(
    clube('a', 65, { tatica: 'defensiva', formacao: '5-3-2' }),
    clube('b', 65, { tatica: 'defensiva', formacao: '5-3-2' }))
  confere(`calibração: defensiva x defensiva não seca (${fracos.media.toFixed(2)}/jogo)`,
    fracos.media > 1.7 && fracos.media < 2.5)
  // Zebra continua existindo: fraco visitante vence o forte às vezes.
  let zebras = 0
  for (let i = 0; i < 20000; i++) {
    const j = simularJogo(clube('forte', 88), clube('fraco', 68), rand5)
    if (j.gols_visitante > j.gols_mandante) zebras++
  }
  confere(`calibração: zebra existe mas é rara (${(zebras / 200).toFixed(1)}%)`,
    zebras / 20000 > 0.01 && zebras / 20000 < 0.12)
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
