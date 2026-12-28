'use client'

import { getTipoCarta } from '@/utils/cardUtils'
import { multaRescisoria } from '@/utils/multa'
import { clubeRealComLiga } from '@/utils/ligaClubeReal'
import { corMoral } from '@/utils/moral'
import { iniciaisJogador, proxyFoto } from '@/utils/fotoJogador'
import { useEffect, useState } from 'react'

type Jogador = {
  id?: string | number
  nome: string
  posicao: string
  overall?: number | string | null
  valor?: number | null
  salario?: number | null
  nacionalidade?: string | null
  idade?: number | null
  clube?: string | null
  time_origem?: string | null
  nome_time?: string | null
  moral?: number | null
  pensamento?: string | null
  contrato_ate?: string | number | null
  imagem_url?: string | null
  foto?: string | null
  link_sofifa?: string | null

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

  ritmo?: number | null
  finalizacao?: number | null
  passe?: number | null
  drible?: number | null
  defesa?: number | null
  fisico?: number | null
}

type Props = {
  jogador: Jogador
  modo?: 'mercado' | 'elenco' | 'leilao'
  selecionado?: boolean
  onComprar?: () => void
  loadingComprar?: boolean
  mercadoFechado?: boolean
  onToggleSelecionado?: () => void
  compacta?: boolean
}

const bandeiras: Record<string, string> = {
  brasil: 'br',
  argentina: 'ar',
  portugal: 'pt',
  espanha: 'es',
  franca: 'fr',
  frança: 'fr',
  alemanha: 'de',
  italia: 'it',
  inglaterra: 'gb',
  holanda: 'nl',
  uruguai: 'uy',
  chile: 'cl',
  colombia: 'co',
  colômbia: 'co',
  paraguai: 'py',
  mexico: 'mx',
  méxico: 'mx',
  belgica: 'be', croacia: 'hr', dinamarca: 'dk', escocia: 'gb-sct',
  estadosunidos: 'us', eua: 'us', gales: 'gb-wls', grecia: 'gr',
  irlanda: 'ie', japao: 'jp', marrocos: 'ma', nigeria: 'ng',
  noruega: 'no', paisdegales: 'gb-wls', polonia: 'pl', republicatcheca: 'cz',
  romenia: 'ro', russia: 'ru', senegal: 'sn', servia: 'rs',
  suecia: 'se', suica: 'ch', turquia: 'tr', ucrania: 'ua',
  venezuela: 've', peru: 'pe', equador: 'ec', bolivia: 'bo',
  coreiadosul: 'kr', camaroes: 'cm', gana: 'gh', egito: 'eg',
  argelia: 'dz', tunisia: 'tn', australia: 'au', canada: 'ca',
}

