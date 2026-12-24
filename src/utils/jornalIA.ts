// Jornal IA, seleção da rodada, odds fictícias e olheiro (Bruno, 2026-12-24).
// Sem custo de API externa: templates inteligentes com os dados reais do
// site (placar, súmula, moral, classificação), frases variadas por semente
// estável — a mesma rodada sempre gera o mesmo jornal.
// mesmos critérios de src/utils/moral.ts (duplicados pra manter o módulo
// importável direto nos testes em Node, sem resolver de extensão)
const ehGoleiroPos = (posicao?: string | null) => /^(gol|gk|goleiro)$/i.test(String(posicao || '').trim())
const ehDefensorPos = (posicao?: string | null) => /^(zag|ld|le|def|zagueiro|lateral)/i.test(String(posicao || '').trim())

/** Semente estável a partir de texto (varia frase sem mudar a cada render). */
export function semente(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}
export function escolher<T>(lista: T[], seed: number): T {
  return lista[seed % lista.length]
}

/* ================= Jornal da rodada ================= */

export type JogoJornal = {
  mandante: string
  visitante: string
  golsMandante: number
  golsVisitante: number
  /** nomes dos artilheiros, na ordem dos gols */
  artilheirosMandante?: string[]
  artilheirosVisitante?: string[]
  moralTorcidaMandante?: number | null
  moralTorcidaVisitante?: number | null
}

export type MateriaJogo = {
  titulo: string
  texto: string
  entrevista?: { torcedor: string; time: string; fala: string } | null
}
export type JornalRodada = { manchete: string; materias: MateriaJogo[] }

const NOMES_TORCEDOR = [
  'Seu Zé da arquibancada', 'Dona Cida, sócia de carteirinha', 'Rafa, do grupo do WhatsApp',
  'Tio Beto, corneteiro oficial', 'Lari, torcedora raiz', 'Seu Orlando, 40 anos de estádio',
  'Gabi, que nunca perde um jogo', 'Marquinhos, o otimista', 'Dona Lourdes, pé-quente',
  'Fabrício, o analista de boteco',
]

function falaTorcedor(seed: number, venceu: boolean, empatou: boolean, goleada: boolean, moral?: number | null): string {
  if (venceu && goleada) return escolher([
    'Hoje eu durmo sorrindo! Que atuação, meu amigo. O grupo vai ter resenha até segunda.',
    'Isso aqui é time de verdade! Quem duvidou, favor se retratar no grupo.',
    'Pode printar: esse time vai brigar lá em cima. Eu avisei!',
  ], seed)
  if (venceu) return escolher([
    'Vitória é vitória, não importa o placar. Três pontos na conta e coração tranquilo.',
    'Sofri, mas valeu. Esse time sabe ganhar jogo apertado.',
    'Hoje a resenha é nossa. Amanhã a gente pensa no próximo.',
  ], seed)
  if (empatou) return escolher([
    'Empate com gosto de derrota, vou ser sincero. Dava pra ter ganhado.',
    'Um pontinho tá bom, mas a gente queria os três, né?',
    'Jogo truncado. Pelo menos não perdemos — e a resenha segue viva.',
  ], seed)
  if (goleada) return escolher([
    'Vergonha. Nem vou abrir o grupo hoje, já sei o que vem.',
    'Isso não é derrota, é humilhação. Alguém tem que explicar.',
    'Vou fingir que não vi. Semana que vem eu volto a acreditar.',
  ], seed)
  return escolher([
    (moral ?? 50) < 40
      ? 'A torcida tá perdendo a paciência. Precisa reagir logo.'
      : 'Perdemos, mas eu continuo acreditando. O campeonato é longo.',
    'Dói, viu? Mas torcedor de verdade não abandona. Próximo jogo é guerra.',
    'Faltou capricho. Na próxima a gente cobra no grupo.',
  ], seed)
}

