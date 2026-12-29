// ProLiga Manager — escalação escolhida pelo técnico.
// Cada clube tem página própria; dentro dela o técnico escolhe formação,
// tática, os 11 titulares por posição e os reservas (banco). A simulação
// usa essa escalação: força = média do overall efetivo dos titulares
// (improvisar fora da posição custa overall). Clube sem dono: a máquina
// escala o melhor XI da formação dela. Funções puras e testáveis.

export type JogadorEscalavel = {
  id: string
  nome: string
  posicao: string
  setor: string
  overall: number
  titular?: boolean | null
  reserva?: boolean | null
  posicao_escalacao?: string | null
}

export type SlotEscalacao = {
  /** Posição do slot na formação (GOL, LD, ZAG, LE, VOL, MC, MEI, PE, PD, ATA). */
  posicao: string
  /** Rótulo pra tela, com numeração quando repete (ZAG 1, ZAG 2). */
  rotulo: string
  setor: 'GOL' | 'DEF' | 'MEI' | 'ATA'
}

const SETOR_DA_POSICAO: Record<string, SlotEscalacao['setor']> = {
  GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
  VOL: 'MEI', MC: 'MEI', MEI: 'MEI',
  PE: 'ATA', PD: 'ATA', ATA: 'ATA',
}

/** Slots de cada formação, na ordem goleiro → defesa → meio → ataque. */
export const SLOTS_FORMACAO: Record<string, string[]> = {
  '4-4-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'ATA', 'ATA'],
  '4-3-3': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'ATA', 'PD'],
  '3-5-2': ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'VOL', 'MC', 'MEI', 'LE', 'ATA', 'ATA'],
  '4-2-3-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'VOL', 'PE', 'MEI', 'PD', 'ATA'],
  '5-3-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'ATA', 'ATA'],
  '3-4-3': ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'VOL', 'MC', 'LE', 'PE', 'ATA', 'PD'],
  '4-1-4-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'PE', 'MC', 'MC', 'PD', 'ATA'],
  '4-5-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'PE', 'MC', 'MEI', 'PD', 'ATA'],
  '5-4-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'ZAG', 'LE', 'PE', 'VOL', 'MC', 'PD', 'ATA'],
  '3-4-2-1': ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'VOL', 'MC', 'LE', 'MEI', 'MEI', 'ATA'],
  '4-4-1-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'MEI', 'ATA'],
  '4-3-1-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'ATA', 'ATA'],
  '4-1-3-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'PE', 'MEI', 'PD', 'ATA', 'ATA'],
}

/** Todas as formações que o técnico pode escolher na Escalação. */
export const FORMACOES_MANAGER = Object.keys(SLOTS_FORMACAO)

/**
 * Coordenadas (%) de cada slot no campinho tático, goleiro embaixo e
 * ataque em cima. As linhas vêm dos números da formação (4-2-3-1 =
 * linhas de 4, 2, 3 e 1), então qualquer formação nova desenha certa.
 */
export function coordenadasCampinho(formacao: string): { x: number; y: number }[] {
  const linhas = (SLOTS_FORMACAO[formacao] ? formacao : '4-4-2')
    .split('-').map(Number).filter((n) => n > 0)
  const coords: { x: number; y: number }[] = [{ x: 50, y: 92 }]
  linhas.forEach((qtd, linha) => {
    const y = linhas.length === 1 ? 45
      : 76 - (linha * 64) / (linhas.length - 1)
    for (let i = 0; i < qtd; i++) {
      coords.push({ x: ((i + 1) * 100) / (qtd + 1), y })
    }
  })
  return coords.slice(0, 11)
}

export const MAX_RESERVAS = 12

export type JogadorCampinho = {
  id: string
  nome: string
  posicao: string
  posicao_escalacao?: string | null
  overall?: number
}

export type JogadorPosicionadoCampinho<T extends JogadorCampinho = JogadorCampinho> = {
  jogador: T
  slot: SlotEscalacao
  x: number
  y: number
}

