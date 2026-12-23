'use client'

import { useEffect, useState } from 'react'
import { lerSessao, deslogar } from '@/utils/sessao'

/**
 * Botão "Sair" com o @usuario logado ao lado.
 * Some sozinho quando não há sessão. `compacto` = só o botão (sem o @).
 */
export default function BotaoSair({
  compacto = false,
  className = '',
}: {
  compacto?: boolean
  className?: string
}) {
  const [usuario, setUsuario] = useState<string | null>(null)

  useEffect(() => {
    setUsuario(lerSessao()?.usuario || null)
  }, [])

  if (!usuario) return null

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {!compacto && (
        <span className="max-w-[140px] truncate text-xs font-black text-white/60" title={`Logado como @${usuario}`}>
          @{usuario}
        </span>
      )}
      <button
        type="button"
        onClick={deslogar}
        title={`Sair da conta @${usuario}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-rose-600/90 px-4 py-2 text-sm font-black text-white ring-1 ring-rose-400/40 transition hover:bg-rose-500"
      >
        🚪 Sair
      </button>
    </span>
  )
}
