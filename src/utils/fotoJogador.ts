/**
 * Fotos de jogadores vêm de hosts externos (Sofifa/Futbin/PESMaster/
 * TheSportsDB/Wikimedia). Esses hosts bloqueiam hotlink por referer e,
 * pior, não estão nos domínios do next/image — a foto era rejeitada e
 * caía no placeholder escuro (retângulo vazio na tela de proposta).
 * Por isso toda foto desses hosts passa pelo proxy do próprio site.
 */
const HOSTS_PROXY = [
  'cdn.sofifa.net',
  'futbin.com',
  'pesmaster.com',
  'thesportsdb.com',
  'upload.wikimedia.org',
]

export function proxyFoto(url?: string | null): string {
  const limpa = String(url || '').trim()
  if (!limpa || limpa === 'null' || limpa === 'undefined') return '/player-placeholder.png'
  if (limpa.startsWith('/')) return limpa
  const https = limpa.startsWith('http://') ? limpa.replace('http://', 'https://') : limpa
  if (HOSTS_PROXY.some((host) => https.includes(host))) {
    return `/api/foto?url=${encodeURIComponent(https)}`
  }
  return https
}

/** Iniciais do jogador pro fallback quando não há foto (nunca retângulo vazio). */
export function iniciaisJogador(nome?: string | null): string {
  const partes = String(nome || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (partes.length === 0) return '⚽'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}
