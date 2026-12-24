// Sistema de moral do ProLiga FC (desenho do Bruno, 2026-12-24).
// Sem titular/reserva: só dados automáticos — súmula (gol/assistência),
// resultado do time, salário vs valor, posição na tabela e contratações.
// Tudo é recalculado do zero a partir dos resultados: apagar um placar
// reverte a moral junto, igual já acontece com dinheiro e valorização.
// mesmo fator de src/utils/salario.ts (salário justo = 0,75% do valor)
const SALARIO_FATOR = 0.0075

export const MORAL_BASE = 50
export const AUMENTO_FATOR = 1.25 // botão "dar aumento": +25% de salário
export const AUMENTO_MORAL_BONUS = 15
export const PEDIDO_IGNORADO_DIAS = 7
export const PEDIDO_IGNORADO_VALOR_FATOR = 0.97 // -3% de valor, uma vez

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v))
const teto = (v: number, max: number) => Math.min(v, max)

export type ResultadoTime = {
  golsPro: number
  golsContra: number
  /** ordem cronológica crescente; o último é o mais recente */
}

export function ehGoleiroPos(posicao?: string | null): boolean {
  return /^(gol|gk|goleiro)$/i.test(String(posicao || '').trim())
}
export function ehDefensorPos(posicao?: string | null): boolean {
  return /^(zag|ld|le|def|zagueiro|lateral)/i.test(String(posicao || '').trim())
}

/** Forma recente: últimos 5 jogos. Vitória +2, empate +0,5, derrota -2,5 (jogador). */
export function pontosForma(resultados: ResultadoTime[], peso = { v: 2, e: 0.5, d: -2.5 }): number {
  return resultados.slice(-5).reduce((acc, r) => {
    if (r.golsPro > r.golsContra) return acc + peso.v
    if (r.golsPro === r.golsContra) return acc + peso.e
    return acc + peso.d
  }, 0)
}

export function sequenciaDerrotas(resultados: ResultadoTime[]): number {
  let n = 0
  for (let i = resultados.length - 1; i >= 0; i--) {
    if (resultados[i].golsPro < resultados[i].golsContra) n++
    else break
  }
  return n
}

/** Salário atual ÷ salário "justo" (0,75% do valor). 1 = justo. */
export function razaoSalario(salario?: number | null, valor?: number | null): number {
  const justo = Math.max(0, Number(valor || 0)) * SALARIO_FATOR
  if (!justo) return 1
  return Number(salario || 0) / justo
}

export type EntradaMoralJogador = {
  posicao?: string | null
  gols: number
  assistencias: number
  /** jogos com placar do time na temporada */
  jogosTime: number
  resultados: ResultadoTime[]
  salario?: number | null
  valor?: number | null
  /** bônus permanente de aumento já dado pelo dono */
  moralBonus?: number | null
  /** pedido de aumento ignorado há mais de PEDIDO_IGNORADO_DIAS */
  pedidoIgnorado?: boolean
}

export function moralJogador(e: EntradaMoralJogador): number {
  let m = MORAL_BASE
  const goleiro = ehGoleiroPos(e.posicao)
  const defensor = ehDefensorPos(e.posicao)

  // Súmula: gol +4 (teto +24), assistência +2,5 (teto +15)
  m += teto(e.gols * 4, 24)
  m += teto(e.assistencias * 2.5, 15)

  if (goleiro && e.jogosTime > 0) {
    const cleanSheets = e.resultados.filter((r) => r.golsContra === 0).length
    const sofridos = e.resultados.reduce((a, r) => a + r.golsContra, 0)
    m += teto(cleanSheets * 3, 15)
    m -= teto(Math.max(0, sofridos - e.jogosTime) * 1.5, 18) // tomando muito gol
  }

  // Resultado do time + sequência de derrotas
  m += pontosForma(e.resultados)
  if (sequenciaDerrotas(e.resultados) >= 3) m -= 6

  // Salário vs valor
  const razao = razaoSalario(e.salario, e.valor)
  if (razao < 0.6) m -= 15
  else if (razao < 0.85) m -= 8
  else if (razao > 1.3) m += 6

  // Rodadas sem aparecer na súmula (goleiro não entra; defensor pesa metade)
  const participacoes = e.gols + e.assistencias
  if (!goleiro && participacoes === 0 && e.jogosTime >= 4) {
    const punicao = teto((e.jogosTime - 3) * 3, 18)
    m -= defensor ? punicao / 2 : punicao
  }

  if (e.pedidoIgnorado) m -= 10
  m += Number(e.moralBonus || 0)
  return Math.round(clamp(m))
}

