'use client'

import Link from 'next/link'
import { proxyFoto } from '@/utils/fotoJogador'

export type LinhaRanking = {
  key: string
  jogadorId?: string | null
  nome: string
  foto?: string | null
  posicao?: string | null
  overall?: number | null
  valor?: number | null
  timeNome: string
  timeLogo?: string | null
  gols: number
  assistencias: number
  jogos: number | null
}

type Props = {
  titulo: string
  subtitulo: string
  rotuloPrincipal: 'gols' | 'assistências'
  linhas: LinhaRanking[]
  busca: string
  setBusca: (v: string) => void
  loading: boolean
  vazioTexto: string
  links: { href: string; rotulo: string }[]
  onAtualizar: () => void
}

function dinheiroCurto(v?: number | null) {
  const n = Number(v || 0)
  if (!n) return '—'
  if (Math.abs(n) >= 1_000_000)
    return `R$ ${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  return `R$ ${n.toLocaleString('pt-BR')}`
}

const MEDALHAS = [
  'from-yellow-300 to-amber-600 text-black shadow-yellow-500/40',
  'from-zinc-200 to-zinc-500 text-black shadow-zinc-400/30',
  'from-amber-600 to-yellow-900 text-white shadow-amber-700/40',
]

export default function RankingJogadores({
  titulo,
  subtitulo,
  rotuloPrincipal,
  linhas,
  busca,
  setBusca,
  loading,
  vazioTexto,
  links,
  onAtualizar,
}: Props) {
  const principal = (l: LinhaRanking) =>
    rotuloPrincipal === 'gols' ? l.gols : l.assistencias
  const lider = linhas[0]
  const top3 = linhas.slice(0, 3)
  // Pódio visual: 2º, 1º, 3º (líder no centro, mais alto)
  const podio = [top3[1], top3[0], top3[2]].filter(Boolean) as LinhaRanking[]

  return (
    <div className="w-full max-w-full space-y-6 overflow-x-hidden px-3 py-4 text-zinc-100 sm:px-4 md:px-6">
      {/* Hero transmissão */}
      <div className="relative overflow-hidden rounded-[2rem] border border-yellow-400/20 bg-gradient-to-br from-yellow-500/15 via-[#07111f] to-emerald-500/10 p-5 shadow-2xl md:p-6">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-yellow-400/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/escudo-proliga-fc.png"
              alt="ProLiga FC"
              className="h-16 w-16 rounded-3xl object-cover shadow-[0_0_35px_rgba(250,204,21,0.35)] ring-1 ring-yellow-300/40"
            />
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.3em] text-emerald-300">
                ProLiga FC
              </div>
              <h1 className="bg-gradient-to-r from-yellow-200 via-amber-400 to-emerald-300 bg-clip-text text-3xl font-black tracking-tight text-transparent md:text-5xl">
                {titulo}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">{subtitulo}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-xl bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/10 transition hover:bg-white/20"
              >
                {l.rotulo}
              </Link>
            ))}
            <button
              onClick={onAtualizar}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-black text-black transition hover:bg-emerald-400"
            >
              Atualizar
            </button>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-3 md:p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Líder</div>
            <div className="mt-1 truncate text-base font-black text-yellow-300 md:text-lg">
              {lider?.nome || '—'}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/35 p-3 md:p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              {rotuloPrincipal === 'gols' ? 'Gols do líder' : 'Assist. do líder'}
            </div>
            <div className="mt-1 text-base font-black md:text-lg">
              {lider ? principal(lider) : 0}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/35 p-3 md:p-4">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              No ranking
            </div>
            <div className="mt-1 text-base font-black md:text-lg">{linhas.length}</div>
          </div>
        </div>
      </div>

      {/* Pódio top 3 */}
      {!loading && podio.length > 0 && (
        <div className="grid grid-cols-3 items-end gap-2 md:gap-4">
          {podio.map((l) => {
            const pos = linhas.indexOf(l) + 1
            const conteudo = (
              <div
                className={`pl-rise relative overflow-hidden rounded-3xl border bg-gradient-to-b from-white/[0.07] to-black/40 p-3 text-center shadow-2xl transition hover:-translate-y-1 md:p-5 ${
                  pos === 1
                    ? 'border-yellow-400/50 shadow-yellow-500/20 md:pb-8'
                    : 'border-white/10'
                }`}
                style={{ animationDelay: `${pos * 90}ms` }}
              >
                <div
                  className={`mx-auto grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br font-black shadow-lg md:h-11 md:w-11 ${MEDALHAS[pos - 1]}`}
                >
                  {pos}º
                </div>
                <img
                  src={proxyFoto(l.foto)}
                  alt={l.nome}
                  className={`mx-auto mt-3 rounded-3xl bg-white/10 object-cover ring-2 ${
                    pos === 1
                      ? 'h-24 w-24 ring-yellow-300/60 md:h-32 md:w-32'
                      : 'h-16 w-16 ring-white/20 md:h-24 md:w-24'
                  }`}
                  onError={(e) => {
                    e.currentTarget.src = '/player-placeholder.png'
                  }}
                />
                <div className="mt-2 truncate text-sm font-black md:text-lg">{l.nome}</div>
                <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400 md:text-xs">
                  {l.timeLogo && (
                    <img
                      src={l.timeLogo}
                      alt={l.timeNome}
                      className="h-4 w-4 rounded-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = '/escudo-proliga-fc.png'
                      }}
                    />
                  )}
                  <span className="truncate">{l.timeNome}</span>
                </div>
                <div className="mt-2 bg-gradient-to-r from-yellow-200 to-emerald-300 bg-clip-text text-3xl font-black text-transparent md:text-5xl">
                  {principal(l)}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {rotuloPrincipal}
                </div>
              </div>
            )
            return l.jogadorId ? (
              <Link key={l.key} href={`/jogador/${l.jogadorId}`} className="block">
                {conteudo}
              </Link>
            ) : (
              <div key={l.key}>{conteudo}</div>
            )
          })}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-4 shadow-2xl md:p-5">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-xl font-black">Ranking completo</h2>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar jogador, clube ou posição..."
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-emerald-400/50 md:w-80"
          />
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/[0.05]" />
            ))}
          </div>
        ) : linhas.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/25 p-8 text-center text-zinc-400">
            {vazioTexto}
          </div>
        ) : (
          <div className="grid gap-2.5">
            {linhas.map((l, idx) => {
              const pos = idx + 1
              const media =
                l.jogos && l.jogos > 0
                  ? (principal(l) / l.jogos).toLocaleString('pt-BR', {
                      maximumFractionDigits: 2,
                    })
                  : '—'
              const linha = (
                <div
                  className={`pl-rise grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border p-3 transition hover:bg-white/[0.06] ${
                    pos === 1
                      ? 'border-yellow-400/40 bg-yellow-500/10'
                      : pos <= 3
                        ? 'border-white/15 bg-white/[0.04]'
                        : 'border-white/10 bg-black/25'
                  }`}
                  style={{ animationDelay: `${Math.min(idx, 12) * 45}ms` }}
                >
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-full font-black ${
                      pos <= 3
                        ? `bg-gradient-to-br shadow-lg ${MEDALHAS[pos - 1]}`
                        : 'bg-white/10'
                    }`}
                  >
                    {pos}
                  </div>
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={proxyFoto(l.foto)}
                      alt={l.nome}
                      className="h-14 w-14 shrink-0 rounded-2xl bg-white/10 object-cover ring-1 ring-white/15"
                      onError={(e) => {
                        e.currentTarget.src = '/player-placeholder.png'
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-base font-black">{l.nome}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                        <span className="font-bold text-emerald-300">{l.posicao || 'POS'}</span>
                        <span>OVR {l.overall || '—'}</span>
                        <span>{dinheiroCurto(l.valor)}</span>
                        <span className="hidden sm:inline">
                          {l.gols} gol(s) · {l.assistencias} assist.
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                        {l.timeLogo && (
                          <img
                            src={l.timeLogo}
                            alt={l.timeNome}
                            className="h-4 w-4 rounded-full object-cover"
                            onError={(e) => {
                              e.currentTarget.src = '/escudo-proliga-fc.png'
                            }}
                          />
                        )}
                        <span className="truncate">{l.timeNome}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-yellow-300 md:text-3xl">
                      {principal(l)}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {rotuloPrincipal} · {l.jogos ?? '—'} jogo(s) · média {media}
                    </div>
                  </div>
                </div>
              )
              return l.jogadorId ? (
                <Link key={l.key} href={`/jogador/${l.jogadorId}`} className="block">
                  {linha}
                </Link>
              ) : (
                <div key={l.key}>{linha}</div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
