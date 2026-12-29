// ProLiga Manager — motor de simulação estilo Brasfoot.
// Gerenciamento puro: formação, tática, força do elenco e moral decidem
// a rodada. Sem console, sem partida jogada. Funções puras e testáveis.

export type Tatica = 'defensiva' | 'equilibrada' | 'ofensiva' | 'pressao_total'
export type Formacao = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2' | '3-4-3' | '4-1-4-1' | '4-5-1' | '5-4-1' | '3-4-2-1' | '4-4-1-1' | '4-3-1-2' | '4-1-3-2'

export type ClubeManager = {
  id: string
  nome: string
  divisao: string
  forca: number
  moral_torcida?: number | null
  moral_elenco?: number | null
  formacao?: string | null
  tatica?: string | null
  dono_usuario?: string | null
}

export type JogadorManager = {
  id: string
  clube_id: string
  nome: string
  posicao: string
  overall: number
  titular?: boolean | null
  reserva?: boolean | null
  posicao_escalacao?: string | null
}

export type GolManager = {
  jogador_id: string
  clube_id: string
  nome: string
  posicao: string
  minuto: number
  /** Cenário do gol (Bruno, 2026-12-29): pênalti, falta, escanteio… */
  cenario?: CenarioGol
  narracao?: string
}

export type CenarioGol =
  | 'jogada' | 'contra_ataque' | 'cabeca' | 'penalti' | 'falta' | 'escanteio'

export const ROTULO_CENARIO_GOL: Record<CenarioGol, string> = {
  jogada: 'jogada trabalhada',
  contra_ataque: 'contra-ataque',
  cabeca: 'de cabeça',
  penalti: 'de pênalti',
  falta: 'de falta',
  escanteio: 'de escanteio',
}

const CENARIOS_GOL: [CenarioGol, number][] = [
  ['jogada', 0.42], ['contra_ataque', 0.16], ['cabeca', 0.14],
  ['escanteio', 0.09], ['penalti', 0.11], ['falta', 0.08],
]

const NARRACAO_GOL: Record<CenarioGol, string[]> = {
  jogada: [
    'troca de passes até a área e {nome} manda pra rede!',
    '{nome} recebe na entrada da área e bate colocado, sem chance pro goleiro!',
    'jogada trabalhada, bola no pé de {nome} e é gol!',
  ],
  contra_ataque: [
    'contra-ataque fulminante e {nome} sai na cara do gol pra marcar!',
    'roubada de bola, arrancada e {nome} completa o contra-ataque!',
  ],
  cabeca: [
    'cruzamento na área e {nome} sobe mais que todo mundo, de cabeça!',
    '{nome} testa firme no canto e amplia!',
  ],
  penalti: [
    'pênalti! {nome} bate firme no canto e converte!',
    'na marca da cal, {nome} desloca o goleiro e marca de pênalti!',
  ],
  falta: [
    'falta na entrada da área e {nome} bate por cima da barreira, no ângulo!',
    '{nome} cobra a falta com categoria e manda no canto!',
  ],
  escanteio: [
    'escanteio cobrado na área e {nome} aparece pra empurrar pra rede!',
    'bola levantada do escanteio, bate-rebate e {nome} marca!',
  ],
}

/** Cenário + narração de um gol, sorteados com pesos realistas. */
export function sortearCenarioGol(
  nome: string,
  rand: () => number = Math.random
): { cenario: CenarioGol; narracao: string } {
  let sorteio = rand()
  let cenario: CenarioGol = 'jogada'
  for (const [c, peso] of CENARIOS_GOL) {
    sorteio -= peso
    if (sorteio <= 0) { cenario = c; break }
  }
  const opcoes = NARRACAO_GOL[cenario]
  const narracao = opcoes[Math.floor(rand() * opcoes.length) % opcoes.length]
    .replace('{nome}', nome)
  return { cenario, narracao }
}

export type TipoLesao = 'leve' | 'media' | 'grave' | 'gravissima'