/**
 * Encaixa quem está em campo nos slots reais da formação. A posição
 * salva na escalação manda; depois vem a posição natural, a compatível
 * com menor improvisação e, por último, qualquer slot livre. Assim o
 * campinho ao vivo mostra os dois times no desenho certo, sem depender
 * da ordem em que o elenco veio do banco.
 */
export function posicionarJogadoresCampinho<T extends JogadorCampinho>(
  jogadores: T[],
  formacao: string
): JogadorPosicionadoCampinho<T>[] {
  const slots = slotsDaFormacao(formacao)
  const coords = coordenadasCampinho(formacao)
  const livres = new Set(slots.map((_, i) => i))
  const resultado = new Map<string, JogadorPosicionadoCampinho<T>>()
  const colocar = (jogador: T, indice: number) => {
    livres.delete(indice)
    resultado.set(jogador.id, {
      jogador, slot: slots[indice], x: coords[indice].x, y: coords[indice].y,
    })
  }
  const tentar = (
    jogador: T,
    aceita: (slot: SlotEscalacao) => boolean
  ) => {
    if (resultado.has(jogador.id)) return
    const indice = [...livres].sort((a, b) => a - b)
      .find((i) => aceita(slots[i]))
    if (indice != null) colocar(jogador, indice)
  }
  for (const jogador of jogadores) {
    if (jogador.posicao_escalacao) {
      tentar(jogador, (slot) => slot.posicao === jogador.posicao_escalacao)
    }
  }
  for (const jogador of jogadores) {
    tentar(jogador, (slot) => slot.posicao === jogador.posicao)
  }
  for (const jogador of [...jogadores].sort(
    (a, b) => Number(b.overall || 0) - Number(a.overall || 0))) {
    if (resultado.has(jogador.id)) continue
    const indice = [...livres].sort((a, b) =>
      (penalidadePosicao(jogador.posicao, slots[a].posicao) ?? 99) -
      (penalidadePosicao(jogador.posicao, slots[b].posicao) ?? 99) || a - b)[0]
    if (indice != null &&
        penalidadePosicao(jogador.posicao, slots[indice].posicao) !== null) {
      colocar(jogador, indice)
    }
  }
  for (const jogador of jogadores) tentar(jogador, () => true)
  return jogadores
    .map((jogador) => resultado.get(jogador.id))
    .filter((item): item is JogadorPosicionadoCampinho<T> => !!item)
}

export function slotsDaFormacao(formacao: string): SlotEscalacao[] {
  const posicoes = SLOTS_FORMACAO[formacao] || SLOTS_FORMACAO['4-4-2']
  const contagem: Record<string, number> = {}
  for (const p of posicoes) contagem[p] = (contagem[p] || 0) + 1
  const vistos: Record<string, number> = {}
  return posicoes.map((posicao) => {
    vistos[posicao] = (vistos[posicao] || 0) + 1
    return {
      posicao,
      rotulo: contagem[posicao] > 1 ? `${posicao} ${vistos[posicao]}` : posicao,
      setor: SETOR_DA_POSICAO[posicao],
    }
  })
}

/**
 * Penalidade de overall por jogar fora da posição:
 * posição exata 0 · mesmo setor -1 · setor vizinho -3 · incompatível null.
 * Goleiro só joga no gol, e só goleiro joga no gol.
 */
export function penalidadePosicao(posicaoJogador: string, posicaoSlot: string): number | null {
  if (posicaoJogador === posicaoSlot) return 0
  const setorJogador = SETOR_DA_POSICAO[posicaoJogador]
  const setorSlot = SETOR_DA_POSICAO[posicaoSlot]
  if (!setorJogador || !setorSlot) return null
  if (setorJogador === 'GOL' || setorSlot === 'GOL') return null
  if (setorJogador === setorSlot) return 1
  const vizinhos: Record<string, string[]> = {
    DEF: ['MEI'], MEI: ['DEF', 'ATA'], ATA: ['MEI'],
  }
  return vizinhos[setorSlot]?.includes(setorJogador) ? 3 : null
}

