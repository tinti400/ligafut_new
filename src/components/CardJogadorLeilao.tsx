'use client'

import { useMemo } from 'react'
import type { ReactNode } from 'react'
import classNames from 'classnames'
import CardJogador from '@/components/CardJogador'

type Leilao = {
  id: string
  nome: string
  posicao: string
  overall: number
  nacionalidade?: string | null
  imagem_url?: string | null
  foto?: string | null
  link_sofifa?: string | null
  origem?: string | null
  time_origem?: string | null
  valor_atual: number
  nome_time_vencedor?: string | null
  id_time_vencedor?: string | null
  fim: string
  criado_em: string
  pace?: number | null
  shooting?: number | null
  passing?: number | null
  dribbling?: number | null
  defending?: number | null
  physical?: number | null
  pac?: number | null
  sho?: number | null
  pas?: number | null
  dri?: number | null
  def?: number | null
  phy?: number | null
}

type Props = {
  leilao: Leilao
  index: number
  travadoPorIdentidade?: string | null
  saldo: number | null
  isAdmin: boolean
  tempoRestante: number
  pctRestante: number
  disabledPorCooldown: boolean
  tremendo?: boolean
  burst?: boolean
  efeitoOverlay?: ReactNode
  minimoPermitido: number
  valorProposto: string
  setValorProposto: (v: string) => void
  logoVencedor?: string
  meuTimeLiderando?: boolean
  onDarLanceManual: (valorPropostoNum: number) => void
  onDarLanceInc: (inc: number) => void
  onResetMinimo: () => void
  onExcluir?: () => void
  onFinalizar?: () => void
  finalizando?: boolean

  // Admin: mandar jogador sem lance para o mercado
  valorMercado?: string
  setValorMercado?: (v: string) => void
  onMandarMercado?: () => void
  mandandoMercado?: boolean
}

const INCS = [4_000_000, 6_000_000, 8_000_000, 10_000_000, 15_000_000, 20_000_000] as const

const brl = (v?: number | null) =>
  typeof v === 'number'
    ? v.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0,
      })
    : '—'

const formatarTempo = (segundos: number) => {
  const h = Math.floor(segundos / 3600)
  const min = Math.floor((segundos % 3600) / 60).toString().padStart(2, '0')
  const sec = Math.max(0, Math.floor(segundos % 60)).toString().padStart(2, '0')
  return h > 0 ? `${h}:${min}:${sec}` : `${min}:${sec}`
}

