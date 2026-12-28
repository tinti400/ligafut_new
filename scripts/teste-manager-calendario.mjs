// Testes do calendário real do ProLiga Manager.
// Rodar: node scripts/teste-manager-calendario.mjs
import {
  UF_CLUBE, calendarioDoClube, estadualDoClube, vagasSerieD,
  avancarCalendario, classificadosContinentais, nomesDivisoesRegionais, movimentoRegional, regulamentoRegional,
} from '../src/utils/managerCalendario.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }

confere('100 clubes com UF real', Object.keys(UF_CLUBE).length === 100)

const clubes = [
  { id: 'pal', nome: 'Palmeiras', divisao: 'A', forca: 88 },
  ...Array.from({ length: 19 }, (_, i) => ({ id: 'a' + i, nome: 'Clube A' + i, divisao: 'A', forca: 80 - i })),
  { id: 'santa', nome: 'Santa Cruz', divisao: 'SEM', forca: 58 },
  { id: 'treze', nome: 'Treze', divisao: 'SEM', forca: 56 },
  { id: 'campinense', nome: 'Campinense', divisao: 'SEM', forca: 63 },
  { id: 'bangu', nome: 'Bangu', divisao: 'SEM', forca: 64 },
  { id: 'gama', nome: 'Gama', divisao: 'SEM', forca: 62 },
  { id: 'portuguesa', nome: 'Portuguesa', divisao: 'SEM', forca: 59 },
]

const calPal = calendarioDoClube(clubes[0], clubes)
confere('Palmeiras começa pelo Paulistão (divisão de acesso)', calPal[0].competicao.startsWith('Paulistão A'))
confere('Palmeiras tem Libertadores, Copa e Brasileirão A',
  ['Libertadores', 'Copa do Brasil', 'Brasileirão Série A']
    .every((n) => calPal.some((e) => e.competicao === n && e.status === 'classificado')))

const santa = clubes.find((c) => c.id === 'santa')
const calSanta = calendarioDoClube(santa, clubes)
confere('Santa Cruz começa pelo Pernambucano (divisão de acesso)', calSanta[0].competicao.startsWith('Pernambucano Série'))
confere('sem divisão não tem liga nacional classificada',
  !calSanta.some((e) => e.tipo === 'liga' && e.status === 'classificado'))
confere('sem divisão busca Série D pelo estadual',
  calSanta.some((e) => e.competicao === 'Brasileirão Série D' && e.status === 'a_definir'))
confere('estadual do Treze é o Paraibano', estadualDoClube(clubes.find((c) => c.id === 'treze')) === 'Paraibano')

const { libertadores, sulAmericana } = classificadosContinentais(clubes)
confere('8 vagas Libertadores e 6 Sul-Americana', libertadores.length === 8 && sulAmericana.length === 6)

// Vagas Série D: melhor campanha SEM, 1 por estado primeiro.
// Treze e Campinense são PB: só o melhor dos dois entra na primeira volta.
const tabela = [
  { clube_id: 'treze', pontos: 18, vitorias: 6, saldo: 8, gols_pro: 14 },
  { clube_id: 'campinense', pontos: 17, vitorias: 5, saldo: 7, gols_pro: 13 },
  { clube_id: 'bangu', pontos: 16, vitorias: 5, saldo: 5, gols_pro: 11 },
  { clube_id: 'gama', pontos: 15, vitorias: 5, saldo: 4, gols_pro: 10 },
  { clube_id: 'santa', pontos: 14, vitorias: 4, saldo: 3, gols_pro: 9 },
  { clube_id: 'portuguesa', pontos: 13, vitorias: 4, saldo: 2, gols_pro: 8 },
  { clube_id: 'pal', pontos: 21, vitorias: 7, saldo: 12, gols_pro: 20 },
]
const vagas = vagasSerieD(clubes, tabela)
confere('4 vagas na Série D, sem clube de divisão nacional',
  vagas.length === 4 && !vagas.includes('pal'))
confere('1 vaga por estado antes da segunda (PB só Treze na 1ª volta)',
  vagas.includes('treze') && vagas.includes('bangu') && vagas.includes('gama') && vagas.includes('santa'))

confere('estadual roda 12 rodadas (classificatória + mata-mata) e vira nacional',
  avancarCalendario('estadual', 11).fase === 'estadual' &&
  avancarCalendario('estadual', 12).fase === 'nacional')

confere('regional maior tem 3 divisões (SP A1/A2/A3)', nomesDivisoesRegionais('SP',19).join() === 'Paulistão A1,Paulistão A2,Paulistão A3')
confere('regional pequeno tem 2 divisões', nomesDivisoesRegionais('SE',4).length === 2)
confere('acesso: 2 primeiros da A2 sobem', movimentoRegional(2,3,2,6) === 'acesso')
confere('rebaixamento: 2 últimos da A1 caem', movimentoRegional(1,3,6,6) === 'rebaixamento')
confere('regulamento SP cita A1/A2/A3', regulamentoRegional('SP',19).includes('A2'))

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes do calendário passaram')
process.exit(falhas ? 1 : 0)