export type LesaoSorteada = {
  tipo: TipoLesao
  rotulo: string
  dias_fora: number
  narracao: string
}

const LESOES: {
  tipo: TipoLesao; peso: number; rotulos: string[]
  dias: (rand: () => number) => number
}[] = [
  {
    tipo: 'leve', peso: 0.55,
    rotulos: ['pancada na coxa', 'torção leve no tornozelo', 'desconforto muscular'],
    dias: (r) => 5 + Math.floor(r() * 6), // 5–10 dias (~1 semana)
  },
  {
    tipo: 'media', peso: 0.3,
    rotulos: ['lesão muscular na posterior', 'entorse no joelho', 'lesão na panturrilha'],
    dias: (r) => 14 + Math.floor(r() * 15), // 14–28 dias (2–4 semanas)
  },
  {
    tipo: 'grave', peso: 0.1,
    rotulos: ['ruptura muscular grave', 'lesão no menisco', 'fratura no pé'],
    dias: (r) => 60 + Math.floor(r() * 31), // 60–90 dias (2–3 meses)
  },
  {
    tipo: 'gravissima', peso: 0.05,
    rotulos: ['rompimento do ligamento cruzado', 'ruptura do tendão de Aquiles'],
    dias: (r) => [180, 240, 300][Math.floor(r() * 3) % 3], // 6/8/10 meses
  },
]

/** Lesão sorteada com gravidade aleatória (leve é o comum, gravíssima é rara). */
export function sortearLesao(nome: string, rand: () => number = Math.random): LesaoSorteada {
  let sorteio = rand()
  let escolhida = LESOES[0]
  for (const lesao of LESOES) {
    sorteio -= lesao.peso
    if (sorteio <= 0) { escolhida = lesao; break }
  }
  const rotulo = escolhida.rotulos[Math.floor(rand() * escolhida.rotulos.length) % escolhida.rotulos.length]
  const dias_fora = escolhida.dias(rand)
  const tempo = dias_fora >= 150
    ? `${Math.round(dias_fora / 30)} meses — perdeu o ano`
    : dias_fora >= 45
      ? `${Math.round(dias_fora / 30)} meses fora`
      : dias_fora >= 12
        ? `${Math.round(dias_fora / 7)} semanas fora`
        : `${dias_fora} dias fora`
  return {
    tipo: escolhida.tipo, rotulo, dias_fora,
    narracao: `${nome} cai no gramado com ${rotulo} e não consegue continuar! Departamento médico estima ${tempo}.`,
  }
}

/** Evento de partida além do gol: cartão, substituição ou lesão. */
export type EventoPartidaManager = {
  tipo: 'cartao_amarelo' | 'cartao_vermelho' | 'substituicao' | 'lesao' | 'penalti_disputa'
  clube_id: string
  jogador_id: string
  nome: string
  posicao?: string
  minuto: number
  /** Vermelho por segundo amarelo. */
  segundo_amarelo?: boolean
  sai_id?: string
  sai_nome?: string
  entra_id?: string
  entra_nome?: string
  /** Lesão (Bruno, 2026-12-29): tipo, tempo fora e retorno pelo calendário. */
  lesao_tipo?: string
  lesao_rotulo?: string
  dias_fora?: number
  retorno_data?: string
  narracao?: string
  /** Cobrança da janela de pênaltis (Bruno, 2026-12-29). */
  penalti_resultado?: 'gol' | 'defesa' | 'fora' | 'trave'
  penalti_zona?: string
  penalti_zona_goleiro?: string
  penalti_numero?: number
}

/**
 * Força do clube = média do overall efetivo dos 11 titulares escolhidos
 * pelo técnico (improvisar fora da posição custa: mesmo setor -1,
 * setor vizinho -3 — mesma regra de managerEscalacao).
 */
