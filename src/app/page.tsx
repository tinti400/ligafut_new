'use client'

import { useEffect, useMemo, useState } from 'react'
import { proxyFoto } from '@/utils/fotoJogador'
import { clubeRealComLiga } from '@/utils/ligaClubeReal'
import { lemaDoClube } from '@/utils/identidadeClube'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao } from '@/utils/sessao'
import { usePollingLiga } from '@/hooks/usePollingLiga'
import { nomeBase, seloPlataforma } from '@/utils/plataforma'
import { UniformesClube, coresDoClube } from '@/components/CamisaClube'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { oddsFicticias } from '@/utils/jornalIA'
import {
  FaMoneyBillWave,
  FaUsers,
  FaMapMarkerAlt,
  FaChartLine,
  FaArrowDown,
  FaArrowUp,
  FaExchangeAlt,
  FaPercent,
  FaRegNewspaper,
  FaPlayCircle,
  FaRegPauseCircle,
  FaPlus,
  FaTrophy,
  FaFutbol,
  FaShieldAlt,
  FaClipboardList,
  FaUniversity,
  FaBolt,
  FaCoins,
  FaCogs,
  FaUsersCog,
} from 'react-icons/fa'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type TimeRow = {
  id: string
  nome: string
  saldo?: number | null
  total_salarios?: number | null
  escudo_url?: string | null
  divisao?: string | number | null
  divisao_nome?: string | null
  divisao_id?: string | number | null
  divisao_numero?: string | number | null
  tecnico?: string | null
  moral_torcida?: number | null
  moral_diretoria?: number | null
}

type TemaClube = { primaria: string; secundaria: string; temTema: boolean }
type ProximoJogo = {
  rodada: number
  adversario: string
  adversarioLogo?: string | null
  adversarioTecnico?: string | null
  mando: 'casa' | 'fora'
  odds?: { mandante: number; empate: number; visitante: number } | null
}

type BidEvent = {
  id: string
  descricao: string
  data_evento: string
  tipo_evento?: string | null
  id_time1?: string | null
  id_time2?: string | null
  valor?: number | null
  jogador_id?: string | null
  jogador_nome?: string | null
  jogador_imagem_url?: string | null
}

type JogoRow = {
  id: string
  created_at?: string | null
  mandante_nome?: string | null
  visitante_nome?: string | null
  mandante_escudo_url?: string | null
  visitante_escudo_url?: string | null
  gols_mandante?: number | null
  gols_visitante?: number | null
}

type RankedTime = {
  id: string
  nome: string
  saldo: number
  total_salarios: number
  escudo_url: string | null
}

type LigaAdminInfo = {
  nome: string
  base?: string | null
  regiao?: string | null
  plataforma?: string | null
}

type ResumoElencoClube = { atletas: number; mediaOverall: number | null }

type LocalUser = {
  nome_time?: string
  nome?: string
  usuario?: string
  email?: string
}

const formatarValor = (valor?: number | null) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(Number(valor ?? 0))

