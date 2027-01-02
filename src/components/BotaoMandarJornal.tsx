'use client'

// "Mandar no grupo": gera a arte da rodada (resultados + manchete + seleção)
// e abre a folha de compartilhamento do celular em 1 toque (Web Share API
// com arquivo — WhatsApp aparece direto). Sem suporte: baixa o PNG e copia
// a legenda. O jornal nunca vai pro BID — quem manda é a pessoa, no grupo.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { JornalRodada, SlotSelecao } from '@/utils/jornalIA'
import {
  gerarArteJornalRodada,
  type DadosArteJornal,
  type LinhaSelecaoArte,
} from '@/utils/arteJornalRodada'
import type { JogoResenha, TimeResenha } from '@/components/ResenhaRodada'

type Props = {
  numeroRodada: number
  nomeLiga?: string | null
  jogos: JogoResenha[]
  timesMap: Record<string, TimeResenha>
  jornal: JornalRodada
  selecao: SlotSelecao[]
  /** false enquanto o elenco ainda carrega — a arte espera a seleção */
  selecaoPronta: boolean
}

const FAIXAS: { titulo: string; slots: number[] }[] = [
  { titulo: 'ATA', slots: [8, 9, 10] },
  { titulo: 'MEI', slots: [5, 6, 7] },
  { titulo: 'DEF', slots: [1, 2, 3, 4] },
  { titulo: 'GOL', slots: [0] },
]