export function compativel(posicaoJogador: string, posicaoSlot: string): boolean {
  return penalidadePosicao(posicaoJogador, posicaoSlot) !== null
}

/** Overall que vale na simulação, já com a penalidade de improvisação. */
export function overallEfetivo(jogador: JogadorEscalavel, posicaoSlot: string): number {
  const penalidade = penalidadePosicao(jogador.posicao, posicaoSlot)
  return penalidade === null ? 0 : Number(jogador.overall) - penalidade
}

export type EscalacaoEscolhida = {
  formacao: string
  /** jogador_id por slot, na ordem de slotsDaFormacao. */
  titulares: (string | null)[]
  reservas: string[]
}

export type ResultadoValidacao = { ok: boolean; erros: string[] }

/** Validação da escalação: 11 titulares, 1 goleiro, compatível, sem repetir. */
export function validarEscalacao(
  elenco: JogadorEscalavel[],
  escolha: EscalacaoEscolhida
): ResultadoValidacao {
  const erros: string[] = []
  const slots = slotsDaFormacao(escolha.formacao)
  const porId = new Map(elenco.map((j) => [j.id, j]))
  const usados = new Set<string>()

  if (escolha.titulares.length !== 11) erros.push('Escalação precisa dos 11 titulares.')
  escolha.titulares.forEach((jogadorId, i) => {
    const slot = slots[i]
    if (!slot) return
    if (!jogadorId) { erros.push(`Falta o ${slot.rotulo}.`); return }
    const jogador = porId.get(jogadorId)
    if (!jogador) { erros.push(`Jogador do slot ${slot.rotulo} não é do elenco.`); return }
    if (usados.has(jogadorId)) erros.push(`${jogador.nome} está escalado duas vezes.`)
    usados.add(jogadorId)
    if (!compativel(jogador.posicao, slot.posicao)) {
      erros.push(`${jogador.nome} (${jogador.posicao}) não pode jogar de ${slot.rotulo}.`)
    }
  })
  const goleiros = escolha.titulares
    .map((id) => (id ? porId.get(id) : null))
    .filter((j) => j?.posicao === 'GOL').length
  if (goleiros !== 1) erros.push('Tem que ter exatamente 1 goleiro entre os titulares.')

  if (escolha.reservas.length > MAX_RESERVAS) {
    erros.push(`Banco com no máximo ${MAX_RESERVAS} reservas.`)
  }
  for (const jogadorId of escolha.reservas) {
    const jogador = porId.get(jogadorId)
    if (!jogador) { erros.push('Reserva fora do elenco.'); continue }
    if (usados.has(jogadorId)) erros.push(`${jogador.nome} está de titular e de reserva.`)
    usados.add(jogadorId)
  }
  return { ok: erros.length === 0, erros }
}

/** Força da escalação = média do overall efetivo dos 11 titulares. */
export function forcaDaEscalacao(
  elenco: JogadorEscalavel[],
  escolha: EscalacaoEscolhida
): number {
  const slots = slotsDaFormacao(escolha.formacao)
  const porId = new Map(elenco.map((j) => [j.id, j]))
  const valores = escolha.titulares
    .map((id, i) => {
      const jogador = id ? porId.get(id) : null
      return jogador && slots[i] ? overallEfetivo(jogador, slots[i].posicao) : 0
    })
    .filter((v) => v > 0)
  if (!valores.length) return 65
  return Math.round(valores.reduce((s, v) => s + v, 0) / valores.length)
}

/**
 * Melhor XI da formação (máquina escala assim; humano usa como sugestão).
 * Guloso por escassez: goleiro primeiro, depois slots com menos candidatos
 * bons, sempre pelo overall efetivo.
 */
