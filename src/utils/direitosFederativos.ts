// Direitos federativos fracionados (regra do Bruno, 2026-12-23).
//
// Máximo 2 clubes donos por jogador, nunca 3:
// - Jogador começa com 100% no clube dono.
// - Venda parcial: A vende 80% pra B -> B fica com o jogador e 80%,
//   A fica com 20% dos direitos (sem o jogador).
// - Revenda de 100%: B vende 100% pra C por P -> A recebe 20% de P,
//   B recebe 80% de P, C fica com 100%.
// - Revenda parcial: B vende 80% pra C por P -> esses 80% já incluem os
//   20% do A: A sai recebendo 20/80 = 25% de P, B recebe 75% de P e fica
//   com os 20% restantes, C fica com 80%. Só B e C donos.
// Generalização: vender fatia >= fatia do sócio absorve/paga o sócio
// proporcionalmente (sócio recebe fatia_socio/fatia_vendida do preço e sai).
// Vender fatia menor que a do sócio criaria um terceiro dono: bloqueado.

export type DonoDireitos = { id_time: string; percentual: number }

export type PagamentoDireitos = { id_time: string; valor: number; motivo: string }

export type ResultadoDivisao =
  | {
      ok: true
      pagamentos: PagamentoDireitos[]
      novosDonos: DonoDireitos[]
      /** Clube que fica com o jogador no elenco após a operação. */
      clubeDoJogador: string
      /** Percentual do clubeDoJogador, para gravar em elenco.percentual. */
      percentualElenco: number
      socioSaiu: boolean
    }
  | { ok: false; erro: string }

const arred = (n: number) => Math.round(n * 100) / 100

export function calcularDivisaoDireitos(params: {
  donos: DonoDireitos[]
  idVendedor: string
  idComprador: string
  /** Fatia que o comprador está adquirindo, 1-100. */
  percentualVendido: number
  /** Preço total pago pelo comprador pela fatia. */
  preco: number
}): ResultadoDivisao {
  const { donos, idVendedor, idComprador } = params
  const x = Number(params.percentualVendido)
  const preco = Math.max(0, Math.round(Number(params.preco) || 0))

  if (!Number.isFinite(x) || x < 1 || x > 100) {
    return { ok: false, erro: 'Percentual precisa ser entre 1 e 100.' }
  }
  if (idVendedor === idComprador) {
    return { ok: false, erro: 'O clube não pode comprar direitos dele mesmo.' }
  }
  const vendedor = donos.find((d) => d.id_time === idVendedor)
  if (!vendedor) {
    return { ok: false, erro: 'O clube vendedor não detém direitos deste jogador.' }
  }
  const socio = donos.find((d) => d.id_time !== idVendedor) || null
  const compradorJaSocio = socio?.id_time === idComprador

  // Comprador já é o sócio: consolida a fatia comprada, vendedor recebe tudo.
  if (compradorJaSocio && socio) {
    if (x > vendedor.percentual) {
      return { ok: false, erro: `O vendedor só detém ${vendedor.percentual}% dos direitos.` }
    }
    const novosDonos: DonoDireitos[] = [
      { id_time: idComprador, percentual: arred(socio.percentual + x) },
    ]
    const restoVendedor = arred(vendedor.percentual - x)
    if (restoVendedor > 0) novosDonos.push({ id_time: idVendedor, percentual: restoVendedor })
    return montarResultado(novosDonos, idVendedor, idComprador, [
      { id_time: idVendedor, valor: preco, motivo: 'venda de direitos ao sócio' },
    ], false)
  }

  // Dono único vendendo.
  if (!socio) {
    if (x > vendedor.percentual) {
      return { ok: false, erro: `O vendedor só detém ${vendedor.percentual}% dos direitos.` }
    }
    const novosDonos: DonoDireitos[] = [{ id_time: idComprador, percentual: arred(x) }]
    const resto = arred(vendedor.percentual - x)
    if (resto > 0) novosDonos.push({ id_time: idVendedor, percentual: resto })
    return montarResultado(novosDonos, idVendedor, idComprador, [
      { id_time: idVendedor, valor: preco, motivo: x >= 100 ? 'venda de 100% dos direitos' : `venda de ${x}% dos direitos` },
    ], false)
  }

  // Dois donos, comprador é um terceiro clube.
  if (x < socio.percentual) {
    return {
      ok: false,
      erro: `Não pode fracionar em 3 clubes: a fatia mínima de compra é ${socio.percentual}% (a fatia do sócio, que sai da sociedade).`,
    }
  }
  // Sócio é absorvido: recebe fatia_socio/fatia_vendida do preço e sai.
  // Em x=100 isso vira exatamente fatia_socio% do preço.
  const valorSocio = Math.round((preco * socio.percentual) / x)
  const valorVendedor = preco - valorSocio
  const novosDonos: DonoDireitos[] = [{ id_time: idComprador, percentual: arred(x) }]
  const restoVendedor = arred(100 - x)
  if (restoVendedor > 0) novosDonos.push({ id_time: idVendedor, percentual: restoVendedor })
  return montarResultado(novosDonos, idVendedor, idComprador, [
    { id_time: socio.id_time, valor: valorSocio, motivo: `saída da sociedade (${socio.percentual}% absorvidos na venda de ${x}%)` },
    { id_time: idVendedor, valor: valorVendedor, motivo: `venda de ${x}% dos direitos` },
  ], true)
}

