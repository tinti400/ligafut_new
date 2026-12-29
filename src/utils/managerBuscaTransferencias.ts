// ProLiga Manager — busca/filtro de jogadores na janela de
// transferências. Função pura e testável; a tela (page.tsx) monta os
// filtros e exibe o resultado. Hoje a aba só busca texto livre
// (nome ou clube, sem acento, fora do meu clube, overall desc,
// teto de 20) — esta função cobre esse comportamento e os filtros
// estruturados (posição, overall, clube, liga/competição,
// nacionalidade, idade).
//
// O QUE DÁ PRA FILTRAR DE VERDADE (verificado em managerClient.ts,
// na RPC manager_pacote_universo e na página):
//
// - Pacote do universo (decodificarPacoteUniverso): cada jogador vem
//   só com id, clube_id, nome, posicao, setor (derivado da posição),
//   overall, titular, reserva, posicao_escalacao, gols_temporada e
//   origem_tipo. SEM nacionalidade, idade, valor ou nome do clube.
// - A tabela manager_elencos TEM nacionalidade (texto, ex.: 'Brasil',
//   'Colômbia'), valor, salario, imagem_url, clube_origem, fonte e
//   base_jogador_id — mas a página só busca esses detalhes sob
//   demanda, pros jogadores da tela aberta (elenco do clube, alvos
//   já encontrados). Filtrar nacionalidade sobre os ~41 mil exige
//   enriquecer a lista antes (buscar a coluna pra todos ou filtrar
//   no banco); sem isso, quem não tem o campo é EXCLUÍDO pelo filtro
//   ativo (não dá pra confirmar que passa), e o resultado vem vazio
//   ou parcial. Use coberturaFiltrosTransferencia pra tela saber se
//   vale oferecer o filtro.
// - Idade NÃO EXISTE no Manager: nem em manager_elencos, nem no
//   pacote, nem no tipo ElencoManagerRow (idade só existe na Master
//   Liga/BID). idadeMin/idadeMax estão prontos pra quando a coluna
//   existir; hoje, qualquer filtro de idade ativo retorna vazio.
// - Clube/liga: o jogador só carrega clube_id. Nome, divisão, país e
//   liga_pais vêm de clubes (ClubeManagerRow) e as competições de
//   clubeCompeticoes — enriqueça com enriquecerJogadoresTransferencia
//   antes de filtrar por nome de clube ou liga. Sem enriquecer, só o
//   filtro de clube por id funciona.

/** Jogador como a busca enxerga: núcleo do pacote + opcionais enriquecidos. */
export type JogadorBuscaTransferencia = {
  id: string
  clube_id: string
  nome: string
  posicao: string
  overall: number
  setor?: string | null
  titular?: boolean | null
  /** Existe em manager_elencos, mas NÃO vem no pacote (ver cabeçalho). */
  nacionalidade?: string | null
  /** NÃO existe no Manager hoje; filtro pronto pra quando existir. */
  idade?: number | null
  /** Enriquecido de clubes.nome (jogador do pacote não traz). */
  clube_nome?: string | null
  /** Enriquecido de clubes.divisao ('A'|'B'|'C'|'D'|'SEM' ou código estrangeiro). */
  clube_divisao?: string | null
  /** Enriquecido de clubes.pais (null = Brasil nos clubes nacionais). */
  clube_pais?: string | null
  /** Enriquecido de clubes.liga_pais (ex.: 'Premier League'). */
  clube_liga_pais?: string | null
  /** Enriquecido de clubeCompeticoes: códigos das competições do clube. */
  competicoes?: string[] | null
}

export type FiltrosBuscaTransferencia = {
  /**
   * Texto livre sem acento, casa nome OU clube (comportamento atual
   * da aba). Várias palavras = todas precisam casar (nome+clube).
   * Exige clube_nome enriquecido pra parte do clube funcionar.
   */
  busca?: string
  /** Só nome, sem acento, substring; várias palavras = todas no nome. */
  nome?: string
  /**
   * Clube: id exato OU nome do clube (sem acento, igualdade — 'sao
   * paulo' casa 'São Paulo', mas 'santos' não casa 'Santos Laguna').
   * Lista = qualquer um (OU). Nome exige clube_nome enriquecido.
   */
  clube?: string | string[]
  /**
   * Liga/competição: igualdade sem acento contra qualquer um de
   * clube_liga_pais, clube_divisao, clube_pais e competicoes[].
   * Ex.: 'Premier League', 'A' (Série A), 'Brasil'. Lista = OU.
   * Exige enriquecimento; sem ele ninguém casa.
   */
  liga?: string | string[]
  /** Alias de `liga` (mesma piscina de valores); os dois somam em OU. */
  competicao?: string | string[]
  /**
   * Posição exata ('GOL','LD','ZAG','LE','VOL','MC','MEI','PE','PD',
   * 'ATA'), sem diferenciar caixa. Lista = OU. Pra setor inteiro
   * (defesa/meio/ataque) use `setor` — 'MEI' aqui é só o meia, não
   * inclui VOL/MC; 'ATA' é só o centroavante, não inclui PE/PD.
   */
  posicao?: string | string[]
  /** Setor ('GOL'|'DEF'|'MEI'|'ATA'); deriva da posição se ausente. Lista = OU. */
  setor?: string | string[]
  /** Nacionalidade, igualdade sem acento ('colombia' = 'Colômbia'). Lista = OU. */
  nacionalidade?: string | string[]
  /** Idade mínima inclusive. Sem idade no dado = excluído (hoje: sempre). */
  idadeMin?: number
  /** Idade máxima inclusive. Sem idade no dado = excluído (hoje: sempre). */
  idadeMax?: number
  /** Overall mínimo inclusive. */
  overallMin?: number
  /** Overall máximo inclusive. */
  overallMax?: number
  /** Exclui os jogadores deste clube (o meu clube, como a aba já faz). */
  excluirClubeId?: string
  /** Teto de resultados após ordenar (overall desc). Sem teto = todos. */
  limite?: number
}

