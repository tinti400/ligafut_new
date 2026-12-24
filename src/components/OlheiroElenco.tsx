'use client'

// Aba Olheiro no elenco (Bruno, 2026-12-24): busca pela MÉDIA DE DESEMPENHO
// no campeonato — nota média por jogo a partir das súmulas (gols,
// assistências, clean sheet pra goleiro/defesa, resultado do time) —
// ranqueando quem desempenha acima da média da posição. Insatisfeito/moral
// baixa e preço abaixo da tabela entram só como bônus de oportunidade.
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'
import { notaMediaCampeonato, grupoPosicao, mensagemOlheiro } from '@/utils/jornalIA'
import { precoPorOverall } from '@/utils/precoOverall'
import { proxyFoto } from '@/utils/fotoJogador'
import { formatarValor } from '@/utils/formatarValor'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function buscarTudo(tabela: string, colunas: string): Promise<any[]> {
  const linhas: any[] = []
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase.from(tabela).select(colunas).range(de, de + 999)
    if (error || !data) break
    linhas.push(...data)
    if (data.length < 1000) break
  }
  return linhas
}

type Alvo = {
  id: string
  nome: string
  posicao: string
  clube: string
  foto?: string | null
  overall: number
  valor: number
  notaMedia: number
  mediaPosicao: number
  gols: number
  assistencias: number
  jogosTime: number
  moral?: number | null
  pensamentoTipo?: string | null
  razaoPreco: number
  mensagem: string
  placar: number
}

