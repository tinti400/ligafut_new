'use client'

// Botão "Gerar jogos dos times novos" — entrada tardia sempre em dupla.
// Fica ao lado do botão Gerar jogos/rodadas: quando entram mais dois times
// (clubes com usuário fora da tabela de jogos), o administrador clica e o
// sistema gera só os jogos dos times novos, em rodadas extras, sem apagar
// nem regenerar jogo existente. Se a quantidade for ímpar, avisa pra
// esperar o par.
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import { ERRO_DUPLA } from '@/utils/entradaTardia'

type Candidato = {
  id: string
  nome: string
  logo_url: string | null
  dono: string | null
}

export default function IncluirClubesCampeonato({
  temporada = 1,
  divisao = 1,
  onIncluiu,
  className = '',
}: {
  temporada?: number
  divisao?: number
  onIncluiu?: () => void
  className?: string
}) {
  const [candidatos, setCandidatos] = useState<Candidato[]>([])
  const [campeonatoComecou, setCampeonatoComecou] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [gerando, setGerando] = useState(false)

  const carregar = useCallback(async () => {
    const ligaId = getLigaAtivaId()
    if (!ligaId) {
      setCarregando(false)
      return
    }
    try {
      const res = await fetch(
        `/api/incluir-clubes-campeonato?ligaId=${encodeURIComponent(ligaId)}&temporada=${temporada}&divisao=${divisao}`,
      )
      const dados = await res.json()
      if (!res.ok || !dados?.ok) throw new Error(dados?.erro || 'Falha ao listar clubes')
      setCandidatos(dados.candidatos || [])
      setCampeonatoComecou(!!dados.campeonatoComecou)
    } catch (e: any) {
      console.error('IncluirClubesCampeonato:', e)
    } finally {
      setCarregando(false)
    }
  }, [temporada, divisao])

  useEffect(() => {
    carregar()
  }, [carregar])

  const gerarJogosDosNovos = async () => {
    if (!campeonatoComecou) {
      toast.error('Dê start no campeonato primeiro (Gerar jogos/rodadas). Depois este botão inclui os times novos.')
      return
    }
    if (candidatos.length === 0) {
      toast('Nenhum time novo esperando: todo clube com usuário já está na tabela de jogos.')
      return
    }
    if (candidatos.length % 2 !== 0) {
      toast.error(
        `${candidatos.map((c) => c.nome).join(', ')} esperando — ${ERRO_DUPLA} Espere entrar mais um time.`,
      )
      return
    }

    const nomes = candidatos.map((c) => c.nome).join(', ')
    if (
      !confirm(
        `Gerar só os jogos dos times novos (${nomes})?\n\nEles entram com 0 pontos, jogam contra todo mundo nas rodadas extras e nenhum jogo existente é apagado ou regenerado.`,
      )
    )
      return

    try {
      setGerando(true)
      const res = await fetch('/api/incluir-clubes-campeonato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ligaId: getLigaAtivaId(),
          temporada,
          divisao,
          clubeIds: candidatos.map((c) => c.id),
        }),
      })
      const dados = await res.json()
      if (!res.ok || !dados?.ok) throw new Error(dados?.erro || 'Falha ao gerar jogos dos times novos')

      const detalhe = dados.ligaJogos || dados.rodadas
      toast.success(
        `✅ Jogos de ${dados.clubesIncluidos.join(' e ')} gerados! ${detalhe?.jogosNovos ?? 0} jogos novos a partir da rodada ${detalhe?.primeiraRodada ?? 'extra'}.`,
      )
      await carregar()
      onIncluiu?.()
    } catch (e: any) {
      toast.error(`❌ ${e.message || e}`)
    } finally {
      setGerando(false)
    }
  }

  const esperando = candidatos.length
  const titulo = !campeonatoComecou
    ? 'Dê start no campeonato primeiro; depois este botão gera só os jogos dos times novos que entrarem'
    : esperando === 0
      ? 'Nenhum time novo esperando'
      : esperando % 2 !== 0
        ? `${esperando} time esperando — inclua sempre em dupla, espere o par`
        : `Gerar só os jogos de ${candidatos.map((c) => c.nome).join(', ')}`

  return (
    <button
      onClick={gerarJogosDosNovos}
      disabled={carregando || gerando}
      title={titulo}
      className={`flex items-center gap-2 rounded-xl border border-yellow-300/40 bg-yellow-300/10 px-4 py-2 font-black text-yellow-200 transition hover:bg-yellow-300/20 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {gerando ? 'Gerando…' : '➕ Gerar jogos dos times novos'}
      {esperando > 0 && (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-black ${
            esperando % 2 === 0 ? 'bg-emerald-400 text-black' : 'bg-rose-400 text-black'
          }`}
        >
          {esperando}
        </span>
      )}
    </button>
  )
}
