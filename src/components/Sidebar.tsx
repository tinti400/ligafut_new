'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao, deslogar } from '@/utils/sessao'
import BotaoSair from '@/components/BotaoSair'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const HEADER_H = 74

const fmtBRL = (v: number) =>
  Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  })

type NavLinkProps = {
  href: string
  children: ReactNode
}

type MenuButtonProps = {
  icon: string
  label: string
  open: boolean
  onClick: () => void
}

export default function Sidebar() {
  const pathname = usePathname()

  const [isOpen, setIsOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [headerVisible, setHeaderVisible] = useState(true)

  const [abrirCompeticoes, setAbrirCompeticoes] = useState(true)
  const [abrirClube, setAbrirClube] = useState(true)
  const [abrirMercado, setAbrirMercado] = useState(true)
  const [abrirAdmin, setAbrirAdmin] = useState(false)

  const [logado, setLogado] = useState(false)
  const [usuario, setUsuario] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [nomeTime, setNomeTime] = useState('')
  const [saldo, setSaldo] = useState(0)
  const [moedas, setMoedas] = useState(0)

  useEffect(() => {
    try {
      const open = localStorage.getItem('sidebar_open')
      if (open !== null) {
        setIsOpen(open === '1')
      }

      const sessaoInicial = lerSessao()
      const nome = sessaoInicial?.nome_time || ''

      const saldoLS = Number(localStorage.getItem('saldo')) || 0
      setNomeTime(nome)
      setSaldo(saldoLS)
      // Moedas reais da carteira (localStorage 'moedas' nunca era gravado).
      try {
        const u = JSON.parse(localStorage.getItem('user') || 'null')
        if (u?.usuario_id) {
          supabase.from('carteiras').select('saldo').eq('id_usuario', String(u.usuario_id)).maybeSingle()
            .then(({ data }) => { if (data) setMoedas(Number(data.saldo || 0)) })
        }
      } catch {}

      // Saldo real do banco (localStorage 'saldo' nunca é gravado no login).
      const idTime = sessaoInicial?.time_id || null
      if (idTime) {
        supabase
          .from('times')
          .select('saldo')
          .eq('id', idTime)
          .maybeSingle()
          .then(({ data }) => {
            if (data) setSaldo(Number(data.saldo || 0))
          })
      }
      const sessao = lerSessao()
      setLogado(!!sessao)
      setUsuario(sessao?.usuario || '')
      setIsAdmin(sessao?.administrador === true)
    } catch {}
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('sidebar_open', isOpen ? '1' : '0')
    } catch {}
  }, [isOpen])

  const logout = deslogar

  const isActive = useCallback(
    (href: string) => {
      if (!pathname) return false
      if (href === '/') return pathname === '/'
      return pathname === href || pathname.startsWith(href + '/')
    },
    [pathname]
  )

  const saldoFmt = useMemo(() => fmtBRL(saldo), [saldo])

  const NavLink = ({ href, children }: NavLinkProps) => {
    const active = isActive(href)

    return (
      <Link
        href={href}
        onClick={() => setMobileOpen(false)}
        title={typeof children === 'string' ? children : undefined}
        className={[
          'flex min-h-[48px] flex-row items-center justify-start gap-3 rounded-xl px-3 py-2 text-left text-sm font-bold transition ring-1 ring-inset',
          active
            ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30 shadow-[inset_0_0_18px_rgba(16,185,129,0.08)]'
            : 'text-white/85 ring-white/10 hover:bg-white/10 hover:text-white',
        ].join(' ')}
      >
        {children}
      </Link>
    )
  }

  const MenuButton = ({ icon, label, open, onClick }: MenuButtonProps) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="flex min-h-[48px] w-full flex-row items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-black text-white/90 ring-1 ring-white/10 transition hover:bg-white/10"
    >
      <span className="flex items-center gap-2">
        <span className="text-xl">{icon}</span>
        <span className="text-left text-sm">{label}</span>
      </span>

      <span className="text-white/60">
        {open ? '▾' : '▸'}
      </span>
    </button>
  )

  const Item = ({ emoji, label, curto }: { emoji: string; label: string; curto?: string }) => (
    <>
      <span className="text-lg lg:text-xl">{emoji}</span>
      <span className="truncate text-sm">{label}</span>
    </>
  )

  return (
    <>
      <div
        className="fixed left-0 right-0 z-50 border-b border-white/10 bg-[#07111f]/85 shadow-[0_14px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl transition-transform duration-300"
        style={{
          height: HEADER_H,
          transform: headerVisible ? 'translateY(0)' : `translateY(-${HEADER_H}px)`,
        }}
      >
        <div className="mx-auto flex h-full max-w-[1500px] items-center justify-between gap-3 px-3">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} title="Abrir menu"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg text-white ring-1 ring-white/10 transition hover:bg-white/10 lg:hidden">☰</button>
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-11 w-11 shrink-0 rounded-2xl object-cover ring-1 ring-yellow-300/30" />

            <div className="hidden leading-tight sm:block">
              <div className="text-sm font-black tracking-wide text-white">ProLiga FC</div>
              <div className="text-[11px] text-white/50">Master Liga Online</div>
            </div>
          </div>

          <div className="hidden xl:flex items-center gap-3">
            <div className="rounded-xl bg-white/5 px-3 py-2 text-xs font-black text-sky-300 ring-1 ring-white/10">
              🪙 {moedas}
            </div>

            <div className="rounded-xl bg-white/5 px-3 py-2 text-xs font-black text-emerald-300 ring-1 ring-white/10">
              {saldoFmt}
            </div>
          </div>

          {logado && <BotaoSair className="shrink-0" />}

          <button
            type="button"
            onClick={() => setHeaderVisible(!headerVisible)}
            className="grid h-10 w-10 place-items-center rounded-xl text-white ring-1 ring-white/10 transition hover:bg-white/10"
            title={headerVisible ? 'Ocultar topo' : 'Mostrar topo'}
          >
            {headerVisible ? '▲' : '▼'}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <button type="button" aria-label="Fechar menu" onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" />
      )}
      <aside
        className={[
          'fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-col justify-between border-r border-white/10 text-white transition-transform duration-300 lg:static lg:z-auto lg:translate-x-0',
          'bg-[#07111f]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          isOpen ? 'lg:w-72' : 'lg:w-20',
        ].join(' ')}
        style={{
          paddingTop: (headerVisible ? HEADER_H : 0) + 12,
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.13),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.12),transparent_32%)]" />

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden px-3 pt-3">
          <div className="mb-3 flex shrink-0 items-center justify-center lg:justify-between">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="grid h-10 w-10 place-items-center rounded-xl text-white ring-1 ring-white/10 transition hover:bg-white/10"
              title={isOpen ? 'Recolher menu' : 'Expandir menu'}
            >
              <span className="hidden lg:inline">{isOpen ? '←' : '☰'}</span>
              <span className="lg:hidden">☰</span>
            </button>

            {isOpen && (
              <div className="hidden rounded-xl bg-white/5 px-3 py-2 text-xs font-black ring-1 ring-white/10 lg:block">
                Menu Principal
              </div>
            )}
          </div>

          {isOpen && (
            <div className="mb-3 hidden shrink-0 rounded-2xl bg-emerald-500/10 p-3 ring-1 ring-emerald-400/25 lg:block">
              <div className="text-[11px] text-white/50">{isAdmin && !nomeTime ? 'Administrador' : 'Time logado'}</div>
              <div className="truncate text-sm font-black">
                {logado ? nomeTime || (isAdmin ? 'Sem clube vinculado' : 'Sem clube ainda') : 'Não logado'}
              </div>
              {usuario && <div className="truncate text-[11px] font-bold text-white/50">@{usuario}</div>}
            </div>
          )}

          <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden pr-1 pb-4 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/20">
            {!logado && (
              <NavLink href="/login">
                <Item emoji="🔑" label="Login" />
              </NavLink>
            )}

            <NavLink href="/inicio">
              <Item emoji="🚪" label="Início" />
            </NavLink>
            <NavLink href="/">
              <Item emoji="🏠" label="Painel" />
            </NavLink>
            <NavLink href="/vitrine">
              <Item emoji="🏟️" label="Vitrine de Ligas" curto="Vitrine" />
            </NavLink>
            <NavLink href="/liga-das-ligas">
              <Item emoji="🏆" label="Liga das Ligas" curto="Ranking" />
            </NavLink>
            <NavLink href="/minhas-ligas">
              <Item emoji="👑" label="Minhas Ligas" curto="Ligas" />
            </NavLink>

            <MenuButton
              icon="🏆"
              label="Ligas"
              open={abrirCompeticoes}
              onClick={() => setAbrirCompeticoes(!abrirCompeticoes)}
            />

            {abrirCompeticoes && (
              <div className="space-y-2 pl-0 lg:pl-2">
                <NavLink href="/jogos">
                  <Item emoji="📅" label="Jogos" />
                </NavLink>

                <NavLink href="/jornal">
                  <Item emoji="📰" label="Jornal da rodada" curto="Jornal" />
                </NavLink>

                <NavLink href="/classificacao">
                  <Item emoji="📊" label="Classificação" curto="Tabela" />
                </NavLink>

                <NavLink href="/liga/artilharia">
                  <Item emoji="⚽" label="Artilharia Liga" curto="Gols Liga" />
                </NavLink>

                <NavLink href="/liga/assistencias">
                  <Item emoji="🎯" label="Assistências Liga" curto="Assist. Liga" />
                </NavLink>

                <NavLink href="/copa">
                  <Item emoji="🏆" label="Copa" curto="Copa" />
                </NavLink>

                <NavLink href="/copa/artilharia">
                  <Item emoji="⚽" label="Artilharia Copa" curto="Gols Copa" />
                </NavLink>

                <NavLink href="/copa/assistencias">
                  <Item emoji="🎯" label="Assistências Copa" curto="Assist. Copa" />
                </NavLink>

              </div>
            )}

            <MenuButton
              icon="👑"
              label="Clube"
              open={abrirClube}
              onClick={() => setAbrirClube(!abrirClube)}
            />

            {abrirClube && (
              <div className="space-y-2 pl-0 lg:pl-2">
                <NavLink href="/elenco">
                  <Item emoji="👥" label="Elenco" />
                </NavLink>

                <NavLink href="/financeiro">
                  <Item emoji="📊" label="Financeiro" curto="Finanças" />
                </NavLink>


                <NavLink href="/banco">
                  <Item emoji="🏦" label="Banco" />
                </NavLink>

                <NavLink href="/elenco/patrocinios">
                  <Item emoji="🤝" label="Patrocínios" curto="Patroc." />
                </NavLink>

                <NavLink href="/estadio">
                  <Item emoji="🏟️" label="Estádio" />
                </NavLink>
              </div>
            )}

            <MenuButton
              icon="💸"
              label="Mercado"
              open={abrirMercado}
              onClick={() => setAbrirMercado(!abrirMercado)}
            />

            {abrirMercado && (
              <div className="space-y-2 pl-0 lg:pl-2">
                <NavLink href="/mercado">
                  <Item emoji="💸" label="Mercado" />
                </NavLink>

                <NavLink href="/negociacoes">
                  <Item emoji="🤝" label="Negociações" curto="Negoc." />
                </NavLink>

                <NavLink href="/propostas_recebidas">
                  <Item emoji="📥" label="Propostas Recebidas" curto="Recebidas" />
                </NavLink>

                <NavLink href="/propostas_enviadas">
                  <Item emoji="📤" label="Propostas Enviadas" curto="Enviadas" />
                </NavLink>

                <NavLink href="/leilao">
                  <Item emoji="🎯" label="Leilão de Jogadores" curto="Leilão" />
                </NavLink>

                <NavLink href="/leilao/evento">
                  <Item emoji="🎙️" label="Evento de Leilão ao Vivo" curto="Evento" />
                </NavLink>
              </div>
            )}

            <NavLink href="/BID">
              <Item emoji="📰" label="BID" />
            </NavLink>

            <NavLink href="/moedas">
              <Item emoji="🪙" label="Moedas" />
            </NavLink>

            <NavLink href="/regras">
              <Item emoji="📖" label="Regras" />
            </NavLink>

            {isAdmin && (<>
            <MenuButton
              icon="🛠️"
              label="Admin"
              open={abrirAdmin}
              onClick={() => setAbrirAdmin(!abrirAdmin)}
            />

            {abrirAdmin && (
              <div className="space-y-2 pl-0 lg:pl-2">
                <NavLink href="/admin">
                  <Item emoji="🗂️" label="Administração Geral" curto="Admin" />
                </NavLink>

                <NavLink href="/admin/times">
                  <Item emoji="📝" label="Times" />
                </NavLink>

                <NavLink href="/admin/painel_times">
                  <Item emoji="📋" label="Painel Times" />
                </NavLink>

                <NavLink href="/admin/base-jogadores">
                  <Item emoji="🗃️" label="Jogadores Base" curto="Base" />
                </NavLink>

                <NavLink href="/admin/leilao">
                  <Item emoji="🎯" label="Admin Leilão" curto="Leilão" />
                </NavLink>

                <NavLink href="/admin/leiloes_finalizados">
                  <Item emoji="📜" label="Leilões Finalizados" curto="Finalizados" />
                </NavLink>
              </div>
            )}
            </>)}
          </nav>
        </div>

        <div className="relative shrink-0 space-y-2 border-t border-white/10 p-3">
          {isOpen && (
            <div className="hidden rounded-2xl bg-white/5 p-3 text-xs ring-1 ring-white/10 lg:block">
              <div className="text-white/50">Caixa do clube</div>
              <div className="mt-1 font-black text-emerald-300">{saldoFmt}</div>
            </div>
          )}

          {logado ? (
            <div className="space-y-1.5">
              {usuario && (
                <div className="truncate px-1 text-center text-[11px] font-bold text-white/50 lg:text-left">
                  Logado como @{usuario}
                </div>
              )}
              <button
                type="button"
                onClick={logout}
                title={usuario ? `Sair da conta @${usuario}` : 'Sair'}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-3 py-2 text-sm font-black text-white transition hover:bg-rose-500"
              >
                🚪 Sair
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-black text-white transition hover:bg-emerald-500"
            >
              🔑 Entrar
            </Link>
          )}
        </div>
      </aside>
    </>
  )
}