export function forcaDoElenco(elenco: JogadorManager[]): number {
  const titulares = elenco.filter((j) => j.titular)
  const base = titulares.length >= 11
    ? titulares
    : [...elenco].sort((a, b) => b.overall - a.overall).slice(0, 11)
  if (!base.length) return 65
  const setor: Record<string, string> = {
    GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
    VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA',
  }
  const efetivo = (j: JogadorManager) => {
    const slot = j.posicao_escalacao
    if (!slot || slot === j.posicao) return Number(j.overall)
    return Number(j.overall) - (setor[slot] === setor[j.posicao] ? 1 : 3)
  }
  return Math.round(base.reduce((s, j) => s + efetivo(j), 0) / base.length)
}

const PESO_GOL: Record<string, number> = {
  ATA: 10, PE: 7, PD: 7, MEI: 5, MC: 3, VOL: 1.5,
  LD: 1, LE: 1, ZAG: 0.7, GOL: 0.02,
}

/**
 * Artilheiros saem do elenco real: atacante e titular têm muito mais
 * chance; goleiro só numa raridade. rand injetável pra teste.
 */
export type SubstituicaoSimulacao = { sai_id: string; entra_id: string; minuto: number }

/**
 * Artilheiros saem do elenco real: atacante e titular têm muito mais
 * chance; goleiro só numa raridade. Com substituições planejadas, o
 * minuto do gol é sorteado primeiro e só quem está em campo naquele
 * minuto pode marcar: quem saiu não marca depois, quem entrou só
 * marca depois de entrar (e com peso de titular). rand injetável.
 */
export type ExpulsoSimulacao = { jogador_id: string; minuto: number }

export function sortearArtilheiros(
  elenco: JogadorManager[],
  gols: number,
  rand: () => number = Math.random,
  substituicoes: SubstituicaoSimulacao[] = [],
  expulsos: ExpulsoSimulacao[] = []
): GolManager[] {
  if (!elenco.length || gols <= 0) return []
  const marcados: GolManager[] = []
  for (let i = 0; i < gols; i++) {
    const minuto = 1 + Math.floor(rand() * 90)
    const pesos = elenco.map((j) => {
      let fator = j.titular ? 1 : j.reserva ? 0.25 : 0.05
      for (const sub of substituicoes) {
        if (sub.sai_id === j.id && minuto >= sub.minuto) fator = 0
        if (sub.entra_id === j.id) fator = minuto >= sub.minuto ? 1 : 0
      }
      // Expulso não marca depois da expulsão.
      for (const exp of expulsos) {
        if (exp.jogador_id === j.id && minuto >= exp.minuto) fator = 0
      }
      return (PESO_GOL[j.posicao] ?? 2) *
        Math.max(0.2, (Number(j.overall) - 60) / 15) * fator
    })
    const total = pesos.reduce((s, p) => s + p, 0)
    if (total <= 0) continue
    let sorteio = rand() * total
    let escolhido = elenco[elenco.length - 1]
    for (let k = 0; k < elenco.length; k++) {
      sorteio -= pesos[k]
      if (sorteio <= 0) { escolhido = elenco[k]; break }
    }
    const { cenario, narracao } = sortearCenarioGol(escolhido.nome, rand)
    marcados.push({
      jogador_id: escolhido.id,
      clube_id: escolhido.clube_id,
      nome: escolhido.nome,
      posicao: escolhido.posicao,
      minuto,
      cenario,
      narracao,
    })
  }
  return marcados.sort((a, b) => a.minuto - b.minuto)
}

export type JogoManager = {
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  status?: string
}