function montarResultado(
  novosDonos: DonoDireitos[],
  idVendedor: string,
  idComprador: string,
  pagamentos: PagamentoDireitos[],
  socioSaiu: boolean
): ResultadoDivisao {
  const ordenados = [...novosDonos].sort((a, b) => b.percentual - a.percentual)
  const comprador = ordenados.find((d) => d.id_time === idComprador)
  // Jogador fica com o dono majoritário; empate (50/50) mantém no vendedor.
  const clubeDoJogador =
    comprador && comprador.percentual > 50 ? idComprador : ordenados[0].percentual > 50 ? ordenados[0].id_time : idVendedor
  const donoElenco = ordenados.find((d) => d.id_time === clubeDoJogador)
  return {
    ok: true,
    pagamentos: pagamentos.filter((p) => p.valor > 0),
    novosDonos: ordenados,
    clubeDoJogador,
    percentualElenco: donoElenco?.percentual ?? 100,
    socioSaiu,
  }
}

/** Texto "Palmeiras 80% · Santos 20%" a partir dos donos e nomes. */
export function textoDireitos(donos: DonoDireitos[], nomes: Record<string, string>): string {
  return [...donos]
    .sort((a, b) => b.percentual - a.percentual)
    .map((d) => `${nomes[d.id_time] || 'Clube'} ${d.percentual}%`)
    .join(' · ')
}

// ---------------------------------------------------------------------------
// Acesso à tabela direitos_federativos (com fallback se ela ainda não existe)
// ---------------------------------------------------------------------------

export type EstadoDireitos =
  | { tabelaExiste: true; donos: DonoDireitos[] }
  | { tabelaExiste: false; donos: DonoDireitos[] }

function tabelaAusente(error: any): boolean {
  const code = String(error?.code || '')
  const msg = String(error?.message || '').toLowerCase()
  return code === '42P01' || code === 'PGRST205' || msg.includes('direitos_federativos')
}

/**
 * Donos atuais do jogador. Sem tabela ou sem registros: 100% do clube do
 * elenco (ou elenco.percentual, se menor que 100, sem sócio conhecido).
 */
export async function buscarDonos(
  supabase: any,
  elencoId: string,
  idTimeElenco: string,
  percentualElenco?: number | null
): Promise<EstadoDireitos> {
  const fallback: DonoDireitos[] = [
    { id_time: idTimeElenco, percentual: Number(percentualElenco ?? 100) || 100 },
  ]
  const { data, error } = await supabase
    .from('direitos_federativos')
    .select('id_time, percentual')
    .eq('elenco_id', elencoId)
  if (error) {
    if (tabelaAusente(error)) return { tabelaExiste: false, donos: fallback }
    throw error
  }
  if (!data || data.length === 0) return { tabelaExiste: true, donos: fallback }
  return {
    tabelaExiste: true,
    donos: data.map((d: any) => ({ id_time: d.id_time, percentual: Number(d.percentual) })),
  }
}

/** Substitui os donos do jogador pelos novos (delete + insert). */
export async function gravarDonos(
  supabase: any,
  elencoId: string,
  donos: DonoDireitos[],
  nomes: Record<string, string> = {}
) {
  const del = await supabase.from('direitos_federativos').delete().eq('elenco_id', elencoId)
  if (del.error) throw del.error
  const ins = await supabase.from('direitos_federativos').insert(
    donos.map((d) => ({
      elenco_id: elencoId,
      jogador_uid: elencoId,
      id_time: d.id_time,
      nome_time: nomes[d.id_time] || null,
      percentual: d.percentual,
      updated_at: new Date().toISOString(),
    }))
  )
  if (ins.error) throw ins.error
}
