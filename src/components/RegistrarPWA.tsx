'use client'

// Registra o service worker (só produção) e mostra o convite discreto de
// instalação: chip no rodapé, só em telas de uso logado (nunca na entrada),
// só quando dá pra instalar (Android com prompt, ou iOS com instrução),
// some pra sempre se a pessoa fechar e nunca aparece já instalado.
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

type EventoInstalacao = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const TELAS_COM_CONVITE = ['/minhas-ligas', '/jornal', '/elenco', '/classificacao']
const CHAVE_FECHOU = 'proliga_instalar_fechou'

export default function RegistrarPWA() {
  const pathname = usePathname()
  const [evento, setEvento] = useState<EventoInstalacao | null>(null)
  const [ehIOS, setEhIOS] = useState(false)
  const [fechou, setFechou] = useState(true) // começa escondido até conferir

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        /* sem SW o site segue normal */
      })
    }

    const jaInstalado =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true
    if (jaInstalado) return

    try {
      setFechou(localStorage.getItem(CHAVE_FECHOU) === '1')
    } catch {
      setFechou(false)
    }

    const ua = navigator.userAgent
    setEhIOS(/iphone|ipad|ipod/i.test(ua) && !(window as any).MSStream)

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault()
      setEvento(e as EventoInstalacao)
    }
    const aoInstalar = () => setEvento(null)
    window.addEventListener('beforeinstallprompt', aoPoderInstalar)
    window.addEventListener('appinstalled', aoInstalar)
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPoderInstalar)
      window.removeEventListener('appinstalled', aoInstalar)
    }
  }, [])

  const fechar = () => {
    setFechou(true)
    try {
      localStorage.setItem(CHAVE_FECHOU, '1')
    } catch {
      /* sem storage, só fecha agora */
    }
  }

  const instalar = async () => {
    if (!evento) return
    await evento.prompt()
    const escolha = await evento.userChoice
    if (escolha.outcome === 'accepted') setEvento(null)
  }

  const naTelaCerta = TELAS_COM_CONVITE.some(
    (tela) => pathname === tela || pathname.startsWith(`${tela}/`)
  )
  if (fechou || !naTelaCerta || (!evento && !ehIOS)) return null

  return (
    <div
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-yellow-300/30 bg-[#07111f]/95 px-3.5 py-3 shadow-[0_18px_44px_rgba(0,0,0,0.55)] backdrop-blur-xl"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon-192.png"
        alt=""
        className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-yellow-300/40"
      />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-black text-white">Instalar a ProLiga FC</p>
        <p className="text-xs text-white/60">
          {evento
            ? 'Abre igual app, direto da tela inicial.'
            : 'Toque em Compartilhar e depois em “Adicionar à Tela de Início”.'}
        </p>
      </div>
      {evento && (
        <button
          type="button"
          onClick={instalar}
          className="shrink-0 rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-300 px-3.5 py-2.5 text-sm font-black text-black transition hover:brightness-110"
        >
          Instalar
        </button>
      )}
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar convite de instalação"
        className="shrink-0 rounded-lg px-2 py-1 text-lg font-black text-white/50 transition hover:bg-white/10 hover:text-white"
      >
        ×
      </button>
    </div>
  )
}
