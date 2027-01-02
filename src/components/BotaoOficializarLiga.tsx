'use client'

// Botão de 1 toque do ADM: oficializa a liga na Liga das Ligas (ranking
// nacional de técnicos). Quem autoriza é o servidor (RPC ldl_oficializar_liga
// confere dono da liga/criador pela sessão real); aqui só mostra o estado.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabaseLdl } from '@/utils/ligaDasLigas'

type Estado = {
  oficial: boolean
  oficializada_em: string | null
  pode_oficializar: boolean
}

export default function BotaoOficializarLiga({ ligaId }: { ligaId: string }) {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vivo = true
    supabaseLdl
      .rpc('ldl_estado_liga', { p_liga_id: ligaId })
      .then(({ data }) => {
        if (vivo && data?.ok) setEstado(data)
      })
    return () => {
      vivo = false
    }
  }, [ligaId])

  if (!estado) return null

  async function alternar() {
    if (!estado || ocupado) return
    setOcupado(true)
    setErro('')
    const { data, error } = await supabaseLdl.rpc('ldl_oficializar_liga', {
      p_liga_id: ligaId,
      p_oficial: !estado.oficial,
    })
    setOcupado(false)
    if (error || !data?.ok) {
      setErro(data?.erro || 'Não foi possível agora. Tente de novo.')
      return
    }
    setEstado(data)
  }

  return (
    <div className="mt-3 rounded-2xl bg-gradient-to-r from-yellow-400/15 via-black/30 to-emerald-400/15 px-3 py-3 ring-1 ring-yellow-300/35">
      <div className="flex items-center gap-2">
        <span className="text-lg" aria-hidden>🏆</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black leading-tight">
            Liga das Ligas{' '}
            {estado.oficial ? (
              <span className="text-[#22ff88]">· OFICIAL ✓</span>
            ) : (
              <span className="text-white/50">· não oficial</span>
            )}
          </p>
          <p className="text-[11px] font-bold leading-snug text-white/55">
            {estado.oficial
              ? 'Resultados desta liga pontuam no ranking nacional de técnicos.'
              : 'Oficialize pra seus técnicos pontuarem no ranking nacional.'}
          </p>
        </div>
        {estado.pode_oficializar && (
          <button
            type="button"
            onClick={alternar}
            disabled={ocupado}
            className={`shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-black transition disabled:opacity-60 ${
              estado.oficial
                ? 'bg-white/10 text-white/80 ring-1 ring-white/25 hover:bg-white/15'
                : 'bg-gradient-to-r from-yellow-300 to-[#22ff88] text-black hover:brightness-110'
            }`}
          >
            {ocupado ? '…' : estado.oficial ? 'Desoficializar' : 'Oficializar'}
          </button>
        )}
      </div>
      {erro && <p className="mt-2 text-xs font-bold text-red-300">{erro}</p>}
      <Link
        href="/liga-das-ligas"
        className="mt-2 inline-block text-xs font-black text-yellow-200 underline-offset-2 hover:underline"
      >
        Ver ranking nacional →
      </Link>
    </div>
  )
}
