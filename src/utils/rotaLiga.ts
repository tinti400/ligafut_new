// Validação de liga_id pras rotas de API legadas (temporada/rodadas).
// Regra do Bruno: nenhuma rota lê/altera dados de outra liga — liga_id é
// obrigatório, precisa ser UUID e existir em plataforma_ligas.

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ligaIdValido(valor: unknown): string | null {
  const id = String(valor ?? '').trim()
  return UUID_RE.test(id) ? id : null
}

/** Confere que a liga existe; retorna a linha ou null. */
export async function buscarLigaPlataforma(supabase: any, ligaId: string) {
  const { data, error } = await supabase
    .from('plataforma_ligas')
    .select('id, nome, base, regras, total_clubes')
    .eq('id', ligaId)
    .maybeSingle()
  if (error || !data) return null
  return data as {
    id: string
    nome: string
    base: string
    regras: any
    total_clubes: number | null
  }
}

export const ERRO_LIGA_ID_OBRIGATORIO =
  'Informe liga_id (UUID da liga). Rotas de temporada são exclusivas por liga e não operam sem escopo.'
