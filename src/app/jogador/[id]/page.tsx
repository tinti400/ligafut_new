'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabaseLiga'
import CardJogador from '@/components/CardJogador'
import { ehGoleiro } from '@/utils/valorizacao'
import { multaRescisoria, multiplicadorMulta } from '@/utils/multa'
import { AUMENTO_FATOR, AUMENTO_MORAL_BONUS, corMoral } from '@/utils/moral'
import { getTimeLogado } from '@/utils/getTimeLogado'
import { precoPorOverall } from '@/utils/precoOverall'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
)

type Stats = { gols: number; assistencias: number; jogos: Set<string> }

function dinheiro(v?: number | null) {
  return `R$ ${Number(v || 0).toLocaleString('pt-BR')}`
}

function contarEventos(jogos: any[], jogadorId: string): Stats {
  const stats: Stats = { gols: 0, assistencias: 0, jogos: new Set<string>() }
  for (const jogo of jogos || []) {
    const eventos = Array.isArray(jogo.eventos_simulacao) ? jogo.eventos_simulacao : []
    for (const ev of eventos) {
      if (ev?.tipo !== 'gol') continue
      const autorId = ev.jogador_id || ev.id_jogador || ev.jogadorId || null
      const assId =
        ev.assistencia_id || ev.id_assistencia || ev.assistenciaId ||
        ev.id_assistente || ev.assistente_id || null
      if (String(autorId) === jogadorId) {
        stats.gols += 1
        stats.jogos.add(jogo.id)
      } else if (String(assId) === jogadorId) {
        stats.assistencias += 1
        stats.jogos.add(jogo.id)
      }
    }
  }
  return stats
}

