import { NextRequest, NextResponse } from 'next/server'
import { rateLimitMemoria, ipDoRequest } from '@/lib/sessaoServidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HOSTS = new Set(['cdn.sofifa.net', 'cdn3.futbin.com', 'cdn.futbin.com', 'www.pesmaster.com', 'r2.thesportsdb.com', 'upload.wikimedia.org'])
const MAX_BYTES = 5_000_000
const TIMEOUT_MS = 8_000

function urlPermitida(bruta: string): URL | null {
  let parsed: URL
  try { parsed = new URL(bruta) } catch { return null }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password || parsed.port) return null
  if (!HOSTS.has(parsed.hostname)) return null
  return parsed
}

export async function GET(req: NextRequest) {
  if (!rateLimitMemoria(`foto:${ipDoRequest(req)}`, 600, 60_000)) {
    return new NextResponse('rate limited', { status: 429 })
  }
  let atual = urlPermitida(req.nextUrl.searchParams.get('url') || '')
  if (!atual) return new NextResponse('host not allowed', { status: 403 })

  // Redirect manual revalidado contra a allowlist (antes seguia pra qualquer host).
  let res: Response | null = null
  for (let salto = 0; salto <= 3; salto++) {
    const referer = atual.hostname.includes('sofifa') ? 'https://sofifa.com/' : atual.hostname.includes('pesmaster') ? 'https://www.pesmaster.com/' : 'https://www.futbin.com/'
    try {
      res = await fetch(atual.toString(), {
        headers: { Referer: referer, 'User-Agent': 'Mozilla/5.0' },
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      return new NextResponse('upstream error', { status: 502 })
    }
    if (res.status >= 300 && res.status < 400) {
      const destino = res.headers.get('location')
      await res.body?.cancel().catch(() => undefined)
      let proxima: URL | null = null
      if (destino) {
        try { proxima = urlPermitida(new URL(destino, atual).toString()) } catch { proxima = null }
      }
      if (!proxima || salto === 3) return new NextResponse('redirect not allowed', { status: 403 })
      atual = proxima
      continue
    }
    break
  }
  if (!res || !res.ok) return new NextResponse('upstream error', { status: res?.status || 502 })

  const contentType = res.headers.get('content-type') || ''
  if (!contentType.startsWith('image/')) return new NextResponse('not an image', { status: 502 })
  const tamanho = Number(res.headers.get('content-length') || 0)
  if (tamanho > MAX_BYTES) return new NextResponse('image too large', { status: 502 })

  const buf = await res.arrayBuffer()
  if (buf.byteLength > MAX_BYTES) return new NextResponse('image too large', { status: 502 })
  return new NextResponse(buf, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  })
}
