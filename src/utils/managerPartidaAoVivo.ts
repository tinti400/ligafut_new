// ProLiga Manager — motor puro minuto a minuto de UMA partida ao vivo.
// Diferente de simularPartida (managerRegras), que sorteia o jogo inteiro
// de uma vez, aqui o estado avança minuto a minuto: a cada minuto podem
// sair cartão, chance e gol, e o técnico pode substituir entre um minuto
// e outro. Tipos e cenários de gol vêm de managerRegras; os coeficientes
// de gols esperados são os mesmos de lá (esperadoGols não é exportado,
// então golsEsperadosAoVivo replica a fórmula — manter em sincronia).
//
// Estado IMUTÁVEL: criarPartidaAoVivo, avancarMinuto e substituicao nunca
// alteram o estado recebido; devolvem um estado novo (substituicao
// inválida devolve o próprio estado recebido, sem cópia).

import { forcaDoElenco, sortearCenarioGol, sortearLesao } from './managerRegras'
import type {
  ClubeManager, EventoPartidaManager, Formacao, GolManager,
  JogadorManager, Tatica,
} from './managerRegras'

export type {
  ClubeManager, EventoPartidaManager, Formacao, GolManager,
  JogadorManager, Tatica,
} from './managerRegras'

export const DURACAO_PADRAO_MINUTOS = 90
export const MAX_SUBSTITUICOES_AO_VIVO = 5
/** Chances (finalizações) esperadas por gol esperado: ~6 chutes pra 1 gol. */
export const CHANCES_POR_GOL_ESPERADO = 6

/** Jogador de entrada: elenco real + energia opcional (0-100, padrão 100). */
export type JogadorAoVivoEntrada = JogadorManager & {
  energia?: number | null
}

export type JogadorPartidaAoVivo = {
  id: string
  clube_id: string
  nome: string
  posicao: string
  /** Slot da formação em que foi escalado; substituto herda o slot. */
  posicao_escalacao?: string | null
  overall: number
  /** 0-100; cai a cada minuto jogado, banco não perde. */
  energia: number
  em_campo: boolean
  /** Substituído: saiu e não volta. */
  saiu: boolean
  expulso: boolean
  /** Machucado na partida: não finaliza mais; técnico substitui. */
  machucado: boolean
  amarelos: number
  minutos_jogados: number
  entrou_minuto: number | null
  saiu_minuto: number | null
}

export type LadoPartidaAoVivo = {
  /** Cópia do clube com formação/tática já resolvidas. */
  clube: ClubeManager
  jogadores: JogadorPartidaAoVivo[]
  substituicoes_usadas: number
}

/** Finalização de um minuto; `converteu` quando virou gol. */
export type ChancePartidaAoVivo = {
  clube_id: string
  jogador_id: string
  nome: string
  posicao: string
  minuto: number
  converteu: boolean
}

export type EstadoPartidaAoVivo = {
  /** Minutos já jogados (0 = antes do apito, duracao = encerrada). */
  minuto: number
  duracao_minutos: number
  encerrada: boolean
  mandante: LadoPartidaAoVivo
  visitante: LadoPartidaAoVivo
  gols_mandante: number
  gols_visitante: number
  /** Gols acumulados, em ordem de minuto. */
  gols: GolManager[]
  /** Cartões e substituições acumulados (substituição carrega o minuto
   *  em que passa a valer, ou seja, o minuto seguinte ao pedido). */
  eventos: EventoPartidaManager[]
  /** Finalizações acumuladas, em ordem de minuto. */
  chances: ChancePartidaAoVivo[]
  /** Posse e bola no campinho (Bruno, 2026-12-29): quem tem a bola,
   *  em que zona e onde ela está (x/y em % do campo, mandante ataca
   *  pra cima). Narração lance a lance do minuto. */
  posse: {
    clube_id: string
    zona: 'defesa' | 'meio' | 'ataque'
    x: number
    y: number
    narracao: string
  }
}

/** O que aconteceu no minuto que acabou de ser jogado. */
export type EventoMinutoAoVivo =
  | { tipo: 'gol'; minuto: number; clube_id: string; gol: GolManager }
  | { tipo: 'chance'; minuto: number; clube_id: string; chance: ChancePartidaAoVivo }
  | {
      tipo: 'cartao_amarelo' | 'cartao_vermelho' | 'lesao'
      minuto: number
      clube_id: string
      evento: EventoPartidaManager
    }
  | { tipo: 'posse'; minuto: number; clube_id: string; narracao: string }

