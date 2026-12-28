'use client'

// ProLiga Manager — simulação estilo Brasfoot.
// Universo vivo: clube sem dono é comandado pela simulação; humano pode
// assumir um time no meio da temporada herdando posição, caixa e moral.

import Link from 'next/link'
import CardJogador from '@/components/CardJogador'
import CabecalhoClube from '@/components/CabecalhoClube'
import EscudoClube from '@/components/EscudoClube'
import { identidadeDoClube } from '@/utils/identidadeClube'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  supabaseManager, type Universo, type CompeticaoManager,
  type ClubeManagerRow, type JogoManagerRow, type ElencoManagerRow,
} from '@/utils/managerClient'
import {
  simularJogo, gerarRodada, tabelaManager, acessoRebaixamento,
  moralPosJogo, premiacaoJogo, forcaDoElenco, sortearArtilheiros, DIVISOES, NOME_DIVISAO,
} from '@/utils/managerRegras'
import { lerSessao, type Sessao } from '@/utils/sessao'

const FORMACOES = ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2']
const TATICAS: [string, string][] = [
  ['defensiva', '🛡️ Defensiva'], ['equilibrada', '⚖️ Equilibrada'],
  ['ofensiva', '⚔️ Ofensiva'], ['pressao_total', '🔥 Pressão total'],
]

