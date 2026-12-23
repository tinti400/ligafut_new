// Plataforma ProLiga FC — ligas, regiões e solicitações (lógica pura + tipos)

export const REGIOES = ['Sudeste', 'Sul', 'Nordeste', 'Centro-Oeste', 'Norte'] as const
export type Regiao = (typeof REGIOES)[number]

export const BASES = [
  { id: 'ea_fc', nome: 'EA FC' },
  { id: 'efootball', nome: 'eFootball' },
] as const
export type BaseLiga = (typeof BASES)[number]['id']

export type PlataformaLiga = {
  id: string
  nome: string
  base: BaseLiga
  regiao: Regiao
  dono_usuario: string
  vagas: number
  total_clubes: number
  preco: number
  descricao?: string | null
  whatsapp_opcional?: string | null
  ativa: boolean
  created_at?: string
}

export type PlataformaSolicitacao = {
  id: string
  liga_id: string
  usuario?: string | null
  nome: string
  contato?: string | null
  status: 'pendente' | 'aceita' | 'recusada'
  created_at?: string
}

export const nomeBase = (base: string) =>
  BASES.find((b) => b.id === base)?.nome || base

export function filtrarLigas(
  ligas: PlataformaLiga[],
  filtro: { regiao?: string; base?: string; busca?: string }
): PlataformaLiga[] {
  const busca = (filtro.busca || '').trim().toLowerCase()
  return ligas.filter((l) => {
    if (!l.ativa) return false
    if (filtro.regiao && filtro.regiao !== 'Todas' && l.regiao !== filtro.regiao) return false
    if (filtro.base && filtro.base !== 'Todas' && l.base !== filtro.base) return false
    if (busca && !l.nome.toLowerCase().includes(busca)) return false
    return true
  })
}

/** Solicitação duplicada: mesmo solicitante (usuário ou contato) já pendente na mesma liga. */
export function solicitacaoDuplicada(
  existentes: PlataformaSolicitacao[],
  nova: { liga_id: string; usuario?: string | null; contato?: string | null }
): boolean {
  const usuario = (nova.usuario || '').trim().toLowerCase()
  const contato = (nova.contato || '').replace(/\D/g, '')
  return existentes.some((s) => {
    if (s.liga_id !== nova.liga_id || s.status !== 'pendente') return false
    if (usuario && (s.usuario || '').trim().toLowerCase() === usuario) return true
    if (contato && (s.contato || '').replace(/\D/g, '') === contato) return true
    return false
  })
}

export function validarNovaLiga(dados: {
  nome: string
  base: string
  regiao: string
  vagas: number
  preco: number
}): string | null {
  if (!dados.nome.trim()) return 'Dê um nome pra liga.'
  if (!BASES.some((b) => b.id === dados.base)) return 'Escolha a base: EA FC ou eFootball.'
  if (!REGIOES.includes(dados.regiao as Regiao)) return 'Escolha a região da liga.'
  if (!Number.isFinite(dados.vagas) || dados.vagas < 0 || dados.vagas > 64)
    return 'Vagas entre 0 e 64.'
  if (!Number.isFinite(dados.preco) || dados.preco < 0) return 'Preço inválido.'
  return null
}
