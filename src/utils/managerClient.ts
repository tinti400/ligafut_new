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
  janela_aberta?: boolean
  janela_abre_em?: string | null
  janela_fecha_em?: string | null
  fase_atual?: string | null
  rodada_fase?: number | null
  criado_por_manager?: string | null
  descricao?: string | null
  data_inicio?: string | null
  data_atual?: string | null
  prazo_rodada_horas?: number | null
}

export type PropostaManagerRow = {
  id: string
  universo_id: string
  jogador_id: string
  clube_comprador_id: string
  clube_vendedor_id: string
  aguardando_clube_id: string
  valor: number
  percentual: number
  status: string
  origem: string
  rodada_negociacao: number
  motivo?: string | null
  created_at: string
}

export type DireitoManagerRow = {
  id: string
  jogador_id: string
  clube_id: string
  percentual: number
}

export type EventoManagerRow = {
  id: string
  clube_id?: string | null
  tipo: string
  descricao: string
  created_at: string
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
  periodo?: string | null
  criterio?: string | null
  fase_entrada?: string | null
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
  dono_manager_id?: string | null
  aberto_humano: boolean
  uf?: string | null
  divisao_regional?: number | null
  pais?: string | null
  liga_pais?: string | null
  substituicoes?: { sai_id: string; entra_id: string; minuto: number }[] | null
}

export type ElencoManagerRow = {
  id: string
  universo_id: string
  clube_id: string
  fonte: 'efootball' | 'eafc'
  base_jogador_id: string
  nome: string
  posicao: string
  setor: string
  overall: number
  nacionalidade?: string | null
  valor?: number | null
  salario?: number | null
  imagem_url?: string | null
  clube_origem?: string | null
  origem_tipo: 'clube_real' | 'complemento_regional'
  titular: boolean
  reserva?: boolean
  posicao_escalacao?: string | null
  gols_temporada: number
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
  artilheiros?: { jogador_id: string; clube_id: string; nome: string; posicao: string; minuto: number }[] | null
  status: string
  vencedor_penaltis_id?: string | null
}

export type RodadaManagerRow = {
  id: string
  universo_id: string
  temporada: number
  fase: string
  rodada: number
  status: string
  prazo_em: string
  prazo_horas: number
  auto_abrir_proxima: boolean
  aberta_em: string
  reivindicada_em?: string | null
  simulada_em?: string | null
  jornal?: string | null
}

export type ConfirmacaoManagerRow = {
  id: string
  rodada_id: string
  clube_id: string
  manager_usuario_id: string
  formacao: string
  tatica: string
  titulares?: { jogador_id: string; posicao: string | null }[] | null
  reservas?: string[] | null
  substituicoes?: { sai_id: string; entra_id: string; minuto: number }[] | null
  confirmado_em: string
}

export type CalendarioAnualManagerRow = {
  id: string
  universo_id: string
  temporada: number
  ordem: number
  fase: string
  rodada: number
  data_jogo: string
  titulo: string
  competicoes: string[]
  status: string
}

export type ClubeCompeticaoManagerRow = {
  id: string
  universo_id: string
  clube_id: string
  competicao: string
  temporada: number
  status: string
  criterio?: string | null
  fase_entrada?: string | null
}