export type ResultadoAvancoMinuto = {
  estado: EstadoPartidaAoVivo
  eventos: EventoMinutoAoVivo[]
}

export type ResultadoSubstituicaoAoVivo = {
  estado: EstadoPartidaAoVivo
  ok: boolean
  /** Preenchido quando ok = false (estado devolvido sem alteração). */
  motivo?: string
  /** Evento já registrado no estado, com o minuto em que a troca vale. */
  evento?: EventoPartidaManager
}

export type EntradaPartidaAoVivo = {
  mandante: ClubeManager
  visitante: ClubeManager
  elencoMandante: JogadorAoVivoEntrada[]
  elencoVisitante: JogadorAoVivoEntrada[]
  /** Sobrescrevem clube.formacao / clube.tatica quando informadas. */
  formacaoMandante?: Formacao | string | null
  taticaMandante?: Tatica | string | null
  formacaoVisitante?: Formacao | string | null
  taticaVisitante?: Tatica | string | null
  duracaoMinutos?: number
}

// --- Gols esperados: mesma calibração de managerRegras.esperadoGols ---
// Times iguais e equilibrados: 1,45 x 1,18 = 2,63 gols/jogo.
const ATAQUE: Record<string, number> = {
  defensiva: -0.16, equilibrada: 0, ofensiva: 0.13, pressao_total: 0.18,
}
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

/**
 * Gols esperados de `ataque` contra `defesa` no jogo inteiro.
 * Réplica exportada de managerRegras.esperadoGols (mesmos coeficientes).
 */
export function golsEsperadosAoVivo(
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
  const base = 1.18 + (mandante ? 0.27 : 0)
  return Math.min(3.6, Math.max(0.18, (base + diffForca + moral + tatica) * multiplicador))
}

/**
 * Probabilidade de gol num minuto, derivada dos gols esperados do jogo:
 * lambda / duração (média exata de lambda gols; no máximo 1 gol por time
 * por minuto). No motor, um sorteio único por lado decide o minuto:
 * abaixo desta probabilidade é gol, abaixo de CHANCES_POR_GOL_ESPERADO
 * vezes ela é chance sem gol — o gol nasce de uma chance convertida.
 */
export function probabilidadeGolPorMinuto(
  golsEsperados: number,
  duracaoMinutos = DURACAO_PADRAO_MINUTOS
): number {
  return Math.min(1, Math.max(0, golsEsperados / Math.max(1, duracaoMinutos)))
}

// Pesos de quem finaliza/marca e de quem recebe cartão: os mesmos de
// managerRegras (PESO_GOL / PESO_CARTAO / AMARELOS_ESPERADOS).
const PESO_FINALIZACAO: Record<string, number> = {
  ATA: 10, PE: 7, PD: 7, MEI: 5, MC: 3, VOL: 1.5,
  LD: 1, LE: 1, ZAG: 0.7, GOL: 0.02,
}
const PESO_CARTAO: Record<string, number> = {
  VOL: 10, ZAG: 8, LD: 7, LE: 7, MC: 6, MEI: 4, PE: 3, PD: 3, ATA: 3, GOL: 0.5,
}
const AMARELOS_ESPERADOS: Record<string, number> = {
  defensiva: 1.5, equilibrada: 1.7, ofensiva: 1.9, pressao_total: 2.3,
}
/** Vermelho direto esperado por time por jogo (managerRegras: ~3,5%). */
const VERMELHO_DIRETO_POR_JOGO = 0.035

// Energia: perda por minuto jogado, por setor e tática, na mesma escala
// de managerEnergia (0-100; titular de linha perde ~30 em 90' de jogo
// equilibrado, goleiro ~12; pressão total desgasta mais).
const PERDA_ENERGIA_BASE = 0.34
const PERDA_ENERGIA_SETOR: Record<string, number> = {
  GOL: 0.39, LD: 0.95, ZAG: 0.95, LE: 0.95,
  VOL: 1.05, MC: 1.05, MEI: 1.05, PE: 1, PD: 1, ATA: 1,
}
const PERDA_ENERGIA_TATICA: Record<string, number> = {
  defensiva: 0.92, equilibrada: 1, ofensiva: 1.06, pressao_total: 1.15,
}

