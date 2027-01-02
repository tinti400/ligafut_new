'use client'

// Card público do técnico na Liga das Ligas + imagem compartilhável (PNG
// 1080x1350 gerada no navegador, pronta pro WhatsApp/Stories).
import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import CartaTecnico from '@/components/CartaTecnico'
import {
  buscarCard,
  gerarPngCard,
  type LdlCard,
  type LdlTemporada,
} from '@/utils/ligaDasLigas'

const ROTULO_ORIGEM: Record<string, string> = {
  jogo_liga: 'Liga',
  jogo_copa: 'Copa',
  titulo_liga: '🏆 Título da liga',
  titulo_copa: '🏆 Título da copa',
}

export default function CardTecnicoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const [temporada, setTemporada] = useState<LdlTemporada | null>(null)
  const [card, setCard] = useState<LdlCard | null>(null)
  const [erro, setErro] = useState('')
  const [gerando, setGerando] = useState(false)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const usuarioId = Number(id)
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      setErro('Card não encontrado.')
      return
    }
    buscarCard(usuarioId).then((r) => {
      if ('erro' in r) return setErro(r.erro)
      setTemporada(r.temporada)
      setCard(r.card)
    })
  }, [id])

  async function baixarPng() {
    if (!card || !temporada || gerando) return
    setGerando(true)
    setAviso('')
    try {
      const blob = await gerarPngCard(card, temporada)
      if (!blob) throw new Error('png')
      const arquivo = new File(
        [blob],
        `card-${card.tecnico.toLowerCase().replace(/\s+/g, '-')}-liga-das-ligas.png`,
        { type: 'image/png' }
      )
      // Celular: folha de compartilhamento (WhatsApp/Stories) quando houver.
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({
          files: [arquivo],
          title: `${card.tecnico} na Liga das Ligas`,
          text: `Overall ${card.overall}${card.posicao ? ` · #${card.posicao} do Brasil` : ''} na Liga das Ligas da ProLiga FC 🏆`,
        })
        setAviso('Card compartilhado! 🔥')
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = arquivo.name
        a.click()
        URL.revokeObjectURL(url)
        setAviso('PNG baixado — manda no grupo! 🔥')
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        setAviso('Não foi possível gerar a imagem agora.')
      }
    } finally {
      setGerando(false)
    }
  }

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#030812] text-white antialiased">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <img
          src="/hero-proliga.webp"
          alt=""
          className="h-full w-full object-cover object-[76%_top] opacity-40 sm:object-[center_top]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030812]/85 via-[#030812]/70 to-[#030812]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_85%_0%,rgba(250,204,21,0.20),transparent_65%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-md px-4 pb-14 pt-4">
        <header className="flex items-center gap-3">
          <Link
            href="/liga-das-ligas"
            className="rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/20 backdrop-blur transition hover:bg-white/10"
          >
            ← Ranking
          </Link>
          {temporada && (
            <span className="ml-auto rounded-full bg-black/45 px-4 py-2 text-sm font-black ring-1 ring-yellow-300/50 backdrop-blur">
              Temporada {temporada.numero} · ⏳ {temporada.dias_restantes}d
            </span>
          )}
        </header>

        {!card && !erro && (
          <p className="py-20 text-center font-black text-white/60">Carregando o card…</p>
        )}
        {erro && (
          <section className="mt-16 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/15 backdrop-blur">
            <p className="text-4xl" aria-hidden>🃏</p>
            <h1 className="mt-3 text-2xl font-black uppercase italic">Sem card ainda</h1>
            <p className="mt-2 font-semibold text-white/75">{erro}</p>
            <Link
              href="/liga-das-ligas"
              className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-[#22ff88] px-6 py-3 font-black text-black transition hover:brightness-110"
            >
              Ver o ranking nacional →
            </Link>
          </section>
        )}

        {card && (
          <>
            <div className="mt-8">
              <CartaTecnico tecnico={card} temporadaNumero={temporada?.numero} grande />
            </div>

            <button
              type="button"
              onClick={baixarPng}
              disabled={gerando}
              className="mt-5 w-full rounded-2xl bg-gradient-to-r from-yellow-300 to-[#22ff88] px-6 py-4 text-lg font-black text-black shadow-[0_20px_50px_-20px_rgba(34,255,136,0.7)] transition hover:brightness-110 disabled:opacity-60"
            >
              {gerando ? 'Gerando imagem…' : '📲 Compartilhar meu card (PNG)'}
            </button>
            {aviso && (
              <p className="mt-3 text-center text-sm font-black text-[#22ff88]">{aviso}</p>
            )}

            <section className="mt-6 rounded-[1.75rem] bg-black/40 px-5 py-5 ring-1 ring-white/12 backdrop-blur">
              <h2 className="text-sm font-black uppercase tracking-[0.25em] text-yellow-200">
                Temporada em números
              </h2>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  ['Pontos', card.pontos],
                  ['Vitórias', card.vitorias],
                  ['Empates', card.empates],
                  ['Derrotas', card.derrotas],
                  ['Gols', card.gols],
                  ['Títulos', card.titulos],
                ].map(([rotulo, valor]) => (
                  <div key={rotulo as string} className="rounded-2xl bg-white/5 px-2 py-3 ring-1 ring-white/10">
                    <dd className="text-2xl font-black text-white">{valor}</dd>
                    <dt className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-white/55">
                      {rotulo}
                    </dt>
                  </div>
                ))}
              </dl>

              {card.ultimos.length > 0 && (
                <>
                  <h3 className="mt-5 text-sm font-black uppercase tracking-[0.25em] text-yellow-200">
                    Últimos pontos
                  </h3>
                  <ul className="mt-2 divide-y divide-white/8">
                    {card.ultimos.map((u, i) => (
                      <li key={i} className="flex items-center gap-3 py-2.5 font-bold">
                        <span
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${
                            u.resultado === 'V' || u.resultado === 'T'
                              ? 'bg-[#22ff88] text-[#04140a]'
                              : u.resultado === 'E'
                                ? 'bg-yellow-300 text-black'
                                : 'bg-red-500/85 text-white'
                          }`}
                        >
                          {u.resultado === 'T' ? '🏆' : u.resultado}
                        </span>
                        <span className="flex-1 text-white/80">
                          {ROTULO_ORIGEM[u.origem] || u.origem}
                          <span className="ml-2 text-xs text-white/45">
                            {new Date(`${u.dia}T12:00:00`).toLocaleDateString('pt-BR')}
                          </span>
                        </span>
                        <span className="font-black text-yellow-300">+{u.pontos}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <p className="mt-6 text-center text-sm font-semibold text-white/60">
              Vitória 10 · empate 4 · gol +1 · título da liga 100 · copa 60.
              Só liga oficial, só contra técnico real, teto de 6 jogos por dia.
            </p>
          </>
        )}
      </div>
    </main>
  )
}