const formatarDataCurta = (data?: string | null) => {
  if (!data) return '—'
  try {
    return new Date(data).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}


const fraseMoral = (tipo: 'torcida' | 'diretoria', v: number) => {
  if (tipo === 'torcida')
    return v >= 75 ? 'Empolgada, empurrando o time' : v >= 55 ? 'Confiante com o momento' : v >= 40 ? 'Aguardando resposta em campo' : 'Cobrança forte nas arquibancadas'
  return v >= 75 ? 'Muito satisfeita com a gestão' : v >= 55 ? 'Confiante no elenco montado' : v >= 40 ? 'Observando os próximos resultados' : 'Pressão por resultados imediatos'
}

async function checarAdminPorEmail(email: string) {
  const e = (email || '').trim()
  if (!e) return false

  const { data, error } = await supabase.rpc('is_admin', { p_email: e })
  if (!error) return Boolean(data)

  const fb = await supabase.from('admins').select('email').eq('email', e).maybeSingle()
  if (fb.error) return false
  return !!fb.data
}

function ShellCard({
  children,
  className = '',
  tema,
}: {
  children: React.ReactNode
  className?: string
  tema?: TemaClube | null
}) {
  return (
    <div
      style={tema?.temTema ? { borderColor: `${tema.primaria}40`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.09), 0 18px 44px rgba(0,0,0,0.45), 0 0 34px ${tema.primaria}14` } : undefined}
      className={`rounded-[28px] border border-white/10 bg-white/[0.055] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_44px_rgba(0,0,0,0.45)] backdrop-blur-xl ${className}`}
    >
      {children}
    </div>
  )
}

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] as const },
})

function SectionTitle({
  icon,
  title,
  subtitle,
}: {
  icon?: React.ReactNode
  title: string
  subtitle?: string
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2.5 text-white">
          {icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/10">{icon}</span>}
          <h2 className="text-base font-black tracking-tight md:text-lg">{title}</h2>
        </div>
        {subtitle ? <p className="mt-1.5 pl-[46px] text-xs leading-relaxed text-white/55">{subtitle}</p> : null}
      </div>
    </div>
  )
}

function ActionShortcut({
  label,
  icon,
  onClick,
  accent = 'green',
  tema,
}: {
  label: string
  icon: React.ReactNode
  onClick: () => void
  accent?: 'green' | 'yellow' | 'blue' | 'purple'
  tema?: TemaClube | null
}) {
  const accentMap = {
    green: 'from-emerald-500/25 to-green-500/5 border-emerald-400/25',
    yellow: 'from-yellow-500/25 to-amber-500/5 border-yellow-400/25',
    blue: 'from-sky-500/25 to-blue-500/5 border-sky-400/25',
    purple: 'from-fuchsia-500/25 to-purple-500/5 border-fuchsia-400/25',
  }[accent]
  const cor = tema?.temTema ? tema.primaria : null

  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      style={cor ? { borderColor: `${cor}59`, background: `linear-gradient(140deg, ${cor}38, ${tema!.secundaria}14 55%, rgba(0,0,0,0.35))`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10), 0 10px 26px rgba(0,0,0,0.35)` } : undefined}
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br px-3.5 py-3.5 text-left backdrop-blur-md transition-colors ${accentMap}`}
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
      <div className="relative flex items-center gap-3">
        <span
          style={cor ? { background: `${cor}30`, color: '#fff', boxShadow: `inset 0 0 0 1px ${cor}66` } : undefined}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-black/35 text-white ring-1 ring-white/10"
        >
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-black tracking-tight text-white">{label}</span>
          <span className="block text-[11px] font-semibold text-white/55">Abrir agora</span>
        </span>
        <span aria-hidden className="ml-auto text-white/35 transition-transform group-hover:translate-x-0.5 group-hover:text-white/80">›</span>
      </div>
    </motion.button>
  )
}


type Titular = { nome: string; posicao: string; overall: number; imagem_url?: string | null; link_sofifa?: string | null; time_origem?: string | null; slot: string; x: number; y: number }

function montarTitulares(elenco: any[]): Titular[] {
  const slots: { slot: string; aceita: string[]; x: number; y: number }[] = [
    { slot: 'ATA', aceita: ['ATA', 'CA'], x: 50, y: 9 },
    { slot: 'PE', aceita: ['PE', 'ME', 'ATA'], x: 14, y: 17 },
    { slot: 'PD', aceita: ['PD', 'MD', 'ATA'], x: 86, y: 17 },
    { slot: 'MC', aceita: ['MC', 'VOL', 'MEI'], x: 27, y: 38 },
    { slot: 'MEI', aceita: ['MEI', 'MC'], x: 73, y: 38 },
    { slot: 'VOL', aceita: ['VOL', 'MC'], x: 50, y: 50 },
    { slot: 'LE', aceita: ['LE'], x: 14, y: 67 },
    { slot: 'ZAG', aceita: ['ZAG'], x: 38, y: 74 },
    { slot: 'ZAG', aceita: ['ZAG'], x: 62, y: 74 },
    { slot: 'LD', aceita: ['LD'], x: 86, y: 67 },
    { slot: 'GOL', aceita: ['GOL', 'GK'], x: 50, y: 90 },
  ]
  const usados = new Set<any>()
  const ordenado = [...elenco].sort((a, b) => Number(b.overall || 0) - Number(a.overall || 0))
  const titulares: Titular[] = []
  for (const s of slots) {
    const escolhido =
      ordenado.find((j) => !usados.has(j) && s.aceita.includes(String(j.posicao || '').toUpperCase())) ||
      ordenado.find((j) => !usados.has(j))
    if (!escolhido) continue
    usados.add(escolhido)
    titulares.push({
      nome: escolhido.nome,
      posicao: escolhido.posicao,
      overall: Number(escolhido.overall || 0),
      imagem_url: escolhido.imagem_url,
      link_sofifa: escolhido.link_sofifa,
      time_origem: escolhido.time_origem ?? null,
      slot: s.slot,
      x: s.x,
      y: s.y,
    })
  }
  return titulares
}

function CampinhoFormacao({ titulares, logado, nomeTime, tema }: { titulares: Titular[]; logado: boolean; nomeTime: string; tema?: TemaClube | null }) {
  return (
    <motion.div {...fadeUp(0.12)}><ShellCard tema={tema} className="mt-5 p-4 sm:p-5">
      <SectionTitle
        icon={<FaFutbol style={tema?.temTema ? { color: tema.primaria } : undefined} className="text-green-300" />}
        title="Equipe titular"
        subtitle={logado ? `Formação 4-3-3 • melhores do elenco${nomeTime ? ` do ${nomeTime}` : ''}` : 'Formação 4-3-3'}
      />
      {!logado || titulares.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-white/15 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.14),rgba(0,0,0,0.35)_70%)] px-4 py-12 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/[0.06] text-3xl ring-1 ring-white/10">⚽</div>
          <div className="mt-2 text-sm font-black text-white">
            {logado ? 'Elenco ainda vazio' : 'Faça login para ver seu time em campo'}
          </div>
          <div className="mt-1 text-xs text-white/60">
            {logado ? 'Contrate jogadores no mercado e os 11 titulares aparecem aqui.' : 'Seu 4-3-3 com os melhores do elenco aparece neste campinho.'}
          </div>
        </div>
      ) : (
        <div className="relative mx-auto mt-4 aspect-[3/4] w-full max-w-[560px] overflow-hidden rounded-[26px] border border-emerald-200/30 bg-gradient-to-b from-emerald-800 via-emerald-700 to-emerald-950 shadow-[inset_0_0_60px_rgba(0,0,0,0.45),0_20px_44px_rgba(0,0,0,0.5)] sm:aspect-[4/3.4]">
          {/* listras do gramado */}
          <div className="absolute inset-0 opacity-25 [background:repeating-linear-gradient(to_bottom,rgba(255,255,255,0.14)_0_44px,transparent_44px_88px)]" />
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(0,0,0,0.42)_100%)]" />
          {/* linhas do campo */}
          <div className="absolute inset-3 rounded-2xl border-2 border-white/45" />
          <div className="absolute left-3 right-3 top-1/2 h-0.5 -translate-y-1/2 bg-white/45" />
          <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/45" />
          <div className="absolute left-1/2 top-3 h-[13%] w-[52%] -translate-x-1/2 border-2 border-t-0 border-white/45" />
          <div className="absolute bottom-3 left-1/2 h-[13%] w-[52%] -translate-x-1/2 border-2 border-b-0 border-white/45" />
          {titulares.map((t, i) => (
            <div
              key={`${t.slot}-${i}`}
              className="absolute z-10 flex w-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center sm:w-20"
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
            >
              <div className="relative">
                <img
                  src={proxyFoto(t.imagem_url || t.link_sofifa)}
                  alt={t.nome}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/player-placeholder.png' }}
                  className="h-11 w-11 rounded-full border-2 border-white/85 bg-black/40 object-cover shadow-[0_8px_18px_rgba(0,0,0,0.55)] sm:h-14 sm:w-14"
                />
                <span className="absolute -right-2 -top-1 rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums text-black shadow ring-1 ring-black/25" style={{ background: tema?.temTema ? tema.secundaria : '#facc15' }}>
                  {t.overall || '--'}
                </span>
              </div>
              <div className="mt-1 max-w-full truncate rounded-full border border-white/15 bg-black/60 px-2 py-0.5 text-center text-[10px] font-black text-white shadow backdrop-blur-sm sm:text-[11px]">
                {t.nome.split(' ').slice(-1)[0]}
              </div>
              <div className="text-[9px] font-black uppercase tracking-wider text-emerald-100/90">{t.slot}</div>
              {t.time_origem && (
                <div className="max-w-full truncate text-[8px] font-semibold text-white/75">🏟️ {clubeRealComLiga(t.time_origem)}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </ShellCard></motion.div>
  )
}

function BarraMoral({ rotulo, valor, cor, frase }: { rotulo: string; valor: number; cor: string; frase?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)))
  const reduzir = useReducedMotion()
  return (
    <div className="rounded-2xl border border-white/10 bg-black/35 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] backdrop-blur-md">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-[0.14em] text-white/65">{rotulo}</span>
        <span className="text-lg font-black tabular-nums leading-none" style={{ color: cor }}>{v}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)]">
        <motion.div
          initial={{ width: reduzir ? `${v}%` : '0%' }}
          animate={{ width: `${v}%` }}
          transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${cor}99, ${cor})`, boxShadow: `0 0 14px ${cor}80` }}
        />
      </div>
      {frase && <p className="mt-1.5 text-[11px] font-semibold text-white/50">{frase}</p>}
    </div>
  )
}

function BarraMoralMini({ rotulo, valor, cor }: { rotulo: string; valor: number; cor: string }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)))
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-[0.12em] text-white/55">{rotulo}</span>
        <span className="text-xs font-black tabular-nums" style={{ color: cor }}>{v}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)]">
        <div className="h-full rounded-full" style={{ width: `${v}%`, background: `linear-gradient(90deg, ${cor}99, ${cor})`, boxShadow: `0 0 10px ${cor}66` }} />
      </div>
    </div>
  )
}

