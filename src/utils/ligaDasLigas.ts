// Liga das Ligas — Ranking Nacional de Técnicos.
// Regras (motor no banco, scripts/migracao-liga-das-ligas.sql):
// temporada de 30 dias; vitória 10, empate 4, +1 por gol, título de liga
// 100, título de copa 60; só liga oficial e só contra técnico real; teto de
// 6 jogos pontuáveis por técnico por dia. Overall: base 70 +
// min(22, floor(pontos/12)) + forma dos últimos 5 (V +1, E 0, D -1),
// piso 50, teto 99. Público só agregado via RPC (nome/clube/liga/pontos).
import { createClient } from '@/lib/supabaseLiga'

export const supabaseLdl = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export type LdlTemporada = {
  numero: number
  inicio: string
  fim: string
  dias_restantes: number
  campeao_anterior: { tecnico: string; pontos: number; temporada: number } | null
}

export type LdlTecnico = {
  posicao?: number | null
  usuario_id: number
  tecnico: string
  clube: string | null
  liga: string | null
  base: string | null
  pontos: number
  jogos: number
  vitorias: number
  empates: number
  derrotas: number
  gols: number
  titulos: number
  forma: string[]
  overall: number
}

export type LdlCard = LdlTecnico & {
  ultimos: { resultado: string; pontos: number; origem: string; dia: string }[]
}

export async function buscarRanking(): Promise<{
  temporada: LdlTemporada
  ligasOficiais: number
  ranking: LdlTecnico[]
} | null> {
  const { data, error } = await supabaseLdl.rpc('ldl_ranking')
  if (error || !data?.ok) return null
  return {
    temporada: data.temporada,
    ligasOficiais: data.ligas_oficiais ?? 0,
    ranking: data.ranking ?? [],
  }
}

export async function buscarCard(usuarioId: number): Promise<{
  temporada: LdlTemporada
  card: LdlCard
} | { erro: string }> {
  const { data, error } = await supabaseLdl.rpc('ldl_card', { p_usuario_id: usuarioId })
  if (error) return { erro: 'Não foi possível carregar o card agora.' }
  if (!data?.ok) return { erro: data?.erro || 'Card não encontrado.' }
  return { temporada: data.temporada, card: data.card }
}

/** Faixa visual da carta pelo overall: bronze/prata/ouro/lenda. */
export function faixaOverall(overall: number) {
  if (overall >= 88) return { nome: 'LENDA', cor: '#facc15', cor2: '#22ff88' }
  if (overall >= 80) return { nome: 'OURO', cor: '#fbbf24', cor2: '#f59e0b' }
  if (overall >= 74) return { nome: 'PRATA', cor: '#e2e8f0', cor2: '#94a3b8' }
  return { nome: 'BRONZE', cor: '#f59e0b', cor2: '#b45309' }
}

export function nomeBaseLdl(base: string | null) {
  if (base === 'ea_fc') return 'EA FC'
  if (base === 'efootball') return 'eFootball'
  return base || ''
}

/**
 * Gera a imagem compartilhável do card (1080x1350, formato Stories/feed)
 * desenhando no canvas do navegador. Sem foto de jogador: identidade
 * ProLiga (azul-marinho, dourado, verde neon), carta do técnico.
 */
