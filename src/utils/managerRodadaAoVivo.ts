// ProLiga Manager — exibição minuto a minuto da rodada simultânea.
// O resultado já foi simulado e gravado pelo motor; isto aqui é só
// apresentação: placar parcial, eventos de gol e tabela ao vivo a
// partir dos artilheiros com minuto. Nada muda placar nem banco.
// Funções puras e testáveis.

export type GolAoVivo = {
  jogador_id?: string
  clube_id: string
  nome: string
  posicao?: string
  minuto: number
  cenario?: string
  narracao?: string
}

/** Cartão/substituição gravado em manager_jogos.eventos_partida. */
export type EventoPartidaAoVivo = {
  tipo: 'cartao_amarelo' | 'cartao_vermelho' | 'substituicao' | 'lesao' | 'penalti_disputa'
  clube_id: string
  jogador_id: string
  nome: string
  posicao?: string
  minuto: number
  segundo_amarelo?: boolean
  sai_nome?: string
  entra_nome?: string
  lesao_rotulo?: string
  dias_fora?: number
  retorno_data?: string
  narracao?: string
}

export const ROTULO_CENARIO: Record<string, string> = {
  jogada: 'jogada trabalhada',
  contra_ataque: 'contra-ataque',
  cabeca: 'de cabeça',
  penalti: 'de pênalti',
  falta: 'de falta',
  escanteio: 'de escanteio',
}

export type JogoAoVivo = {
  id?: string
  competicao: string
  divisao?: string | null
  rodada: number
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  artilheiros?: GolAoVivo[] | null
  eventos_partida?: EventoPartidaAoVivo[] | null
  vencedor_penaltis_id?: string | null
}

export const MINUTO_FINAL = 90

/**
 * Lista principal do ao vivo real: todos os jogos da competição e
 * divisão do técnico naquela rodada, com o jogo dele primeiro. Se a
 * divisão gravada não casar (rótulo antigo/nulo), cai pra competição
 * inteira da rodada em vez de mostrar só o jogo dele; e o confronto
 * dele entra sempre, mesmo se ainda não estiver na lista provisória.
 */
export function selecionarJogosCompeticaoAoVivo(
  jogos: JogoAoVivo[],
  alvo: {
    competicao: string
    divisao?: string | null
    rodada?: number | null
    mandanteId: string
    visitanteId: string
    meuClubeId?: string | null
  }
): JogoAoVivo[] {
  const mesmaRodada = (j: JogoAoVivo) =>
    alvo.rodada == null || j.rodada === alvo.rodada
  let lista = jogos.filter((j) =>
    j.competicao === alvo.competicao && mesmaRodada(j) &&
    (j.divisao || null) === (alvo.divisao || null))
  if (lista.length < 2) {
    lista = jogos.filter((j) => j.competicao === alvo.competicao && mesmaRodada(j))
  }
  const chave = (j: JogoAoVivo) => `${j.mandante_id}|${j.visitante_id}`
  const unicos = new Map<string, JogoAoVivo>()
  for (const jogo of lista) if (!unicos.has(chave(jogo))) unicos.set(chave(jogo), jogo)
  const meu = [...unicos.values()].find((j) =>
    j.mandante_id === alvo.mandanteId && j.visitante_id === alvo.visitanteId)
  if (!meu) {
    unicos.set(`${alvo.mandanteId}|${alvo.visitanteId}`, {
      competicao: alvo.competicao,
      divisao: alvo.divisao || null,
      rodada: alvo.rodada || 0,
      mandante_id: alvo.mandanteId,
      visitante_id: alvo.visitanteId,
      gols_mandante: null,
      gols_visitante: null,
      artilheiros: [],
      eventos_partida: [],
    })
  }
  const ehMeu = (j: JogoAoVivo) => !!alvo.meuClubeId &&
    (j.mandante_id === alvo.meuClubeId || j.visitante_id === alvo.meuClubeId)
  return [...unicos.values()].sort((a, b) => Number(ehMeu(b)) - Number(ehMeu(a)))
}

/**
 * Relógio da exibição. Solo/replay sempre começa do 0' e anda no
 * ritmo da velocidade (1x = 1 minuto de jogo por segundo real, 90
 * minutos em ~90s). Compartilhado (2+ online) segue o instante do
 * giro — mas só se o giro foi agora: início velho (rodada simulada
 * há mais de 90s) nunca abre a tela já no fim; vira exibição livre
 * do 0', com pular/velocidade liberados.
 */