function clonarEstado(estado: EstadoPartidaAoVivo): EstadoPartidaAoVivo {
  const clonarLado = (lado: LadoPartidaAoVivo): LadoPartidaAoVivo => ({
    clube: { ...lado.clube },
    jogadores: lado.jogadores.map((j) => ({ ...j })),
    substituicoes_usadas: lado.substituicoes_usadas,
  })
  return {
    ...estado,
    mandante: clonarLado(estado.mandante),
    visitante: clonarLado(estado.visitante),
    gols: [...estado.gols],
    eventos: [...estado.eventos],
    chances: [...estado.chances],
    posse: { ...estado.posse },
  }
}

function montarLado(
  clube: ClubeManager,
  elenco: JogadorAoVivoEntrada[],
  formacao?: string | null,
  tatica?: string | null
): LadoPartidaAoVivo {
  // XI inicial: titulares na ordem do elenco (máx. 11); se faltar titular,
  // completa com os melhores overalls restantes.
  const titulares = elenco.filter((j) => j.titular).slice(0, 11)
  const idsTitulares = new Set(titulares.map((j) => j.id))
  const completar = elenco
    .filter((j) => !idsTitulares.has(j.id))
    .sort((a, b) => Number(b.overall) - Number(a.overall))
    .slice(0, Math.max(0, 11 - titulares.length))
  const idsEmCampo = new Set([...titulares, ...completar].map((j) => j.id))
  const forca = Number(clube.forca) > 0 ? Number(clube.forca) : forcaDoElenco(elenco)
  return {
    clube: {
      ...clube,
      forca,
      formacao: formacao ?? clube.formacao ?? '4-4-2',
      tatica: tatica ?? clube.tatica ?? 'equilibrada',
    },
    jogadores: elenco.map((j) => ({
      id: j.id,
      clube_id: j.clube_id || clube.id,
      nome: j.nome,
      posicao: j.posicao,
      posicao_escalacao: j.posicao_escalacao || null,
      overall: Number(j.overall),
      energia: Math.min(100, Math.max(0, Number(j.energia ?? 100))),
      em_campo: idsEmCampo.has(j.id),
      saiu: false,
      expulso: false,
      machucado: false,
      amarelos: 0,
      minutos_jogados: 0,
      entrou_minuto: idsEmCampo.has(j.id) ? 0 : null,
      saiu_minuto: null,
    })),
    substituicoes_usadas: 0,
  }
}

/** Estado inicial, minuto 0, placar 0x0. Não altera as entradas. */
export function criarPartidaAoVivo(entrada: EntradaPartidaAoVivo): EstadoPartidaAoVivo {
  const duracao = Math.max(1, Math.floor(entrada.duracaoMinutos ?? DURACAO_PADRAO_MINUTOS))
  return {
    minuto: 0,
    duracao_minutos: duracao,
    encerrada: false,
    mandante: montarLado(
      entrada.mandante, entrada.elencoMandante,
      entrada.formacaoMandante, entrada.taticaMandante),
    visitante: montarLado(
      entrada.visitante, entrada.elencoVisitante,
      entrada.formacaoVisitante, entrada.taticaVisitante),
    gols_mandante: 0,
    gols_visitante: 0,
    gols: [],
    eventos: [],
    chances: [],
    posse: {
      clube_id: entrada.mandante.id, zona: 'meio', x: 50, y: 50,
      narracao: 'Apita o árbitro, bola rolando!',
    },
  }
}

function escolherPonderado<T>(
  itens: T[],
  peso: (item: T) => number,
  rand: () => number
): T | null {
  const pesos = itens.map(peso)
  const total = pesos.reduce((s, p) => s + p, 0)
  if (total <= 0) return null
  let sorteio = rand() * total
  for (let i = 0; i < itens.length; i++) {
    sorteio -= pesos[i]
    if (sorteio <= 0) return itens[i]
  }
  return itens[itens.length - 1]
}

const emCampo = (lado: LadoPartidaAoVivo) => lado.jogadores.filter((j) => j.em_campo)
const expulsosDoLado = (lado: LadoPartidaAoVivo) =>
  lado.jogadores.filter((j) => j.expulso).length

/**
 * Joga o próximo minuto e devolve o estado novo + o que aconteceu nele.
 * Ordem dentro do minuto: cartões primeiro (expulso não finaliza nem
 * marca no minuto da expulsão), depois chance/gol de cada lado.
 * Um a menos rende menos e o adversário rende mais (mesmos coeficientes
 * de simularPartida: -35% / +25% por expulso, piso de 35%).
 * Partida encerrada: devolve o próprio estado e nenhum evento.
 */
