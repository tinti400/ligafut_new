import type { Metadata } from 'next'
import InstalarClient from './InstalarClient'

// Página pública de instalação do app (PWA): link divulgável no WhatsApp,
// Instagram e grupos. Sem login — quem recebe o link instala em segundos.
const TITULO = 'Instale a ProLiga FC no seu celular'
const DESCRICAO =
  'Ícone na tela inicial, abre direto na sua liga, sem caçar link no grupo. Grátis, sem loja de aplicativos.'

export const metadata: Metadata = {
  title: `${TITULO} | ProLiga FC`,
  description: DESCRICAO,
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: 'https://proliga-fc.vercel.app/instalar',
    siteName: 'ProLiga FC',
    locale: 'pt_BR',
    type: 'website',
    images: [
      {
        url: 'https://proliga-fc.vercel.app/og-instalar.png',
        width: 1080,
        height: 1350,
        alt: 'ProLiga FC — app no seu celular',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITULO,
    description: DESCRICAO,
    images: ['https://proliga-fc.vercel.app/og-instalar.png'],
  },
}

export default function InstalarPage() {
  return <InstalarClient />
}
