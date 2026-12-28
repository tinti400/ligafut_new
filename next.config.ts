import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'via.placeholder.com' },
      { protocol: 'https', hostname: 'cdn.sofifa.net' },
      { protocol: 'https', hostname: 'cdn-icons-png.flaticon.com' },
      // Fotos de jogadores (normalmente via /api/foto, liberado aqui também)
      { protocol: 'https', hostname: 'www.pesmaster.com' },
      { protocol: 'https', hostname: 'r2.thesportsdb.com' },
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'cdn3.futbin.com' },
      { protocol: 'https', hostname: 'cdn.futbin.com' },
    ],
  },
}

export default nextConfig
