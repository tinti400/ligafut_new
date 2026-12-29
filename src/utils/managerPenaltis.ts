// ProLiga Manager — disputa de pênaltis estilo Brasfoot (Bruno,
// 2026-12-29): empate em mata-mata decisivo de time com técnico
// humano abre a janela de pênaltis. O técnico escolhe quem bate e
// onde (esquerda/meio/direita, baixo/alto); quando o adversário
// bate, escolhe onde o goleiro pula. Cobranças alternadas, série
// de 5, decisão antecipada quando não dá mais pra alcançar e
// morte súbita depois. Máquina x máquina continua simulando sem
// janela (sorteio de vencedor em manager/page.tsx).
//
// Motor puro e imutável, rand injetável pra teste.

/** Zona do gol: coluna x altura (6 zonas, como no Brasfoot). */
export type ZonaPenalti =
  | 'esquerda_baixo' | 'meio_baixo' | 'direita_baixo'
  | 'esquerda_alto' | 'meio_alto' | 'direita_alto'

export const ZONAS_PENALTI: ZonaPenalti[] = [
  'esquerda_alto', 'meio_alto', 'direita_alto',
  'esquerda_baixo', 'meio_baixo', 'direita_baixo',
]

export const ROTULO_ZONA_PENALTI: Record<ZonaPenalti, string> = {
  esquerda_baixo: 'canto esquerdo baixo',
  meio_baixo: 'meio, rasteira',
  direita_baixo: 'canto direito baixo',
  esquerda_alto: 'ângulo esquerdo',
  meio_alto: 'meio, alta',
  direita_alto: 'ângulo direito',
}

const coluna = (z: ZonaPenalti) => z.startsWith('esquerda') ? 0 : z.startsWith('meio') ? 1 : 2
const altura = (z: ZonaPenalti) => z.endsWith('alto') ? 1 : 0

export type CobrancaPenalti = {
  /** 1, 2, 3… na ordem da disputa (alternada). */
  numero: number
  clube_id: string
  jogador_id: string
  nome: string
  posicao: string
  zona: ZonaPenalti
  /** Onde o goleiro adversário pulou. */
  zona_goleiro: ZonaPenalti
  goleiro_id: string
  goleiro_nome: string
  resultado: 'gol' | 'defesa' | 'fora' | 'trave'
  narracao: string
}

export type EstadoDisputaPenaltis = {
  mandante_id: string
  visitante_id: string
  cobrancas: CobrancaPenalti[]
  gols_mandante: number
  gols_visitante: number
  /** Quem bate a próxima (null quando encerrada). */
  vez_clube_id: string | null
  encerrada: boolean
  vencedor_id: string | null
  /** Série de 5 empatada: morte súbita. */
  morte_subita: boolean
}

export type EntradaCobrancaPenalti = {
  clube_id: string
  jogador_id: string
  nome: string
  posicao: string
  overall_cobrador: number
  zona: ZonaPenalti
  zona_goleiro: ZonaPenalti
  goleiro_id: string
  goleiro_nome: string
  overall_goleiro: number
}

export type ResultadoCobrancaPenalti = {
  estado: EstadoDisputaPenaltis
  cobranca: CobrancaPenalti | null
  /** Preenchido quando a cobrança é inválida (estado intacto). */
  motivo?: string
}

export function criarDisputaPenaltis(
  mandanteId: string, visitanteId: string
): EstadoDisputaPenaltis {
  return {
    mandante_id: mandanteId,
    visitante_id: visitanteId,
    cobrancas: [],
    gols_mandante: 0,
    gols_visitante: 0,
    vez_clube_id: mandanteId,
    encerrada: false,
    vencedor_id: null,
    morte_subita: false,
  }
}

const cobrancasDo = (e: EstadoDisputaPenaltis, clubeId: string) =>
  e.cobrancas.filter((c) => c.clube_id === clubeId).length

/**
 * Chance de errar o gol (fora/trave) conforme a zona: canto baixo é
 * seguro, ângulo é ousado, meio quase não erra. Cobrador melhor
 * erra menos.
 */
export function chanceErroPenalti(zona: ZonaPenalti, overallCobrador: number): number {
  const base = zona === 'meio_baixo' ? 0.015
    : zona === 'meio_alto' ? 0.05
    : altura(zona) === 0 ? 0.06
    : 0.12
  const ajuste = (75 - overallCobrador) * 0.003
  return Math.min(0.3, Math.max(0.005, base + ajuste))
}

/**
 * Chance de defesa quando a bola vai no gol: goleiro na mesma zona
 * pega muito (meio é o mais fácil de pegar, ângulo quase impossível),
 * zona vizinha pega um pouco, longe não pega. Goleiro melhor pega
 * mais; cobrador melhor bate mais forte/colocado.
 */
export function chanceDefesaPenalti(
  zona: ZonaPenalti, zonaGoleiro: ZonaPenalti,
  overallCobrador: number, overallGoleiro: number
): number {
  const distColuna = Math.abs(coluna(zona) - coluna(zonaGoleiro))
  const distAltura = Math.abs(altura(zona) - altura(zonaGoleiro))
  let base: number
  if (distColuna === 0 && distAltura === 0) {
    base = zona === 'meio_baixo' ? 0.78
      : zona === 'meio_alto' ? 0.62
      : altura(zona) === 0 ? 0.52
      : 0.3
  } else if (distColuna + distAltura === 1) {
    base = 0.1
  } else {
    base = 0.01
  }
  const ajuste = (overallGoleiro - overallCobrador) * 0.006
  return Math.min(0.92, Math.max(0, base + ajuste))
}

