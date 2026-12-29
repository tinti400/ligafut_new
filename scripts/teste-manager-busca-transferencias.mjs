// Testes da busca/filtro de transferências do ProLiga Manager.
// Rodar: node scripts/teste-manager-busca-transferencias.mjs
import {
  filtrarJogadoresTransferencia, enriquecerJogadoresTransferencia,
  coberturaFiltrosTransferencia, normalizarBuscaTransferencia,
} from '../src/utils/managerBuscaTransferencias.ts'

let falhas = 0
const confere = (nome, ok) => { console.log(`${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++ }
const ids = (lista) => lista.map((j) => j.id).join(',')

// Como vem do pacote do universo: sem nacionalidade, idade nem clube_nome.
const pacote = [
  { id: 'pedro', clube_id: 'fla', nome: 'Pedro', posicao: 'ATA', setor: 'ATA', overall: 84, titular: true },
  { id: 'arrascaeta', clube_id: 'fla', nome: 'Arrascaeta', posicao: 'MEI', setor: 'MEI', overall: 85, titular: true },
  { id: 'leo-ortiz', clube_id: 'fla', nome: 'Léo Ortiz', posicao: 'ZAG', setor: 'DEF', overall: 80, titular: true },
  { id: 'calleri', clube_id: 'sao', nome: 'Calleri', posicao: 'ATA', setor: 'ATA', overall: 79, titular: true },
  { id: 'james', clube_id: 'sao', nome: 'James Rodríguez', posicao: 'MEI', setor: 'MEI', overall: 78, titular: false },
  { id: 'saka', clube_id: 'ars', nome: 'Saka', posicao: 'PD', setor: 'ATA', overall: 87, titular: true },
  { id: 'meu', clube_id: 'meu-clube', nome: 'Meu Craque', posicao: 'ATA', setor: 'ATA', overall: 90, titular: true },
]
const clubes = [
  { id: 'fla', nome: 'Flamengo', divisao: 'A', pais: null, liga_pais: null },
  { id: 'sao', nome: 'São Paulo', divisao: 'A', pais: null, liga_pais: null },
  { id: 'ars', nome: 'Arsenal', divisao: 'ING1', pais: 'Inglaterra', liga_pais: 'Premier League' },
  { id: 'meu-clube', nome: 'Meu Clube', divisao: 'B', pais: null, liga_pais: null },
]
const clubeCompeticoes = [
  { clube_id: 'fla', competicao: 'liga' },
  { clube_id: 'fla', competicao: 'libertadores' },
  { clube_id: 'ars', competicao: 'liga-inglesa' },
]
const enriquecidos = enriquecerJogadoresTransferencia(pacote, clubes, clubeCompeticoes)
// Detalhes sob demanda (como a página busca): só alguns têm nacionalidade.
const comDetalhes = enriquecidos.map((j) => ({
  ...j,
  nacionalidade: { pedro: 'Brasil', arrascaeta: 'Uruguai', james: 'Colômbia', saka: 'Inglaterra' }[j.id] || null,
}))

// Sem filtro: todos, overall desc (como a aba exibe).
confere('sem filtro retorna todos por overall desc',
  ids(filtrarJogadoresTransferencia(pacote, {})) === 'meu,saka,arrascaeta,pedro,leo-ortiz,calleri,james')
confere('filtros omitidos = sem filtro', filtrarJogadoresTransferencia(pacote).length === 7)
confere('lista vazia/nula não quebra',
  filtrarJogadoresTransferencia([], { nome: 'pedro' }).length === 0 &&
  filtrarJogadoresTransferencia(null, {}).length === 0)
confere('não altera a lista de entrada',
  pacote[0].id === 'pedro' && !('clube_nome' in pacote[0]))

// Busca por nome sem acento.
confere('nome sem acento acha Léo', ids(filtrarJogadoresTransferencia(pacote, { nome: 'leo' })) === 'leo-ortiz')
confere('nome com acento também acha', ids(filtrarJogadoresTransferencia(pacote, { nome: 'Rodríguez' })) === 'james')
confere('nome várias palavras: todas no nome',
  ids(filtrarJogadoresTransferencia(pacote, { nome: 'james rodriguez' })) === 'james' &&
  filtrarJogadoresTransferencia(pacote, { nome: 'james flamengo' }).length === 0)

// Busca livre: nome ou clube (comportamento atual da aba).
confere('busca livre por clube exige enriquecimento',
  filtrarJogadoresTransferencia(pacote, { busca: 'flamengo' }).length === 0 &&
  ids(filtrarJogadoresTransferencia(enriquecidos, { busca: 'flamengo' })) === 'arrascaeta,pedro,leo-ortiz')
confere('busca livre nome+clube combinados',
  ids(filtrarJogadoresTransferencia(enriquecidos, { busca: 'pedro flamengo' })) === 'pedro')

// Excluir meu clube + limite (o que a aba já faz: fora do meu, teto 20).
confere('excluirClubeId tira o meu clube',
  !filtrarJogadoresTransferencia(pacote, { excluirClubeId: 'meu-clube' }).some((j) => j.id === 'meu'))
confere('limite corta depois de ordenar',
  ids(filtrarJogadoresTransferencia(pacote, { limite: 2 })) === 'meu,saka')

// Posição exata x setor.
confere('posição ATA é só centroavante (sem PD)',
  ids(filtrarJogadoresTransferencia(pacote, { posicao: 'ATA' })) === 'meu,pedro,calleri')
confere('posição lista = OU, caixa ignorada',
  ids(filtrarJogadoresTransferencia(pacote, { posicao: ['zag', 'PD'] })) === 'saka,leo-ortiz')
confere('setor ATA inclui PD', ids(filtrarJogadoresTransferencia(pacote, { setor: 'ATA' })) === 'meu,saka,pedro,calleri')
confere('setor deriva da posição se ausente',
  ids(filtrarJogadoresTransferencia(
    [{ id: 'x', clube_id: 'c', nome: 'X', posicao: 'LE', overall: 70 }], { setor: 'DEF' })) === 'x')

// Overall.
confere('overallMin inclusive', ids(filtrarJogadoresTransferencia(pacote, { overallMin: 85 })) === 'meu,saka,arrascaeta')
confere('overallMin+Max', ids(filtrarJogadoresTransferencia(pacote, { overallMin: 79, overallMax: 84 })) === 'pedro,leo-ortiz,calleri')

// Clube por id e por nome.
confere('clube por id funciona sem enriquecer',
  ids(filtrarJogadoresTransferencia(pacote, { clube: 'fla' })) === 'arrascaeta,pedro,leo-ortiz')
confere('clube por nome sem acento, igualdade',
  ids(filtrarJogadoresTransferencia(enriquecidos, { clube: 'sao paulo' })) === 'calleri,james' &&
  filtrarJogadoresTransferencia(enriquecidos, { clube: 'paulo' }).length === 0)
confere('clube lista = OU',
  filtrarJogadoresTransferencia(enriquecidos, { clube: ['Flamengo', 'Arsenal'] }).length === 4)

// Liga/competição: liga_pais, divisão, país e competições do clube.
confere('liga por liga_pais', ids(filtrarJogadoresTransferencia(enriquecidos, { liga: 'premier league' })) === 'saka')
confere('liga por divisão A', filtrarJogadoresTransferencia(enriquecidos, { liga: 'A' }).length === 5)
confere('liga por país', ids(filtrarJogadoresTransferencia(enriquecidos, { liga: 'Inglaterra' })) === 'saka')
confere('competição pelo vínculo do clube',
  ids(filtrarJogadoresTransferencia(enriquecidos, { competicao: 'libertadores' })) === 'arrascaeta,pedro,leo-ortiz')
confere('liga sem enriquecer não casa ninguém',
  filtrarJogadoresTransferencia(pacote, { liga: 'A' }).length === 0)

// Nacionalidade: existe na tabela, não no pacote.
confere('nacionalidade sem acento, só quem tem o campo',
  ids(filtrarJogadoresTransferencia(comDetalhes, { nacionalidade: 'colombia' })) === 'james')
confere('nacionalidade lista = OU',
  ids(filtrarJogadoresTransferencia(comDetalhes, { nacionalidade: ['Brasil', 'Uruguai'] })) === 'arrascaeta,pedro')
confere('nacionalidade sobre pacote puro retorna vazio (campo ausente exclui)',
  filtrarJogadoresTransferencia(pacote, { nacionalidade: 'Brasil' }).length === 0)

// Idade: campo não existe no Manager hoje — filtro pronto, dado ausente.
confere('idade sobre dado atual retorna vazio (idade não existe no Manager)',
  filtrarJogadoresTransferencia(comDetalhes, { idadeMin: 18, idadeMax: 25 }).length === 0)
const comIdade = comDetalhes.map((j, i) => ({ ...j, idade: [27, 31, 29, 32, 33, 24, 20][i] }))
confere('idade min/max inclusive quando o campo existir',
  ids(filtrarJogadoresTransferencia(comIdade, { idadeMin: 24, idadeMax: 29 })) === 'saka,pedro,leo-ortiz')
confere('idade min maior que max = vazio',
  filtrarJogadoresTransferencia(comIdade, { idadeMin: 30, idadeMax: 20 }).length === 0)

// Combinação de filtros (E entre filtros diferentes).
confere('filtros combinam em E',
  ids(filtrarJogadoresTransferencia(comDetalhes, {
    posicao: 'ATA', overallMin: 80, excluirClubeId: 'meu-clube', liga: 'A',
  })) === 'pedro')
confere('filtro vazio/NaN é ignorado',
  filtrarJogadoresTransferencia(pacote, { nome: '  ', posicao: [], overallMin: NaN }).length === 7)

// Cobertura: a tela sabe o que o dado sustenta.
const cobPacote = coberturaFiltrosTransferencia(pacote)
confere('cobertura do pacote puro: sem nacionalidade/idade/clube/liga',
  cobPacote.total === 7 && cobPacote.comNacionalidade === 0 && cobPacote.comIdade === 0 &&
  cobPacote.comClubeNome === 0 && cobPacote.comLiga === 0)
const cobDetalhes = coberturaFiltrosTransferencia(comDetalhes)
confere('cobertura enriquecida com detalhes parciais',
  cobDetalhes.comNacionalidade === 4 && cobDetalhes.comIdade === 0 &&
  cobDetalhes.comClubeNome === 7 && cobDetalhes.comLiga === 7)

confere('normalizar tira acento e caixa',
  normalizarBuscaTransferencia('  São Paulo ') === 'sao paulo' &&
  normalizarBuscaTransferencia(null) === '')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os testes passaram')
process.exit(falhas ? 1 : 0)