/** Visão do ADM sem clube: os clubes da liga são o conteúdo, não um clube vazio. */
function GridClubesLiga({
  times,
  elencoPorTime,
  loading,
  onAbrirPainel,
}: {
  times: TimeRow[]
  elencoPorTime: Record<string, ResumoElencoClube>
  loading: boolean
  onAbrirPainel: () => void
}) {
  const comTecnico = (t: TimeRow) => !!String(t.tecnico || '').trim()
  const ordenados = [...times].sort((a, b) => {
    if (comTecnico(a) !== comTecnico(b)) return comTecnico(a) ? -1 : 1
    const ma = elencoPorTime[String(a.id)]?.mediaOverall ?? 0
    const mb = elencoPorTime[String(b.id)]?.mediaOverall ?? 0
    if (mb !== ma) return mb - ma
    return a.nome.localeCompare(b.nome)
  })
  const totalComTecnico = times.filter(comTecnico).length

  return (
    <motion.div {...fadeUp(0.12)}>
      <ShellCard className="mt-5 p-4 sm:p-5">
        <SectionTitle
          icon={<FaShieldAlt className="text-amber-300" />}
          title="Clubes da liga"
          subtitle={
            times.length
              ? `${totalComTecnico} de ${times.length} clube(s) com técnico — toque num card pra abrir o Painel de Times`
              : 'Os clubes da sua liga aparecem aqui'
          }
        />
        {loading && !times.length ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/5" />
            ))}
          </div>
        ) : !times.length ? (
          <div className="mt-4 rounded-3xl border border-dashed border-white/15 bg-black/25 px-4 py-10 text-center">
            <div className="text-3xl">🏟️</div>
            <div className="mt-2 text-sm font-black text-white">Nenhum clube nesta liga ainda</div>
            <div className="mt-1 text-xs text-white/55">Crie os clubes na Administração e eles aparecem aqui.</div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ordenados.map((t) => {
              const ativo = comTecnico(t)
              const resumo = elencoPorTime[String(t.id)]
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={onAbrirPainel}
                  className={`group relative overflow-hidden rounded-3xl border p-4 text-left backdrop-blur-xl transition hover:-translate-y-0.5 ${
                    ativo
                      ? 'border-emerald-300/20 bg-gradient-to-br from-emerald-500/[0.13] via-white/[0.05] to-amber-400/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_16px_38px_rgba(0,0,0,0.42)]'
                      : 'border-dashed border-white/12 bg-black/25 opacity-70 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:opacity-90'
                  }`}
                >
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                  <div className="flex items-center gap-3">
                    {t.escudo_url ? (
                      <img
                        src={t.escudo_url}
                        alt={t.nome}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                        className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/[0.07] text-sm font-black ring-1 ring-white/12">
                        {t.nome.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-black tracking-tight text-white">{t.nome}</div>
                      <div className={`truncate text-xs font-bold ${ativo ? 'text-amber-200/90' : 'text-white/45'}`}>
                        {ativo ? `Técnico ${t.tecnico}` : 'Clube livre — sem técnico'}
                      </div>
                    </div>
                    {ativo ? (
                      <span className="shrink-0 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">Ativo</span>
                    ) : (
                      <span className="shrink-0 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white/45">Livre</span>
                    )}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="text-white/55">
                      Caixa{' '}
                      <span className={`font-black tabular-nums ${Number(t.saldo ?? 0) < 0 ? 'text-red-300' : 'text-white'}`}>
                        {formatarValor(t.saldo)}
                      </span>
                    </span>
                    {resumo && resumo.atletas > 0 ? (
                      <span className="text-white/55">
                        <span className="font-black tabular-nums text-white">{resumo.atletas}</span> atletas
                        {resumo.mediaOverall ? (
                          <> • média <span className="font-black tabular-nums text-amber-200">{resumo.mediaOverall.toFixed(1).replace('.', ',')}</span></>
                        ) : null}
                      </span>
                    ) : (
                      <span className="font-semibold text-white/40">Sem atletas ainda</span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <BarraMoralMini rotulo="📣 Torcida" valor={Number(t.moral_torcida ?? 50)} cor="#34d399" />
                    <BarraMoralMini rotulo="🏢 Diretoria" valor={Number(t.moral_diretoria ?? 50)} cor="#facc15" />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </ShellCard>
    </motion.div>
  )
}

function HeroManager({
  nomeTime,
  modoAdmin = false,
  logoUrl,
  logado,
  saldoAtual,
  posicao,
  tema,
  tecnico,
  moralTorcida,
  moralDiretoria,
  proximoJogo,
  jogadoresCount = 0,
  mediaElenco,
  logoUrlAdv,
  onGoJogos,
  onGoClassificacao,
  onGoMercado,
  onGoElenco,
  onGoBID,
  onGoLogin,
  onGoAdmin,
  onGoPainelTimes,
  ligaAdmin,
  clubesTotal = 0,
  clubesComTecnico = 0,
  paused,
  onTogglePaused,
}: {
  nomeTime: string
  modoAdmin?: boolean
  ligaAdmin?: LigaAdminInfo | null
  clubesTotal?: number
  clubesComTecnico?: number
  onGoAdmin: () => void
  onGoPainelTimes: () => void
  logoUrl?: string | null
  logado: boolean
  saldoAtual: number
  posicao: string
  onGoJogos: () => void
  onGoClassificacao: () => void
  onGoMercado: () => void
  onGoElenco: () => void
  onGoBID: () => void
  onGoLogin: () => void
  paused: boolean
  onTogglePaused: () => void
  tema?: TemaClube | null
  tecnico?: string | null
  moralTorcida?: number | null
  moralDiretoria?: number | null
  proximoJogo?: ProximoJogo | null
  jogadoresCount?: number
  mediaElenco?: number | null
  logoUrlAdv?: string | null
}) {
  const clube = logado && !modoAdmin && !!nomeTime
  const corP = tema?.primaria || '#10b981'
  const corS = tema?.secundaria || '#facc15'
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      style={clube ? { borderColor: `${corP}73`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 60px rgba(0,0,0,0.55), 0 0 48px ${corP}26` } : undefined}
      className="relative overflow-hidden rounded-[34px] border border-white/10 bg-black/40 shadow-2xl backdrop-blur-xl"
    >
      {clube ? (
        <>
          {/* Bandeira do clube: faixas nas cores oficiais, bem leves */}
          <div className="absolute inset-0 opacity-[0.13]" style={{ background: `linear-gradient(115deg, ${corP} 0%, ${corP} 38%, ${corS} 38%, ${corS} 62%, ${corP} 62%, ${corP} 100%)` }} />
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle_at_top_right, ${corP}47, transparent_55%), linear-gradient(to_bottom, rgba(0,0,0,0.18), rgba(0,0,0,0.78))` }} />
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-1.5"><span className="flex-1" style={{ background: corP }} /><span className="w-1/4 bg-white/85" /><span className="w-1/5" style={{ background: corS }} /></div>
          {/* Emblema gigante em marca d'água */}
          {logoUrl && (
            <img src={logoUrl} alt="" aria-hidden referrerPolicy="no-referrer"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
              className="pointer-events-none absolute -right-14 top-1/2 h-[360px] w-[360px] -translate-y-1/2 rotate-6 object-contain opacity-[0.13] [mask-image:radial-gradient(circle,black_55%,transparent_78%)] sm:-right-6 sm:h-[460px] sm:w-[460px]" />
          )}
        </>
      ) : modoAdmin ? (
        <>
          <div className="absolute inset-0 opacity-60 [background:radial-gradient(circle_at_top_right,rgba(250,204,21,0.16),transparent_55%)]" />
          <div className="absolute inset-0 opacity-60 [background:radial-gradient(circle_at_top_left,rgba(16,185,129,0.26),transparent_58%)]" />
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-1.5"><span className="flex-1 bg-emerald-500" /><span className="w-1/4 bg-white/85" /><span className="w-1/5 bg-amber-400" /></div>
          <div aria-hidden className="pointer-events-none absolute -right-8 top-6 select-none text-[150px] leading-none opacity-[0.07] sm:text-[210px]">🏆</div>
        </>
      ) : (
        <>
          <div className="absolute inset-0 opacity-50 [background:radial-gradient(circle_at_top,rgba(34,197,94,0.23),transparent_55%)]" />
          <div className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.14),transparent_55%)]" />
        </>
      )}
      <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:34px_34px]" />
      <div className="absolute -top-24 right-0 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="absolute -bottom-24 left-0 h-72 w-72 rounded-full bg-lime-500/10 blur-3xl" />

      <div className="relative p-5 md:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-black tracking-[0.18em] text-white/75">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(34,197,94,0.85)]" />
              {modoAdmin ? 'PROLIGA FC • ADMINISTRAÇÃO DA LIGA' : clube ? `PROLIGA FC • CASA DO ${nomeTime.toUpperCase()}` : 'PROLIGA FC • PAINEL DO CLUBE'}
            </div>

            {clube ? (
              <>
                <div className="mt-5 flex items-center gap-4 sm:gap-5">
                  {logoUrl && (
                    <div className="relative shrink-0">
                      <span aria-hidden className="absolute inset-0 rounded-full blur-2xl" style={{ background: `${corP}59` }} />
                      <img src={logoUrl} alt={nomeTime} referrerPolicy="no-referrer"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                        className="relative h-20 w-20 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.7)] sm:h-28 sm:w-28" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.28em]" style={{ color: corS }}>Seu clube</p>
                    <h1 className="mt-1 text-[32px] font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)] sm:text-[52px]">{nomeTime}</h1>
                    <p className="mt-1.5 text-sm font-bold italic text-white/80 sm:text-base">{lemaDoClube(nomeTime)}</p>
                    <p className="mt-1 text-[13px] font-semibold text-white/65">
                      {tecnico ? <>Técnico <span className="font-black" style={{ color: corS }}>{tecnico}</span></> : 'Seu clube, sua gestão.'}
                      {posicao && posicao !== '—' ? ` • ${posicao}º na tabela` : ''}
                    </p>
                  </div>
                  <div className="ml-auto hidden shrink-0 lg:block"><UniformesClube clube={nomeTime} className="h-16 w-16" /></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {proximoJogo && <span className="rounded-full border bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur" style={{ borderColor: `${corP}66` }}>Rodada {proximoJogo.rodada}</span>}
                  {jogadoresCount > 0 && <span className="rounded-full border bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur" style={{ borderColor: `${corP}66` }}>Elenco {jogadoresCount}</span>}
                  {mediaElenco ? <span className="rounded-full border bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur" style={{ borderColor: `${corP}66` }}>Média {mediaElenco.toFixed(1).replace('.', ',')}</span> : null}
                </div>
                <div className="mt-4 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                  <BarraMoral rotulo="📣 Moral da torcida" valor={Number(moralTorcida ?? 50)} cor={corP} frase={fraseMoral('torcida', Number(moralTorcida ?? 50))} />
                  <BarraMoral rotulo="🏢 Moral da diretoria" valor={Number(moralDiretoria ?? 50)} cor={corS} frase={fraseMoral('diretoria', Number(moralDiretoria ?? 50))} />
                </div>
                {proximoJogo && (
                  <div className="mt-4 max-w-2xl overflow-hidden rounded-3xl border bg-black/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl" style={{ borderColor: `${corP}59` }}>
                    <div className="flex items-center justify-between px-4 pt-3">
                      <span className="text-[11px] font-black uppercase tracking-[0.22em]" style={{ color: corS }}>Próximo jogo • Rodada {proximoJogo.rodada}</span>
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white/60 ring-1 ring-white/10">{proximoJogo.mando === 'casa' ? 'Em casa' : 'Fora'}</span>
                    </div>
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3">
                      {(() => {
                        const mandante = proximoJogo.mando === 'casa' ? { nome: nomeTime, logo: logoUrl, tec: tecnico } : { nome: proximoJogo.adversario, logo: proximoJogo.adversarioLogo, tec: proximoJogo.adversarioTecnico }
                        const visitante = proximoJogo.mando === 'casa' ? { nome: proximoJogo.adversario, logo: proximoJogo.adversarioLogo, tec: proximoJogo.adversarioTecnico } : { nome: nomeTime, logo: logoUrl, tec: tecnico }
                        const Lado = ({ t }: { t: typeof mandante }) => (
                          <div className="flex min-w-0 flex-col items-center text-center">
                            {t.logo ? <img src={t.logo} alt={t.nome} referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} className="h-14 w-14 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)] sm:h-16 sm:w-16" /> : <span className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-sm font-black ring-1 ring-white/15">{t.nome.slice(0, 2).toUpperCase()}</span>}
                            <span className="mt-1.5 max-w-full truncate text-sm font-black text-white sm:text-base">{t.nome}</span>
                            {t.tec && <span className="max-w-full truncate text-[11px] font-semibold text-white/55">Técnico {t.tec}</span>}
                          </div>
                        )
                        return (<><Lado t={mandante} /><span className="px-1 text-xl font-black" style={{ color: corS }}>×</span><Lado t={visitante} /></>)
                      })()}
                    </div>
                    {proximoJogo.odds && (
                      <div className="px-4 pb-3.5">
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { r: `1 • ${proximoJogo.mando === 'casa' ? nomeTime : proximoJogo.adversario}`, v: proximoJogo.odds.mandante },
                            { r: 'X • Empate', v: proximoJogo.odds.empate },
                            { r: `2 • ${proximoJogo.mando === 'casa' ? proximoJogo.adversario : nomeTime}`, v: proximoJogo.odds.visitante },
                          ].map((o) => (
                            <div key={o.r} className="rounded-2xl border bg-white/[0.04] px-2 py-2 text-center" style={{ borderColor: `${corS}4d` }}>
                              <div className="truncate text-[10px] font-black uppercase tracking-wide text-white/55">{o.r}</div>
                              <div className="text-lg font-black tabular-nums leading-tight" style={{ color: corS }}>{o.v.toFixed(2).replace('.', ',')}</div>
                            </div>
                          ))}
                        </div>
                        <p className="mt-2 text-center text-[10px] font-semibold text-white/40">🎲 Odd fictícia, só pela zueira — sem aposta real</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : modoAdmin ? (
              <>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-amber-200 shadow-[0_0_22px_rgba(250,204,21,0.18)]">
                    {ligaAdmin?.base ? nomeBase(ligaAdmin.base) : 'ProLiga FC'}
                  </span>
                  <span className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">Sua liga</span>
                </div>
                <h1 className="mt-2 text-[34px] font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)] sm:text-[54px]">
                  {ligaAdmin?.nome || 'Sua liga'}
                </h1>
                <p className="mt-2.5 max-w-2xl text-sm font-semibold text-white/75 md:text-base">
                  Gestão no site, resenha no grupo de WhatsApp.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full border border-emerald-300/30 bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur">
                    {clubesTotal} clube{clubesTotal === 1 ? '' : 's'}
                  </span>
                  <span className="rounded-full border border-amber-300/30 bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur">
                    {clubesComTecnico} com técnico
                  </span>
                  {ligaAdmin?.regiao && (
                    <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur">📍 {ligaAdmin.regiao}</span>
                  )}
                  {ligaAdmin?.plataforma && (
                    <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 text-[11px] font-black text-white backdrop-blur">{seloPlataforma(ligaAdmin.plataforma)}</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-4 text-[26px] md:text-[38px] font-black leading-tight tracking-tight">
                  Painel do clube,{' '}
                  <span className="bg-gradient-to-r from-green-300 via-emerald-200 to-lime-200 bg-clip-text text-transparent">
                    controle
                  </span>
                  .
                </h1>
                <p className="mt-3 max-w-2xl text-sm md:text-base text-white/70">
                  Gestão no site, resenha no grupo de WhatsApp.
                </p>
              </>
            )}

            <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
              <ActionShortcut label="Jogos" tema={clube ? tema : null} icon={<FaFutbol />} onClick={onGoJogos} accent="green" />
              <ActionShortcut label="Classificação" tema={clube ? tema : null} icon={<FaTrophy />} onClick={onGoClassificacao} accent="yellow" />
              {modoAdmin ? (
                <>
                  <ActionShortcut label="Administração" icon={<FaCogs />} onClick={onGoAdmin} accent="blue" />
                  <ActionShortcut label="Painel de Times" icon={<FaUsersCog />} onClick={onGoPainelTimes} accent="purple" />
                </>
              ) : (
                <>
                  <ActionShortcut label="Mercado" tema={clube ? tema : null} icon={<FaMoneyBillWave />} onClick={onGoMercado} accent="blue" />
                  <ActionShortcut label="Elenco" tema={clube ? tema : null} icon={<FaUsers />} onClick={onGoElenco} accent="purple" />
                </>
              )}
            </div>
          </div>

          <div className="w-full lg:w-[360px] shrink-0">
            <div className="rounded-3xl border border-white/10 bg-black/40 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div className="text-xs font-black text-white/65">{modoAdmin ? 'STATUS DA LIGA' : 'STATUS DO CLUBE'}</div>
                <div
                  className={`text-xs font-black px-2 py-1 rounded-full border ${
                    logado
                      ? 'bg-green-500/10 border-green-400/20 text-green-200'
                      : 'bg-red-500/10 border-red-400/20 text-red-200'
                  }`}
                >
                  {logado ? 'ONLINE' : 'OFFLINE'}
                </div>
              </div>

              {modoAdmin ? (
                <div className="mt-4 rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-emerald-500/[0.12] via-white/[0.04] to-amber-400/[0.08] p-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500/50 to-amber-400/40 text-2xl ring-1 ring-white/20 shadow-[0_10px_26px_rgba(0,0,0,0.45)]">
                      🏆
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white/60">Você comanda esta liga</div>
                      <div className="mt-0.5 truncate text-xl font-black text-white">{ligaAdmin?.nome || 'Sua liga'}</div>
                      <div className="truncate text-[11px] font-bold text-amber-200/85">
                        {[ligaAdmin?.base ? nomeBase(ligaAdmin.base) : null, ligaAdmin?.regiao, ligaAdmin?.plataforma ? seloPlataforma(ligaAdmin.plataforma) : null].filter(Boolean).join(' • ') || 'Administração da liga'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                      <div className="text-[11px] font-semibold text-white/60">Clubes</div>
                      <div className="mt-1 text-2xl font-black tabular-nums leading-none text-white">{clubesTotal}</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                      <div className="text-[11px] font-semibold text-white/60">Com técnico</div>
                      <div className="mt-1 text-2xl font-black tabular-nums leading-none text-emerald-300">{clubesComTecnico}</div>
                    </div>
                  </div>

                  <button
                    onClick={onGoAdmin}
                    className="mt-4 w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-black shadow-[0_12px_30px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400"
                  >
                    ⚙️ Administração Geral
                  </button>
                  <button
                    onClick={onGoBID}
                    className="mt-2.5 w-full rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black text-white transition hover:bg-white/15"
                  >
                    📰 Abrir BID
                  </button>
                </div>
              ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-3">
                  {logado && logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={nomeTime}
                      referrerPolicy="no-referrer"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                      className="h-14 w-14 shrink-0 rounded-2xl bg-black/30 object-contain p-1 ring-1 ring-white/15"
                    />
                  ) : (
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500/40 to-yellow-400/30 text-lg font-black text-white ring-1 ring-white/15">
                      {logado && nomeTime ? nomeTime.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() : '⚽'}
                    </div>
                  )}
                  {logado && nomeTime && (
                    <div className="ml-auto shrink-0"><UniformesClube clube={nomeTime} className="h-12 w-12" /></div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs text-white/60">Clube em gestão</div>
                    <div className="mt-1 text-xl font-black text-white truncate">
                      {logado ? nomeTime : 'Faça login para continuar'}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] text-white/60">Posição</div>
                    <div className="mt-1 text-base font-black text-white">{posicao || '—'}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] text-white/60">Saldo</div>
                    <div className={`mt-1 text-base font-black truncate ${saldoAtual < 0 ? "text-red-300" : "text-white"}`}>
                      {formatarValor(saldoAtual)}
                    </div>
                  </div>
                </div>

                {!logado && (
                  <button
                    onClick={onGoLogin}
                    className="mt-4 w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-black transition hover:bg-emerald-400"
                  >
                    Entrar / criar conta
                  </button>
                )}
                <button
                  onClick={onGoBID}
                  className="mt-4 w-full rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black text-white transition hover:bg-white/15"
                >
                  📰 Abrir BID
                </button>
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  )
}

export default function HomePage() {
  const router = useRouter()

  const [nomeTime, setNomeTime] = useState('')
  const [logado, setLogado] = useState(false)

  const [isAdmin, setIsAdmin] = useState(false)
  const [modoAdmin, setModoAdmin] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(true)

  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const [saldoAtual, setSaldoAtual] = useState<number>(0)
  const [totalSalariosMeuTime, setTotalSalariosMeuTime] = useState<number>(0)
  const [jogadoresCount, setJogadoresCount] = useState<number>(0)
  const [posicao, setPosicao] = useState<string>('—')
  const [logoTime, setLogoTime] = useState<string | null>(null)
  const [titulares, setTitulares] = useState<Titular[]>([])
  const [tecnico, setTecnico] = useState<string | null>(null)
  const [moralTorcida, setMoralTorcida] = useState<number | null>(null)
  const [moralDiretoria, setMoralDiretoria] = useState<number | null>(null)
  const [proximoJogo, setProximoJogo] = useState<ProximoJogo | null>(null)
  const [mediaElenco, setMediaElenco] = useState<number | null>(null)
  const [ligaAdmin, setLigaAdmin] = useState<LigaAdminInfo | null>(null)
  const [elencoPorTime, setElencoPorTime] = useState<Record<string, ResumoElencoClube>>({})
  const tema = useMemo(() => (logado && !modoAdmin && nomeTime ? coresDoClube(nomeTime) : null), [logado, modoAdmin, nomeTime])

  const [eventosBID, setEventosBID] = useState<BidEvent[]>([])
  const [indexAtual, setIndexAtual] = useState(0)
  const [paused, setPaused] = useState(false)

  const [times, setTimes] = useState<TimeRow[]>([])
  const [ultimosJogos, setUltimosJogos] = useState<JogoRow[]>([])
  const [indexJogo, setIndexJogo] = useState(0)

  useEffect(() => {
    const userStr = localStorage.getItem('user') || localStorage.getItem('usuario')

    if (!userStr) {
      setNomeTime('')
      setLogado(false)
      setIsAdmin(false)
      setCheckingAdmin(false)
      return
    }

    try {
      const userData = JSON.parse(userStr) as LocalUser
      const sessao = lerSessao()
      // Jogador logado ainda sem clube: painel não faz sentido, vai pra vitrine
      // solicitar acesso (o admin linka o login dele a um clube ao aceitar).
      const temClube = !!sessao?.time_id
      if (!temClube && !(userData as any).administrador && !(userData as any).isAdmin) {
        window.location.href = '/vitrine'
        return
      }
      setNomeTime(sessao?.nome_time || '')
      setModoAdmin(!!sessao?.administrador && !sessao?.time_id)
      setLogado(true)

      const email = (userData.email || userData.usuario || '').trim()

      ;(async () => {
        setCheckingAdmin(true)
        const ok = await checarAdminPorEmail(email)
        setIsAdmin(ok)
        setCheckingAdmin(false)
      })()
    } catch {
      setNomeTime('')
      setLogado(false)
      setIsAdmin(false)
      setCheckingAdmin(false)
    }
  }, [])

  useEffect(() => {
    ;(async () => {
      try {
        setLoading(true)
        setErro(null)

        // Colunas reais de `times`: id, nome, saldo, logo_url, divisao.
        // (escudo_url/total_salarios/divisao_* não existem e derrubavam a query inteira.)
        const timesRes = await supabase
          .from('times')
          .select('id, nome, saldo, logo_url, divisao, tecnico, moral_torcida, moral_diretoria')

        if (timesRes.error) {
          console.error('Erro ao carregar times:', timesRes.error)
          throw new Error('Não foi possível carregar os dados do clube agora. Tente recarregar a página.')
        }

        const timesData = ((timesRes.data || []) as any[]).map((t) => ({
          ...t,
          escudo_url: t.logo_url ?? null,
        })) as TimeRow[]
        setTimes(timesData)

        // ADM sem clube: a identidade do hero é a liga ativa da sessão.
        const sessaoAtual = lerSessao()
        if (sessaoAtual?.administrador && !sessaoAtual?.time_id) {
          const ligaId = sessaoAtual.liga_id || localStorage.getItem('liga_id')
          if (ligaId) {
            const { data: ligaData } = await supabase
              .from('plataforma_ligas')
              .select('nome, base, regiao, plataforma')
              .eq('id', ligaId)
              .maybeSingle()
            if (ligaData) setLigaAdmin(ligaData as LigaAdminInfo)
          }
        }

        const meu = timesData.find((t) => String(t.id) === String(lerSessao()?.time_id || ''))
        setSaldoAtual(Number(meu?.saldo ?? 0))
        setTecnico(meu?.tecnico ?? null)
        setMoralTorcida(meu?.moral_torcida ?? null)
        setMoralDiretoria(meu?.moral_diretoria ?? null)

        // Próximo jogo do clube: primeira rodada com confronto dele sem placar.
        if (meu) {
          try {
            const { data: rodadasData } = await supabase.from('rodadas').select('numero, jogos').order('numero', { ascending: true })
            const porId = new Map(timesData.map((t) => [String(t.id), t]))
            let achou: ProximoJogo | null = null
            for (const r of (rodadasData || []) as any[]) {
              for (const j of (r.jogos || []) as any[]) {
                const ehMeu = String(j.mandante) === String(meu.id) || String(j.visitante) === String(meu.id)
                if (!ehMeu || j.gols_mandante != null || j.gols_visitante != null) continue
                const advId = String(j.mandante) === String(meu.id) ? String(j.visitante) : String(j.mandante)
                const adv = porId.get(advId)
                achou = {
                  rodada: Number(r.numero || 0),
                  adversario: adv?.nome || 'Adversário',
                  adversarioLogo: adv?.escudo_url ?? null,
                  adversarioTecnico: adv?.tecnico ?? null,
                  mando: String(j.mandante) === String(meu.id) ? 'casa' : 'fora',
                }
                break
              }
              if (achou) break
            }
            setProximoJogo(achou)
          } catch {}
        }

        // Folha salarial vem do elenco (elenco.salario), não de coluna em `times`.
        // Elenco paginado: sem .range(), o Supabase corta em 1000 linhas e
        // contagem/média/folha dos clubes truncariam numa liga maior.
        const elencoData: any[] = []
        let elencoErro = false
        for (let inicio = 0; ; inicio += 1000) {
          const pagina = await supabase
            .from('elenco')
            .select('id, id_time, salario, nome, posicao, overall, imagem_url, link_sofifa, time_origem, moral')
            .order('id', { ascending: true })
            .range(inicio, inicio + 999)
          if (pagina.error) { elencoErro = true; break }
          elencoData.push(...((pagina.data || []) as any[]))
          if (!pagina.data || pagina.data.length < 1000) break
        }
        if (!elencoErro) {
          const folhaPorTime = new Map<string, number>()
          const resumoPorTime: Record<string, { atletas: number; somaOverall: number }> = {}
          for (const j of elencoData) {
            folhaPorTime.set(j.id_time, (folhaPorTime.get(j.id_time) || 0) + Number(j.salario || 0))
            const chave = String(j.id_time)
            if (!resumoPorTime[chave]) resumoPorTime[chave] = { atletas: 0, somaOverall: 0 }
            resumoPorTime[chave].atletas += 1
            resumoPorTime[chave].somaOverall += Number(j.overall || 0)
          }
          setElencoPorTime(
            Object.fromEntries(
              Object.entries(resumoPorTime).map(([id, r]) => [
                id,
                { atletas: r.atletas, mediaOverall: r.atletas ? r.somaOverall / r.atletas : null },
              ])
            )
          )
          setTimes((prev) =>
            prev.map((t) => ({ ...t, total_salarios: folhaPorTime.get(t.id) || 0 }))
          )
          if (meu) setTotalSalariosMeuTime(folhaPorTime.get(meu.id) || 0)
          setJogadoresCount(
            meu
              ? elencoData.filter((j) => j.id_time === meu.id).length
              : 0
          )
          setLogoTime(meu?.escudo_url ?? null)
          setTitulares(
            meu ? montarTitulares(elencoData.filter((j) => j.id_time === meu.id)) : []
          )
          if (meu) {
            const meuElenco = elencoData.filter((j) => j.id_time === meu.id)
            if (meuElenco.length) setMediaElenco(meuElenco.reduce((a, j) => a + Number(j.overall || 0), 0) / meuElenco.length)
            // Odd fictícia do próximo jogo: overall + moral médios dos elencos
            const forca = (timeId: string) => {
              const js = elencoData.filter((j) => String(j.id_time) === String(timeId))
              if (!js.length) return { overallMedio: 70, moralMedia: 50, formaPontos: 0 }
              return {
                overallMedio: js.reduce((a, j) => a + Number(j.overall || 70), 0) / js.length,
                moralMedia: js.reduce((a, j) => a + Number(j.moral ?? 50), 0) / js.length,
                formaPontos: 0,
              }
            }
            setProximoJogo((pj) => {
              if (!pj) return pj
              const adv = timesData.find((t) => t.nome === pj.adversario)
              if (!adv) return pj
              const odds = pj.mando === 'casa' ? oddsFicticias(forca(meu.id), forca(adv.id)) : oddsFicticias(forca(adv.id), forca(meu.id))
              return { ...pj, odds }
            })
          }
        }

        const bidRes = await supabase
          .from('bid')
          .select(
            'id, descricao, data_evento, tipo_evento, id_time1, id_time2, valor, jogador_id, jogador_nome, jogador_imagem_url'
          )
          .order('data_evento', { ascending: false })
          .limit(10)

        if (bidRes.error) console.error('Erro ao carregar BID:', bidRes.error)
        setEventosBID((bidRes.data || []) as BidEvent[])

        const jogosRes = await supabase
          .from('jogos')
          .select(
            'id, created_at, mandante_nome, visitante_nome, mandante_escudo_url, visitante_escudo_url, gols_mandante, gols_visitante'
          )
          .order('created_at', { ascending: false })
          .limit(10)

        if (!jogosRes.error) setUltimosJogos(((jogosRes.data || []) as JogoRow[]).filter((j:any) => j.gols_mandante != null && j.gols_visitante != null))

        // Posição calculada da classificação real da liga (mesma fonte de /classificacao).
        try {
          const res = await fetch(`/api/classificacao-liga?temporada=1&ligaId=${encodeURIComponent(localStorage.getItem('liga_id') || '')}`)
          if (res.ok) {
            const lista = (await res.json()) as any[]
            const ordenada = [...lista].sort(
              (a, b) =>
                (b.pontos || 0) - (a.pontos || 0) ||
                (b.gols_pro || 0) - (b.gols_contra || 0) - ((a.gols_pro || 0) - (a.gols_contra || 0))
            )
            const idx = ordenada.findIndex(
              (it) => (it.times?.nome || '').toLowerCase() === (nomeTime || '').toLowerCase()
            )
            if (idx >= 0) setPosicao(String(idx + 1))
          }
        } catch (e) {
          console.error('Erro ao buscar posição:', e)
        }
      } catch (e: any) {
        setErro(e?.message || 'Erro ao carregar dados')
      } finally {
        setLoading(false)
      }
    })()
  }, [nomeTime])

  // BID ao vivo por polling autenticado (ver hooks/usePollingLiga)
  usePollingLiga(async () => {
    const { data, error } = await supabase
      .from('bid')
      .select('id, descricao, data_evento, tipo_evento, id_time1, id_time2, valor, jogador_id, jogador_nome, jogador_imagem_url')
      .order('data_evento', { ascending: false })
      .limit(10)
    if (error) throw error
    if (data) setEventosBID(data as BidEvent[])
  }, { intervaloMs: 8000 })

  useEffect(() => setIndexAtual(0), [eventosBID.length])
  useEffect(() => {
    if (paused || !eventosBID.length) return
    const id = setInterval(() => setIndexAtual((p) => (p + 1) % eventosBID.length), 3500)
    return () => clearInterval(id)
  }, [paused, eventosBID.length])

  useEffect(() => setIndexJogo(0), [ultimosJogos.length])
  useEffect(() => {
    if (!ultimosJogos.length) return
    const id = setInterval(() => setIndexJogo((p) => (p + 1) % ultimosJogos.length), 5000)
    return () => clearInterval(id)
  }, [ultimosJogos.length])

  const timeById = useMemo<Record<string, TimeRow>>(
    () => Object.fromEntries((times || []).map((t) => [t.id, t])),
    [times]
  )

  const safeTimes = useMemo<RankedTime[]>(
    () =>
      (times || []).map((t) => ({
        id: t.id,
        nome: t.nome,
        saldo: Number(t.saldo ?? 0),
        total_salarios: Number(t.total_salarios ?? 0),
        escudo_url: t.escudo_url ?? null,
      })),
    [times]
  )

  const top = useMemo(
    () => ({
      saldoDesc: [...safeTimes].sort((a, b) => b.saldo - a.saldo).slice(0, 3),
      saldoAsc: [...safeTimes].sort((a, b) => a.saldo - b.saldo).slice(0, 3),
      salDesc: [...safeTimes].sort((a, b) => b.total_salarios - a.total_salarios).slice(0, 3),
      salAsc: [...safeTimes].sort((a, b) => a.total_salarios - b.total_salarios).slice(0, 3),
    }),
    [safeTimes]
  )

  const eventoAtual = eventosBID[indexAtual]
  const jogoAtual = ultimosJogos[indexJogo]

  const timesPorDivisao = useMemo(() => {
    const getDiv = (t: any) => t.divisao_nome ?? t.divisao ?? t.divisao_id ?? t.divisao_numero ?? 'Divisão 1'

    const grupos = (times || []).reduce<Record<string, TimeRow[]>>((acc, t: any) => {
      const key = String(getDiv(t))
      if (!acc[key]) acc[key] = []
      acc[key].push(t as TimeRow)
      return acc
    }, {})

    const ordem = Object.keys(grupos).sort((a, b) => {
      const na = Number(a.replace(/\D/g, '')) || 999
      const nb = Number(b.replace(/\D/g, '')) || 999
      if (na !== nb) return na - nb
      return a.localeCompare(b)
    })

    return { grupos, ordem }
  }, [times])

  const destaqueTemporada = useMemo(() => {
    const liderSaldo = top.saldoDesc[0]
    const menorFolha = top.salAsc[0]
    return {
      liderSaldo,
      menorFolha,
      totalClubes: safeTimes.length,
    }
  }, [top, safeTimes])

  const resumoLiga = useMemo(() => {
    const comTecnico = times.filter((t) => !!String(t.tecnico || '').trim())
    const baseMoral = comTecnico.length ? comTecnico : times
    return {
      clubesTotal: times.length,
      clubesComTecnico: comTecnico.length,
      caixaTotal: times.reduce((a, t) => a + Number(t.saldo ?? 0), 0),
      folhaTotal: times.reduce((a, t) => a + Number(t.total_salarios ?? 0), 0),
      moralMediaTorcida: baseMoral.length
        ? baseMoral.reduce((a, t) => a + Number(t.moral_torcida ?? 50), 0) / baseMoral.length
        : null,
    }
  }, [times])

  function StatCard({
    title,
    value,
    Icon,
    tone,
    helper,
  }: {
    title: string
    value: string
    Icon: any
    tone: 'green' | 'blue' | 'yellow' | 'purple'
    helper?: string
  }) {
    const toneMap = {
      green: 'from-emerald-500/25 via-green-500/10 to-lime-400/10',
      blue: 'from-sky-500/25 via-blue-500/10 to-cyan-400/10',
      yellow: 'from-amber-500/25 via-yellow-500/10 to-orange-400/10',
      purple: 'from-fuchsia-500/25 via-purple-500/10 to-indigo-400/10',
    }[tone]

    return (
      <motion.div
        {...fadeUp(0.06)}
        style={tema?.temTema ? { borderColor: `${tema.primaria}4d`, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.09), 0 14px 34px rgba(0,0,0,0.42), 0 0 26px ${tema.primaria}12` } : undefined}
        className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r ${toneMap} p-4 shadow-xl backdrop-blur-xl`}
      >
        <div className="absolute inset-0 opacity-25 [background:radial-gradient(circle_at_top,rgba(255,255,255,0.15),transparent_60%)]" />
        {tema?.temTema && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${tema.primaria}, ${tema.secundaria})` }} />}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-black uppercase tracking-[0.16em] text-white/60">{title}</div>
            <div className="mt-1 truncate text-xl font-black tabular-nums tracking-tight text-white md:text-2xl">{value}</div>
            {helper ? <div className="mt-1 text-[11px] text-white/60">{helper}</div> : null}
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]">
            <Icon className="text-white/85" />
          </div>
        </div>
      </motion.div>
    )
  }

  function RankingCard({
    titulo,
    lista,
    cor,
    Icone,
    usaSalario,
  }: {
    titulo: string
    lista: RankedTime[]
    cor: string
    Icone: any
    usaSalario?: boolean
  }) {
    return (
      <ShellCard className="p-4">
        <div className={`text-base font-extrabold ${cor} flex items-center gap-2`}>
          <Icone className="opacity-90" /> {titulo}
        </div>

        <div className="mt-3 space-y-2">
          {lista.length ? (
            lista.map((time, index) => {
              const valor = usaSalario ? time.total_salarios : time.saldo
              const isMeu = (time.nome || '').toLowerCase() === (nomeTime || '').toLowerCase()

              return (
                <div
                  key={time.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-2 ${
                    isMeu
                      ? 'bg-yellow-500/10 border border-yellow-400/20'
                      : 'bg-black/20 border border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-white/70 w-5">{index + 1}.</span>
                    {time.escudo_url ? (
                      <img src={time.escudo_url} alt="" className="w-7 h-7 object-contain" />
                    ) : (
                      <div className="w-7 h-7 rounded bg-white/10" />
                    )}
                    <span className={`text-sm font-semibold truncate ${isMeu ? 'text-yellow-300' : ''}`}>
                      {time.nome}
                    </span>
                  </div>

                  <span className="text-sm font-black text-white/90 whitespace-nowrap">
                    {formatarValor(valor)}
                  </span>
                </div>
              )
            })
          ) : (
            <div className="text-sm text-white/60 mt-2">Sem dados suficientes.</div>
          )}
        </div>
      </ShellCard>
    )
  }

  function TransferCard({ ev }: { ev: BidEvent }) {
    const vendedor = ev.id_time1 ? timeById[ev.id_time1] : null
    const comprador = ev.id_time2 ? timeById[ev.id_time2] : null
    const tipo = (ev.tipo_evento || '').toLowerCase()
    const hasValor = Number(ev.valor ?? 0) > 0

    const bg = tipo.includes('troca')
      ? 'from-indigo-700/55 via-purple-700/30 to-pink-600/25'
      : tipo.includes('percent') || tipo.includes('comprar_percentual')
      ? 'from-cyan-700/55 via-teal-700/30 to-emerald-600/25'
      : 'from-emerald-700/55 via-green-700/30 to-lime-600/25'

    const TipoIcon = tipo.includes('troca')
      ? FaExchangeAlt
      : tipo.includes('percent') || tipo.includes('comprar_percentual')
      ? FaPercent
      : FaMoneyBillWave

    return (
      <motion.div
        key={ev.id}
        initial={{ opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3 }}
        className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r ${bg} p-4 shadow-2xl`}
      >
        <div className="absolute inset-0 opacity-35 [background:radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_55%)]" />

        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 w-1/4 min-w-[95px]">
            {vendedor?.escudo_url ? (
              <img src={vendedor.escudo_url} alt="" className="w-10 h-10 object-contain drop-shadow" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/10" />
            )}
            <div className="text-xs text-gray-100/90 leading-4 min-w-0">
              <div className="opacity-70">de</div>
              <div className="font-semibold truncate">{vendedor?.nome || '—'}</div>
            </div>
          </div>

          <div className="flex flex-col items-center w-2/4">
            <div className="relative">
              <div className="absolute -inset-2 bg-white/10 blur-2xl rounded-full" />
              <img
                src={proxyFoto(ev.jogador_imagem_url)}
                onError={(e) => {
                  ;(e.currentTarget as HTMLImageElement).src = '/player-placeholder.png'
                }}
                alt={ev.jogador_nome || 'Jogador'}
                className="relative w-16 h-16 rounded-full object-cover ring-2 ring-white/25"
              />
            </div>

            <div className="mt-2 text-sm md:text-base font-extrabold text-white text-center line-clamp-1">
              {ev.jogador_nome || 'Jogador'}
            </div>

            <div className="mt-1 px-2.5 py-1 text-[11px] rounded-full bg-black/30 text-white/90 flex items-center gap-1">
              <TipoIcon className="opacity-80" />
              <span className="capitalize">{tipo ? tipo.replaceAll('_', ' ') : 'transferência'}</span>
              {hasValor && <span className="font-black">• {formatarValor(ev.valor)}</span>}
            </div>
          </div>

          <div className="flex items-center gap-2 w-1/4 min-w-[95px] justify-end">
            <div className="text-xs text-gray-100/90 text-right leading-4 min-w-0">
              <div className="opacity-70">para</div>
              <div className="font-semibold truncate">{comprador?.nome || '—'}</div>
            </div>
            {comprador?.escudo_url ? (
              <img src={comprador.escudo_url} alt="" className="w-10 h-10 object-contain drop-shadow" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/10" />
            )}
          </div>
        </div>

        <div className="mt-3 text-xs text-white/60 text-center">
          {formatarDataCurta(ev.data_evento)}
        </div>
      </motion.div>
    )
  }

  return (
    <main
      className="relative min-h-screen text-white bg-cover bg-center"
      style={{ backgroundImage: `url('/campo-futebol-dark.jpg')` }}
    >
      <div className="absolute inset-0 bg-black/82" />
      {tema?.temTema && (
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle_at_top, ${tema.primaria}2e, transparent_55%), radial-gradient(circle_at_bottom_right, ${tema.secundaria}1f, transparent_55%)` }} />
      )}

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 py-4 sm:py-6">
        {erro && (
          <div className="mb-4 rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            ❌ {erro}
          </div>
        )}

        <HeroManager
          tema={tema}
          tecnico={tecnico}
          moralTorcida={moralTorcida}
          moralDiretoria={moralDiretoria}
          proximoJogo={proximoJogo}
          jogadoresCount={jogadoresCount}
          mediaElenco={mediaElenco}
          nomeTime={nomeTime}
          modoAdmin={modoAdmin}
          logoUrl={logoTime}
          logado={logado}
          saldoAtual={saldoAtual}
          posicao={posicao}
          paused={paused}
          onTogglePaused={() => setPaused((p) => !p)}
          onGoJogos={() => router.push('/jogos')}
          onGoClassificacao={() => router.push('/classificacao')}
          onGoMercado={() => router.push('/mercado')}
          onGoElenco={() => router.push('/elenco')}
          onGoBID={() => router.push('/BID')}
          onGoLogin={() => router.push('/login')}
          onGoAdmin={() => router.push('/admin')}
          onGoPainelTimes={() => router.push('/admin/painel_times')}
          ligaAdmin={ligaAdmin}
          clubesTotal={resumoLiga.clubesTotal}
          clubesComTecnico={resumoLiga.clubesComTecnico}
        />

        {modoAdmin ? (
          <>
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              <StatCard
                title="Clubes com técnico"
                value={`${resumoLiga.clubesComTecnico} de ${resumoLiga.clubesTotal}`}
                Icon={FaUsersCog}
                tone="green"
                helper="Clubes ativos na liga"
              />
              <StatCard
                title="Caixa total dos clubes"
                value={formatarValor(resumoLiga.caixaTotal)}
                Icon={FaMoneyBillWave}
                tone="yellow"
                helper="Soma do saldo de todos os clubes"
              />
              <StatCard
                title="Folha total"
                value={formatarValor(resumoLiga.folhaTotal)}
                Icon={FaChartLine}
                tone="purple"
                helper="Salários de todos os elencos"
              />
              <StatCard
                title="Moral média da torcida"
                value={resumoLiga.moralMediaTorcida != null ? String(Math.round(resumoLiga.moralMediaTorcida)) : '—'}
                Icon={FaUsers}
                tone="blue"
                helper="Média dos clubes com técnico"
              />
            </div>

            <GridClubesLiga
              times={times}
              elencoPorTime={elencoPorTime}
              loading={loading}
              onAbrirPainel={() => router.push('/admin/painel_times')}
            />
          </>
        ) : (
          <>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <StatCard
            title="Saldo Atual"
            value={formatarValor(saldoAtual)}
            Icon={FaMoneyBillWave}
            tone="green"
            helper="Caixa disponível do clube"
          />
          <StatCard
            title="Jogadores"
            value={String(jogadoresCount)}
            Icon={FaUsers}
            tone="blue"
            helper="Elenco total registrado"
          />
          <StatCard
            title="Posição"
            value={posicao || '—'}
            Icon={FaMapMarkerAlt}
            tone="yellow"
            helper="Situação na temporada"
          />
          <StatCard
            title="Folha salarial"
            value={formatarValor(totalSalariosMeuTime)}
            Icon={FaChartLine}
            tone="purple"
            helper="Custo atual do elenco"
          />
        </div>

        <CampinhoFormacao titulares={titulares} logado={logado} nomeTime={nomeTime} tema={tema} />
          </>
        )}

        <div className="mt-5 grid grid-cols-1 xl:grid-cols-[1.25fr_0.95fr] gap-4">
          <ShellCard tema={tema} className="p-4 sm:p-5">
            <div
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <div className="flex items-center justify-between gap-3">
                <SectionTitle
                  icon={<FaRegNewspaper className="text-green-300" />}
                  title="Central BID"
                  subtitle="Transferências, trocas e movimentações em tempo real"
                />

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIndexAtual((p) => (p - 1 + eventosBID.length) % eventosBID.length)}
                    disabled={!eventosBID.length}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40"
                  >
                    ‹
                  </button>
                  <button
                    onClick={() => setIndexAtual((p) => (p + 1) % eventosBID.length)}
                    disabled={!eventosBID.length}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40"
                  >
                    ›
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {loading ? (
                  <div className="space-y-2">
                    <div className="h-24 bg-white/5 rounded-3xl animate-pulse" />
                    <div className="h-10 bg-white/5 rounded-2xl animate-pulse" />
                  </div>
                ) : eventosBID.length ? (
                  <>
                    <TransferCard ev={eventoAtual} />
                    <div className="mt-3 text-sm text-yellow-200/90 italic line-clamp-2 text-center">
                      {eventoAtual?.descricao}
                    </div>

                    <div className="mt-3 flex gap-1.5 justify-center">
                      {eventosBID.map((_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-2 rounded-full ${i === indexAtual ? 'bg-green-400' : 'bg-white/20'}`}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="rounded-3xl border border-dashed border-white/15 bg-black/25 px-4 py-10 text-center"><div className="text-3xl">📰</div><div className="mt-2 text-sm font-black text-white">BID quieto por enquanto</div><div className="mt-1 text-xs text-white/55">Negociações e movimentações aparecem aqui em tempo real.</div></div>
                )}
              </div>
            </div>
          </ShellCard>

          <ShellCard tema={tema} className="p-4 sm:p-5">
            <SectionTitle
              icon={<FaFutbol className="text-sky-300" />}
              title="Último jogo em destaque"
              subtitle="Feed rotativo das partidas mais recentes"
            />

            <div className="mt-4 rounded-3xl border border-white/10 bg-black/25 p-5">
              {ultimosJogos.length ? (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 min-w-0">
                      {jogoAtual?.mandante_escudo_url ? (
                        <img src={jogoAtual.mandante_escudo_url} alt="" className="w-10 h-10 object-contain" />
                      ) : (
                        <div className="w-10 h-10 rounded bg-white/10" />
                      )}
                      <div className="font-black truncate text-white">{jogoAtual?.mandante_nome || '—'}</div>
                    </div>

                    <div className="text-3xl font-black text-white whitespace-nowrap">
                      {(jogoAtual?.gols_mandante ?? 0).toString()} x {(jogoAtual?.gols_visitante ?? 0).toString()}
                    </div>

                    <div className="flex items-center gap-2 min-w-0 justify-end">
                      <div className="font-black truncate text-right text-white">{jogoAtual?.visitante_nome || '—'}</div>
                      {jogoAtual?.visitante_escudo_url ? (
                        <img src={jogoAtual.visitante_escudo_url} alt="" className="w-10 h-10 object-contain" />
                      ) : (
                        <div className="w-10 h-10 rounded bg-white/10" />
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex gap-1.5 justify-center">
                    {ultimosJogos.slice(0, 10).map((_, i) => (
                      <span key={i} className={`h-2 w-2 rounded-full ${i === indexJogo ? 'bg-blue-400' : 'bg-white/20'}`} />
                    ))}
                  </div>
                </>
              ) : (
                <div className="py-6 text-center"><div className="text-3xl">🏟️</div><div className="mt-2 text-sm font-black text-white">Nenhum jogo disputado ainda</div><div className="mt-1 text-xs text-white/55">Quando a rodada rolar, o destaque aparece aqui.</div></div>
              )}
            </div>
          </ShellCard>
        </div>

        {logado && !checkingAdmin && isAdmin && (
          <button
            onClick={() => router.push('/admin')}
            className="fixed bottom-6 right-6 z-30 p-4 bg-green-600 rounded-full text-white shadow-2xl hover:bg-green-700 border border-white/10"
            title="Administração"
          >
            <FaPlus size={20} />
          </button>
        )}
      </div>
    </main>
  )
}