// Calibração de gols (Bruno, 2026-12-29: "tem saído muitos gols").
// Medido na Liga Tinti: 4.119 jogos, média 3,18 — mas polarizada:
// força média 78+ (pressão total dos dois lados) = 5,43 gols/jogo e
// Paulistão A1 = 4,69, contra 1,03 entre clubes fracos (defensiva dos
// dois lados). A causa: bônus de ataque + exposição somavam nos dois
// times ao mesmo tempo. Agora tática/formação mexem pouco no total e
// mais na repartição: ofensiva marca mais e cede espaço atrás,
// defensiva fecha os dois lados. Simulação com os pares reais de
// força da Liga Tinti: média 3,18 -> 2,63, faixa forte 5,36 -> 3,12,
// faixa fraca 1,04 -> 2,14 (futebol real: ~2,5-2,8 no geral).
const ATAQUE: Record<string, number> = {
  defensiva: -0.16, equilibrada: 0, ofensiva: 0.13, pressao_total: 0.18,
}
/** Quanto a tática do defensor abre espaço pro ataque adversário. */
const EXPOSICAO: Record<string, number> = {
  defensiva: -0.1, equilibrada: 0, ofensiva: 0.07, pressao_total: 0.1,
}
const FORMACAO_ATAQUE: Record<string, number> = {
  '4-4-2': 0, '4-3-3': 0.06, '3-5-2': 0.03, '4-2-3-1': 0.04, '5-3-2': -0.06,
  '3-4-3': 0.07, '4-1-4-1': -0.02, '4-5-1': -0.04, '5-4-1': -0.08,
  '3-4-2-1': 0.04, '4-4-1-1': 0.01, '4-3-1-2': 0.05, '4-1-3-2': 0.05,
}
const FORMACAO_EXPOSICAO: Record<string, number> = {
  '4-4-2': 0, '4-3-3': 0.03, '3-5-2': 0.02, '4-2-3-1': 0.02, '5-3-2': -0.04,
  '3-4-3': 0.05, '4-1-4-1': -0.02, '4-5-1': -0.03, '5-4-1': -0.05,
  '3-4-2-1': 0.03, '4-4-1-1': 0.01, '4-3-1-2': 0.03, '4-1-3-2': 0.03,
}

function poisson(lambda: number, rand: () => number): number {
  // Knuth, lambda pequeno (gols).
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rand()
  } while (p > L && k < 10)
  return k - 1
}

function esperadoGols(
  ataque: ClubeManager,
  defesa: ClubeManager,
  mandante: boolean,
  multiplicador = 1
): number {
  const diffForca = (Number(ataque.forca) - Number(defesa.forca)) * 0.04
  const moral =
    ((Number(ataque.moral_elenco ?? 50) - 50) + (Number(ataque.moral_torcida ?? 50) - 50) / 2) * 0.003
  const tatica =
    (ATAQUE[ataque.tatica || 'equilibrada'] ?? 0) +
    (EXPOSICAO[defesa.tatica || 'equilibrada'] ?? 0) +
    (FORMACAO_ATAQUE[ataque.formacao || '4-4-2'] ?? 0) +
    (FORMACAO_EXPOSICAO[defesa.formacao || '4-4-2'] ?? 0)
  // Times iguais e equilibrados: 1,45 x 1,18 = 2,63 gols esperados.
  const base = 1.18 + (mandante ? 0.27 : 0)
  return Math.min(3.6, Math.max(0.18, (base + diffForca + moral + tatica) * multiplicador))
}

/** Simula um jogo. rand injetável pra teste determinístico. */
export function simularJogo(
  mandante: ClubeManager,
  visitante: ClubeManager,
  rand: () => number = Math.random
): { gols_mandante: number; gols_visitante: number } {
  return {
    gols_mandante: poisson(esperadoGols(mandante, visitante, true), rand),
    gols_visitante: poisson(esperadoGols(visitante, mandante, false), rand),
  }
}

const PESO_CARTAO: Record<string, number> = {
  VOL: 10, ZAG: 8, LD: 7, LE: 7, MC: 6, MEI: 4, PE: 3, PD: 3, ATA: 3, GOL: 0.5,
}
const AMARELOS_ESPERADOS: Record<string, number> = {
  defensiva: 1.5, equilibrada: 1.7, ofensiva: 1.9, pressao_total: 2.3,
}