export function estadoRelogioAoVivo(
  modo: 'ao_vivo' | 'replay',
  tecnicosOnline: number,
  inicioCompartilhadoEm: string | null | undefined,
  agoraMs: number = Date.now()
): { compartilhado: boolean; minutoInicial: number } {
  if (modo !== 'ao_vivo' || tecnicosOnline < 2 || !inicioCompartilhadoEm) {
    return { compartilhado: false, minutoInicial: 0 }
  }
  const decorridoSeg = (agoraMs - new Date(inicioCompartilhadoEm).getTime()) / 1000
  if (!Number.isFinite(decorridoSeg) || decorridoSeg < 0 || decorridoSeg >= MINUTO_FINAL) {
    return { compartilhado: false, minutoInicial: 0 }
  }
  return { compartilhado: true, minutoInicial: decorridoSeg }
}

/** Avanço do relógio livre: delta real × velocidade, teto no 90'. */
export function avancarMinutoAoVivo(
  minutoAtual: number,
  deltaSegundosReais: number,
  velocidade: number
): number {
  const delta = Math.max(0, deltaSegundosReais) * Math.max(0, velocidade)
  return Math.max(0, Math.min(MINUTO_FINAL, minutoAtual + delta))
}

/** Chave do grupo de jogos exibido junto (uma divisão/liga/competição). */
export function chaveGrupoAoVivo(jogo: JogoAoVivo): string {
  return `${jogo.competicao}|${jogo.divisao || ''}`
}

export type GrupoAoVivo = {
  chave: string
  competicao: string
  divisao: string | null
  rodada: number
  jogos: JogoAoVivo[]
}

/** Agrupa os jogos da rodada por competição/divisão. */
export function agruparJogosAoVivo(jogos: JogoAoVivo[]): GrupoAoVivo[] {
  const mapa = new Map<string, GrupoAoVivo>()
  for (const jogo of jogos) {
    const chave = chaveGrupoAoVivo(jogo)
    const grupo = mapa.get(chave)
    if (grupo) grupo.jogos.push(jogo)
    else {
      mapa.set(chave, {
        chave,
        competicao: jogo.competicao,
        divisao: jogo.divisao || null,
        rodada: jogo.rodada,
        jogos: [jogo],
      })
    }
  }
  return [...mapa.values()].sort((a, b) => b.jogos.length - a.jogos.length)
}

/**
 * Grupos que interessam ao usuário: onde o clube dele jogou nesta
 * rodada (liga primeiro, depois copa/continental) e o grupo da
 * divisão selecionada na tela. Sem clube, o maior grupo.
 */
export function gruposDoUsuario(
  jogos: JogoAoVivo[],
  meuClubeId: string | null,
  divisaoAtual: string
): GrupoAoVivo[] {
  const grupos = agruparJogosAoVivo(jogos)
  if (!grupos.length) return []
  const prioridade = (g: GrupoAoVivo) => {
    const meuJogo = meuClubeId
      ? g.jogos.some((j) => j.mandante_id === meuClubeId || j.visitante_id === meuClubeId)
      : false
    if (meuJogo && g.competicao === 'liga') return 0
    if (meuJogo) return 1
    if (g.competicao === 'liga' && g.divisao === divisaoAtual) return 2
    if (g.competicao === divisaoAtual) return 2
    return 3
  }
  const relevantes = grupos
    .filter((g) => prioridade(g) < 3)
    .sort((a, b) => prioridade(a) - prioridade(b) || b.jogos.length - a.jogos.length)
  return relevantes.length ? relevantes : [grupos[0]]
}

/**
 * Regra do Bruno (2026-12-28): a tela ao vivo mostra a competição
 * dos times que são online (clube com técnico humano online). Time
 * que é só parte do universo continua simulado normalmente, mas não
 * roda ao vivo na tela — só aparece se alguém pesquisar a competição.
 */
