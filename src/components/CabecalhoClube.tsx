'use client'

// Cabeçalho de identidade do clube — mesmo padrão da home oficial.
// Usado nas páginas específicas do clube (finanças, elenco, estádio,
// patrocínios, banco, tático): escudinho, nome do clube, técnico, lema,
// cores do clube aplicadas levemente, bandeira e emblema de fundo.
// Administrador sem clube vinculado vê a versão neutra da liga.
//
// Sem props de clube, resolve sozinho pelo clube ativo da sessão.
// Com timeId/clubeNome, mostra aquele clube (ex.: seletor das Finanças).

import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao } from '@/utils/sessao'
import { lemaDoClube, identidadeDoClube } from '@/utils/identidadeClube'
import EscudoClube from '@/components/EscudoClube'
import { UniformesClube, coresDoClube } from '@/components/CamisaClube'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type ClubeInfo = {
  nome: string
  tecnico?: string | null
  logo?: string | null
}

export default function CabecalhoClube({
  pagina,
  subtitulo,
  timeId,
  clubeNome,
  tecnico,
  logoUrl,
  mostrarUniformes = true,
  identidadeLocal = false,
  className = '',
  children,
}: {
  /** Rótulo da página: "Finanças", "Elenco", "Estádio"... */
  pagina: string
  subtitulo?: string
  /** Clube específico (ex.: selecionado nas Finanças). Sem isso, clube da sessão. */
  timeId?: string | null
  clubeNome?: string | null
  tecnico?: string | null
  logoUrl?: string | null
  mostrarUniformes?: boolean
  /** Manager: identidade vem do nome do clube, sem buscar na Master Liga. */
  identidadeLocal?: boolean
  className?: string
  /** Ações/KPIs da página, à direita do cabeçalho. */
  children?: ReactNode
}) {
  const [clube, setClube] = useState<ClubeInfo | null>(
    clubeNome ? { nome: clubeNome, tecnico, logo: logoUrl } : null
  )
  const [neutro, setNeutro] = useState(false)

  useEffect(() => {
    let cancelado = false
    const sessao = lerSessao()
    const idAlvo = timeId || sessao?.time_id || null

    // Nome conhecido de imediato (prop ou sessão): identidade sem piscar.
    const nomeConhecido = clubeNome || (!timeId ? sessao?.nome_time : null)
    if (nomeConhecido) {
      setClube((atual) =>
        atual?.nome === nomeConhecido
          ? atual
          : { nome: nomeConhecido, tecnico: tecnico ?? null, logo: logoUrl ?? null }
      )
      setNeutro(false)
    }

    if (identidadeLocal) return
    if (!idAlvo) {
      // Administrador sem clube (ou sem login): versão neutra da liga.
      if (!nomeConhecido) setNeutro(true)
      return
    }

    ;(async () => {
      const { data } = await supabase
        .from('times')
        .select('nome, tecnico, logo, logo_url')
        .eq('id', idAlvo)
        .maybeSingle()
      if (cancelado) return
      if (data?.nome) {
        setClube({
          nome: data.nome,
          tecnico: tecnico ?? data.tecnico ?? null,
          logo: logoUrl || data.logo || data.logo_url || null,
        })
        setNeutro(false)
      } else if (!nomeConhecido) {
        setNeutro(true)
      }
    })()

    return () => {
      cancelado = true
    }
    // tecnico/logoUrl são só fallback inicial; a busca completa o resto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeId, clubeNome])

  const tema = clube?.nome ? coresDoClube(clube.nome) : null
  const logoEfetivo = clube?.logo || (clube?.nome ? identidadeDoClube(clube.nome).escudo : null)
  const corP = tema?.primaria || '#10b981'
  const corS = tema?.secundaria || '#facc15'
  const comClube = !!clube?.nome && !neutro

  return (
    <motion.header
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={
        comClube
          ? {
              borderColor: `${corP}73`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 60px rgba(0,0,0,0.55), 0 0 48px ${corP}26`,
            }
          : undefined
      }
      className={`relative overflow-hidden rounded-[30px] border border-white/10 bg-black/40 shadow-2xl backdrop-blur-xl ${className}`}
    >
      {comClube ? (
        <>
          {/* Bandeira do clube: faixas nas cores oficiais, bem leves */}
          <div
            aria-hidden
            className="absolute inset-0 opacity-[0.13]"
            style={{
              background: `linear-gradient(115deg, ${corP} 0%, ${corP} 38%, ${corS} 38%, ${corS} 62%, ${corP} 62%, ${corP} 100%)`,
            }}
          />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle_at_top_right, ${corP}47, transparent_55%), linear-gradient(to_bottom, rgba(0,0,0,0.18), rgba(0,0,0,0.78))`,
            }}
          />
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-1.5">
            <span className="flex-1" style={{ background: corP }} />
            <span className="w-1/4 bg-white/85" />
            <span className="w-1/5" style={{ background: corS }} />
          </div>
          {/* Emblema em marca d'água */}
          {!logoEfetivo && clube?.nome && (
            <div aria-hidden className="pointer-events-none absolute -right-10 top-1/2 -translate-y-1/2 rotate-6 opacity-[0.13] [mask-image:radial-gradient(circle,black_55%,transparent_78%)] sm:-right-2">
              <EscudoClube clube={clube.nome} marcaDagua className="h-[280px] w-[250px] sm:h-[340px] sm:w-[305px]" />
            </div>
          )}
          {logoEfetivo && (
            <img
              src={logoEfetivo}
              alt=""
              aria-hidden
              referrerPolicy="no-referrer"
              onError={(e) => {
                ;(e.currentTarget as HTMLImageElement).style.display = 'none'
              }}
              className="pointer-events-none absolute -right-12 top-1/2 h-[280px] w-[280px] -translate-y-1/2 rotate-6 object-contain opacity-[0.13] [mask-image:radial-gradient(circle,black_55%,transparent_78%)] sm:-right-4 sm:h-[340px] sm:w-[340px]"
            />
          )}
        </>
      ) : (
        <>
          <div aria-hidden className="absolute inset-0 opacity-50 [background:radial-gradient(circle_at_top,rgba(34,197,94,0.23),transparent_55%)]" />
          <div aria-hidden className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.14),transparent_55%)]" />
        </>
      )}
      <div
        aria-hidden
        className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:34px_34px]"
      />

      <div className="relative p-5 md:p-7">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-black tracking-[0.18em] text-white/75">
          <span
            className="inline-block h-2 w-2 rounded-full shadow-[0_0_18px_rgba(34,197,94,0.85)]"
            style={{ background: comClube ? corP : '#34d399' }}
          />
          {comClube
            ? `PROLIGA FC • ${pagina.toUpperCase()} DO ${clube.nome.toUpperCase()}`
            : `PROLIGA FC • ${pagina.toUpperCase()}`}
        </div>

        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            {comClube ? (
              <div className="flex items-center gap-4 sm:gap-5">
                <div className="relative shrink-0">
                  <span aria-hidden className="absolute inset-0 rounded-full blur-2xl" style={{ background: `${corP}59` }} />
                  <EscudoClube clube={clube.nome} className="relative h-16 w-16 sm:h-20 sm:w-20" />
                </div>
                <div className="min-w-0">
                  <p className="inline-block rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.28em] text-white ring-1 ring-white/25">
                    {pagina}
                  </p>
                  <h1 className="mt-1 truncate text-[28px] font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)] sm:text-[40px]">
                    {clube.nome}
                  </h1>
                  <p className="mt-1.5 text-sm font-bold italic text-white/80">{lemaDoClube(clube.nome)}</p>
                  <p className="mt-1.5 text-[13px] font-semibold text-white/85">
                    {clube.tecnico ? (
                      <>
                        Técnico{' '}
                        <span className="inline-block rounded-full bg-black/60 px-2.5 py-0.5 font-black text-white ring-1 ring-white/30">
                          {clube.tecnico}
                        </span>
                      </>
                    ) : (
                      'Seu clube, sua gestão.'
                    )}
                  </p>
                  {subtitulo && <p className="mt-2 max-w-2xl rounded-xl bg-black/45 px-3 py-2 text-sm font-semibold text-white/90">{subtitulo}</p>}
                </div>
                {mostrarUniformes && (
                  <div className="ml-auto hidden shrink-0 lg:block">
                    <UniformesClube clube={clube.nome} className="h-14 w-14" />
                  </div>
                )}
              </div>
            ) : (
              <>
                <h1 className="text-[26px] font-black leading-tight tracking-tight text-white md:text-[36px]">
                  {pagina}
                  <span className="bg-gradient-to-r from-green-300 via-emerald-200 to-lime-200 bg-clip-text text-transparent">.</span>
                </h1>
                {subtitulo && <p className="mt-2 max-w-2xl text-sm text-white/65 md:text-base">{subtitulo}</p>}
              </>
            )}
          </div>

          {children && <div className="w-full shrink-0 lg:w-auto">{children}</div>}
        </div>
      </div>
    </motion.header>
  )
}
