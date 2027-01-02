'use client'

// Contador honesto de fundadores: lê comercial_config_publica() (contagem
// real de plataforma_admins.fundador). Sem a migração aplicada, mostra a
// oferta sem número de vagas restantes — nunca inventa vaga preenchida.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'
import { FUNDADOR_VAGAS_PADRAO, type ComercialConfig } from '@/utils/comercial'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function FundadorBanner() {
  const [config, setConfig] = useState<ComercialConfig | null>(null)

  useEffect(() => {
    supabase.rpc('comercial_config_publica').then(({ data }) => {
      if (data) setConfig(data as ComercialConfig)
    })
  }, [])

  const vagas = config?.fundador_vagas ?? FUNDADOR_VAGAS_PADRAO
  const restantes = config?.fundador_restantes

  return (
    <section className="relative mt-10 overflow-hidden rounded-[2rem] bg-gradient-to-r from-yellow-300/25 via-emerald-400/15 to-transparent p-6 ring-1 ring-yellow-300/40 sm:p-8">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-yellow-200">👑 ADM Fundador</p>
      <h2 className="mt-1 text-3xl font-black italic tracking-tight sm:text-4xl">
        Os {vagas} primeiros criadores de liga ganham acesso vitalício
      </h2>
      <p className="mt-2 max-w-2xl text-sm font-bold leading-relaxed text-white/75">
        Sem mensalidade, sem vencimento: quem cria liga no começo da ProLiga FC fica com o
        plano vitalício (até 6 ligas simultâneas) pra sempre.
        {restantes !== undefined && restantes !== null
          ? restantes > 0
            ? <> Restam <b className="text-yellow-200">{restantes} de {vagas} vaga(s)</b> de fundador.</>
            : <> As {vagas} vagas de fundador já foram preenchidas.</>
          : null}
      </p>
      <Link
        href="/login?returnTo=/minhas-ligas"
        className="mt-5 inline-block rounded-full bg-yellow-300 px-6 py-3.5 text-sm font-black text-black transition hover:-translate-y-0.5 hover:bg-yellow-200"
      >
        Criar minha liga →
      </Link>
    </section>
  )
}