/**
 * Cartões de um time (Bruno, 2026-12-29): amarelos por Poisson conforme
 * a tática (pressão total bate mais), segundo amarelo vira vermelho e
 * há vermelho direto raro (~3,5% por time). Só quem está em campo no
 * minuto recebe: titular, quem já entrou, nunca quem saiu ou foi expulso.
 */
export function sortearCartoes(
  elenco: JogadorManager[],
  rand: () => number = Math.random,
  substituicoes: SubstituicaoSimulacao[] = [],
  tatica?: string | null
): EventoPartidaManager[] {
  if (!elenco.length) return []
  const eventos: EventoPartidaManager[] = []
  const amarelos = new Map<string, number>()
  const expulsos = new Set<string>()
  const emCampo = (j: JogadorManager, minuto: number) => {
    if (expulsos.has(j.id)) return false
    let dentro = !!j.titular
    for (const sub of substituicoes) {
      if (sub.sai_id === j.id && minuto >= sub.minuto) dentro = false
      if (sub.entra_id === j.id) dentro = minuto >= sub.minuto
    }
    return dentro
  }
  const escolher = (minuto: number): JogadorManager | null => {
    // Quem já tem amarelo joga mais cauteloso e o árbitro evita o
    // segundo: peso bem menor, vermelho continua raro como na vida real.
    const pesos = elenco.map((j) =>
      emCampo(j, minuto)
        ? (PESO_CARTAO[j.posicao] ?? 4) * (amarelos.has(j.id) ? 0.22 : 1)
        : 0)
    const total = pesos.reduce((s, p) => s + p, 0)
    if (total <= 0) return null
    let sorteio = rand() * total
    for (let k = 0; k < elenco.length; k++) {
      sorteio -= pesos[k]
      if (sorteio <= 0) return elenco[k]
    }
    return elenco[elenco.length - 1]
  }
  const qtdAmarelos = Math.min(6, poisson(AMARELOS_ESPERADOS[tatica || 'equilibrada'] ?? 1.9, rand))
  const minutos = Array.from({ length: qtdAmarelos }, () => 1 + Math.floor(rand() * 90))
    .sort((a, b) => a - b)
  for (const minuto of minutos) {
    const jogador = escolher(minuto)
    if (!jogador) continue
    eventos.push({
      tipo: 'cartao_amarelo', clube_id: jogador.clube_id,
      jogador_id: jogador.id, nome: jogador.nome,
      posicao: jogador.posicao, minuto,
    })
    const total = (amarelos.get(jogador.id) || 0) + 1
    amarelos.set(jogador.id, total)
    if (total >= 2) {
      expulsos.add(jogador.id)
      eventos.push({
        tipo: 'cartao_vermelho', clube_id: jogador.clube_id,
        jogador_id: jogador.id, nome: jogador.nome,
        posicao: jogador.posicao, minuto, segundo_amarelo: true,
      })
    }
  }
  // Vermelho direto: falta dura, ~3,5% por time por jogo.
  if (rand() < 0.035) {
    const minuto = 1 + Math.floor(rand() * 90)
    const jogador = escolher(minuto)
    if (jogador) {
      expulsos.add(jogador.id)
      eventos.push({
        tipo: 'cartao_vermelho', clube_id: jogador.clube_id,
        jogador_id: jogador.id, nome: jogador.nome,
        posicao: jogador.posicao, minuto,
      })
    }
  }
  return eventos.sort((a, b) => a.minuto - b.minuto)
}


/**
 * Lesões de um time (Bruno, 2026-12-29): ~0,22 esperada por time por
 * jogo, gravidade aleatória (leve comum, gravíssima rara). Só quem
 * está em campo no minuto se machuca; lesionado não marca depois.
 */