export async function gerarPngCard(
  card: LdlCard,
  temporada: LdlTemporada
): Promise<Blob | null> {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const faixa = faixaOverall(card.overall)

  // Fundo azul-marinho com brilho dourado/neon
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#04101f')
  bg.addColorStop(0.55, '#071a30')
  bg.addColorStop(1, '#030812')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.85, 0, 50, W * 0.85, 0, 700)
  glow.addColorStop(0, 'rgba(250,204,21,0.35)')
  glow.addColorStop(1, 'rgba(250,204,21,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  const glow2 = ctx.createRadialGradient(0, H, 50, 0, H, 700)
  glow2.addColorStop(0, 'rgba(34,255,136,0.22)')
  glow2.addColorStop(1, 'rgba(34,255,136,0)')
  ctx.fillStyle = glow2
  ctx.fillRect(0, 0, W, H)

  // Moldura da carta
  const m = 56
  ctx.strokeStyle = faixa.cor
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.roundRect(m, m, W - 2 * m, H - 2 * m, 48)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(34,255,136,0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(m + 16, m + 16, W - 2 * m - 32, H - 2 * m - 32, 38)
  ctx.stroke()

  const fonte = (peso: number, tamanho: number) =>
    `${peso} ${tamanho}px Arial, Helvetica, sans-serif`
  ctx.textAlign = 'center'

  // Selo
  ctx.fillStyle = '#22ff88'
  ctx.beginPath()
  ctx.roundRect(W / 2 - 250, 110, 500, 64, 32)
  ctx.fill()
  ctx.fillStyle = '#04140a'
  ctx.font = fonte(900, 34)
  ctx.fillText('LIGA DAS LIGAS', W / 2, 153)

  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = fonte(700, 30)
  ctx.fillText(
    `TEMPORADA ${temporada.numero} · RANKING NACIONAL DE TÉCNICOS`,
    W / 2,
    228
  )

  // Overall gigante
  ctx.fillStyle = faixa.cor
  ctx.font = fonte(900, 300)
  ctx.fillText(String(card.overall), W / 2, 520)
  ctx.fillStyle = '#ffffff'
  ctx.font = fonte(900, 40)
  ctx.fillText(`OVERALL · ${faixa.nome}`, W / 2, 585)

  // Nome do técnico (reduz se for longo)
  let tamNome = 92
  ctx.font = fonte(900, tamNome)
  while (ctx.measureText(card.tecnico.toUpperCase()).width > W - 200 && tamNome > 40) {
    tamNome -= 6
    ctx.font = fonte(900, tamNome)
  }
  ctx.fillStyle = '#ffffff'
  ctx.fillText(card.tecnico.toUpperCase(), W / 2, 710)

  ctx.fillStyle = '#fde68a'
  ctx.font = fonte(800, 44)
  const clubeLiga = [card.clube, card.liga].filter(Boolean).join(' · ')
  ctx.fillText(clubeLiga || 'Técnico ProLiga FC', W / 2, 775)

  // Posição + pontos
  ctx.fillStyle = '#22ff88'
  ctx.font = fonte(900, 64)
  ctx.fillText(
    card.posicao ? `#${card.posicao} DO BRASIL` : 'EM BUSCA DO TOPO',
    W / 2,
    885
  )
  ctx.fillStyle = '#ffffff'
  ctx.font = fonte(800, 42)
  ctx.fillText(`${card.pontos} pontos na temporada`, W / 2, 945)

  // Estatísticas
  const stats: [string, string][] = [
    ['JOGOS', String(card.jogos)],
    ['VITÓRIAS', String(card.vitorias)],
    ['GOLS', String(card.gols)],
    ['TÍTULOS', String(card.titulos)],
  ]
  const larguraCelula = (W - 240) / 4
  stats.forEach(([rotulo, valor], i) => {
    const x = 120 + larguraCelula * i + larguraCelula / 2
    ctx.fillStyle = faixa.cor
    ctx.font = fonte(900, 58)
    ctx.fillText(valor, x, 1065)
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.font = fonte(700, 24)
    ctx.fillText(rotulo, x, 1105)
  })

  // Forma (últimos resultados)
  if (card.forma?.length) {
    ctx.font = fonte(900, 34)
    const texto = card.forma.slice(0, 5).join('  ')
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText(`FORMA  ${texto}`, W / 2, 1175)
  }

  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.font = fonte(800, 32)
  ctx.fillText('PROLIGA FC · proliga-fc.vercel.app/liga-das-ligas', W / 2, 1255)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