export function separarGruposAoVivo(
  jogos: JogoAoVivo[],
  clubesOnlineIds: Iterable<string>,
  meuClubeId: string | null,
  competicaoPreferida?: string | null
): { online: GrupoAoVivo[]; universo: GrupoAoVivo[] } {
  const onlineIds = new Set(clubesOnlineIds)
  if (meuClubeId) onlineIds.add(meuClubeId) // quem está vendo está online
  const temOnline = (g: GrupoAoVivo) =>
    g.jogos.some((j) => onlineIds.has(j.mandante_id) || onlineIds.has(j.visitante_id))
  const meuJogo = (g: GrupoAoVivo) =>
    meuClubeId
      ? g.jogos.some((j) => j.mandante_id === meuClubeId || j.visitante_id === meuClubeId)
      : false
  const ordenar = (a: GrupoAoVivo, b: GrupoAoVivo) =>
    Number(meuJogo(b)) - Number(meuJogo(a)) ||
    Number(b.competicao === 'liga') - Number(a.competicao === 'liga') ||
    b.jogos.length - a.jogos.length
  const grupos = agruparJogosAoVivo(jogos)
  const online = grupos.filter(temOnline).sort(ordenar)
  const universo = grupos.filter((g) => !temOnline(g)).sort(ordenar)
  // Sem jogo de time online nesta data (clube do técnico sem jogo,
  // presença carregando/replay): abre na competição do clube dele
  // naquela data, nunca no maior grupo do universo — foi assim que
  // a Champions League abriu no lugar do Paulistão (Liga Tinti,
  // 2026-12-29). Só sem competição preferida cai no maior grupo.
  if (!online.length && universo.length) {
    const i = competicaoPreferida
      ? universo.findIndex((g) => g.competicao === competicaoPreferida)
      : -1
    online.push(universo.splice(i >= 0 ? i : 0, 1)[0])
  }
  return { online, universo }
}

const semAcento = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Busca de competição sem acento ("premier", "serie b", "libertadores"). */
export function filtrarGruposPorBusca<T extends GrupoAoVivo>(
  grupos: T[],
  termo: string,
  rotulo: (g: T) => string
): T[] {
  const busca = semAcento(termo.trim())
  if (!busca) return []
  return grupos.filter((g) =>
    semAcento(`${rotulo(g)} ${g.competicao} ${g.divisao || ''}`).includes(busca))
}

/**
 * Minutos dos gols de um lado do jogo. Usa os artilheiros gravados;
 * se faltarem ou não baterem com o placar (jogo antigo), distribui
 * os gols de forma determinística — o placar final é sempre o gravado.
 */
export function golsDoLado(
  jogo: JogoAoVivo,
  clubeId: string,
  totalGravado: number
): GolAoVivo[] {
  const doLado = (jogo.artilheiros || [])
    .filter((g) => g.clube_id === clubeId)
    .sort((a, b) => a.minuto - b.minuto)
  if (doLado.length === totalGravado) return doLado
  if (totalGravado <= 0) return []
  return Array.from({ length: totalGravado }, (_, i) => ({
    clube_id: clubeId,
    nome: doLado[i]?.nome || 'Gol',
    posicao: doLado[i]?.posicao,
    minuto: doLado[i]?.minuto ?? Math.round(((i + 1) * MINUTO_FINAL) / (totalGravado + 1)),
  })).sort((a, b) => a.minuto - b.minuto)
}

/** Placar parcial no minuto dado (0 = antes do apito, 90 = final). */
export function placarParcial(
  jogo: JogoAoVivo,
  minuto: number
): { gols_mandante: number; gols_visitante: number } {
  const m = Math.max(0, Math.min(MINUTO_FINAL, minuto))
  const contar = (clubeId: string, total: number | null) =>
    golsDoLado(jogo, clubeId, total || 0).filter((g) => g.minuto <= m).length
  return {
    gols_mandante: contar(jogo.mandante_id, jogo.gols_mandante),
    gols_visitante: contar(jogo.visitante_id, jogo.gols_visitante),
  }
}

export type EventoGolAoVivo = {
  minuto: number
  jogo: JogoAoVivo
  gol: GolAoVivo
  placar_mandante: number
  placar_visitante: number
}

/** Todos os gols do grupo em ordem cronológica, com placar do momento. */
export function eventosAoVivo(jogos: JogoAoVivo[]): EventoGolAoVivo[] {
  const eventos: EventoGolAoVivo[] = []
  for (const jogo of jogos) {
    const gols = [
      ...golsDoLado(jogo, jogo.mandante_id, jogo.gols_mandante || 0),
      ...golsDoLado(jogo, jogo.visitante_id, jogo.gols_visitante || 0),
    ].sort((a, b) => a.minuto - b.minuto)
    let pm = 0
    let pv = 0
    for (const gol of gols) {
      if (gol.clube_id === jogo.mandante_id) pm++
      else pv++
      eventos.push({ minuto: gol.minuto, jogo, gol, placar_mandante: pm, placar_visitante: pv })
    }
  }
  return eventos.sort((a, b) => a.minuto - b.minuto)
}

