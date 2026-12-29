'use client'

// Escudo do clube: usa o escudo já cadastrado na plataforma quando existe;
// sem cadastro, brasão neutro com sigla nas cores reais do clube
// (nunca um escudo oficial inventado).

import { useState } from 'react'
import { identidadeDoClube } from '@/utils/identidadeClube'

export default function EscudoClube({
  clube,
  className = 'h-10 w-10',
  marcaDagua = false,
}: {
  clube?: string | null
  className?: string
  marcaDagua?: boolean
}) {
  const id = identidadeDoClube(clube)
  const [falhou, setFalhou] = useState(false)
  if (id.escudo && !falhou) {
    return (
      <img
        src={id.escudo}
        alt={marcaDagua ? '' : `Escudo do ${clube || 'clube'}`}
        aria-hidden={marcaDagua || undefined}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFalhou(true)}
        className={`${className} object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]`}
      />
    )
  }
  return (
    <svg viewBox="0 0 100 112" className={`${className} drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]`}
      role={marcaDagua ? undefined : 'img'} aria-hidden={marcaDagua || undefined}
      aria-label={marcaDagua ? undefined : `Brasão do ${clube || 'clube'}`}>
      <path d="M50 4 L90 14 V54 C90 82 72 99 50 108 C28 99 10 82 10 54 V14 Z"
        fill={id.primaria} stroke="rgba(255,255,255,0.55)" strokeWidth="3" />
      <path d="M50 12 L82 20 V54 C82 77 68 92 50 100 C32 92 18 77 18 54 V20 Z"
        fill="none" stroke={id.secundaria} strokeWidth="3" opacity="0.9" />
      <rect x="18" y="38" width="64" height="9" fill={id.secundaria} opacity="0.9" />
      <text x="50" y="72" textAnchor="middle" fontSize={id.sigla.length > 2 ? 24 : 30}
        fontWeight="900" fill="#ffffff" stroke="rgba(0,0,0,0.45)" strokeWidth="0.8"
        fontFamily="inherit">
        {id.sigla}
      </text>
    </svg>
  )
}