export default function CardJogadorLeilao({
  leilao,
  index,
  travadoPorIdentidade,
  saldo,
  isAdmin,
  tempoRestante,
  pctRestante,
  disabledPorCooldown,
  tremendo,
  burst,
  efeitoOverlay,
  minimoPermitido,
  valorProposto,
  setValorProposto,
  logoVencedor,
  meuTimeLiderando,
  onDarLanceManual,
  onDarLanceInc,
  onResetMinimo,
  onExcluir,
  onFinalizar,
  finalizando,
  valorMercado,
  setValorMercado,
  onMandarMercado,
  mandandoMercado,
}: Props) {
  const encerrado = tempoRestante === 0
  const valorPropostoNum = useMemo(() => Math.floor(Number(valorProposto || 0)), [valorProposto])
  const valorMercadoNum = useMemo(
    () => Math.floor(Number(valorMercado || leilao.valor_atual || 0)),
    [valorMercado, leilao.valor_atual],
  )

  const invalido =
    !isFinite(valorPropostoNum) ||
    valorPropostoNum < minimoPermitido ||
    (saldo !== null && valorPropostoNum > Number(saldo))

  const disabledLance =
    !!meuTimeLiderando ||
    !!travadoPorIdentidade ||
    disabledPorCooldown ||
    encerrado ||
    invalido ||
    (saldo !== null && valorPropostoNum > Number(saldo))

  const vencedor = leilao.nome_time_vencedor || ''
  const hasVencedor = Boolean(vencedor)
  const podeMandarMercado = isAdmin && encerrado && !hasVencedor && !!onMandarMercado

  const barraCor = encerrado ? 'bg-red-500' : tempoRestante <= 15 ? 'bg-amber-400' : 'bg-emerald-500'

  return (
    <div className="relative">
      <div
        className={classNames(
          'group relative overflow-hidden rounded-[30px] border border-white/10 bg-[#07111f]/95 shadow-[0_28px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-300',
          tremendo ? 'animate-pulse ring-4 ring-emerald-400/45' : 'ring-1 ring-white/10',
          !encerrado && 'hover:-translate-y-1 hover:scale-[1.015]',
        )}
      >
        <div className="relative z-20 flex flex-col p-4 sm:p-5">
          {/* TEMPO */}
          <div className="mb-4">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-white/70">
              <span>⏱️ Tempo restante{tempoRestante <= 15 && !encerrado ? " • anti-snipe ativo" : ""}</span>
              <span className={encerrado ? 'text-lg font-black tabular-nums text-red-200' : tempoRestante <= 15 ? 'animate-pulse text-lg font-black tabular-nums text-amber-200' : 'text-lg font-black tabular-nums text-emerald-200'}>
                {encerrado ? 'Encerrado' : formatarTempo(tempoRestante)}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-black/45 ring-1 ring-white/10">
              <div className={classNames('h-full rounded-full transition-[width] duration-1000', barraCor)} style={{ width: `${pctRestante}%` }} />
            </div>
          </div>

          {/* CARTA NO PADRÃO NOVO (mesma do mercado/elenco) */}
          <div className="relative flex justify-center">
            <CardJogador
              modo="leilao"
              jogador={{
                id: leilao.id,
                nome: leilao.nome,
                posicao: leilao.posicao,
                overall: leilao.overall,
                valor: leilao.valor_atual,
                nacionalidade: leilao.nacionalidade,
                clube: leilao.origem || leilao.time_origem || null,
                imagem_url: leilao.imagem_url,
                foto: leilao.foto,
                link_sofifa: leilao.link_sofifa,
                pace: leilao.pace,
                shooting: leilao.shooting,
                passing: leilao.passing,
                dribbling: leilao.dribbling,
                defending: leilao.defending,
                physical: leilao.physical,
                pac: leilao.pac,
                sho: leilao.sho,
                pas: leilao.pas,
                dri: leilao.dri,
                def: leilao.def,
                phy: leilao.phy,
              }}
            />

            <span className="absolute right-0 top-0 rounded-2xl border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-black text-white/80 backdrop-blur">
              #{index + 1}
            </span>

            {isAdmin && onExcluir && (
              <button
                onClick={onExcluir}
                className="absolute left-0 top-0 rounded-xl border border-red-400/25 bg-red-600/20 px-3 py-1 text-[11px] font-bold text-red-100 hover:bg-red-600/35"
              >
                🗑️ Excluir
              </button>
            )}
          </div>

          {/* VALOR / VENCEDOR */}
          <div className="mt-4 rounded-3xl border border-white/15 bg-black/55 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <a
                href={leilao.link_sofifa || '#'}
                target={leilao.link_sofifa ? '_blank' : undefined}
                rel="noopener noreferrer"
                className={classNames(
                  'inline-flex items-center gap-2 rounded-xl px-3 py-1 text-[11px] font-bold ring-1',
                  leilao.link_sofifa
                    ? 'bg-sky-500/15 text-sky-100 ring-sky-400/25 hover:bg-sky-500/25'
                    : 'pointer-events-none bg-zinc-800/50 text-zinc-500 ring-white/10',
                )}
              >
                🔗 SoFIFA
              </a>

              <span className="bg-gradient-to-r from-yellow-200 to-emerald-300 bg-clip-text text-xl font-black tabular-nums text-transparent sm:text-2xl">
                {brl(leilao.valor_atual)}
              </span>
            </div>

            {!hasVencedor && !encerrado && (
              <div className="mt-3 rounded-2xl bg-black/45 px-3 py-2 text-center text-xs font-bold text-white/60 ring-1 ring-white/10">
                Sem lances ainda — seja o primeiro
              </div>
            )}
            {hasVencedor && (
              <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-black/45 px-3 py-2 text-xs font-bold text-white/90 ring-1 ring-white/10">
                👑 Liderando:
                {logoVencedor ? (
                  <img
                    src={logoVencedor}
                    alt={vencedor}
                    className="h-5 w-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
                  />
                ) : null}
                <span className="truncate">{vencedor}{meuTimeLiderando ? ' (você)' : ''}</span>
              </div>
            )}

            {encerrado && (
              <div className="mt-3 rounded-2xl border border-red-400/25 bg-red-600/20 px-3 py-2 text-center text-xs font-black text-red-100">
                LEILÃO ENCERRADO
              </div>
            )}
          </div>

          {/* AÇÕES */}
          <div className="mt-4 rounded-3xl border border-white/15 bg-black/55 p-3 shadow-xl backdrop-blur-md">
            {!encerrado ? (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className={classNames(
                      'w-full rounded-2xl border bg-black/45 px-4 py-3 text-sm font-bold text-white tabular-nums outline-none placeholder:text-white/30',
                      invalido ? 'border-red-400/45 focus:ring-2 focus:ring-red-400/30' : 'border-emerald-400/30 focus:ring-2 focus:ring-emerald-400/30',
                    )}
                    value={valorProposto}
                    onChange={(e) => setValorProposto(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder={String(minimoPermitido)}
                    disabled={!!travadoPorIdentidade}
                  />

                  <button
                    onClick={() => onDarLanceManual(valorPropostoNum)}
                    disabled={disabledLance}
                    className={classNames(
                      'w-full rounded-2xl px-5 py-3 text-sm font-black transition sm:w-auto',
                      disabledLance
                        ? 'cursor-not-allowed border border-white/10 bg-zinc-900/70 text-zinc-500'
                        : 'border border-emerald-300/30 bg-emerald-600 text-white shadow-lg shadow-emerald-900/30 hover:bg-emerald-500 hover:scale-[1.03]',
                    )}
                  >
                    {meuTimeLiderando ? 'Você está liderando 👑' : 'Dar lance'}
                  </button>
                </div>

                <div className="mt-3 flex flex-col gap-2 text-[11px] text-white/75 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Mínimo: <b className="tabular-nums text-white">{brl(minimoPermitido)}</b>
                  </span>

                  <button
                    type="button"
                    onClick={onResetMinimo}
                    className="rounded-2xl border border-emerald-300/25 bg-emerald-500/15 px-3 py-2 font-black text-emerald-100 hover:bg-emerald-500/25"
                  >
                    +20mi mínimo
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {INCS.map((inc) => {
                    const disabled =
                      !!meuTimeLiderando ||
                      !!travadoPorIdentidade ||
                      disabledPorCooldown ||
                      encerrado ||
                      (saldo !== null && Number(leilao.valor_atual) + inc > saldo)

                    return (
                      <button
                        key={inc}
                        onClick={() => onDarLanceInc(inc)}
                        disabled={disabled}
                        className={classNames(
                          'rounded-2xl border px-2 py-2 text-[12px] font-black tabular-nums transition',
                          disabled
                            ? 'cursor-not-allowed border-white/10 bg-zinc-900/55 text-zinc-500'
                            : 'border-emerald-300/25 bg-black/35 text-emerald-100 hover:bg-emerald-500/20 hover:scale-[1.03]',
                        )}
                      >
                        + {(inc / 1_000_000).toLocaleString('pt-BR')} mi
                      </button>
                    )
                  })}
                </div>
              </>
            ) : (
              <>
                {hasVencedor && isAdmin && onFinalizar ? (
                  <button
                    onClick={onFinalizar}
                    disabled={!!finalizando}
                    className={classNames(
                      'w-full rounded-2xl border px-3 py-3 text-sm font-black transition',
                      finalizando
                        ? 'cursor-not-allowed border-white/10 bg-zinc-900/70 text-zinc-500'
                        : 'border-red-300/25 bg-red-600 text-white hover:bg-red-500',
                    )}
                  >
                    {finalizando ? 'Finalizando…' : 'Finalizar Leilão'}
                  </button>
                ) : podeMandarMercado ? (
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-3">
                    <div className="text-xs font-black uppercase tracking-[0.16em] text-emerald-200">Admin • Mandar para o mercado</div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={valorMercado ?? String(leilao.valor_atual || '')}
                        onChange={(e) => setValorMercado?.(e.target.value.replace(/[^\d]/g, ''))}
                        placeholder="Novo preço"
                        className="min-w-0 flex-1 rounded-2xl border border-emerald-400/30 bg-black/45 px-4 py-3 text-sm font-black text-white outline-none focus:ring-2 focus:ring-emerald-400/30"
                      />

                      <button
                        type="button"
                        onClick={onMandarMercado}
                        disabled={!!mandandoMercado || !valorMercadoNum || valorMercadoNum <= 0}
                        className={classNames(
                          'rounded-2xl border px-4 py-3 text-sm font-black transition',
                          mandandoMercado || !valorMercadoNum || valorMercadoNum <= 0
                            ? 'cursor-not-allowed border-white/10 bg-zinc-900/70 text-zinc-500'
                            : 'border-emerald-300/25 bg-emerald-500 text-black hover:bg-emerald-300',
                        )}
                      >
                        {mandandoMercado ? 'Enviando…' : 'Mandar pro mercado'}
                      </button>
                    </div>

                    <div className="mt-2 text-[11px] font-semibold text-white/55">
                      Preço escolhido: <b className="text-emerald-100">{brl(valorMercadoNum)}</b>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-zinc-900/50 px-3 py-3 text-center text-sm font-black text-zinc-400">
                    Leilão encerrado
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {burst && (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
            <div className="animate-[fadeout_0.75s_ease_forwards] select-none text-5xl">💥✨🔥</div>
          </div>
        )}

        {efeitoOverlay}
      </div>

      <style jsx>{`
        @keyframes fadeout {
          0% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
          100% {
            opacity: 0;
            transform: scale(1.45) translateY(-18px);
          }
        }
      `}</style>
    </div>
  )
}
