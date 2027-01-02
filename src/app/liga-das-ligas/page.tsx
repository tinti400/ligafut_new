'use client'

// Liga das Ligas — ranking nacional público de técnicos (temporada de 30
// dias). Uma tela, um trabalho: quem manda no Brasil agora. Card de cada
// técnico a um toque. Sem login: só agregado público via RPC.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import CartaTecnico from '@/components/CartaTecnico'
import {
  buscarRanking,
  nomeBaseLdl,
  type LdlTecnico,
  type LdlTemporada,
} from '@/utils/ligaDasLigas'

const MEDALHAS = ['🥇', '🥈', '🥉']

export default function LigaDasLigasPage() {
  const [temporada, setTemporada] = useState<LdlTemporada | null>(null)
  const [ligasOficiais, setLigasOficiais] = useState(0)
  const [ranking, setRanking] = useState<LdlTecnico[]>([])
  const [busca, setBusca] = useState('')
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro'>('carregando')

  useEffect(() => {
    buscarRanking().then((r) => {
      if (!r) return setEstado('erro')
      setTemporada(r.temporada)
      setLigasOficiais(r.ligasOficiais)
      setRanking(r.ranking)
      setEstado('ok')
    })
  }, [])

  const filtrado = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return ranking
    return ranking.filter((t) =>
      [t.tecnico, t.clube, t.liga].some((v) => (v || '').toLowerCase().includes(q))
    )
  }, [ranking, busca])

  const podio = ranking.slice(0, 3)

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#030812] text-white antialiased">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <img
          src="/hero-proliga.webp"
          alt=""
          className="h-full w-full object-cover object-[76%_top] opacity-45 sm:object-[center_top]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030812]/85 via-[#030812]/70 to-[#030812]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_85%_0%,rgba(250,204,21,0.20),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_10%_30%,rgba(34,255,136,0.12),transparent_65%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-4 sm:px-6">
        <header className="flex items-center gap-3">
          <Link href="/inicio" className="flex items-center gap-3">
            <img
              src="/escudo-proliga-fc.png"
              alt="ProLiga FC"
              className="h-11 w-11 rounded-xl object-cover shadow-[0_0_36px_rgba(234,179,8,0.5)] ring-1 ring-yellow-300/70"
            />
            <span className="leading-none">
              <span className="block text-xl font-black uppercase italic tracking-tight">
                ProLiga <span className="text-yellow-300">FC</span>
              </span>
              <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.28em] text-white/60">
                Gestão no site · resenha no grupo
              </span>
            </span>
          </Link>
          <Link
            href="/inicio"
            className="ml-auto rounded-full bg-white/5 px-4 py-2 text-sm font-bold ring-1 ring-white/20 backdrop-blur transition hover:bg-white/10"
          >
            Início
          </Link>
        </header>

        <section className="pt-10 text-center sm:pt-14">
          <span className="inline-block rounded-full bg-[#22ff88] px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.25em] text-[#04140a]">
            Ranking nacional de técnicos
          </span>
          <h1 className="mt-4 text-5xl font-black uppercase italic leading-[0.92] tracking-tight drop-shadow-[0_10px_36px_rgba(0,0,0,0.9)] sm:text-7xl">
            Liga das{' '}
            <span className="bg-gradient-to-r from-yellow-200 via-lime-300 to-[#22ff88] bg-clip-text text-transparent">
              Ligas
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base font-semibold text-white/85 sm:text-lg">
            Sua liga vale nacionalmente. Cada resultado em liga oficial sobe seu
            card — e o Brasil inteiro vê quem manda.
          </p>

          {temporada && (
            <div className="mx-auto mt-6 flex max-w-lg flex-wrap items-center justify-center gap-2 text-sm font-black">
              <span className="rounded-full bg-black/45 px-4 py-2 ring-1 ring-yellow-300/50 backdrop-blur">
                Temporada {temporada.numero}
              </span>
              <span className="rounded-full bg-black/45 px-4 py-2 ring-1 ring-[#22ff88]/50 backdrop-blur">
                ⏳ {temporada.dias_restantes}{' '}
                {temporada.dias_restantes === 1 ? 'dia restante' : 'dias restantes'}
              </span>
              <span className="rounded-full bg-black/45 px-4 py-2 ring-1 ring-white/25 backdrop-blur">
                {ligasOficiais} {ligasOficiais === 1 ? 'liga oficial' : 'ligas oficiais'}
              </span>
            </div>
          )}
          {temporada?.campeao_anterior && (
            <p className="mt-3 text-sm font-bold text-yellow-200/90">
              👑 Campeão da temporada {temporada.campeao_anterior.temporada}:{' '}
              {temporada.campeao_anterior.tecnico} ({temporada.campeao_anterior.pontos} pts)
            </p>
          )}
        </section>

        {estado === 'carregando' && (
          <p className="py-16 text-center font-black text-white/60">Carregando o ranking…</p>
        )}
        {estado === 'erro' && (
          <p className="py-16 text-center font-black text-red-300">
            Não foi possível carregar o ranking agora. Recarregue a página.
          </p>
        )}

        {estado === 'ok' && ranking.length === 0 && (
          <section className="mx-auto mt-12 max-w-xl rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-yellow-300/30 backdrop-blur">
            <p className="text-4xl" aria-hidden>🏆</p>
            <h2 className="mt-3 text-2xl font-black uppercase italic">A temporada começou</h2>
            <p className="mt-2 font-semibold text-white/75">
              Nenhum técnico pontuou ainda. O ADM oficializa a liga com 1 toque em
              Minhas Ligas — e o primeiro resultado lançado já entra no ranking.
            </p>
            <Link
              href="/minhas-ligas"
              className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-[#22ff88] px-6 py-3 font-black text-black transition hover:brightness-110"
            >
              Sou ADM: oficializar minha liga →
            </Link>
          </section>
        )}

        {estado === 'ok' && podio.length > 0 && (
          <section className="mt-12 grid gap-4 sm:grid-cols-3" aria-label="Pódio">
            {podio.map((t, i) => (
              <Link
                key={t.usuario_id}
                href={`/liga-das-ligas/tecnico/${t.usuario_id}`}
                className={`block transition hover:-translate-y-1 ${i === 0 ? 'sm:-mt-4' : ''}`}
              >
                <p className="mb-2 text-center text-3xl" aria-hidden>{MEDALHAS[i]}</p>
                <CartaTecnico tecnico={t} temporadaNumero={temporada?.numero} />
              </Link>
            ))}
          </section>
        )}

        {estado === 'ok' && ranking.length > 0 && (
          <section className="mt-12">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-black uppercase italic">Ranking</h2>
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar técnico, clube ou liga…"
                aria-label="Buscar no ranking"
                className="ml-auto w-full max-w-xs rounded-full bg-black/45 px-5 py-2.5 font-bold text-white ring-1 ring-white/25 backdrop-blur placeholder:text-white/40 focus:outline-none focus:ring-yellow-300"
              />
            </div>

            <ol className="mt-4 overflow-hidden rounded-[1.75rem] bg-black/40 ring-1 ring-white/12 backdrop-blur">
              {filtrado.map((t) => (
                <li key={t.usuario_id} className="border-b border-white/8 last:border-0">
                  <Link
                    href={`/liga-das-ligas/tecnico/${t.usuario_id}`}
                    className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/5 sm:px-5"
                  >
                    <span
                      className={`w-10 shrink-0 text-center text-xl font-black italic ${
                        (t.posicao ?? 99) <= 3 ? 'text-yellow-300' : 'text-white/50'
                      }`}
                    >
                      {t.posicao}º
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-black">{t.tecnico}</span>
                      <span className="block truncate text-xs font-bold text-white/55">
                        {[t.clube, t.liga, nomeBaseLdl(t.base)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="hidden shrink-0 gap-1 sm:flex" aria-hidden>
                      {t.forma.slice(0, 5).map((r, i) => (
                        <span
                          key={i}
                          className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-black ${
                            r === 'V'
                              ? 'bg-[#22ff88] text-[#04140a]'
                              : r === 'E'
                                ? 'bg-yellow-300 text-black'
                                : 'bg-red-500/85 text-white'
                          }`}
                        >
                          {r}
                        </span>
                      ))}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-lg font-black leading-none text-yellow-300">
                        {t.pontos} pts
                      </span>
                      <span className="mt-0.5 block text-[11px] font-bold text-white/50">
                        overall {t.overall} · {t.jogos} jogos
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              {filtrado.length === 0 && (
                <li className="px-5 py-8 text-center font-bold text-white/60">
                  Ninguém com esse nome no ranking ainda.
                </li>
              )}
            </ol>
          </section>
        )}

        <section className="mt-12 rounded-[1.75rem] bg-black/40 px-5 py-5 ring-1 ring-white/12 backdrop-blur">
          <h2 className="text-sm font-black uppercase tracking-[0.25em] text-yellow-200">
            Como pontua
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Vitória', '10'],
              ['Empate', '4'],
              ['Cada gol', '+1'],
              ['Título da liga', '100'],
              ['Título da copa', '60'],
              ['Teto por dia', '6 jogos'],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-2xl bg-white/5 px-2 py-3 ring-1 ring-white/10">
                <p className="text-2xl font-black text-[#22ff88]">{valor}</p>
                <p className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-white/55">
                  {rotulo}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm font-semibold leading-relaxed text-white/70">
            Só pontua resultado de <strong className="text-white">liga oficial</strong> contra{' '}
            <strong className="text-white">técnico real</strong>. A temporada dura 30 dias,
            zera e recomeça — o overall do seu card sobe e desce com seus resultados.
            ADM: oficialize sua liga com 1 toque em{' '}
            <Link href="/minhas-ligas" className="font-black text-yellow-200 underline-offset-2 hover:underline">
              Minhas Ligas
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  )
}
