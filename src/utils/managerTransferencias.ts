// ProLiga Manager — transferências do universo (Brasfoot separado).
// Janela aberta/fechada pelo ADM; máquina negocia entre si e com humano,
// aceita/recusa/contrapropõe por critério; negociação pode incluir
// percentual dos direitos (máx. 2 donos, nunca 3 — mesma regra da
// Master Liga). Funções puras e testáveis; o banco espelha via RPC.

export type ClubeMercado = {
  id: string
  nome: string
  divisao: string
  caixa: number
  moral_elenco?: number | null
  dono_manager_id?: string | null
}

export type JogadorMercado = {
  id: string
  clube_id: string
  nome: string
  posicao: string
  setor: string
  overall: number
  titular?: boolean | null
}

/** Valor de mercado no Manager (R$ mi), calibrado pro caixa das divisões. */
export function valorMercadoManager(overall: number): number {
  return Math.round(8 * Math.pow(1.25, overall - 70) * 10) / 10
}

/**
 * Preço justo total (100%) que o vendedor máquina pede: titular e
 * posição escassa no elenco pedem prêmio; caixa apertado e moral baixa
 * facilitam a venda.
 */
export function precoJustoVendedor(
  jogador: JogadorMercado,
  vendedor: ClubeMercado,
  elencoVendedor: JogadorMercado[]
): number {
  let preco = valorMercadoManager(jogador.overall)
  if (jogador.titular) preco *= 1.25
  const doSetor = elencoVendedor.filter((j) => j.setor === jogador.setor)
  const melhoresQueEle = doSetor.filter((j) => j.overall > jogador.overall).length
  if (doSetor.length <= 3) preco *= 1.15 // posição carente no vendedor
  if (!jogador.titular && melhoresQueEle >= 2) preco *= 0.85 // excedente
  const caixaTipico: Record<string, number> = { A: 480, B: 200, C: 90, D: 35, SEM: 10 }
  if (Number(vendedor.caixa) < (caixaTipico[vendedor.divisao] ?? 50) * 0.4) preco *= 0.9
  if (Number(vendedor.moral_elenco ?? 50) < 40) preco *= 0.92
  return Math.round(preco * 10) / 10
}

export type DecisaoMaquina =
  | { acao: 'aceitar'; motivo: string }
  | { acao: 'recusar'; motivo: string }
  | { acao: 'contraproposta'; valor: number; percentual: number; motivo: string }

/**
 * Máquina vendedora decide: proposta justa aceita, perto do justo
 * contrapropõe no meio do caminho, baixa recusa. Valor é pelo
 * percentual oferecido; compara o valor total implícito.
 */
export function decidirPropostaMaquina(
  jogador: JogadorMercado,
  vendedor: ClubeMercado,
  elencoVendedor: JogadorMercado[],
  valor: number,
  percentual: number
): DecisaoMaquina {
  const justoTotal = precoJustoVendedor(jogador, vendedor, elencoVendedor)
  const justoPelaFatia = (justoTotal * percentual) / 100
  const razao = valor / justoPelaFatia
  if (razao >= 1) {
    return { acao: 'aceitar', motivo: `Proposta justa: R$ ${valor} mi por ${percentual}% (justo R$ ${justoPelaFatia.toFixed(1)} mi).` }
  }
  if (razao >= 0.8) {
    const contra = Math.round(((valor + justoPelaFatia) / 2) * 10) / 10
    return {
      acao: 'contraproposta', valor: contra, percentual,
      motivo: `Perto, mas abaixo do justo (R$ ${justoPelaFatia.toFixed(1)} mi por ${percentual}%). Contraproposta no meio do caminho.`,
    }
  }
  return { acao: 'recusar', motivo: `Proposta baixa: R$ ${valor} mi por ${percentual}% contra justo de R$ ${justoPelaFatia.toFixed(1)} mi.` }
}

/**
 * Direitos federativos: máximo 2 donos, nunca 3. Vender fatia menor ou
 * igual à do sócio é bloqueado. Na venda, o sócio sai recebendo a parte
 * dele do preço (ex.: sócio com 20%, venda de 80% → sócio leva 25% do
 * preço, vendedor 75% e guarda 20%, comprador fica com 80%).
 */