export default function BotaoMandarJornal({
  numeroRodada,
  nomeLiga,
  jogos,
  timesMap,
  jornal,
  selecao,
  selecaoPronta,
}: Props) {
  const [gerando, setGerando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [previa, setPrevia] = useState<{ url: string; arquivo: File } | null>(null)
  const previaRef = useRef<string | null>(null)

  // Pré-carrega o escudo pra geração ser rápida o bastante pro gesto de
  // compartilhamento continuar válido no Android/iOS.
  useEffect(() => {
    const img = new Image()
    img.src = '/escudo-proliga-fc.png'
  }, [])

  useEffect(() => () => {
    if (previaRef.current) URL.revokeObjectURL(previaRef.current)
  }, [])

  const legenda = useMemo(() => {
    const origem = typeof window !== 'undefined' ? window.location.origin : ''
    return (
      `📰 Jornal da rodada ${numeroRodada} saiu!\n` +
      `${jornal.manchete}\n` +
      `Resultados e seleção da rodada na arte. Gestão no site, resenha aqui no grupo 🔥\n` +
      `${origem}/jornal`
    )
  }, [numeroRodada, jornal.manchete])

  const montarDados = (): DadosArteJornal => {
    const linhas: LinhaSelecaoArte[] = FAIXAS.map((faixa) => ({
      titulo: faixa.titulo,
      jogadores: faixa.slots
        .map((i) => selecao[i]?.jogador)
        .filter((j): j is NonNullable<typeof j> => !!j)
        .map((j) => ({ nome: j.nome, clube: j.clube, nota: j.nota })),
    })).filter((l) => l.jogadores.length)
    return {
      numeroRodada,
      nomeLiga,
      manchete: jornal.manchete,
      jogos: jogos.map((j) => ({
        mandante: timesMap[j.mandanteId]?.nome || 'Mandante',
        visitante: timesMap[j.visitanteId]?.nome || 'Visitante',
        golsMandante: j.golsMandante,
        golsVisitante: j.golsVisitante,
      })),
      selecao: linhas.length ? linhas : null,
      host: typeof window !== 'undefined' ? window.location.host : 'proliga-fc.vercel.app',
    }
  }

  const gerarArquivo = async (): Promise<File> => {
    const blob = await gerarArteJornalRodada(montarDados())
    return new File([blob], `jornal-rodada-${numeroRodada}-proliga-fc.png`, {
      type: 'image/png',
    })
  }

  const baixar = (arquivo: File) => {
    const url = URL.createObjectURL(arquivo)
    const a = document.createElement('a')
    a.href = url
    a.download = arquivo.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  const copiarLegenda = async (): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(legenda)
      return true
    } catch {
      return false
    }
  }

  const compartilharArquivo = async (arquivo: File): Promise<'compartilhado' | 'baixado' | 'cancelado'> => {
    if (navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({
          files: [arquivo],
          title: `Jornal da rodada ${numeroRodada} · ProLiga FC`,
          text: legenda,
        })
        return 'compartilhado'
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return 'cancelado'
        // Cai pro download abaixo.
      }
    }
    baixar(arquivo)
    return 'baixado'
  }

  const mandarNoGrupo = async () => {
    if (gerando || !selecaoPronta) return
    setGerando(true)
    setAviso('')
    try {
      const arquivo = await gerarArquivo()
      const resultado = await compartilharArquivo(arquivo)
      if (resultado === 'compartilhado') {
        setAviso('Arte compartilhada! A resenha agora é no grupo 🔥')
      } else if (resultado === 'baixado') {
        const copiou = await copiarLegenda()
        setAviso(
          copiou
            ? 'PNG baixado e legenda copiada — é só colar no grupo 📲'
            : 'PNG baixado — copia a legenda na prévia e manda no grupo 📲'
        )
        abrirPrevia(arquivo)
      }
    } catch {
      setAviso('Não foi possível gerar a arte agora. Tenta de novo.')
    } finally {
      setGerando(false)
    }
  }

  const abrirPrevia = (arquivo: File) => {
    if (previaRef.current) URL.revokeObjectURL(previaRef.current)
    const url = URL.createObjectURL(arquivo)
    previaRef.current = url
    setPrevia({ url, arquivo })
  }

  const verPrevia = async () => {
    if (gerando || !selecaoPronta) return
    setGerando(true)
    setAviso('')
    try {
      abrirPrevia(await gerarArquivo())
    } catch {
      setAviso('Não foi possível gerar a arte agora. Tenta de novo.')
    } finally {
      setGerando(false)
    }
  }

  const fecharPrevia = () => {
    if (previaRef.current) URL.revokeObjectURL(previaRef.current)
    previaRef.current = null
    setPrevia(null)
  }

  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={mandarNoGrupo}
          disabled={gerando || !selecaoPronta}
          className="flex-1 sm:flex-none rounded-2xl bg-gradient-to-r from-yellow-300 via-amber-300 to-emerald-300 px-5 py-3.5 text-base font-black text-black shadow-[0_14px_34px_rgba(245,197,66,0.28)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
        >
          {gerando
            ? 'Gerando a arte...'
            : !selecaoPronta
              ? 'Montando a seleção da rodada...'
              : '📲 Mandar no grupo'}
        </button>
        <button
          type="button"
          onClick={verPrevia}
          disabled={gerando || !selecaoPronta}
          className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-sm font-black text-white/85 transition hover:bg-white/10 disabled:opacity-60"
        >
          Ver arte
        </button>
      </div>
      <p className="mt-2 text-xs text-white/55">
        Arte da rodada {numeroRodada} com resultados, manchete e seleção — pronta pro WhatsApp.
      </p>
      {aviso && <p className="mt-2 text-sm font-bold text-emerald-300">{aviso}</p>}

      {previa && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Arte do jornal da rodada ${numeroRodada}`}
          onClick={fecharPrevia}
        >
          <div
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[1.6rem] border border-yellow-300/25 bg-[#07111f] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previa.url}
              alt={`Jornal da rodada ${numeroRodada} — resultados e seleção da rodada`}
              className="w-full rounded-2xl ring-1 ring-white/10"
            />
            <p className="mt-3 whitespace-pre-line rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/80">
              {legenda}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const resultado = await compartilharArquivo(previa.arquivo)
                  if (resultado === 'compartilhado') fecharPrevia()
                  else if (resultado === 'baixado') {
                    const copiou = await copiarLegenda()
                    setAviso(copiou ? 'PNG baixado e legenda copiada 📲' : 'PNG baixado 📲')
                  }
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-300 px-4 py-3 font-black text-black transition hover:brightness-110"
              >
                📲 Compartilhar
              </button>
              <button
                type="button"
                onClick={() => baixar(previa.arquivo)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-black text-white/85 transition hover:bg-white/10"
              >
                Baixar PNG
              </button>
              <button
                type="button"
                onClick={async () => {
                  const copiou = await copiarLegenda()
                  setAviso(copiou ? 'Legenda copiada 📋' : 'Não deu pra copiar — seleciona o texto acima.')
                }}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-black text-white/85 transition hover:bg-white/10"
              >
                Copiar legenda
              </button>
              <button
                type="button"
                onClick={fecharPrevia}
                className="rounded-xl border border-white/10 px-4 py-3 font-black text-white/60 transition hover:bg-white/10"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
