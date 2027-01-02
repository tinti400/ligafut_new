import type { MetadataRoute } from 'next'

// PWA instalável da ProLiga FC: escudo PL dourado/verde sobre azul-marinho.
// Ícones gerados a partir de public/escudo-proliga-fc.png (192/512/maskable).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ProLiga FC',
    short_name: 'ProLiga FC',
    description:
      'Sua Master Liga online: gestão no site, resenha no grupo. Mercado, leilão, BID, jornal da rodada e Liga das Ligas.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#020617',
    theme_color: '#020617',
    categories: ['sports', 'games', 'entertainment'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