export function sortearLesoes(
  elenco: JogadorManager[],
  rand: () => number = Math.random,
  substituicoes: SubstituicaoSimulacao[] = [],
  expulsos: ExpulsoSimulacao[] = []
): EventoPartidaManager[] {
  if (!elenco.length) return []
  const eventos: EventoPartidaManager[] = []
  const machucados = new Set<string>()
  const qtd = Math.min(3, poisson(0.22, rand))
  const minutos = Array.from({ length: qtd }, () => 1 + Math.floor(rand() * 90))
    .sort((a, b) => a - b)
  for (const minuto of minutos) {
    const candidatos = elenco.filter((j) => {
      if (machucados.has(j.id)) return false
      if (expulsos.some((e) => e.jogador_id === j.id && minuto >= e.minuto)) return false
      let dentro = !!j.titular
      for (const sub of substituicoes) {
        if (sub.sai_id === j.id && minuto >= sub.minuto) dentro = false
        if (sub.entra_id === j.id) dentro = minuto >= sub.minuto
      }
      return dentro
    })
    if (!candidatos.length) continue
    const jogador = candidatos[Math.floor(rand() * candidatos.length) % candidatos.length]
    machucados.add(jogador.id)
    const lesao = sortearLesao(jogador.nome, rand)
    eventos.push({
      tipo: 'lesao', clube_id: jogador.clube_id,
      jogador_id: jogador.id, nome: jogador.nome,
      posicao: jogador.posicao, minuto,
      lesao_tipo: lesao.tipo, lesao_rotulo: lesao.rotulo,
      dias_fora: lesao.dias_fora, narracao: lesao.narracao,
    })
  }
  return eventos
}

/**
 * Partida completa: cartões primeiro (expulsão muda o jogo), placar com
 * um a menos rendendo menos pelo tempo restante, artilheiros com
 * cenário e eventos (cartões + substituições válidas) pra exibição.
 * Expulso fica suspenso na próxima partida da mesma competição —
 * quem aplica a suspensão é quem registra (page.tsx).
 */
export function simularPartida(
  mandante: ClubeManager,
  visitante: ClubeManager,
  elencoM: JogadorManager[],
  elencoV: JogadorManager[],
  subsM: SubstituicaoSimulacao[] = [],
  subsV: SubstituicaoSimulacao[] = [],
  rand: () => number = Math.random
): {
  gols_mandante: number
  gols_visitante: number
  artilheiros: GolManager[]
  eventos: EventoPartidaManager[]
} {
  const cartoesM = sortearCartoes(elencoM, rand, subsM, mandante.tatica)
  const cartoesV = sortearCartoes(elencoV, rand, subsV, visitante.tatica)
  const expulsosDe = (cartoes: EventoPartidaManager[]): ExpulsoSimulacao[] =>
    cartoes.filter((c) => c.tipo === 'cartao_vermelho')
      .map((c) => ({ jogador_id: c.jogador_id, minuto: c.minuto }))
  const expM = expulsosDe(cartoesM)
  const expV = expulsosDe(cartoesV)
  const lesoesM = sortearLesoes(elencoM, rand, subsM, expM)
  const lesoesV = sortearLesoes(elencoV, rand, subsV, expV)
  const foraM = [...expM, ...lesoesM.map((e) => ({ jogador_id: e.jogador_id, minuto: e.minuto }))]
  const foraV = [...expV, ...lesoesV.map((e) => ({ jogador_id: e.jogador_id, minuto: e.minuto }))]
  // Um a menos: rende menos e o adversário rende mais, proporcional
  // ao tempo que falta depois da expulsão.
  const pesoExpulsao = (expulsos: ExpulsoSimulacao[]) =>
    expulsos.reduce((s, e) => s + (90 - e.minuto) / 90, 0)
  const multM = Math.max(0.35, 1 - 0.35 * pesoExpulsao(expM) + 0.25 * pesoExpulsao(expV))
  const multV = Math.max(0.35, 1 - 0.35 * pesoExpulsao(expV) + 0.25 * pesoExpulsao(expM))
  const gols_mandante = poisson(esperadoGols(mandante, visitante, true, multM), rand)
  const gols_visitante = poisson(esperadoGols(visitante, mandante, false, multV), rand)
  const artilheiros = [
    ...sortearArtilheiros(elencoM, gols_mandante, rand, subsM, foraM),
    ...sortearArtilheiros(elencoV, gols_visitante, rand, subsV, foraV),
  ].sort((a, b) => a.minuto - b.minuto)
  const eventosSub = (
    elenco: JogadorManager[],
    subs: SubstituicaoSimulacao[],
    expulsos: ExpulsoSimulacao[]
  ): EventoPartidaManager[] => subs.flatMap((sub) => {
    const sai = elenco.find((j) => j.id === sub.sai_id)
    const entra = elenco.find((j) => j.id === sub.entra_id)
    if (!sai || !entra) return []
    // Quem foi expulso antes não é substituído depois.
    if (expulsos.some((e) => e.jogador_id === sai.id && e.minuto < sub.minuto)) return []
    return [{
      tipo: 'substituicao' as const, clube_id: entra.clube_id,
      jogador_id: entra.id, nome: entra.nome, posicao: entra.posicao,
      minuto: sub.minuto,
      sai_id: sai.id, sai_nome: sai.nome,
      entra_id: entra.id, entra_nome: entra.nome,
    }]
  })
  const eventos = [
    ...cartoesM, ...cartoesV, ...lesoesM, ...lesoesV,
    ...eventosSub(elencoM, subsM, expM),
    ...eventosSub(elencoV, subsV, expV),
  ].sort((a, b) => a.minuto - b.minuto)
  return { gols_mandante, gols_visitante, artilheiros, eventos }
}