export type PensamentoTipo = 'pedido_aumento' | 'quero_sair' | 'nao_valorizado' | 'feliz' | null
export type Pensamento = { tipo: PensamentoTipo; texto: string | null }

export function pensamentoJogador(e: EntradaMoralJogador, moral: number): Pensamento {
  const participacoes = e.gols + e.assistencias
  const razao = razaoSalario(e.salario, e.valor)

  if ((e.gols >= 4 || participacoes >= 6) && razao < 1.05) {
    return {
      tipo: 'pedido_aumento',
      texto: `😤 Fiz ${e.gols} ${e.gols === 1 ? 'gol' : 'gols'}${e.assistencias ? ` e dei ${e.assistencias} assistência${e.assistencias > 1 ? 's' : ''}` : ''}, quero aumento`,
    }
  }
  if (moral <= 32) return { tipo: 'quero_sair', texto: '🚪 Quero ser negociado' }
  if (razao < 0.7 || moral < 45) return { tipo: 'nao_valorizado', texto: '😞 Não me sinto valorizado' }
  if (moral >= 68) return { tipo: 'feliz', texto: '😍 Tô feliz aqui' }
  return { tipo: null, texto: null }
}

/** Torcida: últimos 5 (V +6, E +1,5, D -6), goleada mexe mais, aproveitamento e títulos. */
export function moralTorcida(resultados: ResultadoTime[], titulos = 0): number {
  if (!resultados.length && !titulos) return MORAL_BASE
  let m = MORAL_BASE
  m += pontosForma(resultados, { v: 6, e: 1.5, d: -6 })
  for (const r of resultados.slice(-5)) {
    if (r.golsContra - r.golsPro >= 3) m -= 3
    if (r.golsPro - r.golsContra >= 3) m += 2
  }
  if (resultados.length) {
    const pts = resultados.reduce((a, r) => a + (r.golsPro > r.golsContra ? 3 : r.golsPro === r.golsContra ? 1 : 0), 0)
    const aproveitamento = pts / (resultados.length * 3)
    m += (aproveitamento - 0.5) * 30
  }
  m += teto(titulos * 10, 20)
  return Math.round(clamp(m))
}

export type ContratacaoRecente = {
  posicao?: string | null
  gols: number
  assistencias: number
}

/**
 * Diretoria: posição na tabela (metade de cima sobe, metade de baixo desce)
 * + rendimento das contratações recentes na súmula.
 * Linha sem gol/assistência com o time já jogando derruba; goleiro tomando
 * muito gol também. Render sobe.
 */
export function moralDiretoria(entrada: {
  /** 1 = líder; null = ainda sem jogos/tabela */
  posicao: number | null
  totalClubes: number
  jogosTime: number
  resultados: ResultadoTime[]
  contratacoesRecentes: ContratacaoRecente[]
}): number {
  let m = MORAL_BASE
  const { posicao, totalClubes, jogosTime, resultados, contratacoesRecentes } = entrada

  if (posicao && totalClubes > 1 && jogosTime > 0) {
    // líder ≈ +20, último ≈ -20, meio da tabela ≈ 0
    m += (0.5 - (posicao - 1) / (totalClubes - 1)) * 40
  }

  let efeitoContratacoes = 0
  for (const c of contratacoesRecentes) {
    if (ehGoleiroPos(c.posicao)) {
      if (jogosTime >= 3) {
        const sofridos = resultados.reduce((a, r) => a + r.golsContra, 0)
        const cleanSheets = resultados.filter((r) => r.golsContra === 0).length
        if (sofridos / jogosTime > 2) efeitoContratacoes -= 6
        else if (cleanSheets >= 2) efeitoContratacoes += 4
      }
    } else {
      const participacoes = c.gols + c.assistencias
      if (participacoes >= 2) efeitoContratacoes += 4
      else if (participacoes === 0 && jogosTime >= 3) efeitoContratacoes -= 4
    }
  }
  m += Math.max(-16, Math.min(12, efeitoContratacoes))
  return Math.round(clamp(m))
}

/** Cor da barrinha conforme o valor 0–100. */
export function corMoral(v: number): string {
  if (v >= 65) return 'from-emerald-400 to-lime-300'
  if (v >= 45) return 'from-yellow-400 to-amber-300'
  if (v >= 30) return 'from-orange-500 to-amber-400'
  return 'from-red-500 to-rose-400'
}