export default function OlheiroElenco({ meuTimeId }: { meuTimeId: string }) {
  const [alvos, setAlvos] = useState<Alvo[]>([])
  const [pechinchas, setPechinchas] = useState<any[]>([])
  const [carregando, setCarregando] = useState(true)
  const [semJogos, setSemJogos] = useState(false)

  useEffect(() => {
    ;(async () => {
      const [elenco, times, ligaJogos, rodadas, mercado] = await Promise.all([
        buscarTudo('elenco', 'id,id_time,nome,posicao,overall,valor,moral,pensamento_tipo,imagem_url'),
        buscarTudo('times', 'id,nome'),
        buscarTudo('liga_jogos', 'rodada,ordem,id_time1,id_time2,gols_time1,gols_time2,eventos_simulacao'),
        buscarTudo('rodadas', 'numero,jogos'),
        buscarTudo('mercado_transferencias', 'id,nome,posicao,overall,valor,imagem_url,time_origem,status'),
      ])
      const nomeTime = new Map(times.map((t) => [t.id, t.nome]))

      // Jogos com placar: liga_jogos manda; rodadas é fallback
      type Jogo = { t1: string; t2: string; g1: number; g2: number; eventos: any[] }
      let jogos: Jogo[] = ligaJogos
        .filter((j) => j.gols_time1 != null && j.gols_time2 != null && j.id_time1 && j.id_time2)
        .map((j) => ({ t1: j.id_time1, t2: j.id_time2, g1: j.gols_time1, g2: j.gols_time2, eventos: j.eventos_simulacao || [] }))
      if (!jogos.length) {
        for (const r of rodadas) {
          for (const j of Array.isArray(r.jogos) ? r.jogos : []) {
            if (j?.gols_mandante == null || j?.gols_visitante == null) continue
            jogos.push({ t1: j.mandante, t2: j.visitante, g1: j.gols_mandante, g2: j.gols_visitante, eventos: j.eventos_simulacao || [] })
          }
        }
      }
      setSemJogos(jogos.length === 0)

      const porClube = new Map<string, { jogos: number; v: number; e: number; clean: number; sofridos: number }>()
      const stats = new Map<string, { gols: number; assistencias: number }>()
      const somar = (id: any, campo: 'gols' | 'assistencias') => {
        if (!id) return
        const s = stats.get(String(id)) || { gols: 0, assistencias: 0 }
        s[campo]++
        stats.set(String(id), s)
      }
      for (const j of jogos) {
        for (const [time, gp, gc] of [[j.t1, j.g1, j.g2], [j.t2, j.g2, j.g1]] as const) {
          const c = porClube.get(time) || { jogos: 0, v: 0, e: 0, clean: 0, sofridos: 0 }
          c.jogos++
          if (gp > gc) c.v++
          else if (gp === gc) c.e++
          if (gc === 0) c.clean++
          c.sofridos += gc
          porClube.set(time, c)
        }
        for (const ev of Array.isArray(j.eventos) ? j.eventos : []) {
          if (ev?.tipo !== 'gol') continue
          somar(ev.jogador_id || ev.id_jogador || ev.jogadorId, 'gols')
          const ass = ev.assistencia_id || ev.id_assistencia || ev.assistenciaId || ev.id_assistente || ev.assistente_id
          if (ass && String(ass) !== String(ev.jogador_id || ev.id_jogador)) somar(ass, 'assistencias')
        }
      }

      // Nota média de todo mundo (pra média da posição) e candidatos de fora
      const comNota = elenco.map((j) => {
        const clube = porClube.get(j.id_time) || { jogos: 0, v: 0, e: 0, clean: 0, sofridos: 0 }
        const s = stats.get(String(j.id)) || { gols: 0, assistencias: 0 }
        const notaMedia = notaMediaCampeonato({
          posicao: j.posicao,
          jogosTime: clube.jogos,
          gols: s.gols,
          assistencias: s.assistencias,
          cleanSheets: clube.clean,
          golsSofridosTime: clube.sofridos,
          vitoriasTime: clube.v,
          empatesTime: clube.e,
          overall: j.overall,
        })
        return { ...j, ...s, jogosTime: clube.jogos, notaMedia, grupo: grupoPosicao(j.posicao) }
      })
      const mediasGrupo = new Map<string, number>()
      for (const grupo of ['GOL', 'DEF', 'MEI', 'ATA']) {
        const doGrupo = comNota.filter((j) => j.grupo === grupo && j.jogosTime > 0)
        mediasGrupo.set(grupo, doGrupo.length ? doGrupo.reduce((a, j) => a + j.notaMedia, 0) / doGrupo.length : 6)
      }

      const candidatos: Alvo[] = comNota
        .filter((j) => j.id_time !== meuTimeId && j.jogosTime > 0)
        .map((j) => {
          const mediaPosicao = mediasGrupo.get(j.grupo) || 6
          const razaoPreco = Number(j.valor || 0) / Math.max(1, precoPorOverall(j.overall))
          // Critério principal: desempenho acima da média da posição.
          // Bônus: insatisfeito/moral baixa e preço abaixo da tabela.
          let placar = (j.notaMedia - mediaPosicao) * 10
          if (j.pensamento_tipo === 'quero_sair' || Number(j.moral ?? 50) <= 35) placar += 3
          else if (j.pensamento_tipo === 'pedido_aumento' || j.pensamento_tipo === 'nao_valorizado') placar += 1.5
          if (razaoPreco < 0.9) placar += (0.9 - razaoPreco) * 5
          const base = {
            nome: j.nome, posicao: j.posicao, clube: nomeTime.get(j.id_time) || 'Clube rival',
            notaMedia: j.notaMedia, mediaPosicao, gols: j.gols, assistencias: j.assistencias,
            jogosTime: j.jogosTime, moral: j.moral, pensamentoTipo: j.pensamento_tipo, razaoPreco,
          }
          return {
            id: String(j.id), foto: j.imagem_url, overall: Number(j.overall || 0),
            valor: Number(j.valor || 0), placar, mensagem: mensagemOlheiro(base), ...base,
          }
        })
        .filter((a) => a.notaMedia > a.mediaPosicao)
        .sort((a, b) => b.placar - a.placar)
        .slice(0, 12)
      setAlvos(candidatos)

      setPechinchas(
        mercado
          .filter((j) => !j.status || j.status === 'disponivel')
          .map((j) => ({ ...j, razaoPreco: Number(j.valor || 0) / Math.max(1, precoPorOverall(j.overall)) }))
          .filter((j) => j.razaoPreco < 0.9)
          .sort((a, b) => a.razaoPreco - b.razaoPreco)
          .slice(0, 6)
      )
      setCarregando(false)
    })()
  }, [meuTimeId])

  const fmtNota = (v: number) => v.toFixed(2).replace('.', ',')

  if (carregando) return <p className="py-10 text-center text-white/70">🔍 Olheiro analisando as súmulas do campeonato...</p>

  return (
    <div className="space-y-4 py-4">
      <section className="rounded-[1.6rem] border border-sky-400/25 bg-gradient-to-b from-sky-500/[0.08] to-white/[0.03] p-4 sm:p-6">
        <p className="text-[11px] font-black uppercase tracking-[0.3em] text-sky-300">🔍 Olheiro do clube</p>
        <h2 className="mt-1 text-xl sm:text-2xl font-black">Quem vem desempenhando acima da média</h2>
        <p className="mt-1 text-sm text-white/65">
          Nota média por jogo no campeonato, pelas súmulas: gols, assistências, clean sheet pra goleiro/defesa e resultado do time.
          Insatisfeito e preço abaixo da tabela entram como bônus de oportunidade.
        </p>

        {semJogos ? (
          <p className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-5 text-sm text-white/75">
            Ainda não tem jogo com placar no campeonato. Assim que as rodadas forem lançadas, o olheiro começa a ranquear quem está voando.
          </p>
        ) : alvos.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-5 text-sm text-white/75">
            Ninguém de outro clube está acima da média da posição por enquanto. O olheiro segue de olho.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {alvos.map((a, i) => (
              <article key={a.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proxyFoto(a.foto)}
                    alt={a.nome}
                    onError={(e) => { (e.target as HTMLImageElement).src = '/player-placeholder.png' }}
                    className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-sky-300/60"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black text-sky-300">#{i + 1}</span>
                      <h3 className="font-black">{a.nome}</h3>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold">{a.posicao} · OVR {a.overall}</span>
                      <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-black text-emerald-300">
                        ⭐ média {fmtNota(a.notaMedia)} <span className="text-emerald-200/70">(posição: {fmtNota(a.mediaPosicao)})</span>
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold">{a.clube} · {formatarValor(a.valor)}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">{a.mensagem}</p>
                    <Link
                      href="/negociacoes"
                      className="mt-3 inline-flex rounded-xl bg-emerald-500 px-4 py-2 text-sm font-black text-black transition hover:bg-emerald-400"
                    >
                      🤝 Fazer proposta
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {pechinchas.length > 0 && (
        <section className="rounded-[1.6rem] border border-yellow-300/25 bg-gradient-to-b from-yellow-300/[0.06] to-white/[0.03] p-4 sm:p-6">
          <h3 className="text-lg font-black">💸 Pechinchas no mercado</h3>
          <p className="mt-1 text-sm text-white/65">Preço abaixo da tabela do overall — o olheiro farejou.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {pechinchas.map((j) => (
              <div key={j.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={proxyFoto(j.imagem_url)}
                  alt={j.nome}
                  onError={(e) => { (e.target as HTMLImageElement).src = '/player-placeholder.png' }}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-yellow-300/50"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-black">{j.nome}</p>
                  <p className="text-xs text-white/60">
                    {j.posicao} · OVR {j.overall} · {formatarValor(Number(j.valor || 0))} ({Math.round((1 - j.razaoPreco) * 100)}% abaixo da tabela)
                  </p>
                </div>
                <Link href="/mercado" className="shrink-0 rounded-xl bg-yellow-300 px-3 py-2 text-xs font-black text-black hover:bg-yellow-200">
                  Ver no mercado
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