export function avancarMinuto(
  estado: EstadoPartidaAoVivo,
  rand: () => number = Math.random
): ResultadoAvancoMinuto {
  if (estado.encerrada || estado.minuto >= estado.duracao_minutos) {
    return { estado, eventos: [] }
  }
  const novo = clonarEstado(estado)
  const minuto = novo.minuto + 1
  novo.minuto = minuto
  novo.encerrada = minuto >= novo.duracao_minutos
  const eventos: EventoMinutoAoVivo[] = []
  const lados: { lado: LadoPartidaAoVivo; adversario: LadoPartidaAoVivo; mandante: boolean }[] = [
    { lado: novo.mandante, adversario: novo.visitante, mandante: true },
    { lado: novo.visitante, adversario: novo.mandante, mandante: false },
  ]

  // Cartões: amarelo por minuto conforme a tática; quem já tem amarelo
  // tem peso bem menor (segundo amarelo continua raro, como em
  // managerRegras) e o segundo vira vermelho. Vermelho direto raro.
  for (const { lado } of lados) {
    const amarelosEsperados =
      AMARELOS_ESPERADOS[lado.clube.tatica || 'equilibrada'] ?? 1.7
    const sorteios: ('amarelo' | 'vermelho_direto')[] = []
    if (rand() < amarelosEsperados / novo.duracao_minutos) sorteios.push('amarelo')
    if (rand() < VERMELHO_DIRETO_POR_JOGO / novo.duracao_minutos) {
      sorteios.push('vermelho_direto')
    }
    for (const sorteio of sorteios) {
      const jogador = escolherPonderado(emCampo(lado), (j) =>
        (PESO_CARTAO[j.posicao] ?? 4) * (j.amarelos > 0 ? 0.22 : 1), rand)
      if (!jogador) continue
      const registrar = (evento: EventoPartidaManager) => {
        novo.eventos.push(evento)
        eventos.push({
          tipo: evento.tipo as 'cartao_amarelo' | 'cartao_vermelho',
          minuto, clube_id: lado.clube.id, evento,
        })
      }
      if (sorteio === 'amarelo') {
        jogador.amarelos++
        registrar({
          tipo: 'cartao_amarelo', clube_id: lado.clube.id,
          jogador_id: jogador.id, nome: jogador.nome,
          posicao: jogador.posicao, minuto,
        })
        if (jogador.amarelos < 2) continue
        jogador.expulso = true
        jogador.em_campo = false
        jogador.saiu_minuto = minuto
        registrar({
          tipo: 'cartao_vermelho', clube_id: lado.clube.id,
          jogador_id: jogador.id, nome: jogador.nome,
          posicao: jogador.posicao, minuto, segundo_amarelo: true,
        })
      } else {
        jogador.expulso = true
        jogador.em_campo = false
        jogador.saiu_minuto = minuto
        registrar({
          tipo: 'cartao_vermelho', clube_id: lado.clube.id,
          jogador_id: jogador.id, nome: jogador.nome,
          posicao: jogador.posicao, minuto,
        })
      }
    }
  }

  // Lesões (Bruno, 2026-12-29): ~0,22 esperada por time por jogo,
  // gravidade aleatória. Machucado continua em campo até o técnico
  // substituir, mas não finaliza mais.
  for (const { lado } of lados) {
    if (rand() >= 0.22 / novo.duracao_minutos) continue
    const jogador = escolherPonderado(
      emCampo(lado).filter((j) => !j.machucado), () => 1, rand)
    if (!jogador) continue
    jogador.machucado = true
    const lesao = sortearLesao(jogador.nome, rand)
    const evento: EventoPartidaManager = {
      tipo: 'lesao', clube_id: lado.clube.id,
      jogador_id: jogador.id, nome: jogador.nome,
      posicao: jogador.posicao, minuto,
      lesao_tipo: lesao.tipo, lesao_rotulo: lesao.rotulo,
      dias_fora: lesao.dias_fora, narracao: lesao.narracao,
    }
    novo.eventos.push(evento)
    eventos.push({ tipo: 'lesao', minuto, clube_id: lado.clube.id, evento })
  }

  // Posse e bola no campinho: quem tem a bola neste minuto, a zona
  // avança/recua e a narração acompanha o lance. Chance/gol abaixo
  // sobrescrevem a posição da bola pra área do ataque.
  {
    const pesoM = Math.max(0.2, novo.mandante.clube.forca)
    const pesoV = Math.max(0.2, novo.visitante.clube.forca)
    const comBola = rand() < pesoM / (pesoM + pesoV) ? novo.mandante : novo.visitante
    const ehMandante = comBola.clube.id === novo.mandante.clube.id
    const zonas: ('defesa' | 'meio' | 'ataque')[] = ['defesa', 'meio', 'ataque']
    const zonaAnterior = novo.posse.clube_id === comBola.clube.id
      ? zonas.indexOf(novo.posse.zona) : 1
    const passo = rand() < 0.45 ? 1 : rand() < 0.35 ? -1 : 0
    const zonaIdx = Math.max(0, Math.min(2, zonaAnterior + passo))
    const zona = zonas[zonaIdx]
    // y: mandante ataca pra cima (y menor), visitante pra baixo.
    const yBase = zona === 'ataque' ? 22 : zona === 'meio' ? 50 : 78
    const y = ehMandante ? yBase + (rand() * 10 - 5) : 100 - yBase + (rand() * 10 - 5)
    const x = 15 + rand() * 70
    const nome = comBola.clube.nome
    const narracoes: Record<string, string[]> = {
      defesa: [
        `${nome} troca passes na defesa, sem pressa.`,
        `${nome} sai jogando de trás com calma.`,
      ],
      meio: [
        `${nome} trabalha a bola no meio-campo.`,
        `Bola com o ${nome} no círculo central, procurando espaço.`,
      ],
      ataque: [
        `${nome} aperta no ataque, bola rondando a área!`,
        `Lateral do ${nome} cruza na área… a defesa afasta!`,
        `${nome} chega pela ponta e levanta na área!`,
      ],
    }
    const opcoes = narracoes[zona]
    const narracao = opcoes[Math.floor(rand() * opcoes.length) % opcoes.length]
    novo.posse = { clube_id: comBola.clube.id, zona, x, y, narracao }
    eventos.push({ tipo: 'posse', minuto, clube_id: comBola.clube.id, narracao })
  }

  // Chance e gol num sorteio só: abaixo de pGol é gol, abaixo de
  // pChance (= CHANCES_POR_GOL_ESPERADO x pGol) é chance sem gol.
  // A média de gols do jogo inteiro continua sendo o lambda de
  // golsEsperadosAoVivo, sem depender de sorteios encadeados.
  for (const { lado, adversario, mandante } of lados) {
    const multiplicador = Math.max(0.35,
      1 - 0.35 * expulsosDoLado(lado) + 0.25 * expulsosDoLado(adversario))
    const lambda = golsEsperadosAoVivo(
      lado.clube, adversario.clube, mandante, multiplicador)
    const pGol = probabilidadeGolPorMinuto(lambda, novo.duracao_minutos)
    const pChance = Math.min(1, pGol * CHANCES_POR_GOL_ESPERADO)
    const sorteio = rand()
    if (sorteio >= pChance) continue
    const finalizador = escolherPonderado(
      emCampo(lado).filter((j) => !j.machucado), (j) =>
      (PESO_FINALIZACAO[j.posicao] ?? 2) *
      Math.max(0.2, (j.overall - 60) / 15) *
      (0.7 + 0.3 * (j.energia / 100)), rand)
    if (!finalizador) continue
    const converteu = sorteio < pGol
    const chance: ChancePartidaAoVivo = {
      clube_id: lado.clube.id, jogador_id: finalizador.id,
      nome: finalizador.nome, posicao: finalizador.posicao,
      minuto, converteu,
    }
    novo.chances.push(chance)
    eventos.push({ tipo: 'chance', minuto, clube_id: lado.clube.id, chance })
    // A bola vai pra área do ataque de quem finalizou.
    novo.posse = {
      clube_id: lado.clube.id, zona: 'ataque',
      x: 35 + rand() * 30, y: mandante ? 12 : 88,
      narracao: converteu
        ? (finalizador.nome + ' manda pra rede!')
        : (finalizador.nome + ' finaliza… e a bola não entra!'),
    }
    if (!converteu) continue
    const { cenario, narracao } = sortearCenarioGol(finalizador.nome, rand)
    const gol: GolManager = {
      jogador_id: finalizador.id, clube_id: lado.clube.id,
      nome: finalizador.nome, posicao: finalizador.posicao,
      minuto, cenario, narracao,
    }
    novo.gols.push(gol)
    if (mandante) novo.gols_mandante++
    else novo.gols_visitante++
    eventos.push({ tipo: 'gol', minuto, clube_id: lado.clube.id, gol })
  }

  // Energia e minutos: quem estava em campo neste minuto (inclusive quem
  // foi expulso nele) jogou o minuto; banco e quem já saiu não perdem.
  for (const { lado } of lados) {
    const fatorTatica = PERDA_ENERGIA_TATICA[lado.clube.tatica || 'equilibrada'] ?? 1
    for (const jogador of lado.jogadores) {
      const jogou = jogador.em_campo ||
        (jogador.expulso && jogador.saiu_minuto === minuto)
      if (!jogou) continue
      jogador.minutos_jogados++
      const perda = PERDA_ENERGIA_BASE *
        (PERDA_ENERGIA_SETOR[jogador.posicao] ?? 1) * fatorTatica
      jogador.energia = Math.round(Math.max(0, jogador.energia - perda) * 10) / 10
    }
  }

  return { estado: novo, eventos }
}

