/* Service worker mínimo e seguro da ProLiga FC.
 *
 * Regra de ouro: NUNCA cachear dado autenticado nem API. Só entra no cache
 * asset estático imutável (chunks hasheados do Next, imagens, fontes) e a
 * página offline. Navegação é network-first: online sempre pega a versão
 * nova do site; offline cai na página offline (sem dado de ninguém).
 * Chamadas ao Supabase são cross-origin e nem passam por aqui.
 */
const CACHE = 'proliga-fc-shell-v1'
const PRECACHE = [
  '/offline.html',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/escudo-proliga-fc.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c)))
      )
      .then(() => self.clients.claim())
  )
})

function ehAssetEstatico(url) {
  if (url.pathname.startsWith('/_next/static/')) return true
  return /\.(?:png|jpe?g|webp|svg|ico|woff2?|ttf)$/i.test(url.pathname)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return // Supabase etc.: direto na rede
  if (url.pathname.startsWith('/api/')) return // API nunca cacheia
  if (url.searchParams.has('_rsc')) return // payload RSC nunca cacheia

  // Navegação: rede primeiro (versão nova sempre), offline mostra a página
  // offline — nunca uma tela logada velha.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE)
        return (await cache.match('/offline.html')) || Response.error()
      })
    )
    return
  }

  // Assets estáticos: cache-first (chunk hasheado é imutável; imagem da
  // marca muda raramente e o nome do cache versiona a troca).
  if (ehAssetEstatico(url)) {
    event.respondWith(
      caches.match(request).then((emCache) => {
        if (emCache) return emCache
        return fetch(request).then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copia))
          }
          return resposta
        })
      })
    )
  }
  // Todo o resto (JSON, manifest etc.): rede, sem cache.
})
