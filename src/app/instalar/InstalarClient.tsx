'use client'

// Instalar a ProLiga FC (PWA) — página pública, mobile-first, um trabalho:
// a pessoa que recebeu o link instala o app em segundos. Botão grande usa o
// prompt nativo (beforeinstallprompt) quando o navegador oferece; senão,
// passo a passo do aparelho dela (Android/iOS), com aviso pra sair do
// navegador interno do Instagram/WhatsApp, que não instala.
import Link from 'next/link'
import { useEffect, useState } from 'react'

type EventoInstalacao = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Plataforma = 'android' | 'ios' | 'outro'

const URL_INSTALAR = 'https://proliga-fc.vercel.app/instalar'

function detectarPlataforma(ua: string): Plataforma {
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'outro'
}

function navegadorInterno(ua: string): string | null {
  if (/instagram/i.test(ua)) return 'Instagram'
  if (/whatsapp/i.test(ua)) return 'WhatsApp'
  if (/fban|fbav|fb_iab/i.test(ua)) return 'Facebook'
  if (/micromessenger|line\//i.test(ua)) return 'aplicativo'
  return null
}

export default function InstalarClient() {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null)
  const [plataforma, setPlataforma] = useState<Plataforma>('outro')
  const [interno, setInterno] = useState<string | null>(null)
  const [jaInstalado, setJaInstalado] = useState(false)
  const [instalou, setInstalou] = useState(false)
  const [copiou, setCopiou] = useState(false)
  const [aba, setAba] = useState<'android' | 'ios'>('android')

  useEffect(() => {
    const ua = navigator.userAgent
    const plat = detectarPlataforma(ua)
    setPlataforma(plat)
    setAba(plat === 'ios' ? 'ios' : 'android')
    setInterno(navegadorInterno(ua))
    setJaInstalado(
      window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as any).standalone === true
    )

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault()
      setEvento(e as EventoInstalacao)
    }
    const aoInstalar = () => {
      setEvento(null)
      setInstalou(true)
    }
    window.addEventListener('beforeinstallprompt', aoPoderInstalar)
    window.addEventListener('appinstalled', aoInstalar)
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPoderInstalar)
      window.removeEventListener('appinstalled', aoInstalar)
    }
  }, [])

  const instalar = async () => {
    if (!evento) {
      document
        .getElementById('passo-a-passo')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    await evento.prompt()
    const escolha = await evento.userChoice
    if (escolha.outcome === 'accepted') {
      setEvento(null)
      setInstalou(true)
    }
  }

  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(URL_INSTALAR)
      setCopiou(true)
      setTimeout(() => setCopiou(false), 2500)
    } catch {
      /* sem clipboard: a pessoa copia da barra de endereço */
    }
  }

  const pronto = jaInstalado || instalou

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#030812] text-white antialiased">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/hero-proliga.webp"
          alt=""
          className="h-full w-full object-cover object-[76%_top] opacity-45 sm:object-[center_top]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030812]/85 via-[#030812]/70 to-[#030812]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_85%_0%,rgba(250,204,21,0.20),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_10%_30%,rgba(34,255,136,0.12),transparent_65%)]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-col px-5 pb-14 pt-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/escudo-proliga-fc.png"
          alt="Escudo ProLiga FC"
          className="mx-auto h-28 w-28 rounded-[1.75rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)] ring-1 ring-yellow-300/40"
        />

        <h1 className="mt-6 text-center text-3xl font-black leading-tight">
          Instale a <span className="text-yellow-300">ProLiga FC</span> no seu
          celular
        </h1>
        <p className="mt-3 text-center text-base text-white/70">
          Grátis, sem loja de aplicativos e em menos de 1 minuto.
        </p>

        <ul className="mx-auto mt-6 space-y-2.5 text-[15px] font-semibold text-white/90">
          <li className="flex items-center gap-2.5">
            <span aria-hidden>📱</span> Ícone na tela inicial, igual app
          </li>
          <li className="flex items-center gap-2.5">
            <span aria-hidden>⚽</span> Abre direto na sua liga
          </li>
          <li className="flex items-center gap-2.5">
            <span aria-hidden>🔗</span> Sem caçar link no grupo toda vez
          </li>
        </ul>

        {interno && !pronto && (
          <div className="mt-7 rounded-2xl border border-yellow-300/40 bg-yellow-300/10 px-4 py-3.5 text-sm leading-relaxed text-yellow-100">
            <p className="font-black">⚠️ Você abriu pelo {interno}</p>
            <p className="mt-1 text-yellow-100/80">
              O navegador de dentro do {interno} não instala app. Copie o link
              abaixo e abra no {plataforma === 'ios' ? 'Safari' : 'Chrome'} do
              seu celular.
            </p>
            <button
              type="button"
              onClick={copiarLink}
              className="mt-3 w-full rounded-xl bg-yellow-300 px-4 py-2.5 text-sm font-black text-black transition hover:brightness-110"
            >
              {copiou ? '✅ Link copiado!' : 'Copiar o link de instalação'}
            </button>
          </div>
        )}

        {pronto ? (
          <div className="mt-8 rounded-2xl border border-emerald-300/40 bg-emerald-300/10 px-4 py-4 text-center">
            <p className="text-lg font-black text-emerald-200">
              ✅ App instalado!
            </p>
            <p className="mt-1 text-sm text-emerald-100/80">
              Procure o ícone da ProLiga FC na tela inicial do seu celular.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={instalar}
            className="mt-8 w-full rounded-2xl bg-gradient-to-r from-yellow-300 to-emerald-300 px-6 py-4 text-lg font-black text-black shadow-[0_18px_44px_rgba(250,204,21,0.25)] transition hover:brightness-110 active:scale-[0.99]"
          >
            📲 Instalar agora
          </button>
        )}

        <Link
          href="/inicio"
          className="mt-3.5 w-full rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-center text-base font-black text-white transition hover:bg-white/10"
        >
          Abrir a ProLiga FC
        </Link>

        {!pronto && (
          <section id="passo-a-passo" className="mt-10 scroll-mt-6">
            <h2 className="text-center text-lg font-black">
              {evento ? 'Se o botão não abrir, faz assim:' : 'Passo a passo'}
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/5 p-1.5">
              <button
                type="button"
                onClick={() => setAba('android')}
                aria-pressed={aba === 'android'}
                className={`rounded-xl px-4 py-2.5 text-sm font-black transition ${
                  aba === 'android'
                    ? 'bg-gradient-to-r from-yellow-300 to-emerald-300 text-black'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                🤖 Android
              </button>
              <button
                type="button"
                onClick={() => setAba('ios')}
                aria-pressed={aba === 'ios'}
                className={`rounded-xl px-4 py-2.5 text-sm font-black transition ${
                  aba === 'ios'
                    ? 'bg-gradient-to-r from-yellow-300 to-emerald-300 text-black'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                🍎 iPhone
              </button>
            </div>

            {aba === 'android' ? (
              <ol className="mt-5 space-y-3.5">
                {[
                  'Abra esta página no Chrome do seu celular.',
                  'Toque nos três pontinhos ⋮ no canto superior do Chrome.',
                  'Toque em “Instalar app” (ou “Adicionar à tela inicial”).',
                  'Confirme em “Instalar”. Pronto: o ícone fica na tela inicial.',
                ].map((passo, i) => (
                  <li key={passo} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-yellow-300 text-sm font-black text-black">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 text-[15px] leading-relaxed text-white/85">
                      {passo}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <ol className="mt-5 space-y-3.5">
                {[
                  'Abra esta página no Safari do seu iPhone.',
                  'Toque no botão Compartilhar (o quadrado com a seta pra cima).',
                  'Role e toque em “Adicionar à Tela de Início”.',
                  'Toque em “Adicionar”. Pronto: o ícone fica na tela inicial.',
                ].map((passo, i) => (
                  <li key={passo} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-yellow-300 text-sm font-black text-black">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 text-[15px] leading-relaxed text-white/85">
                      {passo}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        <p className="mt-12 text-center text-xs text-white/40">
          Gestão no site, resenha no grupo de WhatsApp. ⚽
        </p>
      </div>
    </main>
  )
}
