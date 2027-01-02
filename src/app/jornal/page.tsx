'use client'

// Jornal da Master Liga: matéria de cada jogo da rodada completa, com
// entrevista de torcedor, + seleção da rodada no campinho 4-3-3.
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import ResenhaRodada, { type JogoResenha, type TimeResenha } from '@/components/ResenhaRodada'
import BotaoMandarJornal from '@/components/BotaoMandarJornal'
import { getLigaAtivaId } from '@/utils/ligaAtiva'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type RodadaJornal = { numero: number; jogos: JogoResenha[]; completa: boolean }

export default function Jornal() {
  const [timesMap, setTimesMap] = useState<Record<string, TimeResenha>>({})
  const [rodadas, setRodadas] = useState<RodadaJornal[]>([])
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [nomeLiga, setNomeLiga] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      // Nome da liga ativa pra arte compartilhável (escopo é o da sessão/RLS)
      const ligaId = getLigaAtivaId()
      if (ligaId) {
        supabase
          .from('plataforma_ligas')
          .select('nome')
          .eq('id', ligaId)
          .maybeSingle()
          .then(({ data }) => { if (data?.nome) setNomeLiga(data.nome) })
      }
      const { data: times } = await supabase.from('times').select('id, nome, logo_url, moral_torcida')
      const map: Record<string, TimeResenha> = {}
      ;(times || []).forEach((t: any) => { map[t.id] = t })
      setTimesMap(map)

      let lista: RodadaJornal[] = []
      const { data: rodadasData } = await supabase
        .from('rodadas').select('*').eq('temporada', 1).eq('divisao', 1).order('numero')
      if (rodadasData && rodadasData.length) {
        lista = rodadasData.map((r: any) => {
          const jogos: JogoResenha[] = (Array.isArray(r.jogos) ? r.jogos : [])
            .filter((j: any) => j.gols_mandante != null && j.gols_visitante != null)
            .map((j: any) => ({
              mandanteId: j.mandante,
              visitanteId: j.visitante,
              golsMandante: j.gols_mandante,
              golsVisitante: j.gols_visitante,
              eventos: j.eventos_simulacao,
            }))
          return { numero: r.numero, jogos, completa: jogos.length > 0 && jogos.length === (r.jogos || []).length }
        })
      } else {
        const { data: jogosLiga } = await supabase
          .from('liga_jogos').select('*').order('rodada').order('ordem')
        const porRodada = new Map<number, { total: number; jogos: JogoResenha[] }>()
        for (const j of jogosLiga || []) {
          const numero = Number(j.rodada || 1)
          const atual = porRodada.get(numero) || { total: 0, jogos: [] }
          atual.total++
          if (j.gols_time1 != null && j.gols_time2 != null) {
            atual.jogos.push({
              mandanteId: j.id_time1,
              visitanteId: j.id_time2,
              golsMandante: j.gols_time1,
              golsVisitante: j.gols_time2,
              eventos: j.eventos_simulacao,
            })
          }
          porRodada.set(numero, atual)
        }
        lista = [...porRodada.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([numero, v]) => ({ numero, jogos: v.jogos, completa: v.jogos.length > 0 && v.jogos.length === v.total }))
      }
      setRodadas(lista)
      const completas = lista.filter((r) => r.completa)
      setSelecionada(completas.length ? completas[completas.length - 1].numero : null)
      setCarregando(false)
    })()
  }, [])

  const completas = useMemo(() => rodadas.filter((r) => r.completa), [rodadas])
  const atual = completas.find((r) => r.numero === selecionada) || completas[completas.length - 1]

  return (
    <div className="relative min-h-screen pb-12 text-white">
      <header className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-6">
        <div className="pl-hero pl-rise rounded-[2rem] px-5 py-7 sm:px-8">
          <p className="text-[11px] sm:text-xs font-black uppercase tracking-[0.3em] text-yellow-300">ProLiga FC · Resenha oficial</p>
          <h1 className="mt-1 text-3xl sm:text-5xl font-black tracking-tight">
            <span className="bg-gradient-to-r from-yellow-200 via-amber-300 to-emerald-300 bg-clip-text text-transparent">📰 Jornal da rodada</span>
          </h1>
          <p className="mt-2 text-sm text-white/65">
            Comentário de cada jogo, entrevista com a torcida e a seleção da rodada — sai sozinho quando o último placar da rodada é lançado.
          </p>
        </div>
      </header>

      <main className="relative max-w-5xl mx-auto px-4 sm:px-6 mt-6">
        {carregando ? (
          <p className="text-center text-white/70">🔄 Rodando a rotativa...</p>
        ) : !atual ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
            <div className="text-4xl mb-2">🗞️</div>
            <p className="font-bold">Nenhuma rodada completa ainda</p>
            <p className="text-sm text-white/60 mt-1">
              Quando todos os resultados de uma rodada forem lançados, o jornal sai aqui com matéria de cada jogo e a seleção da rodada.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
              {completas.map((r) => (
                <button
                  key={r.numero}
                  onClick={() => setSelecionada(r.numero)}
                  className={`rounded-xl px-3.5 py-2 text-sm font-black border transition ${
                    atual.numero === r.numero
                      ? 'bg-yellow-300 text-black border-yellow-200'
                      : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10'
                  }`}
                >
                  Rodada {r.numero}
                </button>
              ))}
            </div>
            <ResenhaRodada numeroRodada={atual.numero} jogos={atual.jogos} timesMap={timesMap}>
              {({ jornal, selecao, selecaoPronta }) => (
                <BotaoMandarJornal
                  numeroRodada={atual.numero}
                  nomeLiga={nomeLiga}
                  jogos={atual.jogos}
                  timesMap={timesMap}
                  jornal={jornal}
                  selecao={selecao}
                  selecaoPronta={selecaoPronta}
                />
              )}
            </ResenhaRodada>
          </>
        )}
      </main>
    </div>
  )
}