/** Zona sorteada pra máquina bater/pular: canto baixo é o favorito. */
export function sortearZonaPenalti(rand: () => number = Math.random): ZonaPenalti {
  const pesos: [ZonaPenalti, number][] = [
    ['esquerda_baixo', 0.27], ['direita_baixo', 0.27],
    ['esquerda_alto', 0.14], ['direita_alto', 0.14],
    ['meio_baixo', 0.1], ['meio_alto', 0.08],
  ]
  let sorteio = rand()
  for (const [zona, peso] of pesos) {
    sorteio -= peso
    if (sorteio <= 0) return zona
  }
  return 'direita_baixo'
}

function narracaoCobranca(
  entrada: EntradaCobrancaPenalti,
  resultado: CobrancaPenalti['resultado']
): string {
  const { nome, goleiro_nome: goleiro, zona } = entrada
  const onde = ROTULO_ZONA_PENALTI[zona]
  switch (resultado) {
    case 'gol':
      return zona === 'meio_alto' || zona === 'meio_baixo'
        ? `${nome} bate no ${onde} e desloca ${goleiro}! É GOL!`
        : `${nome} bate no ${onde}, sem chance pra ${goleiro}! É GOL!`
    case 'defesa':
      return `${nome} bate no ${onde} e ${goleiro} voa pra defender! DEFESAÇA!`
    case 'trave':
      return `${nome} bate no ${onde} e a bola explode na trave!`
    case 'fora':
      return `${nome} tenta o ${onde} e manda pra fora! Que desperdício!`
  }
}

/**
 * Executa uma cobrança e devolve o estado novo. Alterna a vez,
 * encerra antecipado quando o outro não alcança mais na série de 5
 * e vai pra morte súbita se a série empatar (decide só com número
 * igual de cobranças). Cobrança fora da vez ou com disputa
 * encerrada é recusada sem alterar o estado.
 */
export function executarCobrancaPenalti(
  estado: EstadoDisputaPenaltis,
  entrada: EntradaCobrancaPenalti,
  rand: () => number = Math.random
): ResultadoCobrancaPenalti {
  if (estado.encerrada) return { estado, cobranca: null, motivo: 'disputa encerrada' }
  if (entrada.clube_id !== estado.vez_clube_id) {
    return { estado, cobranca: null, motivo: 'não é a vez desse clube bater' }
  }
  let resultado: CobrancaPenalti['resultado']
  if (rand() < chanceErroPenalti(entrada.zona, entrada.overall_cobrador)) {
    // Erro no ângulo/canto costuma ser trave; no meio, pra fora.
    resultado = coluna(entrada.zona) !== 1 && rand() < 0.55 ? 'trave' : 'fora'
  } else if (rand() < chanceDefesaPenalti(
    entrada.zona, entrada.zona_goleiro,
    entrada.overall_cobrador, entrada.overall_goleiro)) {
    resultado = 'defesa'
  } else {
    resultado = 'gol'
  }
  const cobranca: CobrancaPenalti = {
    numero: estado.cobrancas.length + 1,
    clube_id: entrada.clube_id,
    jogador_id: entrada.jogador_id,
    nome: entrada.nome,
    posicao: entrada.posicao,
    zona: entrada.zona,
    zona_goleiro: entrada.zona_goleiro,
    goleiro_id: entrada.goleiro_id,
    goleiro_nome: entrada.goleiro_nome,
    resultado,
    narracao: narracaoCobranca(entrada, resultado),
  }
  const novo: EstadoDisputaPenaltis = {
    ...estado,
    cobrancas: [...estado.cobrancas, cobranca],
    gols_mandante: estado.gols_mandante +
      (resultado === 'gol' && entrada.clube_id === estado.mandante_id ? 1 : 0),
    gols_visitante: estado.gols_visitante +
      (resultado === 'gol' && entrada.clube_id === estado.visitante_id ? 1 : 0),
    vez_clube_id: null,
    encerrada: false,
    vencedor_id: null,
    morte_subita: estado.morte_subita,
  }
  const batidasM = cobrancasDo(novo, novo.mandante_id)
  const batidasV = cobrancasDo(novo, novo.visitante_id)
  const diferenca = novo.gols_mandante - novo.gols_visitante
  if (batidasM >= 5 && batidasV >= 5) {
    // Série completa: empatado é morte súbita; desigual decide.
    if (diferenca === 0) {
      novo.morte_subita = true
    } else if (batidasM === batidasV) {
      novo.encerrada = true
      novo.vencedor_id = diferenca > 0 ? novo.mandante_id : novo.visitante_id
    }
  } else {
    // Decisão antecipada: quem está atrás não alcança nem acertando
    // todas as que faltam na série de 5.
    const faltamM = 5 - batidasM
    const faltamV = 5 - batidasV
    if (diferenca > faltamV) {
      novo.encerrada = true
      novo.vencedor_id = novo.mandante_id
    } else if (-diferenca > faltamM) {
      novo.encerrada = true
      novo.vencedor_id = novo.visitante_id
    }
  }
  if (!novo.encerrada) {
    novo.vez_clube_id = entrada.clube_id === novo.mandante_id
      ? novo.visitante_id : novo.mandante_id
  }
  return { estado: novo, cobranca }
}

/**
 * Quem ainda pode bater por um clube: quem terminou em campo e
 * ainda não bateu. Se todos já bateram (morte súbita longa), a
 * fila recomeça — regra do futebol.
 */
export function cobradoresDisponiveis<T extends { id: string }>(
  estado: EstadoDisputaPenaltis,
  clubeId: string,
  emCampo: T[]
): T[] {
  const jaBateram = new Set(
    estado.cobrancas.filter((c) => c.clube_id === clubeId).map((c) => c.jogador_id))
  const disponiveis = emCampo.filter((j) => !jaBateram.has(j.id))
  return disponiveis.length ? disponiveis : emCampo
}