export function gerarJornalRodada(numeroRodada: number, jogos: JogoJornal[]): JornalRodada {
  const seedBase = semente(`rodada-${numeroRodada}-${jogos.map((j) => `${j.mandante}${j.golsMandante}x${j.golsVisitante}${j.visitante}`).join('|')}`)
  const totalGols = jogos.reduce((a, j) => a + j.golsMandante + j.golsVisitante, 0)
  const maiorGoleada = [...jogos].sort(
    (a, b) => Math.abs(b.golsMandante - b.golsVisitante) - Math.abs(a.golsMandante - a.golsVisitante)
  )[0]
  const diffMaior = maiorGoleada ? Math.abs(maiorGoleada.golsMandante - maiorGoleada.golsVisitante) : 0

  let manchete: string
  if (maiorGoleada && diffMaior >= 3) {
    const vencedor = maiorGoleada.golsMandante > maiorGoleada.golsVisitante ? maiorGoleada.mandante : maiorGoleada.visitante
    const perdedor = vencedor === maiorGoleada.mandante ? maiorGoleada.visitante : maiorGoleada.mandante
    manchete = escolher([
      `🗞️ ${vencedor} atropela o ${perdedor} e incendeia a rodada ${numeroRodada}!`,
      `🗞️ Noite de goleada: ${vencedor} não toma conhecimento do ${perdedor}`,
      `🗞️ ${perdedor} some em campo e ${vencedor} faz a festa na rodada ${numeroRodada}`,
    ], seedBase)
  } else if (totalGols >= jogos.length * 3.5 && jogos.length) {
    manchete = escolher([
      `🗞️ Rodada ${numeroRodada} de muitos gols: ${totalGols} bolas na rede e resenha garantida!`,
      `🗞️ Chuva de gols na rodada ${numeroRodada} — defesa virou enfeite`,
    ], seedBase)
  } else if (jogos.length && jogos.every((j) => j.golsMandante === j.golsVisitante)) {
    manchete = `🗞️ Rodada ${numeroRodada} do empate: ninguém quis ganhar`
  } else {
    manchete = escolher([
      `🗞️ Rodada ${numeroRodada} encerrada: confira o que rolou em cada jogo`,
      `🗞️ Fim da rodada ${numeroRodada} — a tabela mexeu e o grupo ferveu`,
      `🗞️ Rodada ${numeroRodada}: vitória, drama e corneta no jornal da Master Liga`,
    ], seedBase)
  }

  const materias = jogos.map((j, i) => {
    const seed = seedBase + i * 97
    const empate = j.golsMandante === j.golsVisitante
    const vencedor = empate ? null : j.golsMandante > j.golsVisitante ? j.mandante : j.visitante
    const perdedor = empate ? null : vencedor === j.mandante ? j.visitante : j.mandante
    const diff = Math.abs(j.golsMandante - j.golsVisitante)
    const placar = `${j.mandante} ${j.golsMandante} × ${j.golsVisitante} ${j.visitante}`
    const artilheiros = [...(j.artilheirosMandante || []), ...(j.artilheirosVisitante || [])]
    const destaque = artilheiros.length
      ? ` Gols de ${[...new Set(artilheiros)].join(', ')}.`
      : ''

    let titulo: string
    let texto: string
    if (empate && j.golsMandante === 0) {
      titulo = escolher([`${placar} — o famoso 0 a 0`, `${placar}: faltou gol, sobrou sono`], seed)
      texto = escolher([
        `Jogo amarrado do início ao fim. ${j.mandante} e ${j.visitante} se anularam e o placar não saiu do zero. Ponto pra cada lado e corneta pros dois ataques.`,
        `Quem foi ao estádio esperando gol voltou pra casa no prejuízo. ${j.mandante} e ${j.visitante} travaram um duelo de defesas e o 0 a 0 foi o retrato fiel.`,
      ], seed)
    } else if (empate) {
      titulo = escolher([`${placar} — ninguém levou`, `${placar}: empate com emoção`], seed)
      texto = escolher([
        `${j.mandante} e ${j.visitante} fizeram jogo movimentado e dividiram os pontos.${destaque} No fim, sensação de que os dois poderiam ter vencido.`,
        `Teve gol pros dois lados e ninguém quis recuar. ${placar} mantém todo mundo vivo na briga.${destaque}`,
      ], seed)
    } else if (diff >= 3) {
      titulo = escolher([
        `${placar} — atropelo do ${vencedor}`,
        `${placar}: ${perdedor} não viu a cor da bola`,
      ], seed)
      texto = escolher([
        `Não teve jogo: o ${vencedor} dominou do primeiro ao último minuto e aplicou ${Math.max(j.golsMandante, j.golsVisitante)} a ${Math.min(j.golsMandante, j.golsVisitante)} no ${perdedor}.${destaque} A torcida vencedora fez a festa — e o grupo do WhatsApp, a resenha.`,
        `Atuação de gala do ${vencedor}. O ${perdedor} até tentou, mas foi engolido em campo.${destaque} Placar pra guardar na parede.`,
      ], seed)
    } else if (diff === 1) {
      titulo = escolher([
        `${placar} — vitória no detalhe do ${vencedor}`,
        `${placar}: ${vencedor} sofre, mas leva os três pontos`,
      ], seed)
      texto = escolher([
        `Jogo apertado até o apito final. O ${vencedor} foi mais eficiente e segurou o ${perdedor} na base da raça.${destaque} Três pontos com gosto de alívio.`,
        `O ${perdedor} vendeu caro a derrota, mas quem sorriu foi o ${vencedor}.${destaque} Diferença mínima, moral máxima.`,
      ], seed)
    } else {
      titulo = escolher([`${placar} — ${vencedor} manda no jogo`, `${placar}: autoridade do ${vencedor}`], seed)
      texto = escolher([
        `O ${vencedor} controlou as ações e construiu a vitória com autoridade sobre o ${perdedor}.${destaque} Resultado que mexe na tabela e na moral da torcida.`,
        `Sem susto: ${vencedor} fez o dever de casa e despachou o ${perdedor}.${destaque} A diretoria respira, a torcida comemora.`,
      ], seed)
    }

    // Entrevista "às vezes": ~2/3 dos jogos, alternando o lado entrevistado
    let entrevista: MateriaJogo['entrevista'] = null
    if (seed % 3 !== 0) {
      const ladoMandante = seed % 2 === 0
      const time = ladoMandante ? j.mandante : j.visitante
      const golsTime = ladoMandante ? j.golsMandante : j.golsVisitante
      const golsAdv = ladoMandante ? j.golsVisitante : j.golsMandante
      entrevista = {
        torcedor: escolher(NOMES_TORCEDOR, seed >> 3),
        time,
        fala: falaTorcedor(
          seed >> 5,
          golsTime > golsAdv,
          golsTime === golsAdv,
          Math.abs(golsTime - golsAdv) >= 3,
          ladoMandante ? j.moralTorcidaMandante : j.moralTorcidaVisitante
        ),
      }
    }
    return { titulo, texto, entrevista }
  })

  return { manchete, materias }
}