/**
 * Rodada pelo método do círculo: com N clubes pares, N-1 rodadas de
 * turno; rodada acima disso é returno com mando invertido.
 */
export function gerarRodada<T extends { id: string }>(
  clubes: T[],
  rodada: number
): { mandante: T; visitante: T }[] {
  const lista = [...clubes]
  if (lista.length < 2) return []
  if (lista.length % 2 === 1) lista.push(null as unknown as T)
  const n = lista.length
  const turno = (rodada - 1) % (n - 1)
  const returno = Math.floor((rodada - 1) / (n - 1)) % 2 === 1
  const fixo = lista[0]
  const resto = lista.slice(1)
  const girado = [...resto.slice(turno), ...resto.slice(0, turno)]
  const ordem = [fixo, ...girado]
  const jogos: { mandante: T; visitante: T }[] = []
  for (let i = 0; i < n / 2; i++) {
    const a = ordem[i]
    const b = ordem[n - 1 - i]
    if (!a || !b) continue
    // Alterna mando por rodada pra não repetir sempre o mesmo mandante.
    const inverter = returno !== (rodada % 2 === 0 && i === 0)
    jogos.push(inverter ? { mandante: b, visitante: a } : { mandante: a, visitante: b })
  }
  return jogos
}

export type LinhaTabela = {
  clube_id: string
  nome: string
  pontos: number
  jogos: number
  vitorias: number
  empates: number
  derrotas: number
  gols_pro: number
  gols_contra: number
  saldo: number
}