const cacheTabelaBase = new WeakMap<
  JogoAoVivo[],
  { clubes: { id: string; nome: string }[]; base: LinhaTabelaAoVivo[]; posicaoAnterior: Map<string, number> }
>()

export type LinhaTabelaAoVivo = {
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
  posicao_anterior: number | null
}

/**
 * Tabela mexendo ao vivo: resultados anteriores da competição +
 * placar parcial da rodada no minuto dado. Desempate simples
 * (pontos, vitórias, saldo, gols) — a tabela oficial, com confronto
 * direto, continua sendo a da aba Tabela.
 */
export function tabelaAoVivo(
  clubes: { id: string; nome: string }[],
  jogosAnteriores: JogoAoVivo[],
  jogosRodada: JogoAoVivo[],
  minuto: number
): LinhaTabelaAoVivo[] {
  const montarBase = () => {
    const mapa = new Map<string, LinhaTabelaAoVivo>()
    for (const c of clubes) {
      mapa.set(c.id, {
        clube_id: c.id, nome: c.nome, pontos: 0, jogos: 0, vitorias: 0,
        empates: 0, derrotas: 0, gols_pro: 0, gols_contra: 0, saldo: 0,
        posicao_anterior: null,
      })
    }
    const aplicar = (j: JogoAoVivo, gm: number, gv: number) => {
      const m = mapa.get(j.mandante_id)
      const v = mapa.get(j.visitante_id)
      if (!m || !v) return
      m.jogos++; v.jogos++
      m.gols_pro += gm; m.gols_contra += gv
      v.gols_pro += gv; v.gols_contra += gm
      if (gm > gv) { m.pontos += 3; m.vitorias++; v.derrotas++ }
      else if (gm < gv) { v.pontos += 3; v.vitorias++; m.derrotas++ }
      else { m.pontos++; v.pontos++; m.empates++; v.empates++ }
    }
    for (const j of jogosAnteriores) {
      if (j.gols_mandante == null || j.gols_visitante == null) continue
      aplicar(j, j.gols_mandante, j.gols_visitante)
    }
    const linhas = [...mapa.values()]
    for (const l of linhas) l.saldo = l.gols_pro - l.gols_contra
    return linhas.sort(
      (a, b) =>
        b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
        b.gols_pro - a.gols_pro || a.nome.localeCompare(b.nome)
    )
  }
  // Base (jogos anteriores) não muda durante a exibição: cache por
  // identidade dos arrays pra não recalcular a temporada a cada minuto.
  let cache = cacheTabelaBase.get(jogosAnteriores)
  if (!cache || cache.clubes !== clubes) {
    const base = montarBase()
    cache = {
      clubes, base,
      posicaoAnterior: new Map(base.map((l, i) => [l.clube_id, i + 1])),
    }
    cacheTabelaBase.set(jogosAnteriores, cache)
  }
  // Atual = clone da base + placar parcial da rodada (só isso por minuto).
  const mapa = new Map(cache.base.map((l) => [l.clube_id, { ...l }]))
  if (minuto > 0) {
    for (const j of jogosRodada) {
      const m = mapa.get(j.mandante_id)
      const v = mapa.get(j.visitante_id)
      if (!m || !v) continue
      const parcial = placarParcial(j, minuto)
      const gm = parcial.gols_mandante
      const gv = parcial.gols_visitante
      m.jogos++; v.jogos++
      m.gols_pro += gm; m.gols_contra += gv
      v.gols_pro += gv; v.gols_contra += gm
      if (gm > gv) { m.pontos += 3; m.vitorias++; v.derrotas++ }
      else if (gm < gv) { v.pontos += 3; v.vitorias++; m.derrotas++ }
      else { m.pontos++; v.pontos++; m.empates++; v.empates++ }
    }
  }
  const atual = [...mapa.values()]
  for (const l of atual) {
    l.saldo = l.gols_pro - l.gols_contra
    l.posicao_anterior = cache.posicaoAnterior.get(l.clube_id) ?? null
  }
  return atual.sort(
    (a, b) =>
      b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
      b.gols_pro - a.gols_pro || a.nome.localeCompare(b.nome)
  )
}

