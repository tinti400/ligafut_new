// Teste da lógica do Evento de Leilão ao vivo (importa as regras reais de
// src/utils/leilaoEventoRegras.ts — Node >= 23 remove os tipos sozinho).
import {
  faseEvento,
  formatarContagem,
  msAteInicio,
  presencaOnline,
  narrarLance,
  narrarMartelo,
  narrarArremate,
  proximoDaFila,
  validarAgendamento,
} from '../src/utils/leilaoEventoRegras.ts'

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) { ok++; console.log('✅', nome) } else console.log('❌', nome) }

const inicio = '2027-01-03T23:00:00.000Z'
const inicioMs = Date.parse(inicio)
const agendado = { inicio, status: 'agendado' }

// Fases / contagem
t('sem evento', faseEvento(null, inicioMs) === 'sem_evento')
t('antes da hora é contagem', faseEvento(agendado, inicioMs - 60_000) === 'contagem')
t('na hora vira ao vivo sozinho', faseEvento(agendado, inicioMs) === 'ao_vivo')
t('depois da hora segue ao vivo', faseEvento(agendado, inicioMs + 3_600_000) === 'ao_vivo')
t('ADM antecipou (ao_vivo antes da hora)', faseEvento({ inicio, status: 'ao_vivo' }, inicioMs - 3_600_000) === 'ao_vivo')
t('encerrado não reabre', faseEvento({ inicio, status: 'encerrado' }, inicioMs + 1) === 'encerrado')
t('cancelado não começa', faseEvento({ inicio, status: 'cancelado' }, inicioMs + 1) === 'cancelado')
t('ms até início nunca negativo', msAteInicio(inicio, inicioMs + 5_000) === 0)
t('contagem mm:ss', formatarContagem(12 * 60_000 + 33_000) === '12:33')
t('contagem hh:mm:ss', formatarContagem(4 * 3_600_000 + 12 * 60_000 + 33_000) === '04:12:33')
t('contagem com dias', formatarContagem(2 * 86_400_000 + 4 * 3_600_000) === '2d 04:00:00')
t('contagem zero', formatarContagem(0) === '00:00')
t('contagem arredonda pra cima (não zera antes)', formatarContagem(400) === '00:01')

// Presença (ping a cada 10s, online por 30s)
const agora = inicioMs
t('ping agora = online', presencaOnline(new Date(agora).toISOString(), agora))
t('ping de 29s = online', presencaOnline(new Date(agora - 29_000).toISOString(), agora))
t('ping de 31s = offline', !presencaOnline(new Date(agora - 31_000).toISOString(), agora))
t('sem ping = offline', !presencaOnline(null, agora))

// Narração
t('cobriu narra X cobriu Y', narrarLance({ nomeTime: 'Palmeiras', nomeAnterior: 'Flamengo', nomeJogador: 'Vini Jr', valor: 52_000_000 }) === '🔥 Palmeiras cobriu Flamengo em Vini Jr: R$ 52 mi!')
t('primeiro lance abre os lances', narrarLance({ nomeTime: 'Palmeiras', nomeAnterior: null, nomeJogador: 'Vini Jr', valor: 50_000_000 }).includes('abriu os lances'))
t('martelo com ficha e 90s', narrarMartelo({ nomeJogador: 'Vini Jr', posicao: 'PE', overall: 89, valorInicial: 50_000_000 }) === '🔨 No martelo: Vini Jr (PE • OVR 89) — lance inicial R$ 50 mi. 90 segundos!')
t('arremate com vencedor', narrarArremate({ nomeJogador: 'Vini Jr', nomeTimeVencedor: 'Palmeiras', valorFinal: 52_000_000 }).includes('é do Palmeiras'))
t('sem lance sai do martelo', narrarArremate({ nomeJogador: 'Vini Jr', nomeTimeVencedor: null }).includes('não recebeu lances'))

// Fila: ordem do evento manda, ativo/concluído fora
const fila = [
  { id: 'c', status: 'fila', ordem_evento: 3, criado_em: inicio },
  { id: 'a', status: 'concluido', ordem_evento: 1, criado_em: inicio },
  { id: 'b', status: 'fila', ordem_evento: 2, criado_em: inicio },
  { id: 'd', status: 'ativo', ordem_evento: 0, criado_em: inicio },
]
t('próximo é o menor ordem da fila', proximoDaFila(fila)?.id === 'b')
t('fila vazia = null', proximoDaFila([{ id: 'x', status: 'ativo', ordem_evento: 1 }]) === null)
t('sem ordem cai pro mais antigo', proximoDaFila([
  { id: 'novo', status: 'fila', ordem_evento: null, criado_em: '2027-01-03T22:00:00Z' },
  { id: 'velho', status: 'fila', ordem_evento: null, criado_em: '2027-01-03T21:00:00Z' },
])?.id === 'velho')

// Agendamento
t('agendar no futuro ok', validarAgendamento({ titulo: 'Noite de Leilão', inicioMs: agora + 3_600_000, agoraMs: agora }).ok)
t('agendar no passado bloqueia', !validarAgendamento({ titulo: 'X', inicioMs: agora - 1, agoraMs: agora }).ok)
t('editar mantendo hora passada ok', validarAgendamento({ titulo: 'X', inicioMs: agora - 1, agoraMs: agora, editando: true }).ok)
t('sem título bloqueia', !validarAgendamento({ titulo: '  ', inicioMs: agora + 1, agoraMs: agora }).ok)
t('sem data bloqueia', !validarAgendamento({ titulo: 'X', inicioMs: NaN, agoraMs: agora }).ok)

console.log(`\n${ok}/${total} testes passaram`)
process.exit(ok === total ? 0 : 1)