/**
 * Substituição pedida entre minutos: vale do minuto seguinte — quem sai
 * não joga mais nenhum minuto e quem entra só pode finalizar/marcar a
 * partir do próximo. Máx. 5 por time; quem saiu não volta; expulso não
 * volta nem pode ser substituído. Inválida: ok=false, motivo e o estado
 * recebido de volta, sem alteração.
 */
export function substituicao(
  estado: EstadoPartidaAoVivo,
  clubeId: string,
  saiId: string,
  entraId: string
): ResultadoSubstituicaoAoVivo {
  const invalida = (motivo: string): ResultadoSubstituicaoAoVivo =>
    ({ estado, ok: false, motivo })
  if (estado.encerrada || estado.minuto >= estado.duracao_minutos) {
    return invalida('partida encerrada')
  }
  const ladoAtual = estado.mandante.clube.id === clubeId
    ? estado.mandante
    : estado.visitante.clube.id === clubeId ? estado.visitante : null
  if (!ladoAtual) return invalida('clube não está na partida')
  if (ladoAtual.substituicoes_usadas >= MAX_SUBSTITUICOES_AO_VIVO) {
    return invalida(`limite de ${MAX_SUBSTITUICOES_AO_VIVO} substituições atingido`)
  }
  const saiAtual = ladoAtual.jogadores.find((j) => j.id === saiId)
  const entraAtual = ladoAtual.jogadores.find((j) => j.id === entraId)
  if (!saiAtual) return invalida('quem sai não é do elenco')
  if (!entraAtual) return invalida('quem entra não é do elenco')
  if (saiId === entraId) return invalida('quem sai e quem entra são o mesmo jogador')
  if (saiAtual.expulso) return invalida('expulso não pode ser substituído')
  if (!saiAtual.em_campo) return invalida('quem sai não está em campo')
  if (entraAtual.expulso) return invalida('expulso não volta')
  if (entraAtual.machucado) return invalida('machucado não entra')
  if (entraAtual.saiu) return invalida('quem já saiu não volta')
  if (entraAtual.em_campo) return invalida('quem entra já está em campo')

  const novo = clonarEstado(estado)
  const lado = novo.mandante.clube.id === clubeId ? novo.mandante : novo.visitante
  const sai = lado.jogadores.find((j) => j.id === saiId)!
  const entra = lado.jogadores.find((j) => j.id === entraId)!
  const minutoEfetivo = novo.minuto + 1
  sai.em_campo = false
  sai.saiu = true
  sai.saiu_minuto = minutoEfetivo
  entra.em_campo = true
  entra.posicao_escalacao = sai.posicao_escalacao || sai.posicao
  entra.entrou_minuto = minutoEfetivo
  lado.substituicoes_usadas++
  const evento: EventoPartidaManager = {
    tipo: 'substituicao', clube_id: clubeId,
    jogador_id: entra.id, nome: entra.nome, posicao: entra.posicao,
    minuto: minutoEfetivo,
    sai_id: sai.id, sai_nome: sai.nome,
    entra_id: entra.id, entra_nome: entra.nome,
  }
  novo.eventos.push(evento)
  return { estado: novo, ok: true, evento }
}

/** Jogadores em campo de um clube no estado (cópias de leitura do estado). */
export function jogadoresEmCampoAoVivo(
  estado: EstadoPartidaAoVivo,
  clubeId: string
): JogadorPartidaAoVivo[] {
  const lado = estado.mandante.clube.id === clubeId
    ? estado.mandante
    : estado.visitante.clube.id === clubeId ? estado.visitante : null
  return lado ? emCampo(lado) : []
}
