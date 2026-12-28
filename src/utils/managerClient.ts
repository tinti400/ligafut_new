// ProLiga Manager — tipos e cliente. Modo simulação, separado da
// Master Liga e dos Torneios.
import { createClient } from '@/lib/supabaseLiga'

export const supabaseManager = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export type Universo = {
  id: string
  nome: string
  temporada: number
  rodada_atual: number
  status: string
}

export type CompeticaoManager = {
  id: string
  universo_id: string
  nome: string
  tipo: string
  pais: string
  divisao?: string | null
  ativa: boolean
  ordem: number
}

export type ClubeManagerRow = {
  id: string
  universo_id: string
  nome: string
  divisao: string
  forca: number
  caixa: number
  moral_torcida: number
  moral_elenco: number
  formacao: string
  tatica: string
  dono_usuario?: string | null
  aberto_humano: boolean
}

export type JogoManagerRow = {
  id: string
  universo_id: string
  competicao: string
  divisao?: string | null
  temporada: number
  rodada: number
  mandante_id: string
  visitante_id: string
  gols_mandante: number | null
  gols_visitante: number | null
  status: string
}