/* ================= Nota e seleção da rodada ================= */

export type CandidatoSelecao = {
  id: string
  nome: string
  posicao: string
  clube: string
  foto?: string | null
  gols: number
  assistencias: number
  /** gols sofridos pelo time dele no jogo */
  golsSofridosTime: number
  resultado: 'vitoria' | 'empate' | 'derrota'
  overall?: number | null
}

/** Nota 0–10 do jogo: base 6, gol/assistência pesam, clean sheet premia defesa. */
export function notaJogadorRodada(c: CandidatoSelecao): number {
  let nota = 6
  nota += c.gols * 1.2
  nota += c.assistencias * 0.8
  if (c.resultado === 'vitoria') nota += 0.5
  if (c.resultado === 'derrota') nota -= 0.5
  const goleiro = ehGoleiroPos(c.posicao)
  const defensor = ehDefensorPos(c.posicao)
  if (c.golsSofridosTime === 0 && (goleiro || defensor)) nota += goleiro ? 1.5 : 1
  if (goleiro) nota -= Math.max(0, c.golsSofridosTime - 1) * 0.4
  if (defensor) nota -= Math.max(0, c.golsSofridosTime - 2) * 0.2
  nota += ((Number(c.overall || 70) - 70) / 100) // desempate fino pelo overall
  return Math.round(Math.max(0, Math.min(10, nota)) * 10) / 10
}