export default function FichaJogadorPage() {
  const params = useParams()
  const id = String(params?.id || '')
  const [loading, setLoading] = useState(true)
  const [jogador, setJogador] = useState<any>(null)
  const [time, setTime] = useState<any>(null)
  const [direitos, setDireitos] = useState<{ nome_time: string; percentual: number }[]>([])
  const [liga, setLiga] = useState<Stats>({ gols: 0, assistencias: 0, jogos: new Set() })
  const [copa, setCopa] = useState<Stats>({ gols: 0, assistencias: 0, jogos: new Set() })
  const [dandoAumento, setDandoAumento] = useState(false)
  const [podeAumentar, setPodeAumentar] = useState(false)

  useEffect(() => {
    if (!id) return
    ;(async () => {
      setLoading(true)
      let { data: jog } = await supabase.from('elenco').select('*').eq('id', id).maybeSingle()
      if (!jog) {
        // Jogador ainda no mercado (sem clube): ficha sem direitos/estatísticas.
        const { data: merc } = await supabase
          .from('mercado_transferencias').select('*').eq('id', id).maybeSingle()
        jog = merc ? { ...merc, percentual: 100, jogos: 0 } : null
      }
      setJogador(jog || null)
      try {
        const sessao = getTimeLogado()
        const admin = localStorage.getItem('isAdmin') === 'true' || (sessao.user as any)?.administrador === true
        const clubesSessao: string[] = ((sessao.user as any)?.clubes || []).map((c: any) => String(c.time_id))
        setPodeAumentar(!!jog?.id_time && (admin || String(sessao.id_time) === String(jog.id_time) || clubesSessao.includes(String(jog.id_time))))
      } catch {}
      if (jog?.id_time) {
        const { data: t } = await supabase
          .from('times').select('id,nome,logo,logo_url').eq('id', jog.id_time).maybeSingle()
        setTime(t || null)
      }
      try {
        const { data: dir } = await supabase
          .from('direitos_federativos')
          .select('nome_time,percentual')
          .eq('elenco_id', id)
        setDireitos(
          (dir || [])
            .map((d: any) => ({ nome_time: d.nome_time || 'Clube', percentual: Number(d.percentual) }))
            .sort((a: any, b: any) => b.percentual - a.percentual),
        )
      } catch {}
      const [{ data: jogosLiga }, { data: jogosCopa }] = await Promise.all([
        supabase.from('liga_jogos').select('id,eventos_simulacao').eq('status', 'finalizado'),
        supabase.from('copa_jogos').select('id,eventos_simulacao'),
      ])
      setLiga(contarEventos(jogosLiga || [], id))
      setCopa(contarEventos(jogosCopa || [], id))
      setLoading(false)
    })()
  }, [id])


  async function darAumento() {
    if (!jogador?.id_time || dandoAumento) return
    const salarioAtual = Number(jogador.salario || 0)
    const novoSalario = Math.round(salarioAtual * AUMENTO_FATOR)
    if (!confirm(`Dar aumento pra ${jogador.nome}? Salário ${dinheiro(salarioAtual)} → ${dinheiro(novoSalario)} (+25%). A moral dele dispara.`)) return
    setDandoAumento(true)
    try {
      const patch = {
        salario: novoSalario,
        moral_bonus: Math.min(30, Number(jogador.moral_bonus || 0) + AUMENTO_MORAL_BONUS),
        pensamento: '😍 Tô feliz aqui',
        pensamento_tipo: 'feliz',
        pedido_desde: null,
        pedido_penalizado: false,
      }
      const { error } = await supabase.from('elenco').update(patch).eq('id', jogador.id)
      if (error) throw error
      await supabase.from('bid').insert({
        tipo_evento: 'moral_jogador',
        descricao: `💰 ${time?.nome || 'Clube'} deu aumento pra ${jogador.nome}: salário agora ${dinheiro(novoSalario)}`,
        id_time1: jogador.id_time,
        valor: novoSalario,
        data_evento: new Date().toISOString(),
        liga_id: jogador.liga_id,
      })
      setJogador({ ...jogador, ...patch, moral: Math.min(100, Number(jogador.moral || 50) + AUMENTO_MORAL_BONUS) })
      fetch('/api/atualizar-moral').catch(() => null)
    } catch (e: any) {
      alert('Não deu pra dar o aumento: ' + (e?.message || e))
    } finally {
      setDandoAumento(false)
    }
  }

  const atributos = useMemo(() => {
    if (!jogador) return []
    const goleiro = ehGoleiro(jogador.posicao)
    const linha: [string, number | null][] = goleiro
      ? [
          ['Reflexos', jogador.pace ?? jogador.pac],
          ['Posicionamento', jogador.defending ?? jogador.def],
          ['Jogo aéreo', jogador.physical ?? jogador.phy],
          ['Saída de bola', jogador.passing ?? jogador.pas],
          ['Agilidade', jogador.dribbling ?? jogador.dri],
          ['Chute', jogador.shooting ?? jogador.sho],
        ]
      : [
          ['Ritmo', jogador.pace ?? jogador.pac],
          ['Finalização', jogador.shooting ?? jogador.sho],
          ['Passe', jogador.passing ?? jogador.pas],
          ['Drible', jogador.dribbling ?? jogador.dri],
          ['Defesa', jogador.defending ?? jogador.def],
          ['Físico', jogador.physical ?? jogador.phy],
        ]
    return linha
  }, [jogador])

  if (loading) {
    return (
      <div className="space-y-4 px-4 py-6">
        <div className="h-40 animate-pulse rounded-[2rem] bg-white/[0.05]" />
        <div className="h-64 animate-pulse rounded-[2rem] bg-white/[0.05]" />
      </div>
    )
  }

  if (!jogador) {
    return (
      <div className="px-4 py-10 text-center text-zinc-300">
        <div className="text-2xl font-black">Jogador não encontrado</div>
        <p className="mt-2 text-sm text-zinc-500">
          Ele pode ter saído do elenco ou o link está errado.
        </p>
        <Link href="/liga/artilharia" className="mt-5 inline-block rounded-xl bg-emerald-500 px-5 py-3 font-black text-black">
          Ver artilharia
        </Link>
      </div>
    )
  }

  const valorAtual = Number(jogador.valor || 0)
  const valorBase = precoPorOverall(jogador.overall)
  const variacao = valorBase > 0 ? ((valorAtual - valorBase) / valorBase) * 100 : 0
  const total = {
    gols: liga.gols + copa.gols,
    assistencias: liga.assistencias + copa.assistencias,
    jogos: liga.jogos.size + copa.jogos.size,
  }
  const donos =
    direitos.length > 0
      ? direitos
      : [{ nome_time: time?.nome || 'Clube', percentual: Number(jogador.percentual || 100) }]

  const blocoStats = (titulo: string, s: Stats) => (
    <div className="rounded-3xl border border-white/10 bg-black/30 p-4">
      <div className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-300">{titulo}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-3xl font-black text-yellow-300">{s.gols}</div>
          <div className="text-[11px] uppercase text-zinc-400">Gols</div>
        </div>
        <div>
          <div className="text-3xl font-black text-sky-300">{s.assistencias}</div>
          <div className="text-[11px] uppercase text-zinc-400">Assist.</div>
        </div>
        <div>
          <div className="text-3xl font-black">{s.jogos.size}</div>
          <div className="text-[11px] uppercase text-zinc-400">Jogos c/ participação</div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="w-full max-w-full space-y-6 overflow-x-hidden px-3 py-4 text-zinc-100 sm:px-4 md:px-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-[2rem] border border-yellow-400/20 bg-gradient-to-br from-yellow-500/15 via-[#07111f] to-emerald-500/10 p-5 shadow-2xl md:p-6">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-yellow-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.3em] text-emerald-300">
              Ficha técnica
            </div>
            <h1 className="bg-gradient-to-r from-yellow-200 via-amber-400 to-emerald-300 bg-clip-text text-3xl font-black tracking-tight text-transparent md:text-5xl">
              {jogador.nome}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-zinc-300">
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-black text-emerald-300 ring-1 ring-emerald-400/30">
                {jogador.posicao || 'POS'} · OVR {jogador.overall || '—'}
              </span>
              {jogador.time_origem && (
                <span className="rounded-full bg-yellow-500/15 px-3 py-1 font-black text-yellow-200 ring-1 ring-yellow-400/30">
                  🏟️ {jogador.time_origem}
                </span>
              )}
              {jogador.nacionalidade && (
                <span className="rounded-full bg-white/10 px-3 py-1 font-bold ring-1 ring-white/10">
                  {jogador.nacionalidade}
                </span>
              )}
              {time && (
                <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-bold ring-1 ring-white/10">
                  {(time.logo_url || time.logo) && (
                    <img src={time.logo_url || time.logo} alt={time.nome} className="h-5 w-5 rounded-full object-cover" />
                  )}
                  {time.nome}
                </span>
              )}
              {ehGoleiro(jogador.posicao) && (
                <span className="rounded-full bg-yellow-500/15 px-3 py-1 font-black text-yellow-300 ring-1 ring-yellow-400/30">
                  🧤 Goleiro — gol +3% · assistência +1,5%
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/liga/artilharia" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/10 hover:bg-white/20">
              Artilharia
            </Link>
            <Link href="/elenco" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/10 hover:bg-white/20">
              Elenco
            </Link>
            <Link href="/mercado" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/10 hover:bg-white/20">
              Mercado
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Carta */}
        <div className="mx-auto w-full max-w-[340px]">
          <CardJogador
            modo="elenco"
            jogador={{
              id: jogador.id,
              nome: jogador.nome,
              overall: jogador.overall ?? 0,
              posicao: jogador.posicao,
              nacionalidade: jogador.nacionalidade ?? undefined,
              imagem_url: jogador.imagem_url ?? jogador.link_sofifa ?? undefined,
              link_sofifa: jogador.link_sofifa ?? undefined,
              valor: jogador.valor ?? undefined,
              salario: jogador.salario ?? undefined,
              moral: jogador.moral ?? null,
              pensamento: jogador.pensamento ?? null,
              clube: time?.nome,
              time_origem: jogador.time_origem ?? undefined,
              pace: jogador.pace ?? jogador.pac ?? null,
              shooting: jogador.shooting ?? jogador.sho ?? null,
              passing: jogador.passing ?? jogador.pas ?? null,
              dribbling: jogador.dribbling ?? jogador.dri ?? null,
              defending: jogador.defending ?? jogador.def ?? null,
              physical: jogador.physical ?? jogador.phy ?? null,
            }}
          />
        </div>

        <div className="space-y-6">
          {/* Valor e valorização */}
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-300">
              Valor de mercado
            </div>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <div className="bg-gradient-to-r from-yellow-200 to-emerald-300 bg-clip-text text-4xl font-black text-transparent md:text-5xl">
                {dinheiro(valorAtual)}
              </div>
              <div className={`pb-1 text-sm font-black ${variacao >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                {variacao >= 0 ? '▲' : '▼'} {Math.abs(variacao).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% vs. valor base
              </div>
            </div>
            <p className="mt-2 text-sm text-zinc-400">
              Valor base pela fórmula da casa: overall × R$ 1 mi = {dinheiro(valorBase)}.
              Gol valoriza +1%, assistência +0,5% — goleiro +3% por gol e +1,5% por
              assistência. Defesa sem sofrer gol: +0,5% pra goleiro e defensores.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="text-[11px] uppercase text-zinc-400">Salário</div>
                <div className="mt-1 font-black">{dinheiro(jogador.salario)}</div>
              </div>
              <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3">
                <div className="text-[11px] uppercase text-amber-200/80">Multa rescisória ({multiplicadorMulta(jogador.overall)}x)</div>
                <div className="mt-1 font-black text-amber-100">{dinheiro(multaRescisoria(valorAtual, jogador.overall))}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="text-[11px] uppercase text-zinc-400">Jogos pelo clube</div>
                <div className="mt-1 font-black">{Number(jogador.jogos || 0)}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="text-[11px] uppercase text-zinc-400">Participações em gol</div>
                <div className="mt-1 font-black">{total.gols + total.assistencias}</div>
              </div>
            </div>
            {jogador.id_time && typeof jogador.moral === 'number' && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>💭 Moral do jogador</span>
                  <span>{Math.round(jogador.moral)}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full bg-gradient-to-r ${corMoral(jogador.moral)}`} style={{ width: `${Math.min(100, Math.max(0, jogador.moral))}%` }} />
                </div>
                {jogador.pensamento && <p className="mt-2 text-sm font-bold text-amber-200">“{jogador.pensamento}”</p>}
                {podeAumentar && (
                  <button
                    type="button"
                    onClick={darAumento}
                    disabled={dandoAumento}
                    className="mt-3 w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-black transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {dandoAumento ? 'Dando aumento...' : `💰 Dar aumento (+25% → ${dinheiro(Math.round(Number(jogador.salario || 0) * AUMENTO_FATOR))})`}
                  </button>
                )}
              </div>
            )}

          </div>

          {/* Direitos federativos */}
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-300">
              📄 Direitos federativos
            </div>
            <div className="mt-3 space-y-3">
              {donos.map((d) => (
                <div key={d.nome_time}>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>{d.nome_time}</span>
                    <span className="text-yellow-300">{d.percentual}%</span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-yellow-300"
                      style={{ width: `${Math.min(100, Math.max(0, d.percentual))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            {donos.length > 1 && (
              <p className="mt-3 text-xs text-zinc-400">
                No máximo 2 clubes donos. Numa revenda, cada um recebe sua parte —
                ver regras dos direitos federativos.
              </p>
            )}
          </div>

          {/* Atributos */}
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl">
            <div className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-300">
              Atributos
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {atributos.map(([nome, valor]) => (
                <div key={nome}>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>{nome}</span>
                    <span className={valor == null ? 'text-zinc-500' : 'text-yellow-300'}>
                      {valor == null ? '--' : valor}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-yellow-300"
                      style={{ width: `${Math.min(100, Math.max(0, Number(valor || 0)))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Estatísticas */}
          <div className="grid gap-4 md:grid-cols-2">
            {blocoStats('Liga — temporada', liga)}
            {blocoStats('Copa — temporada', copa)}
          </div>
        </div>
      </div>
    </div>
  )
}