export function validarPercentual(
  percentual: number,
  percentualSocio: number
): { ok: boolean; erro?: string } {
  if (percentual < 10 || percentual > 100) return { ok: false, erro: 'Percentual entre 10% e 100%.' }
  if (percentualSocio > 0 && percentual <= percentualSocio) {
    return { ok: false, erro: `Fatia menor ou igual à do sócio (${percentualSocio}%) é bloqueada.` }
  }
  return { ok: true }
}

export function dividirPreco(
  valor: number,
  percentualVendido: number,
  percentualSocio: number
): { vendedor: number; socio: number; percentualVendedorDepois: number } {
  if (percentualSocio <= 0) {
    return { vendedor: valor, socio: 0, percentualVendedorDepois: 100 - percentualVendido }
  }
  const socio = Math.round(valor * (percentualSocio / percentualVendido) * 10) / 10
  return {
    vendedor: Math.round((valor - socio) * 10) / 10,
    socio,
    percentualVendedorDepois: 100 - percentualVendido,
  }
}

/**
 * Necessidade do clube máquina: setor com titular mais fraco em relação
 * à força do clube. Retorna setor e overall alvo mínimo.
 */
export function necessidadeMaquina(
  clube: ClubeMercado & { forca: number },
  elenco: JogadorMercado[]
): { setor: string; overallMinimo: number } | null {
  const quotas: Record<string, number> = { GOL: 1, DEF: 4, MEI: 3, ATA: 3 }
  let pior: { setor: string; media: number } | null = null
  for (const setor of Object.keys(quotas)) {
    const titulares = elenco
      .filter((j) => j.setor === setor)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, quotas[setor])
    if (!titulares.length) continue
    const media = titulares.reduce((s, j) => s + j.overall, 0) / titulares.length
    if (!pior || media < pior.media) pior = { setor, media }
  }
  if (!pior) return null
  return { setor: pior.setor, overallMinimo: Math.floor(pior.media) + 1 }
}

/** Quanto a máquina compradora oferece: perto do justo, sem estourar o caixa. */
export function ofertaMaquina(
  jogador: JogadorMercado,
  comprador: ClubeMercado,
  vendedor: ClubeMercado,
  elencoVendedor: JogadorMercado[]
): { valor: number; percentual: number } | null {
  const justo = precoJustoVendedor(jogador, vendedor, elencoVendedor)
  const reserva = Math.max(5, Number(comprador.caixa) * 0.2)
  const disponivel = Number(comprador.caixa) - reserva
  if (disponivel <= 0) return null
  // Caro pro caixa: compra fatia (80%) em vez de 100%.
  const percentual = justo > disponivel * 0.9 ? 80 : 100
  const valor = Math.round(Math.min(disponivel, (justo * percentual) / 100 * 0.97) * 10) / 10
  if (valor < 1) return null
  return { valor, percentual }
}

/** Máquina compradora diante de contraproposta: aceita até 10% acima do justo. */
export function decidirContrapropostaMaquina(
  jogador: JogadorMercado,
  comprador: ClubeMercado,
  vendedor: ClubeMercado,
  elencoVendedor: JogadorMercado[],
  valor: number,
  percentual: number
): DecisaoMaquina {
  const justoPelaFatia = (precoJustoVendedor(jogador, vendedor, elencoVendedor) * percentual) / 100
  const reserva = Math.max(5, Number(comprador.caixa) * 0.15)
  if (valor > Number(comprador.caixa) - reserva) {
    return { acao: 'recusar', motivo: 'Contraproposta estoura o caixa do clube.' }
  }
  if (valor <= justoPelaFatia * 1.1) {
    return { acao: 'aceitar', motivo: `Contraproposta dentro do teto (justo R$ ${justoPelaFatia.toFixed(1)} mi por ${percentual}%).` }
  }
  return { acao: 'recusar', motivo: `Contraproposta acima do teto (justo R$ ${justoPelaFatia.toFixed(1)} mi por ${percentual}%).` }
}
