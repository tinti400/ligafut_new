'use client'

import { useEffect, useState } from 'react'
import Sidebar from '@/components/Sidebar'
import TopBar from '@/components/TopBar'
import { usePathname } from 'next/navigation'
import { Menu } from 'lucide-react'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao, lerTokenSessao, limparSessao, salvarSessao } from '@/utils/sessao'
import { lerTokenManager } from '@/utils/managerSessao'

// Isolamento: chamadas fetch('/api/...') da própria origem levam o token de
// sessão no header x-proliga-sessao, igual às chamadas Supabase do wrapper.
let fetchComSessaoInstalado = false
function instalarFetchComSessao() {
  if (fetchComSessaoInstalado || typeof window === 'undefined') return
  fetchComSessaoInstalado = true
  const fetchOriginal = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const mesmaOrigem = url.startsWith('/') || url.startsWith(window.location.origin)
      if (mesmaOrigem && url.includes('/api/')) {
        const token = lerTokenSessao() || lerTokenManager()
        if (token) {
          const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined))
          if (!headers.has('x-proliga-sessao')) headers.set('x-proliga-sessao', token)
          return fetchOriginal(input, { ...(init || {}), headers })
        }
      }
    } catch {}
    return fetchOriginal(input, init)
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const authPages = ['/Login', '/Cadastro', '/login', '/cadastro', '/inicio', '/vitrine', '/minhas-ligas', '/administrador', '/sou-jogador', '/instalar']
  const isAuthPage = authPages.includes(pathname) || pathname.startsWith('/torneios') || pathname.startsWith('/manager') || pathname.startsWith('/liga-das-ligas')

  useEffect(() => {
    instalarFetchComSessao()
  }, [])

  useEffect(() => {
    if (isAuthPage) return
    let vivo = true

    async function validarSessao() {
      const sessao = lerSessao()
      if (!sessao?.usuario) return
      // Sessão antiga (pré-isolamento) não tem token: o servidor não a
      // reconhece mais. Força um login novo, que emite o token.
      if (!lerTokenSessao()) {
        limparSessao()
        window.location.href = '/login'
        return
      }

      const { data, error } = await supabase.rpc('validar_sessao_usuario', {
        p_usuario: sessao.usuario,
        p_auth_version: sessao.auth_version ?? null,
      })
      if (!vivo || error || !data) return

      if (!data.ok) {
        limparSessao()
        window.location.href = '/login'
        return
      }

      // Sessões criadas antes do reset ganham a versão atual uma única vez.
      // Se houver temporária pendente, a RPC acima já derruba a sessão.
      if (!sessao.auth_version && typeof data.auth_version === 'number') {
        salvarSessao({ ...sessao, auth_version: data.auth_version })
      }
    }

    validarSessao()
    return () => {
      vivo = false
    }
  }, [isAuthPage, pathname])

  if (isAuthPage) {
    return (
      <main className="min-h-screen bg-black text-white">
        {children}
      </main>
    )
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#050505] text-white">
      <aside
        className={`
          relative z-30 h-screen shrink-0 transition-all duration-300
          ${sidebarOpen ? 'w-20 lg:w-72' : 'w-0 overflow-hidden'}
        `}
      >
        <Sidebar />
      </aside>

      <main className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#050505]">
        <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_top,#14532d_0%,#020617_45%,#000_100%)]" />
        <div className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(135deg,rgba(34,197,94,0.12),transparent_35%,rgba(250,204,21,0.08))]" />

        <div className="relative z-10 min-h-screen w-full overflow-x-hidden">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="fixed left-3 top-3 z-50 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black/70 text-white shadow-lg backdrop-blur transition hover:bg-green-600 lg:left-4 lg:top-4 lg:h-11 lg:w-11"
            title={sidebarOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            <Menu size={22} />
          </button>

          <TopBar />

          <div className="w-full px-3 py-3 sm:px-4 md:px-6 md:py-5">
            <div className="mx-auto w-full max-w-[1600px]">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