/** Rótulo do relógio: 0' apita, 45' intervalo, 90' fim de jogo. */
export function rotuloRelogio(minuto: number): string {
  const m = Math.floor(Math.max(0, Math.min(MINUTO_FINAL, minuto)))
  if (m <= 0) return "0' · apita o árbitro!"
  if (m === 45) return "45' · intervalo"
  if (m >= MINUTO_FINAL) return "90' · fim de jogo"
  return `${m}' · ${m <= 45 ? '1º tempo' : '2º tempo'}`
}

/**
 * Regra do Bruno (2026-12-28): notificação de gol (banner/destaque) só
 * dos clubes com técnico online. O resto só vai mudando o placar e
 * informando os gols na lista, sem banner.
 */
export function eventoNotificaGol(
  evento: EventoGolAoVivo,
  clubesOnlineIds: Iterable<string>,
  meuClubeId: string | null
): boolean {
  if (meuClubeId && evento.gol.clube_id === meuClubeId) return true
  for (const id of clubesOnlineIds) if (id === evento.gol.clube_id) return true
  return false
}

/** Eventos agrupados por jogo (chave = referência do jogo), uma vez só. */
export function eventosPorJogo(
  eventos: EventoGolAoVivo[]
): Map<JogoAoVivo, EventoGolAoVivo[]> {
  const mapa = new Map<JogoAoVivo, EventoGolAoVivo[]>()
  for (const e of eventos) {
    const lista = mapa.get(e.jogo)
    if (lista) lista.push(e)
    else mapa.set(e.jogo, [e])
  }
  return mapa
}

/** Placar parcial a partir dos eventos já calculados do jogo. */
export function placarDosEventos(
  jogo: JogoAoVivo,
  eventosDoJogo: EventoGolAoVivo[],
  minuto: number
): { gols_mandante: number; gols_visitante: number } {
  let gm = 0
  let gv = 0
  for (const e of eventosDoJogo) {
    if (e.minuto > minuto) break
    if (e.gol.clube_id === jogo.mandante_id) gm++
    else gv++
  }
  return { gols_mandante: gm, gols_visitante: gv }
}

/** Notificação de partida exibida embaixo do escudo do clube (Bruno,
 * 2026-12-29): gol, cartão e substituição do mandante ficam embaixo do
 * escudo do mandante; os do visitante, embaixo do escudo visitante. */
export type NotificacaoPartida = {
  tipo: 'gol' | 'cartao_amarelo' | 'cartao_vermelho' | 'substituicao' | 'lesao' | 'penalti_disputa'
  clube_id: string
  minuto: number
  texto: string
}

export function notificacoesDoJogo(jogo: JogoAoVivo): NotificacaoPartida[] {
  const gols = [
    ...golsDoLado(jogo, jogo.mandante_id, jogo.gols_mandante || 0),
    ...golsDoLado(jogo, jogo.visitante_id, jogo.gols_visitante || 0),
  ].map((g): NotificacaoPartida => ({
    tipo: 'gol',
    clube_id: g.clube_id,
    minuto: g.minuto,
    texto: `⚽ ${g.nome} ${g.minuto}'${g.cenario ? ` (${ROTULO_CENARIO[g.cenario] || g.cenario})` : ''}`,
  }))
  const outros = (jogo.eventos_partida || []).map((e): NotificacaoPartida => ({
    tipo: e.tipo,
    clube_id: e.clube_id,
    minuto: e.minuto,
    texto: e.tipo === 'cartao_amarelo'
      ? `🟨 ${e.nome} ${e.minuto}'`
      : e.tipo === 'cartao_vermelho'
        ? `🟥 ${e.nome} ${e.minuto}'${e.segundo_amarelo ? ' (2º amarelo)' : ''}`
        : e.tipo === 'lesao'
          ? `🩹 ${e.nome} ${e.minuto}' (${e.lesao_rotulo || 'lesão'}${e.dias_fora ? `, ${e.dias_fora} dias fora` : ''})`
          : e.tipo === 'penalti_disputa'
            ? `🥅 Pênaltis: ${e.narracao || e.nome}`
            : `🔁 ${e.entra_nome || e.nome} entra · ${e.sai_nome || ''} sai ${e.minuto}'`,
  }))
  return [...gols, ...outros].sort((a, b) => a.minuto - b.minuto)
}

/** Notificações de um lado do jogo até o minuto da exibição. */
export function notificacoesDoLado(
  jogo: JogoAoVivo,
  clubeId: string,
  minuto: number
): NotificacaoPartida[] {
  return notificacoesDoJogo(jogo)
    .filter((n) => n.clube_id === clubeId && n.minuto <= minuto)
}
