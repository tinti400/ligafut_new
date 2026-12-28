'use client'

import { useId } from 'react'
import { identidadeDoClube } from '@/utils/identidadeClube'

// Camisa do clube desenhada nas cores/padrão oficiais (uniforme 1 e 2).
// Sem patrocinador inventado: só o desenho clássico de cada clube.
type Padrao =
  | { tipo: 'solida'; cor: string; detalhe: string }
  | { tipo: 'listras-v'; cores: string[] }
  | { tipo: 'listras-h'; cores: string[] }
  | { tipo: 'faixa-h'; cor: string; faixa: string }
  | { tipo: 'faixa-diag'; cor: string; faixa: string }
  | { tipo: 'tricolor-v'; cores: [string, string, string] }

const CAMISAS: Record<string, [Padrao, Padrao]> = {
  'atlético-mg': [
    { tipo: 'listras-v', cores: ['#000000', '#ffffff'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#000000' },
  ],
  bahia: [
    { tipo: 'tricolor-v', cores: ['#0057a8', '#ffffff', '#e30613'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#0057a8' },
  ],
  'boca jrs': [
    { tipo: 'faixa-h', cor: '#003da5', faixa: '#ffcc00' },
    { tipo: 'faixa-h', cor: '#ffffff', faixa: '#ffcc00' },
  ],
  botafogo: [
    { tipo: 'listras-v', cores: ['#000000', '#ffffff'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#000000' },
  ],
  bragantino: [
    { tipo: 'solida', cor: '#ffffff', detalhe: '#e30613' },
    { tipo: 'solida', cor: '#e30613', detalhe: '#000000' },
  ],
  corinthians: [
    { tipo: 'solida', cor: '#ffffff', detalhe: '#000000' },
    { tipo: 'solida', cor: '#000000', detalhe: '#ffffff' },
  ],
  cruzeiro: [
    { tipo: 'solida', cor: '#0057a8', detalhe: '#ffffff' },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#0057a8' },
  ],
  flamengo: [
    { tipo: 'listras-h', cores: ['#e30613', '#000000'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#e30613' },
  ],
  fortaleza: [
    { tipo: 'listras-v', cores: ['#035aa4', '#ffffff', '#ee2e24'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#035aa4' },
  ],
  fluminense: [
    { tipo: 'tricolor-v', cores: ['#7a1226', '#ffffff', '#006437'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#7a1226' },
  ],
  grêmio: [
    { tipo: 'listras-v', cores: ['#0093dd', '#000000', '#ffffff'] },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#0093dd' },
  ],
  internacional: [
    { tipo: 'solida', cor: '#e30613', detalhe: '#ffffff' },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#e30613' },
  ],
  mirassol: [
    { tipo: 'solida', cor: '#ffcc00', detalhe: '#009444' },
    { tipo: 'solida', cor: '#009444', detalhe: '#ffcc00' },
  ],
  palmeiras: [
    { tipo: 'solida', cor: '#006437', detalhe: '#ffffff' },
    { tipo: 'solida', cor: '#ffffff', detalhe: '#006437' },
  ],
  'river plate': [
    { tipo: 'faixa-diag', cor: '#ffffff', faixa: '#e30613' },
    { tipo: 'solida', cor: '#e30613', detalhe: '#ffffff' },
  ],
  santos: [
    { tipo: 'solida', cor: '#ffffff', detalhe: '#000000' },
    { tipo: 'listras-v', cores: ['#000000', '#ffffff'] },
  ],
  'são paulo': [
    { tipo: 'faixa-h', cor: '#ffffff', faixa: '#e30613' },
    { tipo: 'listras-v', cores: ['#e30613', '#000000', '#ffffff'] },
  ],
  vasco: [
    { tipo: 'faixa-diag', cor: '#000000', faixa: '#ffffff' },
    { tipo: 'faixa-diag', cor: '#ffffff', faixa: '#000000' },
  ],
}

const CAMINHO =
  'M35 8 L20 14 L8 32 L20 40 L24 34 L24 92 L76 92 L76 34 L80 40 L92 32 L80 14 L65 8 C60 15 40 15 35 8 Z'

function fundo(p: Padrao, clipId: string) {
  if (p.tipo === 'solida') {
    return (
      <>
        <rect x="0" y="0" width="100" height="100" fill={p.cor} />
        <rect x="0" y="86" width="100" height="6" fill={p.detalhe} opacity="0.85" />
      </>
    )
  }
  if (p.tipo === 'listras-v') {
    const larg = 100 / (p.cores.length * 3)
    return (
      <>
        {Array.from({ length: p.cores.length * 3 }).map((_, i) => (
          <rect key={i} x={i * larg} y="0" width={larg + 0.5} height="100" fill={p.cores[i % p.cores.length]} />
        ))}
      </>
    )
  }
  if (p.tipo === 'listras-h') {
    const alt = 100 / 7
    return (
      <>
        {Array.from({ length: 7 }).map((_, i) => (
          <rect key={i} x="0" y={i * alt} width="100" height={alt + 0.5} fill={p.cores[i % p.cores.length]} />
        ))}
      </>
    )
  }
  if (p.tipo === 'tricolor-v') {
    return (
      <>
        <rect x="0" y="0" width="34" height="100" fill={p.cores[0]} />
        <rect x="33" y="0" width="34" height="100" fill={p.cores[1]} />
        <rect x="66" y="0" width="34" height="100" fill={p.cores[2]} />
      </>
    )
  }
  if (p.tipo === 'faixa-h') {
    return (
      <>
        <rect x="0" y="0" width="100" height="100" fill={p.cor} />
        <rect x="0" y="34" width="100" height="18" fill={p.faixa} />
      </>
    )
  }
  return (
    <>
      <rect x="0" y="0" width="100" height="100" fill={p.cor} />
      <polygon points="18,0 42,0 88,100 64,100" fill={p.faixa} clipPath={`url(#${clipId})`} />
    </>
  )
}

export default function CamisaClube({
  clube,
  uniforme = 1,
  className = 'h-14 w-14',
}: {
  clube?: string | null
  uniforme?: 1 | 2
  className?: string
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const par = CAMISAS[(clube || '').trim().toLowerCase()]
  const identidade = identidadeDoClube(clube)
  const padrao: Padrao = par
    ? par[uniforme - 1]
    : uniforme === 1
      ? { tipo: 'solida', cor: identidade.primaria, detalhe: identidade.secundaria }
      : { tipo: 'solida', cor: identidade.secundaria, detalhe: identidade.primaria }
  const clipId = `camisa-${uid}`
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`Uniforme ${uniforme} do ${clube || 'clube'}`}>
      <defs>
        <clipPath id={clipId}>
          <path d={CAMINHO} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{fundo(padrao, clipId)}</g>
      <path d={CAMINHO} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M35 8 C40 15 60 15 65 8" fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="2.5" />
    </svg>
  )
}

export function UniformesClube({ clube, className = 'h-14 w-14' }: { clube?: string | null; className?: string }) {
  return (
    <div className="flex items-end gap-1" title={`Uniformes 1 e 2 do ${clube || 'clube'}`}>
      <div className="text-center">
        <CamisaClube clube={clube} uniforme={1} className={className} />
        <div className="-mt-1 text-[9px] font-black text-white/55">UNIF. 1</div>
      </div>
      <div className="text-center">
        <CamisaClube clube={clube} uniforme={2} className={className} />
        <div className="-mt-1 text-[9px] font-black text-white/55">UNIF. 2</div>
      </div>
    </div>
  )
}

// Cores oficiais do clube (primária/secundária) derivadas do uniforme 1,
// pra tematizar o painel do clube. Sem mapa -> tema padrão da liga.
export function coresDoClube(clube?: string | null): { primaria: string; secundaria: string; temTema: boolean } {
  const par = CAMISAS[(clube || '').trim().toLowerCase()]
  if (!par) {
    const id = identidadeDoClube(clube)
    const primaria = id.primaria.toLowerCase() === '#ffffff' ? id.secundaria : id.primaria
    const secundaria = id.secundaria === primaria ? id.primaria : id.secundaria
    return { primaria, secundaria, temTema: id.temTema }
  }
  const p = par[0]
  const cores =
    p.tipo === 'solida' ? [p.cor, p.detalhe]
    : p.tipo === 'faixa-h' || p.tipo === 'faixa-diag' ? [p.cor, p.faixa]
    : [...p.cores]
  // Primária = primeira cor não-branca (branco some no fundo escuro);
  // secundária = próxima cor diferente da primária.
  const primaria = cores.find((c) => c.toLowerCase() !== '#ffffff') || cores[0]
  const secundaria = cores.find((c) => c !== primaria) || '#facc15'
  return { primaria, secundaria, temTema: true }
}
