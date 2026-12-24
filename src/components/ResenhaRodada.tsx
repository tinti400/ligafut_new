'use client'

// Jornal da rodada + seleção da rodada (Bruno, 2026-12-24).
// Aparece quando todos os jogos da rodada têm placar. Textos gerados por
// templates com os dados reais (placar, súmula, moral da torcida) — sem
// custo de API externa. A manchete também é publicada no BID, uma vez.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { gerarJornalRodada, selecaoDaRodada, type CandidatoSelecao, type JogoJornal } from '@/utils/jornalIA'
import { proxyFoto } from '@/utils/fotoJogador'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export type JogoResenha = {
  mandanteId: string
  visitanteId: string
  golsMandante: number
  golsVisitante: number
  eventos?: any[] | null
}
export type TimeResenha = { nome: string; logo_url?: string | null; moral_torcida?: number | null }

export default function ResenhaRodada({
  numeroRodada,
  jogos,
  timesMap,
  mostrarJornal = true,
  mostrarSelecao = true,
}: {
  numeroRodada: number
  jogos: JogoResenha[]
  timesMap: Record<string, TimeResenha>
  mostrarJornal?: boolean
  mostrarSelecao?: boolean
}) {
  const [elenco, setElenco] = useState<any[]>([])
  const bidTentado = useRef(false)

  const idsClubes = useMemo(
    () => [...new Set(jogos.flatMap((j) => [j.mandanteId, j.visitanteId]))],
    [jogos]
  )

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const { data } = await supabase
        .from('elenco')
        .select('id,nome,posicao,overall,imagem_url,id_time')
        .in('id_time', idsClubes)
      if (vivo && data) setElenco(data)
    })()
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsClubes.join(',')])

  const nomeJogador = useMemo(() => {
    const mapa = new Map<string, string>()
    elenco.forEach((j) => mapa.set(String(j.id), j.nome))
    return mapa
  }, [elenco])

  const jornal = useMemo(() => {
    const jogosJornal: JogoJornal[] = jogos.map((j) => {
      const artM: string[] = []
      const artV: string[] = []
      for (const ev of Array.isArray(j.eventos) ? j.eventos : []) {
        if (ev?.tipo !== 'gol') continue
        const nome = ev.jogador || nomeJogador.get(String(ev.jogador_id || ev.id_jogador || ''))
        if (!nome) continue
        const timeEv = ev.id_time || ev.time_id || ev.time
        if (String(timeEv) === String(j.visitanteId)) artV.push(nome)
        else artM.push(nome)
      }
      return {
        mandante: timesMap[j.mandanteId]?.nome || 'Mandante',
        visitante: timesMap[j.visitanteId]?.nome || 'Visitante',
        golsMandante: j.golsMandante,
        golsVisitante: j.golsVisitante,
        artilheirosMandante: artM,
        artilheirosVisitante: artV,
        moralTorcidaMandante: timesMap[j.mandanteId]?.moral_torcida,
        moralTorcidaVisitante: timesMap[j.visitanteId]?.moral_torcida,
      }
    })
    return gerarJornalRodada(numeroRodada, jogosJornal)
  }, [jogos, timesMap, nomeJogador, numeroRodada])

  const selecao = useMemo(() => {
    if (!elenco.length) return []
    const stats = new Map<string, { gols: number; assistencias: number }>()
    const somar = (id: any, campo: 'gols' | 'assistencias') => {
      if (!id) return
      const s = stats.get(String(id)) || { gols: 0, assistencias: 0 }
      s[campo]++
      stats.set(String(id), s)
    }
    const contextoClube = new Map<string, { golsSofridos: number; resultado: 'vitoria' | 'empate' | 'derrota' }>()
    for (const j of jogos) {
      contextoClube.set(j.mandanteId, {
        golsSofridos: j.golsVisitante,
        resultado: j.golsMandante > j.golsVisitante ? 'vitoria' : j.golsMandante === j.golsVisitante ? 'empate' : 'derrota',
      })
      contextoClube.set(j.visitanteId, {
        golsSofridos: j.golsMandante,
        resultado: j.golsVisitante > j.golsMandante ? 'vitoria' : j.golsMandante === j.golsVisitante ? 'empate' : 'derrota',
      })
      for (const ev of Array.isArray(j.eventos) ? j.eventos : []) {
        if (ev?.tipo !== 'gol') continue
        somar(ev.jogador_id || ev.id_jogador || ev.jogadorId, 'gols')
        const ass = ev.assistencia_id || ev.id_assistencia || ev.assistenciaId || ev.id_assistente || ev.assistente_id
        if (ass && String(ass) !== String(ev.jogador_id || ev.id_jogador)) somar(ass, 'assistencias')
      }
    }
    const candidatos: CandidatoSelecao[] = elenco
      .filter((j) => contextoClube.has(j.id_time))
      .map((j) => {
        const s = stats.get(String(j.id)) || { gols: 0, assistencias: 0 }
        const ctx = contextoClube.get(j.id_time)!
        return {
          id: String(j.id),
          nome: j.nome,
          posicao: j.posicao || '',
          clube: timesMap[j.id_time]?.nome || '',
          foto: j.imagem_url,
          gols: s.gols,
          assistencias: s.assistencias,
          golsSofridosTime: ctx.golsSofridos,
          resultado: ctx.resultado,
          overall: j.overall,
        }
      })
    return selecaoDaRodada(candidatos)
  }, [elenco, jogos, timesMap])

  // Publica a manchete no BID uma única vez por rodada/liga
  useEffect(() => {
    if (!mostrarJornal || bidTentado.current || !jogos.length) return
    bidTentado.current = true
    ;(async () => {
      try {
        const marcador = `Jornal da rodada ${numeroRodada}:`
        const { data: existente } = await supabase
          .from('bid')
          .select('id')
          .eq('tipo_evento', 'jornal_rodada')
          .ilike('descricao', `%${marcador}%`)
          .limit(1)
        if (existente && existente.length) return
        await supabase.from('bid').insert({
          tipo_evento: 'jornal_rodada',
          descricao: `🗞️ ${marcador} ${jornal.manchete.replace(/^🗞️\s*/, '')}`,
          valor: 0,
          data_evento: new Date().toISOString(),
        })
      } catch {}
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeroRodada])

  const linhas: { titulo: string; slots: number[] }[] = [
    { titulo: 'Ataque', slots: [8, 9, 10] },
    { titulo: 'Meio-campo', slots: [5, 6, 7] },
    { titulo: 'Defesa', slots: [1, 2, 3, 4] },
    { titulo: 'Gol', slots: [0] },
  ]

  return (
    <div className="space-y-4">
      {mostrarJornal && (
        <section className="rounded-[1.6rem] border border-yellow-300/25 bg-gradient-to-b from-yellow-300/[0.07] to-white/[0.03] p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-yellow-300">📰 Jornal da Master Liga</p>
          <h3 className="mt-2 text-xl sm:text-2xl font-black leading-tight">{jornal.manchete}</h3>
          <div className="mt-4 space-y-4">
            {jornal.materias.map((m, i) => (
              <article key={i} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <h4 className="font-black text-emerald-300">{m.titulo}</h4>
                <p className="mt-1.5 text-sm leading-relaxed text-white/80">{m.texto}</p>
                {m.entrevista && (
                  <blockquote className="mt-3 rounded-xl border-l-4 border-yellow-300/60 bg-yellow-300/[0.06] px-3 py-2">
                    <p className="text-sm italic text-white/85">“{m.entrevista.fala}”</p>
                    <footer className="mt-1 text-[11px] font-bold uppercase tracking-wide text-yellow-200/80">
                      🎤 {m.entrevista.torcedor} · torcida do {m.entrevista.time}
                    </footer>
                  </blockquote>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {mostrarSelecao && selecao.length > 0 && (
        <section className="rounded-[1.6rem] border border-emerald-400/25 bg-gradient-to-b from-emerald-500/[0.10] to-white/[0.03] p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-emerald-300">⭐ Seleção da rodada {numeroRodada}</p>
          <h3 className="mt-1 text-lg sm:text-xl font-black">Time da rodada no 4-3-3</h3>
          <div className="relative mt-4 overflow-hidden rounded-3xl border border-emerald-300/20 bg-[linear-gradient(180deg,#14532d,#166534_50%,#14532d)] px-2 py-5 sm:px-6">
            <div className="pointer-events-none absolute inset-x-6 top-1/2 border-t-2 border-white/25" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/25" />
            <div className="relative space-y-5">
              {linhas.map((linha) => (
                <div key={linha.titulo} className="flex items-start justify-around gap-1 sm:gap-3">
                  {linha.slots.map((idx) => {
                    const slot = selecao[idx]
                    const j = slot?.jogador
                    return (
                      <div key={idx} className="flex w-[22%] max-w-[130px] flex-col items-center text-center">
                        {j ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={proxyFoto(j.foto)}
                              alt={j.nome}
                              onError={(e) => { (e.target as HTMLImageElement).src = '/player-placeholder.png' }}
                              className="h-14 w-14 sm:h-[4.5rem] sm:w-[4.5rem] rounded-full object-cover ring-2 ring-yellow-300/80 shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
                            />
                            <span className="mt-1.5 max-w-full truncate rounded-full bg-black/60 px-2 py-0.5 text-[11px] sm:text-xs font-black">
                              {j.nome}
                            </span>
                            <span className="mt-0.5 text-[10px] sm:text-[11px] font-bold text-white/85">
                              {slot.slot} · {j.clube}
                            </span>
                            <span className="mt-0.5 rounded-full bg-yellow-300 px-2 py-0.5 text-[11px] font-black text-black">
                              ⭐ {j.nota.toFixed(1).replace('.', ',')}
                            </span>
                          </>
                        ) : (
                          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/40 text-xs font-black text-white/60 ring-2 ring-white/20">
                            {slot?.slot}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-xs text-white/55">
            Nota pela súmula da rodada: gol, assistência, clean sheet e resultado do time.
          </p>
        </section>
      )}
    </div>
  )
}
