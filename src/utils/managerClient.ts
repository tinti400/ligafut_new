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
  fonte?: 'efootball' | 'eafc'
  base_jogador_id?: string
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
  /** Energia 0–100 (Bruno, 2026-12-29): desgasta jogando, recupera por dia. */
  energia?: number | null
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
  artilheiros?: {
    jogador_id: string; clube_id: string; nome: string; posicao: string
    minuto: number; cenario?: string; narracao?: string
  }[] | null
  eventos_partida?: {
    tipo: 'cartao_amarelo' | 'cartao_vermelho' | 'substituicao' | 'lesao'
    clube_id: string; jogador_id: string; nome: string; posicao?: string
    minuto: number; segundo_amarelo?: boolean
    sai_nome?: string; entra_nome?: string
    lesao_tipo?: string; lesao_rotulo?: string; dias_fora?: number
    retorno_data?: string; narracao?: string
  }[] | null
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

// Pacote do universo (RPC manager_pacote_universo): uma requisição
// com arrays compactos no lugar de dezenas de páginas de 1.000
// linhas. Clube é referenciado pelo índice na lista de clubes.
// Detalhes de elenco (foto/valor/salário/origem) e direitos vêm
// sob demanda, só pros jogadores da tela aberta.
const SETOR_DA_POSICAO_PACOTE: Record<string, string> = {
  GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
  VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA',
}

export type PacoteUniverso = {
  universo: Universo
  competicoes: CompeticaoManager[]
  clubes: ClubeManagerRow[]
  jogos: JogoManagerRow[]
  elencos: ElencoManagerRow[]
  clubeCompeticoes: ClubeCompeticaoManagerRow[]
  calendario: CalendarioAnualManagerRow[]
  rodadas: RodadaManagerRow[]
  confirmacoes: ConfirmacaoManagerRow[]
  propostas: PropostaManagerRow[]
  eventos: EventoManagerRow[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function decodificarPacoteUniverso(bruto: any): PacoteUniverso | null {
  if (!bruto?.ok || !bruto.universo) return null
  const universo = bruto.universo as Universo
  const clubes: ClubeManagerRow[] = (bruto.clubes || []).map((c: any[]) => ({
    id: c[0], universo_id: universo.id, nome: c[1], divisao: c[2],
    forca: Number(c[3]), caixa: Number(c[4]),
    moral_torcida: Number(c[5]), moral_elenco: Number(c[6]),
    formacao: c[7], tatica: c[8], dono_usuario: c[9],
    dono_manager_id: c[10], aberto_humano: !!c[11], uf: c[12],
    divisao_regional: c[13], pais: c[14], liga_pais: c[15],
    substituicoes: c[16] || [],
  }))
  const idClube = (idx: number) => clubes[idx]?.id || ''
  const jogos: JogoManagerRow[] = (bruto.jogos || []).map((j: any[]) => ({
    id: j[0], universo_id: universo.id, competicao: j[1], divisao: j[2],
    temporada: universo.temporada, rodada: j[3],
    mandante_id: idClube(j[4]), visitante_id: idClube(j[5]),
    gols_mandante: j[6], gols_visitante: j[7],
    vencedor_penaltis_id: j[8], artilheiros: j[9] || [], status: j[10],
    eventos_partida: j[11] || [],
  }))
  const elencos: ElencoManagerRow[] = (bruto.elencos || []).map((e: any[]) => ({
    id: e[0], universo_id: universo.id, clube_id: idClube(e[1]),
    nome: e[2], posicao: e[3], setor: SETOR_DA_POSICAO_PACOTE[e[3]] || 'MEI',
    overall: Number(e[4]), titular: !!e[5], reserva: !!e[6],
    posicao_escalacao: e[7], gols_temporada: Number(e[8] || 0),
    origem_tipo: e[9] ? 'complemento_regional' : 'clube_real',
    energia: e[10] == null ? 100 : Number(e[10]),
    nacionalidade: e[11] || null,
  }))
  const clubeCompeticoes: ClubeCompeticaoManagerRow[] =
    (bruto.clube_competicoes || []).map((cc: any[], i: number) => ({
      id: `pacote-cc-${i}`, universo_id: universo.id,
      clube_id: idClube(cc[0]), competicao: cc[1],
      temporada: universo.temporada, status: cc[2],
      criterio: cc[3], fase_entrada: cc[4],
    }))
  return {
    universo,
    competicoes: bruto.competicoes || [],
    clubes, jogos, elencos, clubeCompeticoes,
    calendario: bruto.calendario || [],
    rodadas: bruto.rodadas || [],
    confirmacoes: bruto.confirmacoes || [],
    propostas: bruto.propostas || [],
    eventos: bruto.eventos || [],
  }
}
