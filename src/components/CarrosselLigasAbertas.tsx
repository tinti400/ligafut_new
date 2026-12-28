'use client'

// Carrossel das ligas abertas (com vagas): passa sozinho, pausa no
// toque/hover, e clicar abre a lista completa de ligas.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { ligasComVagas, nomeBase, seloPlataforma, type PlataformaLiga } from '@/utils/plataforma'
import { ativarClube, clubeDaLiga, PAGINA_DO_TIME, type ClubeDoUsuario } from '@/utils/sessao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const CAPA: Record<string, string> = {
  ea_fc: '/capa-ea-fc.webp',
  efootball: '/capa-efootball.webp',
}

export default function CarrosselLigasAbertas({
  base,
  onVerTodas,
  meusClubes = [],
}: {
  base: string
  onVerTodas: () => void
  /** Clubes do usuário logado: entrar na liga dele cai na página do time. */
  meusClubes?: ClubeDoUsuario[]
}) {
  const [ligas, setLigas] = useState<PlataformaLiga[]>([])
  const [carregando, setCarregando] = useState(true)
  const [indice, setIndice] = useState(0)
  const [pausado, setPausado] = useState(false)
  const toqueX = useRef<number | null>(null)

  useEffect(() => {
    setCarregando(true)
    setIndice(0)
    supabase
      .from('plataforma_ligas')
      .select('*')
      .eq('ativa', true)
      .eq('base', base)
      .gt('vagas', 0)
      .then(({ data }) => {
        setLigas(ligasComVagas((data as PlataformaLiga[]) || [], base))
        setCarregando(false)
      })
  }, [base])

  const avancar = useCallback(
    (passo: number) => setIndice((i) => (ligas.length ? (i + passo + ligas.length) % ligas.length : 0)),
    [ligas.length]
  )

  useEffect(() => {
    if (pausado || ligas.length < 2) return
    const t = setInterval(() => avancar(1), 4000)
    return () => clearInterval(t)
  }, [pausado, ligas.length, avancar])

  if (carregando) return <div className="h-52 animate-pulse rounded-[1.75rem] bg-white/5 ring-1 ring-white/10" />

  if (ligas.length === 0) {
    return (
      <div className="rounded-[1.75rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
        <p className="font-black">Nenhuma liga de {nomeBase(base)} com vagas agora.</p>
        <p className="mt-1 text-sm font-bold text-white/60">
          Veja todas as ligas — nas lotadas dá pra falar com o ADM e manifestar interesse.
        </p>
        <button type="button" onClick={onVerTodas}
          className="mt-4 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black transition hover:bg-emerald-300">
          Ver todas as ligas
        </button>
      </div>
    )
  }

  const liga = ligas[Math.min(indice, ligas.length - 1)]
  const meuClube = clubeDaLiga(meusClubes, liga.id)

  return (
    <div
      className="relative"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      onTouchStart={(e) => { setPausado(true); toqueX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        const inicio = toqueX.current
        toqueX.current = null
        setPausado(false)
        if (inicio == null) return
        const delta = e.changedTouches[0].clientX - inicio
        if (Math.abs(delta) > 40) avancar(delta < 0 ? 1 : -1)
      }}
    >
      <button
        type="button"
        onClick={() => {
          // Liga escolhida onde ele já tem clube: direto pra página do time.
          if (meuClube) { ativarClube(meuClube); window.location.href = PAGINA_DO_TIME; return }
          onVerTodas()
        }}
        aria-label={meuClube ? `Entrar no meu clube na ${liga.nome}` : `Ver todas as ligas com vagas — destaque: ${liga.nome}`}
        className="group relative block h-52 w-full overflow-hidden rounded-[1.75rem] text-left ring-1 ring-emerald-400/40 shadow-[0_22px_55px_rgba(0,0,0,0.55)] transition hover:ring-emerald-300/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 sm:h-60"
      >
        {ligas.map((l, i) => (
          <img
            key={l.id}
            src={CAPA[l.base] || CAPA.ea_fc}
            alt=""
            aria-hidden
            className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-700 ${i === indice ? 'opacity-100' : 'opacity-0'}`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-black/45 to-black/10" />
        <span className="absolute left-4 top-4 rounded-full bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-black">
          {liga.vagas} vaga(s) aberta(s)
        </span>
        <span className="absolute right-4 top-4 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-black text-white/90 ring-1 ring-white/25 backdrop-blur">
          {nomeBase(liga.base)} · {seloPlataforma(liga.plataforma)}
        </span>
        <div key={liga.id} className="absolute inset-x-0 bottom-0 p-5">
          <h3 className="text-3xl font-black italic leading-none tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)] sm:text-4xl">
            {liga.nome}
          </h3>
          <p className="mt-2 text-sm font-black text-yellow-200/90">
            {liga.dono_usuario ? `👑 ADM @${liga.dono_usuario} · ` : ''}📍 {liga.regiao}
          </p>
          <p className="mt-1 text-xs font-black uppercase tracking-widest text-emerald-300">
            {meuClube
              ? `⚽ Seu clube: ${meuClube.clube} — toque pra entrar →`
              : 'Toque pra ver todas as ligas com vagas →'}
          </p>
        </div>
      </button>

      {ligas.length > 1 && (
        <>
          <button type="button" aria-label="Liga anterior" onClick={() => avancar(-1)}
            className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg font-black text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/80">
            ‹
          </button>
          <button type="button" aria-label="Próxima liga" onClick={() => avancar(1)}
            className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-lg font-black text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/80">
            ›
          </button>
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {ligas.map((l, i) => (
              <button key={l.id} type="button" aria-label={`Ir pra ${l.nome}`} onClick={() => setIndice(i)}
                className={`h-2 rounded-full transition-all ${i === indice ? 'w-6 bg-emerald-400' : 'w-2 bg-white/30 hover:bg-white/60'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