/** Clube mínimo pra enriquecer (ClubeManagerRow é compatível). */
export type ClubeBuscaTransferencia = {
  id: string
  nome: string
  divisao?: string | null
  pais?: string | null
  liga_pais?: string | null
}

/** Vínculo clube-competição mínimo (ClubeCompeticaoManagerRow é compatível). */
export type ClubeCompeticaoBusca = {
  clube_id: string
  competicao: string
}

const SETOR_DA_POSICAO: Record<string, string> = {
  GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
  VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA',
}

/** Normaliza pra busca: minúsculo, sem acento, espaços aparados. */
export function normalizarBuscaTransferencia(
  texto: string | null | undefined,
): string {
  return (texto || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().trim()
}

/** Lista de filtro limpa: strings normalizadas, vazias fora. */
function listaNormalizada(valor: string | string[] | undefined): string[] {
  if (valor == null) return []
  const itens = Array.isArray(valor) ? valor : [valor]
  return itens.map(normalizarBuscaTransferencia).filter(Boolean)
}

/** Número de filtro válido ou null (NaN/ausente = filtro desligado). */
function numeroFiltro(valor: number | undefined): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

/** Todas as palavras do termo aparecem no texto (já normalizados). */
function casaPalavras(textoNormalizado: string, termoNormalizado: string): boolean {
  return termoNormalizado.split(/\s+/).every((p) => textoNormalizado.includes(p))
}

/**
 * Filtra jogadores pra transferência. Filtro ausente/vazio é ignorado;
 * filtro ativo sobre campo que o jogador não tem EXCLUI o jogador
 * (não dá pra confirmar que ele passa — ver cabeçalho sobre
 * nacionalidade/idade). Resultado ordenado por overall desc e nome,
 * como a aba já exibe; a lista de entrada não é alterada.
 */
export function filtrarJogadoresTransferencia<T extends JogadorBuscaTransferencia>(
  jogadores: T[],
  filtros: FiltrosBuscaTransferencia = {},
): T[] {
  if (!Array.isArray(jogadores) || jogadores.length === 0) return []
  const f = filtros || {}

  const busca = normalizarBuscaTransferencia(f.busca)
  const nome = normalizarBuscaTransferencia(f.nome)
  const clubes = listaNormalizada(f.clube)
  const ligas = [...listaNormalizada(f.liga), ...listaNormalizada(f.competicao)]
  const posicoes = listaNormalizada(f.posicao)
  const setores = listaNormalizada(f.setor)
  const nacionalidades = listaNormalizada(f.nacionalidade)
  const idadeMin = numeroFiltro(f.idadeMin)
  const idadeMax = numeroFiltro(f.idadeMax)
  const overallMin = numeroFiltro(f.overallMin)
  const overallMax = numeroFiltro(f.overallMax)
  const excluirClubeId = f.excluirClubeId || ''

  const resultado = jogadores.filter((j) => {
    if (excluirClubeId && j.clube_id === excluirClubeId) return false

    const nomeJogador = normalizarBuscaTransferencia(j.nome)
    const nomeClube = normalizarBuscaTransferencia(j.clube_nome)
    if (busca && !casaPalavras(`${nomeJogador} ${nomeClube}`, busca)) return false
    if (nome && !casaPalavras(nomeJogador, nome)) return false

    if (clubes.length > 0 &&
      !clubes.some((c) => c === normalizarBuscaTransferencia(j.clube_id) ||
        (nomeClube !== '' && c === nomeClube))) {
      return false
    }

    if (ligas.length > 0) {
      const valoresDoClube = [
        normalizarBuscaTransferencia(j.clube_liga_pais),
        normalizarBuscaTransferencia(j.clube_divisao),
        normalizarBuscaTransferencia(j.clube_pais),
        ...(j.competicoes || []).map(normalizarBuscaTransferencia),
      ].filter(Boolean)
      if (!ligas.some((l) => valoresDoClube.includes(l))) return false
    }

    if (posicoes.length > 0 &&
      !posicoes.includes(normalizarBuscaTransferencia(j.posicao))) {
      return false
    }

    if (setores.length > 0) {
      const setor = normalizarBuscaTransferencia(
        j.setor || SETOR_DA_POSICAO[(j.posicao || '').toUpperCase()] || '',
      )
      if (!setores.includes(setor)) return false
    }

    if (nacionalidades.length > 0 &&
      !nacionalidades.includes(normalizarBuscaTransferencia(j.nacionalidade))) {
      return false
    }

    if (idadeMin != null || idadeMax != null) {
      if (typeof j.idade !== 'number' || !Number.isFinite(j.idade)) return false
      if (idadeMin != null && j.idade < idadeMin) return false
      if (idadeMax != null && j.idade > idadeMax) return false
    }

    const overall = Number(j.overall)
    if (overallMin != null && !(overall >= overallMin)) return false
    if (overallMax != null && !(overall <= overallMax)) return false

    return true
  })

  resultado.sort((a, b) =>
    Number(b.overall) - Number(a.overall) ||
    (a.nome || '').localeCompare(b.nome || '', 'pt-BR'))

  const limite = numeroFiltro(f.limite)
  return limite == null ? resultado : resultado.slice(0, Math.max(0, Math.floor(limite)))
}

/**
 * Enriquece os jogadores com nome/divisão/país/liga do clube (e as
 * competições do clube, se passadas) pra os filtros de clube e liga
 * funcionarem. Não altera a lista de entrada; jogador de clube
 * desconhecido fica sem os campos (filtro ativo o exclui).
 */
export function enriquecerJogadoresTransferencia<T extends JogadorBuscaTransferencia>(
  jogadores: T[],
  clubes: ClubeBuscaTransferencia[],
  clubeCompeticoes: ClubeCompeticaoBusca[] = [],
): T[] {
  if (!Array.isArray(jogadores)) return []
  const clubePorId = new Map((clubes || []).map((c) => [c.id, c]))
  const competicoesPorClube = new Map<string, string[]>()
  for (const cc of clubeCompeticoes || []) {
    const lista = competicoesPorClube.get(cc.clube_id)
    if (lista) lista.push(cc.competicao)
    else competicoesPorClube.set(cc.clube_id, [cc.competicao])
  }
  return jogadores.map((j) => {
    const clube = clubePorId.get(j.clube_id)
    if (!clube && !competicoesPorClube.has(j.clube_id)) return j
    return {
      ...j,
      clube_nome: clube?.nome ?? j.clube_nome ?? null,
      clube_divisao: clube?.divisao ?? j.clube_divisao ?? null,
      clube_pais: clube?.pais ?? j.clube_pais ?? null,
      clube_liga_pais: clube?.liga_pais ?? j.clube_liga_pais ?? null,
      competicoes: competicoesPorClube.get(j.clube_id) ?? j.competicoes ?? null,
    }
  })
}

export type CoberturaFiltrosTransferencia = {
  total: number
  /** Quantos têm nacionalidade preenchida (pacote puro = 0). */
  comNacionalidade: number
  /** Quantos têm idade (hoje = 0, campo não existe no Manager). */
  comIdade: number
  /** Quantos têm nome do clube (0 sem enriquecer). */
  comClubeNome: number
  /** Quantos têm algum valor de liga/divisão/país/competição. */
  comLiga: number
}

/**
 * Quantos jogadores têm cada campo filtrável — pra tela só oferecer
 * filtro que o dado sustenta (ex.: esconder idade enquanto comIdade
 * for 0, em vez de devolver lista vazia sem explicação).
 */
export function coberturaFiltrosTransferencia(
  jogadores: JogadorBuscaTransferencia[],
): CoberturaFiltrosTransferencia {
  const lista = Array.isArray(jogadores) ? jogadores : []
  return {
    total: lista.length,
    comNacionalidade: lista.filter((j) => normalizarBuscaTransferencia(j.nacionalidade)).length,
    comIdade: lista.filter((j) => typeof j.idade === 'number' && Number.isFinite(j.idade)).length,
    comClubeNome: lista.filter((j) => normalizarBuscaTransferencia(j.clube_nome)).length,
    comLiga: lista.filter((j) =>
      normalizarBuscaTransferencia(j.clube_liga_pais) ||
      normalizarBuscaTransferencia(j.clube_divisao) ||
      normalizarBuscaTransferencia(j.clube_pais) ||
      (j.competicoes || []).some((c) => normalizarBuscaTransferencia(c))).length,
  }
}
