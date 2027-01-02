// src/app/api/img/route.ts
import { NextRequest } from 'next/server'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['cdn.sofifa.net'])
const MAX_BYTES = 5_000_000
const TIMEOUT_MS = 8_000

// Rate-limit best effort em memória (edge: por isolate). Não importa o
// helper de sessão aqui pra não arrastar supabase-js pro runtime edge.
const janelas = new Map<string, number[]>()
function rateLimit(chave: string, maximo: number, janelaMs: number): boolean {
  const agora = Date.now()
  const recentes = (janelas.get(chave) || []).filter((t) => agora - t < janelaMs)
  if (recentes.length >= maximo) return false
  recentes.push(agora)
  janelas.set(chave, recentes)
  return true
}

function urlPermitida(bruta: string): URL | null {
  let parsed: URL
  try { parsed = new URL(bruta) } catch { return null }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password || parsed.port) return null
  if (!ALLOWED.has(parsed.hostname)) return null
  return parsed
}

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'sem-ip'
  if (!rateLimit(`img:${ip}`, 600, 60_000)) return new Response('rate limited', { status: 429 })

  const u = req.nextUrl.searchParams.get('u')
  if (!u) return new Response('Missing "u"', { status: 400 })

  let atual = urlPermitida(u)
  if (!atual) return new Response('Host not allowed', { status: 403 })

  // Redirect manual revalidado contra a allowlist (antes seguia pra qualquer host).
  let upstream: Response | null = null
  for (let salto = 0; salto <= 3; salto++) {
    try {
      upstream = await fetch(atual.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
          'Referer': 'https://sofifa.com/',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      return new Response('Upstream error', { status: 502 })
    }
    if (upstream.status >= 300 && upstream.status < 400) {
      const destino = upstream.headers.get('location')
      await upstream.body?.cancel().catch(() => undefined)
      let proxima: URL | null = null
      if (destino) {
        try { proxima = urlPermitida(new URL(destino, atual).toString()) } catch { proxima = null }
      }
      if (!proxima || salto === 3) return new Response('Redirect not allowed', { status: 403 })
      atual = proxima
      continue
    }
    break
  }

  if (!upstream || !upstream.ok || !upstream.body) {
    return new Response(`Upstream error: ${upstream?.status ?? 502}`, { status: upstream?.status ?? 502 })
  }

  const ct = upstream.headers.get('content-type') ?? ''
  if (!ct.startsWith('image/')) return new Response('Not an image', { status: 502 })
  const tamanho = Number(upstream.headers.get('content-length') || 0)
  if (tamanho > MAX_BYTES) return new Response('Image too large', { status: 502 })

  const buf = await upstream.arrayBuffer()
  if (buf.byteLength > MAX_BYTES) return new Response('Image too large', { status: 502 })
  return new Response(buf, {
    headers: {
      'content-type': ct,
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
    },
  })
}