export type SlotSelecao = { slot: string; aceita: string[]; jogador: (CandidatoSelecao & { nota: number }) | null }
export const SLOTS_433: { slot: string; aceita: string[] }[] = [
  { slot: 'GOL', aceita: ['GOL'] },
  { slot: 'LD', aceita: ['LD', 'MD', 'ZAG'] },
  { slot: 'ZAG', aceita: ['ZAG', 'VOL'] },
  { slot: 'ZAG', aceita: ['ZAG', 'LD', 'LE'] },
  { slot: 'LE', aceita: ['LE', 'ME', 'ZAG'] },
  { slot: 'VOL', aceita: ['VOL', 'MC', 'ZAG'] },
  { slot: 'MC', aceita: ['MC', 'VOL', 'MEI'] },
  { slot: 'MEI', aceita: ['MEI', 'MC', 'MD', 'ME'] },
  { slot: 'PD', aceita: ['PD', 'ATA', 'MD'] },
  { slot: 'ATA', aceita: ['ATA', 'PD', 'PE'] },
  { slot: 'PE', aceita: ['PE', 'ATA', 'ME'] },
]

const normPos = (p: string) => String(p || '').trim().toUpperCase()

/** Melhor por posição no 4-3-3, sem repetir jogador. */
export function selecaoDaRodada(candidatos: CandidatoSelecao[]): SlotSelecao[] {
  const comNota = candidatos
    .map((c) => ({ ...c, posicao: normPos(c.posicao), nota: notaJogadorRodada(c) }))
    .sort((a, b) => b.nota - a.nota)
  const usados = new Set<string>()
  return SLOTS_433.map(({ slot, aceita }) => {
    // prefere posição exata; depois as alternativas na ordem
    let escolhido: (typeof comNota)[number] | undefined
    for (const pos of [slot, ...aceita]) {
      escolhido = comNota.find((c) => !usados.has(c.id) && c.posicao === pos)
      if (escolhido) break
    }
    if (escolhido) usados.add(escolhido.id)
    return { slot, aceita, jogador: escolhido || null }
  })
}

/* ================= Odds fictícias (zueira) ================= */

export type ForcaClube = {
  /** overall médio do elenco */
  overallMedio: number
  /** moral média dos jogadores (0–100) */
  moralMedia?: number | null
  /** pontos nos últimos 5 jogos (0–15) */
  formaPontos?: number | null
}

export function forcaClube(f: ForcaClube): number {
  return (
    Number(f.overallMedio || 70) +
    ((Number(f.moralMedia ?? 50) - 50) / 10) +
    ((Number(f.formaPontos ?? 7.5) - 7.5) / 3)
  )
}

/** Odds decimais fictícias vitória/empate/derrota. Mandante tem leve vantagem. */
export function oddsFicticias(mandante: ForcaClube, visitante: ForcaClube) {
  const diff = forcaClube(mandante) + 0.6 - forcaClube(visitante)
  const pMandante = 1 / (1 + Math.exp(-diff / 2.2))
  const pEmpateBruto = 0.27 * Math.exp(-Math.abs(diff) / 6)
  const pEmpate = Math.min(0.34, pEmpateBruto)
  const resto = 1 - pEmpate
  const pM = resto * pMandante
  const pV = resto * (1 - pMandante)
  const odd = (p: number) => Math.round(Math.max(1.05, Math.min(15, 0.92 / Math.max(p, 0.01))) * 100) / 100
  return { mandante: odd(pM), empate: odd(pEmpate), visitante: odd(pV) }
}

/* ================= Olheiro: média de desempenho no campeonato ================= */

export type DesempenhoJogador = {
  posicao: string
  /** jogos do time dele com placar no campeonato */
  jogosTime: number
  gols: number
  assistencias: number
  /** clean sheets do time (pra goleiro/defesa) */
  cleanSheets: number
  golsSofridosTime: number
  vitoriasTime: number
  empatesTime: number
  overall?: number | null
}

/**
 * Nota média por jogo no campeonato, a partir das súmulas.
 * Base 6; participação em gol e resultado pesam por jogo; goleiro/defesa
 * ganham com clean sheet e perdem tomando muito gol.
 */