export function autoEscalar(
  elenco: JogadorEscalavel[],
  formacao: string
): EscalacaoEscolhida {
  const slots = slotsDaFormacao(formacao)
  const titulares: (string | null)[] = slots.map(() => null)
  const usados = new Set<string>()
  const ordemSlots = slots
    .map((slot, i) => ({
      i,
      candidatos: elenco.filter((j) => compativel(j.posicao, slot.posicao)).length,
    }))
    .sort((a, b) => a.candidatos - b.candidatos)
  // Escolha da máquina/sugestão prefere posição natural: improvisar só
  // vale se o jogador for bem melhor que o dono da posição.
  const notaEscolha = (j: JogadorEscalavel, posicaoSlot: string) => {
    const penalidade = penalidadePosicao(j.posicao, posicaoSlot) ?? 99
    return overallEfetivo(j, posicaoSlot) - (penalidade === 0 ? 0 : penalidade === 1 ? 3 : 6)
  }
  for (const { i } of ordemSlots) {
    const slot = slots[i]
    const melhor = elenco
      .filter((j) => !usados.has(j.id) && compativel(j.posicao, slot.posicao))
      .sort((a, b) =>
        notaEscolha(b, slot.posicao) - notaEscolha(a, slot.posicao) ||
        (penalidadePosicao(a.posicao, slot.posicao) ?? 99) -
          (penalidadePosicao(b.posicao, slot.posicao) ?? 99) ||
        Number(b.overall) - Number(a.overall))[0]
    if (melhor) { titulares[i] = melhor.id; usados.add(melhor.id) }
  }
  const reservas = elenco
    .filter((j) => !usados.has(j.id))
    .sort((a, b) => Number(b.overall) - Number(a.overall))
    .slice(0, MAX_RESERVAS)
    .map((j) => j.id)
  return { formacao, titulares, reservas }
}

/**
 * Escalação salva no banco (titular/reserva/posicao_escalacao) traduzida
 * pros slots da formação. Sem posição salva, encaixa o titular no melhor
 * slot livre compatível; se não fechar 11, completa com autoEscalar
 * preservando quem já estava de titular quando dá.
 */
export function escalacaoSalva(
  elenco: JogadorEscalavel[],
  formacao: string
): EscalacaoEscolhida {
  const slots = slotsDaFormacao(formacao)
  const titulares: (string | null)[] = slots.map(() => null)
  const usados = new Set<string>()
  const salvos = elenco.filter((j) => j.titular)
  // 1) Quem tem posição salva e ela existe na formação, entra nela.
  for (const jogador of salvos) {
    if (!jogador.posicao_escalacao) continue
    const i = slots.findIndex(
      (s, idx) => !titulares[idx] && s.posicao === jogador.posicao_escalacao &&
        compativel(jogador.posicao, s.posicao)
    )
    if (i >= 0) { titulares[i] = jogador.id; usados.add(jogador.id) }
  }
  // 2) Titular sem posição salva: melhor slot livre compatível.
  for (const jogador of [...salvos].sort((a, b) => Number(b.overall) - Number(a.overall))) {
    if (usados.has(jogador.id)) continue
    let melhorI = -1
    let melhorValor = -1
    slots.forEach((slot, i) => {
      if (titulares[i] || !compativel(jogador.posicao, slot.posicao)) return
      const valor = overallEfetivo(jogador, slot.posicao)
      if (valor > melhorValor) { melhorValor = valor; melhorI = i }
    })
    if (melhorI >= 0) { titulares[melhorI] = jogador.id; usados.add(jogador.id) }
  }
  // 3) Slot vazio (formação mudou, elenco mudou): completa com o melhor livre.
  slots.forEach((slot, i) => {
    if (titulares[i]) return
    const melhor = elenco
      .filter((j) => !usados.has(j.id) && compativel(j.posicao, slot.posicao))
      .sort((a, b) => overallEfetivo(b, slot.posicao) - overallEfetivo(a, slot.posicao))[0]
    if (melhor) { titulares[i] = melhor.id; usados.add(melhor.id) }
  })
  const reservasSalvas = elenco
    .filter((j) => j.reserva && !usados.has(j.id))
    .sort((a, b) => Number(b.overall) - Number(a.overall))
    .map((j) => j.id)
  const reservas = reservasSalvas.length
    ? reservasSalvas.slice(0, MAX_RESERVAS)
    : elenco.filter((j) => !usados.has(j.id))
        .sort((a, b) => Number(b.overall) - Number(a.overall))
        .slice(0, MAX_RESERVAS).map((j) => j.id)
  return { formacao, titulares, reservas }
}

