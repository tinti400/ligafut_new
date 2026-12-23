// Regras de configuração da liga ativa (preset escolhido pelo ADM, ajustável).
// O motor lê daqui: limite de elenco, leilão, roubo, direitos etc.
import { regrasDoPreset, type RegrasLiga } from './plataforma'

export async function regrasLigaAtual(supabase: any): Promise<RegrasLiga> {
  const padrao = regrasDoPreset('classica')
  try {
    const ligaId = localStorage.getItem('liga_id')
    if (!ligaId) return padrao
    const { data } = await supabase
      .from('plataforma_ligas')
      .select('regras')
      .eq('id', ligaId)
      .maybeSingle()
    if (data?.regras) return { ...padrao, ...data.regras }
  } catch {}
  return padrao
}

export async function limiteElencoLiga(supabase: any): Promise<number> {
  const r = await regrasLigaAtual(supabase)
  return r.limiteElenco || 25
}