export default function ManagerPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [universo, setUniverso] = useState<Universo | null>(null)
  const [competicoes, setCompeticoes] = useState<CompeticaoManager[]>([])
  const [clubes, setClubes] = useState<ClubeManagerRow[]>([])
  const [jogos, setJogos] = useState<JogoManagerRow[]>([])
  const [elencos, setElencos] = useState<ElencoManagerRow[]>([])
  const [clubeElencoId, setClubeElencoId] = useState<string>('')
  const [divisao, setDivisao] = useState<string>('A')
  const [aba, setAba] = useState<'tabela' | 'rodada' | 'clubes' | 'elenco' | 'artilharia' | 'universo'>('tabela')
  const [busca, setBusca] = useState('')
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const { data: universos } = await supabaseManager
      .from('manager_universos').select('*').eq('nome', 'Brasil').limit(1)
    const u = (universos?.[0] as Universo) || null
    setUniverso(u)
    if (!u) return
    const [{ data: comps }, { data: cls }, { data: jgs }] = await Promise.all([
      supabaseManager.from('manager_competicoes').select('*').eq('universo_id', u.id).order('ordem'),
      supabaseManager.from('manager_clubes').select('*').eq('universo_id', u.id).order('forca', { ascending: false }),
      supabaseManager.from('manager_jogos').select('*').eq('universo_id', u.id).eq('temporada', u.temporada).order('rodada'),
    ])
    setCompeticoes((comps as CompeticaoManager[]) || [])
    setClubes((cls as ClubeManagerRow[]) || [])
    setJogos((jgs as JogoManagerRow[]) || [])
    // Elencos reais: 2.300 jogadores, paginado (limite de 1.000/request).
    const todos: ElencoManagerRow[] = []
    for (let de = 0; ; de += 1000) {
      const { data } = await supabaseManager.from('manager_elencos')
        .select('*').eq('universo_id', u.id)
        .order('overall', { ascending: false }).range(de, de + 999)
      if (!data?.length) break
      todos.push(...(data as ElencoManagerRow[]))
      if (data.length < 1000) break
    }
    setElencos(todos)
  }, [])

  useEffect(() => {
    setSessao(lerSessao())
    carregar()
  }, [carregar])

  const meuClube = useMemo(
    () => clubes.find((c) => sessao && c.dono_usuario === sessao.usuario) || null,
    [clubes, sessao]
  )
  const clubesDivisao = useMemo(
    () => clubes.filter((c) => c.divisao === divisao),
    [clubes, divisao]
  )
  const tabela = useMemo(
    () => tabelaManager(clubesDivisao, jogos.filter((j) => j.competicao === 'liga' && j.divisao === divisao)),
    [clubesDivisao, jogos, divisao]
  )
  const nomeClube = useCallback(
    (id: string) => clubes.find((c) => c.id === id)?.nome || '—',
    [clubes]
  )
  const elencoDoClube = useCallback(
    (clubeId: string) => elencos.filter((j) => j.clube_id === clubeId),
    [elencos]
  )
  const clubeElenco = clubes.find((c) => c.id === clubeElencoId) || meuClube || clubes[0] || null
  const artilharia = useMemo(
    () => [...elencos].filter((j) => j.gols_temporada > 0)
      .sort((a, b) => b.gols_temporada - a.gols_temporada || b.overall - a.overall).slice(0, 30),
    [elencos]
  )
  const ultimaRodada = universo?.rodada_atual || 0
  const jogosUltima = jogos.filter((j) => j.competicao === 'liga' && j.rodada === ultimaRodada && j.divisao === divisao)
  const ehAdmin = sessao?.administrador === true

  async function assumir(clube: ClubeManagerRow) {
    if (!sessao) { setMsg('Entra na tua conta pra assumir um clube.'); return }
    if (meuClube) { setMsg(`Você já comanda o ${meuClube.nome}. Saia dele antes de assumir outro.`); return }
    setOcupado(true)
    const { data, error } = await supabaseManager
      .from('manager_clubes')
      .update({ dono_usuario: sessao.usuario, assumido_em: new Date().toISOString() })
      .eq('id', clube.id).is('dono_usuario', null).eq('aberto_humano', true)
      .select()
    if (!error && data?.length) {
      await supabaseManager.from('manager_eventos').insert({
        universo_id: clube.universo_id, clube_id: clube.id, tipo: 'assumiu',
        descricao: `${sessao.nome} assumiu o ${clube.nome} na rodada ${ultimaRodada}`,
      })
      setMsg(`Você assumiu o ${clube.nome} do jeito que ele está: ${NOME_DIVISAO[clube.divisao]}, caixa R$ ${Number(clube.caixa).toFixed(0)} mi, moral da torcida ${clube.moral_torcida}. Boa sorte, professor!`)
    } else {
      setMsg('Esse clube acabou de ser assumido por outro técnico ou está fechado pelo ADM.')
    }
    setOcupado(false)
    carregar()
  }

  async function sairDoClube() {
    if (!meuClube) return
    setOcupado(true)
    await supabaseManager.from('manager_clubes')
      .update({ dono_usuario: null, assumido_em: null }).eq('id', meuClube.id)
    await supabaseManager.from('manager_eventos').insert({
      universo_id: meuClube.universo_id, clube_id: meuClube.id, tipo: 'saiu',
      descricao: `${sessao?.nome} deixou o ${meuClube.nome}; simulação reassumiu`,
    })
    setMsg(`Você deixou o ${meuClube.nome}. A simulação reassumiu e a liga não para.`)
    setOcupado(false)
    carregar()
  }

  async function salvarTatica(campo: 'formacao' | 'tatica', valor: string) {
    if (!meuClube) return
    await supabaseManager.from('manager_clubes').update({ [campo]: valor }).eq('id', meuClube.id)
    carregar()
  }

  async function simularRodada() {
    if (!universo || !ehAdmin) return
    setOcupado(true)
    const rodada = universo.rodada_atual + 1
    const novosJogos: Record<string, unknown>[] = []
    const atualizacoes = new Map<string, Partial<ClubeManagerRow>>()
    const golsPorJogador = new Map<string, number>()
    for (const div of DIVISOES) {
      const daDivisao = clubes.filter((c) => c.divisao === div)
      for (const { mandante, visitante } of gerarRodada(daDivisao, rodada)) {
        const elencoM = elencoDoClube(mandante.id)
        const elencoV = elencoDoClube(visitante.id)
        const placar = simularJogo(
          { ...mandante, forca: elencoM.length ? forcaDoElenco(elencoM) : mandante.forca },
          { ...visitante, forca: elencoV.length ? forcaDoElenco(elencoV) : visitante.forca }
        )
        const artilheiros = [
          ...sortearArtilheiros(elencoM, placar.gols_mandante),
          ...sortearArtilheiros(elencoV, placar.gols_visitante),
        ].sort((a, b) => a.minuto - b.minuto)
        for (const gol of artilheiros) {
          golsPorJogador.set(gol.jogador_id, (golsPorJogador.get(gol.jogador_id) || 0) + 1)
        }
        novosJogos.push({
          universo_id: universo.id, competicao: 'liga', divisao: div,
          temporada: universo.temporada, rodada,
          mandante_id: mandante.id, visitante_id: visitante.id,
          gols_mandante: placar.gols_mandante, gols_visitante: placar.gols_visitante, artilheiros,
        })
        const resM = placar.gols_mandante > placar.gols_visitante ? 'vitoria' : placar.gols_mandante === placar.gols_visitante ? 'empate' : 'derrota'
        const resV = resM === 'vitoria' ? 'derrota' : resM === 'empate' ? 'empate' : 'vitoria'
        for (const [clube, res] of [[mandante, resM], [visitante, resV]] as const) {
          atualizacoes.set(clube.id, {
            moral_torcida: moralPosJogo(clube.moral_torcida, res),
            moral_elenco: moralPosJogo(clube.moral_elenco, res),
            caixa: Number(clube.caixa) + premiacaoJogo(div, res),
          })
        }
      }
    }
    const { error } = await supabaseManager.from('manager_jogos').insert(novosJogos)
    if (error) { setMsg('Erro ao gravar a rodada: ' + error.message); setOcupado(false); return }
    await Promise.all([...atualizacoes.entries()].map(([id, dados]) =>
      supabaseManager.from('manager_clubes').update(dados).eq('id', id)
    ))
    await Promise.all([...golsPorJogador.entries()].map(([jogadorId, gols]) => {
      const atual = elencos.find((j) => j.id === jogadorId)
      return supabaseManager.from('manager_elencos')
        .update({ gols_temporada: (atual?.gols_temporada || 0) + gols }).eq('id', jogadorId)
    }))
    await supabaseManager.from('manager_universos').update({ rodada_atual: rodada }).eq('id', universo.id)
    setMsg(`Rodada ${rodada} simulada em todas as divisões: ${novosJogos.length} jogos.`)
    setAba('rodada')
    setOcupado(false)
    carregar()
  }

  async function encerrarTemporada() {
    if (!universo || !ehAdmin) return
    if (!confirm('Encerrar a temporada com acesso e rebaixamento (4 sobem, 4 caem)?')) return
    setOcupado(true)
    const tabelas: Record<string, ReturnType<typeof tabelaManager>> = {}
    for (const div of DIVISOES) {
      tabelas[div] = tabelaManager(
        clubes.filter((c) => c.divisao === div),
        jogos.filter((j) => j.competicao === 'liga' && j.divisao === div)
      )
    }
    const nova = acessoRebaixamento(tabelas)
    await Promise.all(clubes.map((c) =>
      supabaseManager.from('manager_clubes').update({
        divisao: nova[c.id] || c.divisao, moral_torcida: 50, moral_elenco: 50,
      }).eq('id', c.id)
    ))
    await supabaseManager.from('manager_universos').update({
      temporada: universo.temporada + 1, rodada_atual: 0,
    }).eq('id', universo.id)
    await supabaseManager.from('manager_eventos').insert({
      universo_id: universo.id, tipo: 'temporada',
      descricao: `Temporada ${universo.temporada} encerrada com acesso e rebaixamento`,
    })
    setMsg(`Temporada ${universo.temporada} encerrada. Acesso e rebaixamento aplicados, ${universo.temporada + 1} começa do zero.`)
    setOcupado(false)
    carregar()
  }

  async function alternarCompeticao(comp: CompeticaoManager) {
    if (!ehAdmin) return
    await supabaseManager.from('manager_competicoes').update({ ativa: !comp.ativa }).eq('id', comp.id)
    carregar()
  }

  async function alternarAberto(clube: ClubeManagerRow) {
    if (!ehAdmin) return
    await supabaseManager.from('manager_clubes').update({ aberto_humano: !clube.aberto_humano }).eq('id', clube.id)
    carregar()
  }

  const clubesFiltrados = clubes.filter((c) =>
    c.nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .includes(busca.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))
  )

  return (
    <main className="min-h-screen bg-[#04140d] text-white">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/inicio" className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20">← Início</Link>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.3em] text-emerald-300">Modo simulação · sem console</p>
            <h1 className="text-4xl font-black italic tracking-tight">ProLiga <span className="text-emerald-300">Manager</span></h1>
          </div>
          <div className="ml-auto text-right text-sm font-bold text-white/70">
            <p>Universo {universo?.nome || 'Brasil'} · Temporada {universo?.temporada || 2026}</p>
            <p>Rodada {ultimaRodada} · {clubes.length} clubes · {elencos.filter((j) => j.origem_tipo === 'clube_real').length} de {elencos.length} jogadores do próprio clube · {clubes.filter((c) => c.dono_usuario).length} com técnico humano</p>
          </div>
        </header>

        <p className="mt-4 max-w-3xl text-sm font-bold leading-relaxed text-white/70">
          Gerenciamento puro: formação, tática, elenco real e moral decidem a rodada. Força do clube é a média dos 11 titulares.
          Clube sem dono é comandado pela simulação — e você pode assumir um time
          <strong className="text-emerald-300"> no meio da temporada</strong>, herdando posição, caixa e moral.
        </p>

        {msg && <div className="mt-4 rounded-2xl bg-emerald-400/15 p-4 text-sm font-bold ring-1 ring-emerald-300/40">{msg}</div>}

        {meuClube && (
          <section className="mt-6">
            <CabecalhoClube pagina="Meu clube" clubeNome={meuClube.nome}
              tecnico={meuClube.dono_usuario} identidadeLocal
              subtitulo={`${NOME_DIVISAO[meuClube.divisao]} · Força ${meuClube.forca} · Caixa R$ ${Number(meuClube.caixa).toFixed(0)} mi · Torcida ${meuClube.moral_torcida} · Elenco ${meuClube.moral_elenco}`}>
              <div className="flex flex-wrap gap-2">
              <button onClick={() => { setClubeElencoId(meuClube.id); setAba('elenco') }}
                className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black">
                👥 Ver elenco real
              </button>
              <button onClick={sairDoClube} disabled={ocupado}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                Deixar o clube
              </button>
              </div>
            </CabecalhoClube>
            <div className="mt-4 grid gap-3 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15 sm:grid-cols-2">
              <label className="text-xs font-black uppercase tracking-widest text-white/55">
                Formação
                <select value={meuClube.formacao} onChange={(e) => salvarTatica('formacao', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 text-base font-black text-white ring-1 ring-white/20">
                  {FORMACOES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="text-xs font-black uppercase tracking-widest text-white/55">
                Tática
                <select value={meuClube.tatica} onChange={(e) => salvarTatica('tatica', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 text-base font-black text-white ring-1 ring-white/20">
                  {TATICAS.map(([v, rotulo]) => <option key={v} value={v}>{rotulo}</option>)}
                </select>
              </label>
            </div>
          </section>
        )}

        {ehAdmin && (
          <section className="mt-6 flex flex-wrap gap-3 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-yellow-300/45">
            <div className="w-full">
              <h2 className="text-xl font-black italic">👑 Administração do universo</h2>
              <p className="text-sm font-bold text-white/60">Simular roda todas as divisões de uma vez, online e offline.</p>
            </div>
            <button onClick={simularRodada} disabled={ocupado}
              className="rounded-full bg-emerald-400 px-6 py-3 font-black text-black disabled:opacity-50">
              ▶️ Simular rodada {ultimaRodada + 1}
            </button>
            <button onClick={encerrarTemporada} disabled={ocupado}
              className="rounded-full bg-yellow-300 px-6 py-3 font-black text-black disabled:opacity-50">
              🏁 Encerrar temporada (acesso/rebaixamento)
            </button>
          </section>
        )}

        <nav className="mt-6 flex flex-wrap gap-2">
          {([['tabela', '📊 Tabela'], ['rodada', '⚽ Última rodada'], ['clubes', '🏟️ Clubes'], ['elenco', '👥 Elenco real'], ['artilharia', '👟 Artilharia'], ['universo', '🌎 Universo']] as const).map(([v, rotulo]) => (
            <button key={v} onClick={() => setAba(v)}
              className={`rounded-full px-5 py-2.5 font-black ring-1 ${aba === v ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/20'}`}>
              {rotulo}
            </button>
          ))}
        </nav>

        {(aba === 'tabela' || aba === 'rodada') && (
          <div className="mt-4 flex flex-wrap gap-2">
            {DIVISOES.map((d) => (
              <button key={d} onClick={() => setDivisao(d)}
                className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${divisao === d ? 'bg-white text-black ring-white' : 'bg-white/10 ring-white/20'}`}>
                {d === 'SEM' ? 'Sem divisão' : `Série ${d}`}
              </button>
            ))}
          </div>
        )}

        {aba === 'tabela' && (
          <section className="mt-4 overflow-x-auto rounded-[1.75rem] bg-black/45 p-4 ring-1 ring-white/15">
            <h2 className="mb-3 text-2xl font-black italic">{NOME_DIVISAO[divisao]}</h2>
            <table className="w-full min-w-[560px] text-sm font-bold">
              <thead className="text-left text-white/50">
                <tr><th className="p-2">#</th><th className="p-2">Clube</th><th className="p-2">P</th><th className="p-2">J</th><th className="p-2">V</th><th className="p-2">E</th><th className="p-2">D</th><th className="p-2">SG</th><th className="p-2">Técnico</th></tr>
              </thead>
              <tbody>
                {tabela.map((l, i) => {
                  const clube = clubes.find((c) => c.id === l.clube_id)
                  const zona = divisao !== 'A' && i < 4 ? 'text-emerald-300' : divisao !== 'SEM' && i >= tabela.length - 4 ? 'text-red-300' : ''
                  return (
                    <tr key={l.clube_id} className="border-t border-white/10">
                      <td className={`p-2 font-black ${zona}`}>{i + 1}</td>
                      <td className="p-2 font-black">
                        <button onClick={() => { setClubeElencoId(l.clube_id); setAba('elenco') }}
                          className="flex items-center gap-2 text-left hover:underline">
                          <EscudoClube clube={l.nome} className="h-8 w-8 shrink-0" />
                          <span>{l.nome}</span>
                          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/30"
                            style={{ background: identidadeDoClube(l.nome).primaria }} />
                        </button>
                      </td>
                      <td className="p-2">{l.pontos}</td><td className="p-2">{l.jogos}</td>
                      <td className="p-2">{l.vitorias}</td><td className="p-2">{l.empates}</td>
                      <td className="p-2">{l.derrotas}</td><td className="p-2">{l.saldo}</td>
                      <td className="p-2 text-white/60">{clube?.dono_usuario ? `🧠 ${clube.dono_usuario}` : '🤖 Simulação'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {ultimaRodada === 0 && <p className="mt-3 text-sm font-bold text-white/55">Temporada ainda não começou — o ADM simula a rodada 1 e o universo anda.</p>}
          </section>
        )}

        {aba === 'rodada' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h2 className="text-2xl font-black italic">{NOME_DIVISAO[divisao]} · Rodada {ultimaRodada}</h2>
            {jogosUltima.length === 0
              ? <p className="mt-3 text-sm font-bold text-white/55">Nenhum jogo simulado ainda nesta divisão.</p>
              : <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {jogosUltima.map((j) => (
                    <div key={j.id} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      <div className="flex items-center justify-between font-black">
                        <span className="flex items-center gap-2"><EscudoClube clube={nomeClube(j.mandante_id)} className="h-9 w-9" />{nomeClube(j.mandante_id)}</span>
                        <span className="rounded-full bg-emerald-400 px-3 py-1 text-black">{j.gols_mandante} × {j.gols_visitante}</span>
                        <span className="flex items-center gap-2">{nomeClube(j.visitante_id)}<EscudoClube clube={nomeClube(j.visitante_id)} className="h-9 w-9" /></span>
                      </div>
                      {!!j.artilheiros?.length && (
                        <p className="mt-2 text-xs font-bold leading-relaxed text-white/60">
                          ⚽ {j.artilheiros.map((g) => `${g.nome} ${g.minuto}' (${nomeClube(g.clube_id)})`).join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>}
          </section>
        )}

        {aba === 'clubes' && (
          <section className="mt-4">
            <input value={busca} onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar clube (sem acento funciona)…"
              className="w-full rounded-2xl bg-black/45 p-4 font-bold ring-1 ring-white/20 placeholder:text-white/40" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {clubesFiltrados.map((c) => { const idc = identidadeDoClube(c.nome); return (
                <article key={c.id} className="relative overflow-hidden rounded-[1.5rem] bg-black/45 p-4 ring-1 ring-white/15">
                  <div aria-hidden className="absolute inset-0 opacity-[0.12]"
                    style={{ background: `linear-gradient(115deg, ${idc.primaria} 0%, ${idc.primaria} 38%, ${idc.secundaria} 38%, ${idc.secundaria} 62%, ${idc.primaria} 62%, ${idc.primaria} 100%)` }} />
                  <div aria-hidden className="pointer-events-none absolute -right-5 -top-4 rotate-6 opacity-[0.14]">
                    <EscudoClube clube={c.nome} marcaDagua className="h-28 w-24" />
                  </div>
                  <div className="relative">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <EscudoClube clube={c.nome} className="h-12 w-12 shrink-0" />
                      <div>
                        <h3 className="text-lg font-black italic leading-tight">{c.nome}</h3>
                        <p className="text-xs font-bold italic text-white/60">{idc.lema}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-black text-emerald-200 ring-1 ring-emerald-300/40">
                      {c.divisao === 'SEM' ? 'Sem divisão' : `Série ${c.divisao}`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-white/60">
                    Força {c.forca} · Caixa R$ {Number(c.caixa).toFixed(0)} mi · Torcida {c.moral_torcida}
                  </p>
                  <p className="mt-1 text-sm font-bold text-white/60">
                    {c.dono_usuario ? `🧠 Técnico: ${c.dono_usuario}` : '🤖 Comandado pela simulação'}
                  </p>
                  <p className="mt-1 text-xs font-bold text-emerald-200/80">
                    👥 {elencoDoClube(c.id).length} jogadores · {elencoDoClube(c.id).filter((j) => j.origem_tipo === 'clube_real').length} do clube real
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => { setClubeElencoId(c.id); setAba('elenco') }}
                      className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                      Ver elenco
                    </button>
                    {!c.dono_usuario && c.aberto_humano && !meuClube && (
                      <button onClick={() => assumir(c)} disabled={ocupado}
                        className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black disabled:opacity-50">
                        Assumir clube
                      </button>
                    )}
                    {!c.aberto_humano && <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-black text-white/60">Fechado pelo ADM</span>}
                    {ehAdmin && (
                      <button onClick={() => alternarAberto(c)}
                        className="rounded-full bg-white/10 px-3 py-2 text-xs font-black ring-1 ring-white/20">
                        {c.aberto_humano ? 'Fechar pra humanos' : 'Abrir pra humanos'}
                      </button>
                    )}
                  </div>
                  </div>
                </article>
              ) })}
            </div>
          </section>
        )}

        {aba === 'elenco' && clubeElenco && (
          <section className="mt-4">
            <CabecalhoClube pagina="Elenco" clubeNome={clubeElenco.nome}
              tecnico={clubeElenco.dono_usuario || 'Simulação'} identidadeLocal
              subtitulo={`${NOME_DIVISAO[clubeElenco.divisao]} · Força ${forcaDoElenco(elencoDoClube(clubeElenco.id))} (média dos titulares) · ${elencoDoClube(clubeElenco.id).filter((j) => j.origem_tipo === 'clube_real').length} jogadores do clube real · ${elencoDoClube(clubeElenco.id).filter((j) => j.origem_tipo === 'complemento_regional').length} complementos regionais da base. Complemento regional é jogador real sul-americano, com clube de origem na carta — nenhum nome inventado.`}>
              <select value={clubeElenco.id} onChange={(e) => setClubeElencoId(e.target.value)}
                className="rounded-xl bg-[#0a2418] p-3 font-black ring-1 ring-white/20">
                {[...clubes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => (
                  <option key={c.id} value={c.id}>{c.nome} ({c.divisao === 'SEM' ? 'Sem divisão' : `Série ${c.divisao}`})</option>
                ))}
              </select>
            </CabecalhoClube>
            {(['GOL','DEF','MEI','ATA'] as const).map((setor) => (
              <div key={setor} className="mt-6">
                <h3 className="mb-3 text-lg font-black italic">
                  {setor === 'GOL' ? '🧤 Goleiros' : setor === 'DEF' ? '🛡️ Defesa' : setor === 'MEI' ? '🎩 Meio-campo' : '⚽ Ataque'}
                </h3>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                  {elencoDoClube(clubeElenco.id)
                    .filter((j) => j.setor === setor)
                    .sort((a, b) => Number(b.titular) - Number(a.titular) || b.overall - a.overall)
                    .map((j) => (
                      <div key={j.id}>
                        <CardJogador compacta modo="elenco" jogador={{
                          id: j.id, nome: j.nome, posicao: j.posicao, overall: j.overall,
                          valor: j.valor, salario: j.salario, nacionalidade: j.nacionalidade,
                          time_origem: j.clube_origem, imagem_url: j.imagem_url,
                        }} />
                        <p className="mt-1 text-center text-[10px] font-black leading-tight text-white/65">
                          {j.titular ? '⭐ Titular' : 'Banco'} · {j.origem_tipo === 'clube_real' ? 'Clube real' : 'Complemento regional'}
                          {j.gols_temporada > 0 ? ` · ⚽ ${j.gols_temporada}` : ''}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {aba === 'artilharia' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h2 className="text-2xl font-black italic">👟 Artilharia da temporada</h2>
            {artilharia.length === 0
              ? <p className="mt-3 text-sm font-bold text-white/55">Nenhum gol ainda — o ADM simula a rodada 1 e os artilheiros saem dos elencos reais.</p>
              : <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {artilharia.map((j, i) => (
                    <div key={j.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      <span className="text-xl font-black text-emerald-300">{i + 1}º</span>
                      <EscudoClube clube={nomeClube(j.clube_id)} className="h-10 w-10 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate font-black">{j.nome} <span className="text-white/50">· {j.posicao} {j.overall}</span></p>
                        <p className="text-xs font-bold text-white/55">{nomeClube(j.clube_id)}</p>
                      </div>
                      <span className="ml-auto rounded-full bg-emerald-400 px-3 py-1 font-black text-black">⚽ {j.gols_temporada}</span>
                    </div>
                  ))}
                </div>}
          </section>
        )}

        {aba === 'universo' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h2 className="text-2xl font-black italic">🌎 Universo em camadas</h2>
            <p className="mt-2 text-sm font-bold text-white/60">
              Brasil completo ativo agora. América do Sul, Europa e seleções já estão no banco,
              prontos pro ADM ligar quando a camada entrar.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {competicoes.map((comp) => (
                <div key={comp.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${comp.ativa ? 'bg-emerald-400' : 'bg-white/25'}`} />
                  <div className="min-w-0">
                    <p className="truncate font-black">{comp.nome}</p>
                    <p className="text-xs font-bold text-white/50">{comp.pais} · {comp.tipo}</p>
                  </div>
                  {ehAdmin && (
                    <button onClick={() => alternarCompeticao(comp)}
                      className="ml-auto shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/20">
                      {comp.ativa ? 'Desligar' : 'Ligar'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