function normalizar(txt?: string | null) {
  return String(txt || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function formatarValor(v?: number | null) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(Number(v || 0))
}

function formatarValorCurto(v?: number | null) {
  const n = Number(v || 0)
  if (Math.abs(n) >= 1_000_000) return `R$ ${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (Math.abs(n) >= 1_000) return `R$ ${(n / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return formatarValor(n)
}

function getImagem(jogador: Jogador) {
  const url = String(jogador.imagem_url || jogador.foto || (jogador.link_sofifa?.includes('cdn.') ? jogador.link_sofifa : '') || '').trim()
  if (!url || url === 'null' || url === 'undefined') return '/player-placeholder.png'
  return proxyFoto(url.replace(/\s/g, '%20'))
}

export default function CardJogador({
  jogador,
  modo = 'mercado',
  selecionado = false,
  onComprar,
  loadingComprar = false,
  mercadoFechado = false,
  onToggleSelecionado,
  compacta = false,
}: Props) {
  const overall = Number(jogador.overall ?? 0)
  const tipo = getTipoCarta(overall)

  const imagem = getImagem(jogador)
  const [fotoErro, setFotoErro] = useState(false)
  useEffect(() => { setFotoErro(false) }, [imagem])
  const semFoto = fotoErro || imagem.includes('player-placeholder')
  const iniciais = iniciaisJogador(jogador.nome)

  const flag = jogador.nacionalidade
    ? bandeiras[normalizar(jogador.nacionalidade)]
    : null

  const salario = jogador.salario ?? null

  const stats = {
    pace: jogador.pace ?? jogador.pac ?? jogador.ritmo ?? 0,
    shooting: jogador.shooting ?? jogador.sho ?? jogador.finalizacao ?? 0,
    passing: jogador.passing ?? jogador.pas ?? jogador.passe ?? 0,
    dribbling: jogador.dribbling ?? jogador.dri ?? jogador.drible ?? 0,
    defending: jogador.defending ?? jogador.def ?? jogador.defesa ?? 0,
    physical: jogador.physical ?? jogador.phy ?? jogador.fisico ?? 0,
  }

  const isGoleiro = /^(gol|gk|goleiro)$/i.test(String(jogador.posicao || '').trim())
  const gradiente =
    tipo === 'bronze'
      ? 'from-[#4b2612] via-[#b9793e] to-[#f2b56b]'
      : tipo === 'prata'
        ? 'from-[#3f4650] via-[#cfd5dd] to-[#ffffff]'
        : tipo === 'ouro'
          ? 'from-[#8a6100] via-[#f7c843] to-[#fff4b0]'
          : 'from-[#020617] via-[#0f766e] to-[#67e8f9]'


  if (compacta) {
    return (
      <div
        className={[
          'group relative aspect-[3/4.7] w-full overflow-hidden rounded-2xl',
          'border border-white/20 bg-gradient-to-br',
          gradiente,
          'shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-1',
          selecionado ? 'ring-2 ring-emerald-400' : '',
          loadingComprar ? 'pointer-events-none opacity-70' : '',
        ].join(' ')}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.7),transparent_45%)] opacity-60" />
        {/* Foto grande: ocupa a maior parte da carta, rosto inteiro visivel */}
        <div className="absolute inset-x-0 top-0 z-10 h-[64%]">
          {semFoto ? (
            <div className="flex h-full w-full flex-col items-center justify-center bg-black/35 text-white">
              <span className="text-4xl font-black tracking-wide drop-shadow">{iniciais}</span>
              <span className="mt-1 text-[9px] font-black uppercase tracking-[0.25em] text-white/70">{jogador.posicao}</span>
            </div>
          ) : (
          <img
            src={imagem}
            alt={jogador.nome}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-[center_18%] drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
            loading="lazy"
            onError={() => setFotoErro(true)}
          />
          )}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/70 to-transparent" />
        </div>

        <div className="absolute left-1.5 top-1.5 z-30 rounded-lg bg-black/55 px-1.5 py-1 text-center leading-none text-white backdrop-blur-sm">
          <div className="text-[17px] font-black drop-shadow">{overall || '--'}</div>
          <div className="mt-0.5 text-[8px] font-black uppercase tracking-wider">{jogador.posicao}</div>
        </div>
        {flag && (
          <img src={`https://flagcdn.com/w40/${flag}.png`} alt={jogador.nacionalidade ?? ''}
            className="absolute bottom-[38%] left-1.5 z-30 h-3.5 w-5 rounded-[3px] shadow" loading="lazy" />
        )}
        {onToggleSelecionado && (
          <button type="button" onClick={onToggleSelecionado} aria-label="Selecionar jogador"
            className="absolute right-1.5 top-1.5 z-40 flex h-7 w-7 items-center justify-center rounded-lg border border-white/25 bg-black/50 text-sm font-black text-white backdrop-blur-md">
            {selecionado ? '✓' : '+'}
          </button>
        )}

        {/* Faixa inferior enxuta, sem cobrir o rosto */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-black/72 px-1.5 pb-1.5 pt-1.5 text-center backdrop-blur-md">
          <div className="truncate text-[10px] font-black uppercase leading-tight text-white">{jogador.nome}</div>
          <div className="truncate text-[8.5px] font-semibold leading-tight text-white/70">
            {jogador.time_origem ? `🏟️ ${clubeRealComLiga(jogador.time_origem)}` : jogador.clube || jogador.nome_time || tipo}
          </div>
          {typeof jogador.valor === 'number' && (
            <div className="text-[11px] font-black leading-tight text-emerald-300">{formatarValorCurto(jogador.valor)}</div>
          )}
          {jogador.pensamento && (
            <div className="mt-0.5 truncate rounded-md bg-white/10 px-1 py-0.5 text-[8.5px] font-bold leading-tight text-amber-200" title={jogador.pensamento}>
              💭 {jogador.pensamento}
            </div>
          )}
          {modo === 'mercado' && onComprar && (
            <button type="button" onClick={onComprar} disabled={loadingComprar || mercadoFechado}
              className={[
                'mt-1 h-8 w-full rounded-lg text-[11px] font-black transition-all',
                loadingComprar || mercadoFechado
                  ? 'cursor-not-allowed bg-gray-700 text-gray-300'
                  : 'bg-emerald-500 text-black hover:bg-emerald-400 active:scale-[0.98]',
              ].join(' ')}>
              {loadingComprar ? 'Comprando...' : mercadoFechado ? 'Fechado' : 'Comprar'}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={[
        // Largura explícita: com w-full a carta colapsava a zero dentro de
        // contêiner shrink-wrap (flex items-center/justify-center), pois todo
        // o conteúdo dela é absoluto — era o bug das cartas invisíveis.
        'group relative aspect-[230/410] w-[230px] max-w-full overflow-hidden rounded-[28px]',
        'border border-white/20 bg-gradient-to-br',
        gradiente,
        'shadow-[0_24px_70px_rgba(0,0,0,0.55)]',
        'transition-all duration-300 hover:-translate-y-2 hover:scale-[1.035]',
        selecionado ? 'ring-4 ring-emerald-400' : '',
        loadingComprar ? 'pointer-events-none opacity-70' : '',
      ].join(' ')}
    >
      <div className="absolute inset-[6px] rounded-[24px] border border-white/20" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.65),transparent_38%)] opacity-60" />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <img
          src="/escudo-proliga-fc.png"
          alt=""
          className="w-[95%] rotate-[-8deg] select-none opacity-[0.10]"
          draggable={false}
        />
      </div>

      <div className="absolute left-4 top-4 z-30 leading-none text-white">
        <div className="text-[26px] font-black sm:text-[38px] drop-shadow-[0_2px_2px_rgba(0,0,0,0.55)]">
          {overall || '--'}
        </div>
        <div className="mt-1 text-[12px] font-black uppercase tracking-wider drop-shadow">
          {jogador.posicao}
        </div>

        <div className="mt-2 inline-block rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-white">
          {tipo}
        </div>
        {flag && (
          <img
            src={`https://flagcdn.com/w40/${flag}.png`}
            alt={jogador.nacionalidade ?? ''}
            className="mt-2 h-5 w-7 rounded-sm shadow"
            loading="lazy"
          />
        )}
      </div>

      {onToggleSelecionado && (
        <button
          type="button"
          onClick={onToggleSelecionado}
          className="absolute right-4 top-4 z-40 flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-black/45 text-lg font-black text-white shadow-lg backdrop-blur-md"
        >
          {selecionado ? '✓' : '+'}
        </button>
      )}

      <div className="absolute inset-x-0 top-[13%] z-20 flex h-[52%] justify-center">
        {semFoto ? (
          <div className="flex h-full w-[72%] flex-col items-center justify-center rounded-3xl bg-black/35 text-white">
            <span className="text-7xl font-black tracking-wide drop-shadow">{iniciais}</span>
            <span className="mt-2 text-xs font-black uppercase tracking-[0.3em] text-white/70">{jogador.posicao}</span>
          </div>
        ) : (
        <img
          src={imagem}
          alt={jogador.nome}
          referrerPolicy="no-referrer"
          className="h-full max-w-[92%] object-contain object-bottom drop-shadow-[0_28px_35px_rgba(0,0,0,0.85)]"
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget

            if (img.src.includes('26_120.png')) {
              img.src = img.src.replace('26_120.png', '25_120.png')
              return
            }

            if (img.src.includes('25_120.png')) {
              img.src = img.src.replace('25_120.png', '24_120.png')
              return
            }

            setFotoErro(true)
          }}
        />
        )}
      </div>

      <div className="absolute bottom-3 left-0 z-40 w-full px-3">
        <div className="rounded-[22px] border border-white/25 bg-black/60 px-2 py-2.5 sm:px-3 sm:py-3 text-center shadow-2xl backdrop-blur-md">
          <div className="truncate text-[12px] font-black sm:text-[15px] uppercase tracking-wide text-white">
            {jogador.nome}
          </div>

          {typeof jogador.valor === 'number' && (
            <div className="mt-1 text-sm font-black text-emerald-300">
              {formatarValorCurto(jogador.valor)}
            </div>
          )}

          {(jogador.idade || jogador.time_origem || jogador.clube || jogador.nome_time || jogador.contrato_ate) && (
            <div className="mt-1 truncate text-[11px] font-semibold text-white/70">
              {[jogador.idade ? `${jogador.idade} anos` : null,
                clubeRealComLiga(jogador.time_origem) || jogador.clube || jogador.nome_time || null,
                jogador.contrato_ate ? `contrato até ${jogador.contrato_ate}` : null]
                .filter(Boolean).join(' • ')}
            </div>
          )}
          <div className="mt-1 text-[11px] font-semibold text-white/75">
            {salario !== null ? `Salário: ${formatarValorCurto(salario)}/mês` : 'Salário a negociar'}
          </div>
          {typeof jogador.valor === 'number' && jogador.valor > 0 && (
            <div className="mt-0.5 text-[11px] font-bold text-amber-200/90">
              📄 Multa: {formatarValorCurto(multaRescisoria(jogador.valor, overall))}
            </div>
          )}
          {jogador.pensamento && (
            <div className="mt-2 rounded-xl border border-amber-300/30 bg-amber-400/10 px-2 py-1.5 text-[11px] font-bold leading-snug text-amber-100">
              💭 {jogador.pensamento}
            </div>
          )}
          {typeof jogador.moral === 'number' && (
            <div className="mt-2 text-left">
              <div className="flex justify-between text-[9px] font-black uppercase tracking-wider text-white/70">
                <span>Moral</span><span>{Math.round(jogador.moral)}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className={`h-full rounded-full bg-gradient-to-r ${corMoral(jogador.moral)}`} style={{ width: `${Math.min(100, Math.max(0, jogador.moral))}%` }} />
              </div>
            </div>
          )}

          <div className="mt-3 grid grid-cols-3 gap-x-1 gap-y-1.5 rounded-2xl border border-white/10 bg-black/35 px-1 py-2 text-[9px] font-black text-white sm:px-2 sm:text-[10px]">
            {(isGoleiro
              ? [['REF', stats.pace], ['POS', stats.defending], ['SAI', stats.physical], ['CHU', stats.shooting], ['PAS', stats.passing], ['FIS', stats.dribbling]]
              : [['PAC', stats.pace], ['SHO', stats.shooting], ['PAS', stats.passing], ['DRI', stats.dribbling], ['DEF', stats.defending], ['PHY', stats.physical]]
            ).map(([label, v]) => (
              <span key={label as string} className="whitespace-nowrap"><span className="text-yellow-300">{v ? v : '--'}</span> {label}</span>
            ))}
          </div>

          {modo === 'mercado' && onComprar && (
            <button
              type="button"
              onClick={onComprar}
              disabled={loadingComprar || mercadoFechado}
              className={[
                'mt-3 w-full rounded-2xl py-2 text-sm font-black transition-all',
                loadingComprar || mercadoFechado
                  ? 'cursor-not-allowed bg-gray-700 text-gray-300'
                  : 'bg-emerald-500 text-black hover:scale-[1.03] hover:bg-emerald-400',
              ].join(' ')}
            >
              {loadingComprar
                ? 'Comprando...'
                : mercadoFechado
                  ? 'Mercado fechado'
                  : 'Comprar'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}