export function tabelaManager(clubes: ClubeManager[], jogos: JogoManager[]): LinhaTabela[] {
  const mapa = new Map<string, LinhaTabela>()
  for (const c of clubes) {
    mapa.set(c.id, {
      clube_id: c.id, nome: c.nome, pontos: 0, jogos: 0, vitorias: 0,
      empates: 0, derrotas: 0, gols_pro: 0, gols_contra: 0, saldo: 0,
    })
  }
  for (const j of jogos) {
    if (j.gols_mandante == null || j.gols_visitante == null) continue
    const m = mapa.get(j.mandante_id)
    const v = mapa.get(j.visitante_id)
    if (!m || !v) continue
    m.jogos++; v.jogos++
    m.gols_pro += j.gols_mandante; m.gols_contra += j.gols_visitante
    v.gols_pro += j.gols_visitante; v.gols_contra += j.gols_mandante
    if (j.gols_mandante > j.gols_visitante) { m.pontos += 3; m.vitorias++; v.derrotas++ }
    else if (j.gols_mandante < j.gols_visitante) { v.pontos += 3; v.vitorias++; m.derrotas++ }
    else { m.pontos++; v.pontos++; m.empates++; v.empates++ }
  }
  const linhas = [...mapa.values()]
  for (const l of linhas) l.saldo = l.gols_pro - l.gols_contra
  // Desempate oficial do Brasileirão: pontos, vitórias, saldo, gols
  // marcados e confronto direto (só entre dois empatados; cartões não
  // são simulados, então o último critério vira ordem alfabética estável).
  const confrontoDireto = (a: LinhaTabela, b: LinhaTabela) => {
    let pa = 0; let pb = 0; let sa = 0
    for (const j of jogos) {
      if (j.gols_mandante == null || j.gols_visitante == null) continue
      const ids = [j.mandante_id, j.visitante_id]
      if (!ids.includes(a.clube_id) || !ids.includes(b.clube_id)) continue
      const ga = j.mandante_id === a.clube_id ? j.gols_mandante : j.gols_visitante
      const gb = j.mandante_id === b.clube_id ? j.gols_mandante : j.gols_visitante
      if (ga > gb) pa += 3; else if (gb > ga) pb += 3; else { pa++; pb++ }
      sa += ga - gb
    }
    return pb - pa || -sa
  }
  return linhas.sort(
    (a, b) =>
      b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
      b.gols_pro - a.gols_pro || confrontoDireto(a, b) || a.nome.localeCompare(b.nome)
  )
}

export const DIVISOES = ['A', 'B', 'C', 'D', 'SEM'] as const
export const NOME_DIVISAO: Record<string, string> = {
  A: 'Brasileirão Série A', B: 'Brasileirão Série B', C: 'Brasileirão Série C',
  D: 'Brasileirão Série D', SEM: 'Sem divisão', EXT: 'Liga nacional (América do Sul)',
}

/**
 * Acesso/rebaixamento: 4 sobem e 4 caem entre divisões vizinhas
 * (SEM sobe pra D). Retorna mapa clube_id -> nova divisão.
 */
export function acessoRebaixamento(
  tabelasPorDivisao: Record<string, LinhaTabela[]>,
  vagas = 4
): Record<string, string> {
  const nova: Record<string, string> = {}
  for (let i = 0; i < DIVISOES.length; i++) {
    const div = DIVISOES[i]
    const tabela = tabelasPorDivisao[div] || []
    for (const l of tabela) nova[l.clube_id] = div
    if (i > 0) {
      for (const l of tabela.slice(0, vagas)) nova[l.clube_id] = DIVISOES[i - 1]
    }
    if (i < DIVISOES.length - 1 && tabela.length > vagas) {
      for (const l of tabela.slice(-vagas)) nova[l.clube_id] = DIVISOES[i + 1]
    }
  }
  return nova
}

/** Moral pós-jogo: vitória sobe, derrota derruba, limitado 0-100. */
export function moralPosJogo(moral: number, resultado: 'vitoria' | 'empate' | 'derrota'): number {
  const delta = resultado === 'vitoria' ? 4 : resultado === 'empate' ? 1 : -4
  return Math.min(100, Math.max(0, moral + delta))
}

/** Premiação simples por jogo (R$ mi), coerente com a economia do site. */
export function premiacaoJogo(divisao: string, resultado: 'vitoria' | 'empate' | 'derrota'): number {
  const base: Record<string, number> = { A: 9, B: 5, C: 3, D: 1.5, SEM: 0.8, EXT: 4 }
  const b = base[divisao] ?? 1
  return resultado === 'vitoria' ? b : resultado === 'empate' ? b * 0.55 : b * 0.25
}
