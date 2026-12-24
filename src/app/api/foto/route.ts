import { NextRequest, NextResponse } from 'next/server'

const HOSTS = new Set(['cdn.sofifa.net', 'cdn3.futbin.com', 'cdn.futbin.com', 'www.pesmaster.com', 'r2.thesportsdb.com', 'upload.wikimedia.org'])

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url') || ''
  let parsed: URL
  try { parsed = new URL(url) } catch { return new NextResponse('bad url', { status: 400 }) }
  if (!HOSTS.has(parsed.hostname)) return new NextResponse('host not allowed', { status: 403 })

  const referer = parsed.hostname.includes('sofifa') ? 'https://sofifa.com/' : parsed.hostname.includes('pesmaster') ? 'https://www.pesmaster.com/' : 'https://www.futbin.com/'
  const res = await fetch(parsed.toString(), {
    headers: { Referer: referer, 'User-Agent': 'Mozilla/5.0' },
    next: { revalidate: 86400 },
  })
  if (!res.ok) return new NextResponse('upstream error', { status: res.status })

  const buf = await res.arrayBuffer()
  return new NextResponse(buf, {
    headers: {
      'Content-Type': res.headers.get('content-type') || 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  })
}
