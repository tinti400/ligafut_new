// Torneios rápidos ProLiga — tipos e helpers compartilhados.
// Clubes já prontos sorteados pros participantes, separados da Master Liga.
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao, type Sessao } from '@/utils/sessao'

export const supabaseTorneio = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export type Torneio = {
  id: string
  nome: string
  organizacao: string
  modo: 'ultimate_team' | 'times_normais'
  vagas: number
  taxa: number
  whatsapp_pagamento?: string | null
  prazo_inscricao?: string | null
  prazo_fase1?: string | null
  prazo_fase2?: string | null
  prazo_fase3?: string | null
  fase: string
  status: string
  criado_por?: string | null
  formato?: string | null
  jogo?: string | null
  liga_nome?: string | null
  clubes_liga?: { nome: string; jogadores: number; overall: number }[] | null
  created_at: string
}

export type Inscricao = {
  id: string
  torneio_id: string
  usuario: string
  nome?: string | null
  gamertag?: string | null
  contato?: string | null
  codigo: string
  status: 'pendente' | 'confirmada' | 'recusada'
  pote?: number | null
  bloco?: number | null
  grupo?: string | null
  clube_sorteado?: string | null
  created_at: string
}

export type JogoTorneioRow = {
  id: string
  torneio_id: string
  fase: string
  bloco?: number | null
  grupo?: string | null
  confronto?: string | null
  etapa?: string | null
  mandante_id: string
  visitante_id: string
  gols_mandante?: number | null
  gols_visitante?: number | null
  foto_url?: string | null
  status: string
  prazo?: string | null
  wo_manifestacao_por?: string | null
  wo_motivo?: string | null
  wo_vencedor_id?: string | null
  wo_decisao?: string | null
  historico?: unknown[]
  created_at: string
}

export const NOME_MODO: Record<string, string> = {
  ultimate_team: 'Ultimate Team',
  times_normais: 'Times Normais',
}

export const NOME_FASE: Record<string, string> = {
  inscricoes: 'Inscrições abertas',
  sorteio: 'Sorteio dos clubes',
  pontos_corridos: 'Pontos corridos',
  grupos: 'Fase de grupos',
  dezesseis_avos: '16-avos de final',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semifinal: 'Semifinal',
  final: 'Final',
  encerrado: 'Encerrado',
}

export const NOME_JOGO: Record<string, string> = {
  efootball: 'eFootball',
  eafc: 'EA FC',
}

export function ehAdminTorneio(sessao: Sessao | null): boolean {
  if (!sessao) return false
  return sessao.administrador === true || sessao.papel_torneio === 'admin_torneio'
}

export function sessaoAtual(): Sessao | null {
  return lerSessao()
}

export function formatarDataHora(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function linkWhatsAppInscricao(torneio: Torneio, inscricao: Inscricao): string {
  const numero = (torneio.whatsapp_pagamento || '').replace(/\D/g, '')
  const comDdi = numero.length <= 11 ? `55${numero}` : numero
  const msg = [
    `Olá! Quero confirmar minha inscrição no torneio ${torneio.nome} (${NOME_MODO[torneio.modo]}).`,
    `Jogador: ${inscricao.nome || inscricao.usuario} (${inscricao.usuario})`,
    inscricao.gamertag ? `Gamertag: ${inscricao.gamertag}` : '',
    `Taxa: R$ ${Number(torneio.taxa).toFixed(2).replace('.', ',')}`,
    `Código do pedido: ${inscricao.codigo}`,
    'Vou transferir e mando o comprovante aqui.',
  ].filter(Boolean).join('\n')
  return `https://wa.me/${comDdi}?text=${encodeURIComponent(msg)}`
}

/** Redimensiona a foto do placar no navegador e devolve dataURL JPEG leve. */
export function fotoParaDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      try {
        const max = 900
        const escala = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * escala)
        canvas.height = Math.round(img.height * escala)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('canvas')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        URL.revokeObjectURL(url)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      } catch (e) {
        URL.revokeObjectURL(url)
        reject(e)
      }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagem')) }
    img.src = url
  })
}
