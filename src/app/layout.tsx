import type { Metadata, Viewport } from 'next'
import './globals.css'
import { AuthProvider } from '@/components/AuthProvider'
import LayoutWrapper from '@/components/LayoutWrapper'
import RegistrarPWA from '@/components/RegistrarPWA'

export const metadata: Metadata = {
  title: 'ProLiga FC',
  description:
    'Sua Master Liga online: gestão no site, resenha no grupo. Mercado, leilão, BID e jornal da rodada.',
  applicationName: 'ProLiga FC',
  appleWebApp: {
    capable: true,
    title: 'ProLiga FC',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  themeColor: '#020617',
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-black text-white antialiased">
        <AuthProvider>
          <LayoutWrapper>
            {children}
          </LayoutWrapper>
        </AuthProvider>
        <RegistrarPWA />
      </body>
    </html>
  )
}
