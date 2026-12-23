import './globals.css'
import { AuthProvider } from '@/components/AuthProvider'
import LayoutWrapper from '@/components/LayoutWrapper'

export const metadata = {
  title: 'ProLiga FC',
  description: 'Sua Master Liga online, sem WhatsApp no meio. Com resenha de verdade.',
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
      </body>
    </html>
  )
}