/** Substituição planejada pelo técnico: sai titular, entra reserva. */
export type SubstituicaoPlanejada = {
  sai_id: string
  entra_id: string
  minuto: number
}

export const MAX_SUBSTITUICOES = 5
export const MINUTOS_SUBSTITUICAO = [30, 45, 55, 60, 65, 70, 75, 80, 85]

/**
 * Valida as substituições planejadas contra a escalação escolhida:
 * até 5, quem sai é titular, quem entra está no banco, ninguém entra
 * ou sai duas vezes e o minuto fica entre 1 e 90.
 */
export function validarSubstituicoes(
  elenco: JogadorEscalavel[],
  escolha: EscalacaoEscolhida,
  substituicoes: SubstituicaoPlanejada[]
): ResultadoValidacao {
  const erros: string[] = []
  const porId = new Map(elenco.map((j) => [j.id, j]))
  if (substituicoes.length > MAX_SUBSTITUICOES) {
    erros.push(`No máximo ${MAX_SUBSTITUICOES} substituições por jogo.`)
  }
  const sairam = new Set<string>()
  const entraram = new Set<string>()
  for (const sub of substituicoes) {
    const sai = porId.get(sub.sai_id)
    const entra = porId.get(sub.entra_id)
    if (!sai || !entra) { erros.push('Substituição com jogador fora do elenco.'); continue }
    if (!escolha.titulares.includes(sub.sai_id)) {
      erros.push(`${sai.nome} não está entre os titulares pra sair.`)
    }
    if (!escolha.reservas.includes(sub.entra_id)) {
      erros.push(`${entra.nome} precisa estar no banco pra entrar.`)
    }
    if (sairam.has(sub.sai_id)) erros.push(`${sai.nome} sai duas vezes.`)
    if (entraram.has(sub.entra_id)) erros.push(`${entra.nome} entra duas vezes.`)
    sairam.add(sub.sai_id); entraram.add(sub.entra_id)
    if (!Number.isFinite(sub.minuto) || sub.minuto < 1 || sub.minuto > 90) {
      erros.push(`Minuto da substituição de ${entra.nome} tem que ser entre 1 e 90.`)
    }
  }
  return { ok: erros.length === 0, erros }
}

/** Descarta substituições que a escalação atual não sustenta mais. */
export function filtrarSubstituicoesValidas(
  elenco: JogadorEscalavel[],
  escolha: EscalacaoEscolhida,
  substituicoes: SubstituicaoPlanejada[]
): SubstituicaoPlanejada[] {
  const validas: SubstituicaoPlanejada[] = []
  for (const sub of substituicoes) {
    if (validarSubstituicoes(elenco, escolha, [...validas, sub]).ok) validas.push(sub)
  }
  return validas
}

/**
 * Troca titular x reserva clicando (campinho da Escalação): o reserva
 * entra no slot, o titular vai pro banco no lugar dele. Incompatível
 * com o slot (ex.: atacante no gol) devolve null e nada muda.
 */
export function trocarTitularReserva(
  elenco: JogadorEscalavel[],
  escolha: EscalacaoEscolhida,
  slotIdx: number,
  reservaId: string
): EscalacaoEscolhida | null {
  const slots = slotsDaFormacao(escolha.formacao)
  const slot = slots[slotIdx]
  const reserva = elenco.find((j) => j.id === reservaId)
  if (!slot || !reserva || escolha.titulares.includes(reservaId)) return null
  if (!compativel(reserva.posicao, slot.posicao)) return null
  const titularAtual = escolha.titulares[slotIdx]
  const titulares = [...escolha.titulares]
  titulares[slotIdx] = reservaId
  let reservas = escolha.reservas.filter((id) => id !== reservaId)
  if (titularAtual && !reservas.includes(titularAtual)) {
    reservas = [titularAtual, ...reservas].slice(0, MAX_RESERVAS)
  }
  return { formacao: escolha.formacao, titulares, reservas }
}
