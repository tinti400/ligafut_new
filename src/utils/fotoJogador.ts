/** Sofifa/Futbin bloqueiam hotlink por referer: fotos desses hosts passam pelo proxy do site. */
export function proxyFoto(url?: string | null): string {
  const limpa = String(url || '').trim()
  if (!limpa || limpa === 'null' || limpa === 'undefined') return '/player-placeholder.png'
  if (limpa.includes('cdn.sofifa.net') || limpa.includes('futbin.com')) {
    return `/api/foto?url=${encodeURIComponent(limpa)}`
  }
  return limpa.startsWith('http://') ? limpa.replace('http://', 'https://') : limpa
}