export function notaMediaCampeonato(d: DesempenhoJogador): number {
  const jogos = Math.max(1, d.jogosTime)
  let nota = 6
  nota += (d.gols / jogos) * 1.6
  nota += (d.assistencias / jogos) * 1.1
  const aproveitamento = (d.vitoriasTime * 3 + d.empatesTime) / (jogos * 3)
  nota += (aproveitamento - 0.5) * 1.2
  const goleiro = ehGoleiroPos(d.posicao)
  const defensor = ehDefensorPos(d.posicao)
  if (goleiro || defensor) {
    nota += (d.cleanSheets / jogos) * (goleiro ? 1.4 : 0.9)
    const sofridosPorJogo = d.golsSofridosTime / jogos
    nota -= Math.max(0, sofridosPorJogo - 1) * (goleiro ? 0.5 : 0.25)
  }
  nota += (Number(d.overall || 70) - 70) / 50
  return Math.round(Math.max(0, Math.min(10, nota)) * 100) / 100
}

/** Média da nota por grupo de posição, pra dizer quem está acima da média. */
export function grupoPosicao(posicao: string): 'GOL' | 'DEF' | 'MEI' | 'ATA' {
  const p = normPos(posicao)
  if (ehGoleiroPos(p)) return 'GOL'
  if (ehDefensorPos(p)) return 'DEF'
  if (['ATA', 'PD', 'PE', 'SA'].includes(p)) return 'ATA'
  return 'MEI'
}

export type AlvoOlheiro = {
  nome: string
  posicao: string
  clube: string
  notaMedia: number
  mediaPosicao: number
  gols: number
  assistencias: number
  jogosTime: number
  moral?: number | null
  pensamentoTipo?: string | null
  /** valor atual ÷ preço de tabela do overall (<1 = abaixo da tabela) */
  razaoPreco?: number | null
  noMercado?: boolean
}

export function mensagemOlheiro(a: AlvoOlheiro): string {
  const seed = semente(`olheiro-${a.nome}-${a.clube}`)
  const acima = (a.notaMedia - a.mediaPosicao).toFixed(2).replace('.', ',')
  const nota = a.notaMedia.toFixed(2).replace('.', ',')
  const abertura = escolher([
    `👀 Olheiro de olho: ${a.nome} (${a.posicao}, ${a.clube}) vem voando no campeonato — média ${nota} por jogo, ${acima} acima da média da posição.`,
    `🔍 Relatório do olheiro: ${a.nome} (${a.posicao}, ${a.clube}) está entre os melhores da posição, com média ${nota} no campeonato.`,
    `👀 Fica de olho em ${a.nome} (${a.posicao}, ${a.clube}): média ${nota} por jogo, bem acima dos ${a.mediaPosicao.toFixed(2).replace('.', ',')} da posição.`,
  ], seed)
  const numeros = a.gols || a.assistencias
    ? ` São ${a.gols} gol${a.gols === 1 ? '' : 's'} e ${a.assistencias} assistência${a.assistencias === 1 ? '' : 's'} em ${a.jogosTime} jogos do time.`
    : ` Regularidade rara em ${a.jogosTime} jogos do time.`
  let oportunidade = ''
  if (a.pensamentoTipo === 'quero_sair' || (a.moral != null && a.moral <= 35)) {
    oportunidade = ' E tem bônus: ele está insatisfeito lá — moral baixa é hora de negociar.'
  } else if (a.pensamentoTipo === 'pedido_aumento' || a.pensamentoTipo === 'nao_valorizado') {
    oportunidade = ' Bônus: ele anda se sentindo desvalorizado — uma proposta boa pode balançar.'
  }
  if (a.razaoPreco != null && a.razaoPreco < 0.9) {
    oportunidade += ` Preço abaixo da tabela do overall, pechincha.`
  }
  const fecho = a.noMercado
    ? ' Ele está no mercado: vale tentar fechar antes que outro clube veja.'
    : ' Seria bom tentar negociar com o clube dele antes que o preço suba.'
  return abertura + numeros + oportunidade + fecho
}
