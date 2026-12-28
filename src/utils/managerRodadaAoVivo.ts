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
  vencedor_penaltis_id?: string | null
}

export const MINUTO_FINAL = 90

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
  meuClubeId: string | null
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
  // Sem nenhum online detectado (presença ainda carregando/replay),
  // cai no maior grupo pra tela nunca abrir vazia.
  if (!online.length && universo.length) online.push(universo.shift()!)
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
  const montar = (incluirRodada: boolean) => {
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
    if (incluirRodada && minuto > 0) {
      for (const j of jogosRodada) {
        const parcial = placarParcial(j, minuto)
        aplicar(j, parcial.gols_mandante, parcial.gols_visitante)
      }
    }
    const linhas = [...mapa.values()]
    for (const l of linhas) l.saldo = l.gols_pro - l.gols_contra
    return linhas.sort(
      (a, b) =>
        b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo ||
        b.gols_pro - a.gols_pro || a.nome.localeCompare(b.nome)
    )
  }
  const anterior = montar(false)
  const posicaoAnterior = new Map(anterior.map((l, i) => [l.clube_id, i + 1]))
  const atual = montar(true)
  for (const l of atual) l.posicao_anterior = posicaoAnterior.get(l.clube_id) ?? null
  return atual
}

/** Rótulo do relógio: 0' apita, 45' intervalo, 90' fim de jogo. */
export function rotuloRelogio(minuto: number): string {
  const m = Math.floor(Math.max(0, Math.min(MINUTO_FINAL, minuto)))
  if (m <= 0) return "0' · apita o árbitro!"
  if (m === 45) return "45' · intervalo"
  if (m >= MINUTO_FINAL) return "90' · fim de jogo"
  return `${m}' · ${m <= 45 ? '1º tempo' : '2º tempo'}`
}
