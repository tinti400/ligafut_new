'use client'

// Painel ADM dos torneios rápidos: escolhe jogo (eFootball/EA FC), liga e
// formato (pontos corridos, mata-mata ou Copa do Mundo); o sistema sorteia
// os clubes da liga pros participantes confirmados e gera os jogos.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import type { Sessao } from '@/utils/sessao'
import {
  supabaseTorneio as supabase, ehAdminTorneio, sessaoAtual,
  NOME_FASE, NOME_JOGO, type Torneio, type Inscricao, type JogoTorneioRow,
} from '@/utils/torneioClient'
import { tabelaTorneio } from '@/utils/torneioRegras'
import {
  NOME_FORMATO, sortearClubes, gerarPontosCorridos, gerarMataMata,
  proximaFaseMataMata, gerarCopaMundoGrupos, cruzamentoCopaMundo,
  vencedorJogoUnico, embaralhar, type FormatoTorneio, type JogoGerado,
} from '@/utils/torneioRapidoRegras'
import catalogo from '@/utils/catalogoLigasTorneio.json'

type LigaCatalogo = { nome: string; clubes: { nome: string; jogadores: number; overall: number }[] }
const CATALOGO = catalogo as unknown as Record<string, LigaCatalogo[]>

const inputCls = 'w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-violet-300 [&>option]:text-black'
const btnCls = 'rounded-full bg-violet-400 px-4 py-2.5 text-sm font-black text-black disabled:opacity-40'
const btnGhost = 'rounded-full bg-white/10 px-4 py-2.5 text-sm font-black ring-1 ring-white/20 disabled:opacity-40'

export default function AdminTorneiosPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [torneioId, setTorneioId] = useState('')
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([])
  const [jogos, setJogos] = useState<JogoTorneioRow[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [placares, setPlacares] = useState<Record<string, { m: string; v: string }>>({})
  const [form, setForm] = useState({
    nome: '', jogo: 'efootball', liga: 'Brasileirão',
    formato: 'copa_mundo' as FormatoTorneio, vagas: '16', taxa: '0', whatsapp: '',
  })

  const ligasDoJogo = CATALOGO[form.jogo] || []
  const ligaEscolhida = ligasDoJogo.find((l) => l.nome === form.liga) || ligasDoJogo[0]

  const carregar = useCallback(async (idAtual?: string) => {
    const s = sessaoAtual()
    setSessao(s)
    const { data: ts } = await supabase.from('torneios').select('*')
      .neq('status', 'cancelado').order('created_at', { ascending: false })
    const lista = (ts || []) as Torneio[]
    setTorneios(lista)
    const id = idAtual || torneioId || lista[0]?.id || ''
    setTorneioId(id)
    if (id) {
      const [{ data: insc }, { data: jgs }] = await Promise.all([
        supabase.from('torneio_inscricoes').select('*').eq('torneio_id', id).order('created_at'),
        supabase.from('torneio_jogos').select('*').eq('torneio_id', id).order('created_at'),
      ])
      setInscricoes((insc || []) as Inscricao[])
      setJogos((jgs || []) as JogoTorneioRow[])
    } else { setInscricoes([]); setJogos([]) }
  }, [torneioId])

  useEffect(() => { carregar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const torneio = torneios.find((t) => t.id === torneioId) || null
  const confirmadas = inscricoes.filter((i) => i.status === 'confirmada')
  const pendentes = inscricoes.filter((i) => i.status === 'pendente')
  const nomePorId = useMemo(() => {
    const mapa = new Map<string, string>()
    inscricoes.forEach((i) => mapa.set(i.id, i.clube_sorteado ? `${i.clube_sorteado} (${i.nome || i.usuario})` : (i.nome || i.usuario)))
    return mapa
  }, [inscricoes])

  async function criar() {
    if (!form.nome.trim()) return toast.error('Dá um nome pro torneio.')
    if (!ligaEscolhida) return toast.error('Escolhe uma liga.')
    const vagas = Number(form.vagas) || 16
    if (vagas > ligaEscolhida.clubes.length) {
      return toast.error(`${ligaEscolhida.nome} tem ${ligaEscolhida.clubes.length} clubes — vagas até esse número.`)
    }
    if (form.formato === 'copa_mundo' && vagas < 8) return toast.error('Copa do Mundo precisa de pelo menos 8 participantes.')
    setOcupado(true)
    try {
      const { data, error } = await supabase.from('torneios').insert({
        nome: form.nome.trim(), organizacao: 'ProLiga FC', modo: 'times_normais',
        vagas, taxa: Number(form.taxa) || 0,
        whatsapp_pagamento: form.whatsapp.trim() || null,
        fase: 'inscricoes', status: 'aberto', criado_por: sessao?.usuario,
        formato: form.formato, jogo: form.jogo, liga_nome: ligaEscolhida.nome,
        clubes_liga: ligaEscolhida.clubes,
      }).select().single()
      if (error) return toast.error('Não foi possível criar o torneio.')
      toast.success('Torneio criado! Inscrições abertas.')
      await carregar(data.id)
    } finally { setOcupado(false) }
  }

  async function decidirInscricao(insc: Inscricao, status: 'confirmada' | 'recusada') {
    setOcupado(true)
    try {
      const { error } = await supabase.from('torneio_inscricoes').update({ status }).eq('id', insc.id)
      if (error) return toast.error('Erro ao atualizar inscrição.')
      await carregar(torneioId)
    } finally { setOcupado(false) }
  }

  /** Sorteia os clubes da liga pros confirmados e gera os jogos do formato. */
  async function sortearEGerar() {
    if (!torneio) return
    const clubes = torneio.clubes_liga || []
    if (confirmadas.length < 2) return toast.error('Confirma pelo menos 2 participantes.')
    if (confirmadas.length > clubes.length) return toast.error(`Só ${clubes.length} clubes na liga pra ${confirmadas.length} participantes.`)
    if (torneio.formato === 'copa_mundo' && confirmadas.length < 8) return toast.error('Copa do Mundo precisa de pelo menos 8 confirmados.')
    if (jogos.length && !window.confirm('Já existem jogos. Sortear de novo apaga os jogos e o sorteio atual. Continuar?')) return
    setOcupado(true)
    try {
      const seed = `${torneio.id}:${Date.now()}`
      const participantes = confirmadas.map((i) => ({ id: i.id, nome: i.nome || i.usuario }))
      const sorteio = sortearClubes(participantes, clubes, seed)
      for (const s of sorteio) {
        await supabase.from('torneio_inscricoes')
          .update({ clube_sorteado: s.clube, grupo: null }).eq('id', s.participante_id)
      }
      await supabase.from('torneio_jogos').delete().eq('torneio_id', torneio.id)

      let gerados: JogoGerado[] = []
      let fase = ''
      if (torneio.formato === 'pontos_corridos') {
        gerados = gerarPontosCorridos(participantes, seed)
        fase = 'pontos_corridos'
      } else if (torneio.formato === 'mata_mata') {
        const ordem = embaralhar(participantes, `mm:${seed}`)
        const { jogos: jgs, avancamDireto } = gerarMataMata(ordem)
        gerados = jgs
        fase = jgs[0]?.fase || 'final'
        if (avancamDireto.length) {
          toast(`Bye pra ${avancamDireto.length} participante(s): avançam direto.`, { icon: '🎟️' })
          // Quem avançou direto entra na próxima fase junto dos vencedores:
          // guardamos a ordem no confronto via etapa dos jogos gerados depois.
          await supabase.from('torneio_sorteios').insert({
            torneio_id: torneio.id, tipo: 'bye_mata_mata',
            resultado: { avancamDireto, seed },
          }).then(() => {}, () => {})
        }
      } else {
        const { grupos, jogos: jgs } = gerarCopaMundoGrupos(participantes, seed)
        for (const g of grupos) {
          await supabase.from('torneio_inscricoes').update({ grupo: g.grupo }).eq('id', g.participante_id)
        }
        gerados = jgs
        fase = 'grupos'
      }
      const { error } = await supabase.from('torneio_jogos').insert(
        gerados.map((j) => ({
          torneio_id: torneio.id, fase: j.fase, grupo: j.grupo || null,
          confronto: j.confronto || null, etapa: j.etapa || (j.rodada ? `rodada_${j.rodada}` : null),
          mandante_id: j.mandante_id, visitante_id: j.visitante_id, status: 'agendado',
        })),
      )
      if (error) return toast.error('Erro ao gerar os jogos.')
      await supabase.from('torneio_sorteios').insert({
        torneio_id: torneio.id, tipo: 'clubes', resultado: { sorteio, seed },
      }).then(() => {}, () => {})
      await supabase.from('torneios').update({ fase }).eq('id', torneio.id)
      toast.success(`Clubes sorteados e ${gerados.length} jogos gerados!`)
      await carregar(torneio.id)
    } catch (e: any) {
      toast.error(e?.message || 'Erro no sorteio.')
    } finally { setOcupado(false) }
  }

  async function lancarPlacar(jogo: JogoTorneioRow) {
    const p = placares[jogo.id]
    const m = Number(p?.m), v = Number(p?.v)
    if (p?.m === '' || p?.v === '' || Number.isNaN(m) || Number.isNaN(v)) return toast.error('Preenche os dois placares.')
    let wo: string | null = null
    const ehMataMata = !['pontos_corridos', 'grupos'].includes(jogo.fase)
    if (ehMataMata && m === v) {
      const escolha = window.prompt(
        `Empate no mata-mata: quem venceu nos pênaltis?\n1 = ${nomePorId.get(jogo.mandante_id)}\n2 = ${nomePorId.get(jogo.visitante_id)}`,
      )
      if (escolha !== '1' && escolha !== '2') return toast.error('Placar não lançado: informa o vencedor dos pênaltis.')
      wo = escolha === '1' ? jogo.mandante_id : jogo.visitante_id
    }
    setOcupado(true)
    try {
      const { error } = await supabase.from('torneio_jogos')
        .update({ gols_mandante: m, gols_visitante: v, wo_vencedor_id: wo, status: 'finalizado' })
        .eq('id', jogo.id)
      if (error) return toast.error('Erro ao lançar placar.')
      toast.success('Placar lançado!')
      await carregar(torneioId)
    } finally { setOcupado(false) }
  }

  /** Avança: grupos da Copa → mata-mata; fase de mata-mata → próxima/final. */
  async function avancarFase() {
    if (!torneio) return
    setOcupado(true)
    try {
      const faseAtual = torneio.fase
      let novos: JogoGerado[] = []
      if (faseAtual === 'grupos') {
        const gruposJogos = jogos.filter((j) => j.fase === 'grupos')
        if (gruposJogos.some((j) => j.gols_mandante == null)) return toast.error('Faltam placares da fase de grupos.')
        const letras = [...new Set(confirmadas.map((i) => i.grupo).filter(Boolean))] as string[]
        const classificados: { id: string; nome: string; grupo: string; posicao: number }[] = []
        for (const letra of letras.sort()) {
          const membros = confirmadas.filter((i) => i.grupo === letra)
            .map((i) => ({ id: i.id, nome: i.nome || i.usuario, grupo: letra }))
          const tabela = tabelaTorneio(membros, gruposJogos.filter((j) => j.grupo === letra))
          tabela.slice(0, 2).forEach((linha, idx) => classificados.push({
            id: linha.id, nome: linha.nome, grupo: letra, posicao: idx + 1,
          }))
        }
        novos = cruzamentoCopaMundo(classificados)
      } else if (faseAtual === 'pontos_corridos') {
        if (jogos.some((j) => j.gols_mandante == null)) return toast.error('Faltam placares dos pontos corridos.')
        await supabase.from('torneios').update({ fase: 'encerrado', status: 'encerrado' }).eq('id', torneio.id)
        toast.success('Torneio encerrado — campeão é o 1º da tabela! 🏆')
        await carregar(torneio.id)
        return
      } else {
        const daFase = jogos.filter((j) => j.fase === faseAtual)
          .sort((a, b) => String(a.confronto).localeCompare(String(b.confronto)))
        const vencedores: { id: string; nome: string }[] = []
        for (const j of daFase) {
          const venc = vencedorJogoUnico(j)
          if (!venc) return toast.error('Falta placar (ou pênaltis) em jogo da fase atual.')
          vencedores.push({ id: venc, nome: nomePorId.get(venc) || venc })
        }
        // Bye da primeira fase entra agora, na frente dos vencedores.
        if (torneio.formato === 'mata_mata') {
          const { data: sorteios } = await supabase.from('torneio_sorteios')
            .select('*').eq('torneio_id', torneio.id).eq('tipo', 'bye_mata_mata')
            .order('created_at', { ascending: false }).limit(1)
          const byes: string[] = sorteios?.[0]?.resultado?.avancamDireto || []
          const jaJogaram = new Set(jogos.flatMap((j) => [j.mandante_id, j.visitante_id]))
          const pendentesBye = byes.filter((id) => !jaJogaram.has(id))
          if (pendentesBye.length) {
            vencedores.unshift(...pendentesBye.map((id) => ({ id, nome: nomePorId.get(id) || id })))
          }
        }
        if (vencedores.length === 1) {
          await supabase.from('torneios').update({ fase: 'encerrado', status: 'encerrado' }).eq('id', torneio.id)
          toast.success(`Campeão: ${vencedores[0].nome} 🏆`)
          await carregar(torneio.id)
          return
        }
        novos = proximaFaseMataMata(vencedores)
      }
      if (!novos.length) return toast.error('Nada pra gerar nesta fase.')
      const { error } = await supabase.from('torneio_jogos').insert(
        novos.map((j) => ({
          torneio_id: torneio.id, fase: j.fase, grupo: j.grupo || null,
          confronto: j.confronto || null, etapa: j.etapa || 'unico',
          mandante_id: j.mandante_id, visitante_id: j.visitante_id, status: 'agendado',
        })),
      )
      if (error) return toast.error('Erro ao gerar a próxima fase.')
      await supabase.from('torneios').update({ fase: novos[0].fase }).eq('id', torneio.id)
      toast.success(`Fase ${NOME_FASE[novos[0].fase] || novos[0].fase} gerada!`)
      await carregar(torneio.id)
    } finally { setOcupado(false) }
  }

  if (sessao && !ehAdminTorneio(sessao)) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0b0618] px-4 text-center text-white">
        <div>
          <p className="text-2xl font-black italic">Painel só do ADM de torneios</p>
          <Link href="/torneios" className="mt-4 inline-block rounded-full bg-violet-400 px-5 py-2.5 text-sm font-black text-black">Voltar pros torneios</Link>
        </div>
      </main>
    )
  }

  const tabela = torneio && (torneio.formato === 'pontos_corridos' || torneio.fase !== 'inscricoes')
    ? tabelaTorneio(
        confirmadas.map((i) => ({ id: i.id, nome: nomePorId.get(i.id) || i.usuario, grupo: i.grupo })),
        jogos.filter((j) => ['pontos_corridos', 'grupos'].includes(j.fase)),
      )
    : []

  return (
    <main className="min-h-screen bg-[#0b0618] text-white">
      <Toaster />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.35),transparent_55%)]" />
      <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/torneios" className="text-sm font-black text-white/60 hover:text-white">← Torneios</Link>
          <h1 className="text-2xl font-black italic">ADM · Torneios rápidos</h1>
        </header>

        <section className="mt-6 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-violet-300/30">
          <h2 className="text-xl font-black italic">Criar torneio rápido</h2>
          <p className="mt-1 text-sm font-bold text-white/60">
            Escolhe o jogo, a liga e o formato. Os clubes da liga são sorteados pros participantes — ninguém escolhe time.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input className={inputCls} placeholder="Nome do torneio (ex.: Copa Brasileirão)" value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              {(['efootball', 'eafc'] as const).map((j) => (
                <button key={j} onClick={() => setForm({ ...form, jogo: j, liga: (CATALOGO[j][0]?.nome || '') })}
                  className={`rounded-xl py-2.5 text-sm font-black ring-1 ${form.jogo === j ? 'bg-violet-400 text-black ring-violet-300' : 'bg-white/10 ring-white/20'}`}>
                  {NOME_JOGO[j]}
                </button>
              ))}
            </div>
            <select className={inputCls} value={form.liga} onChange={(e) => setForm({ ...form, liga: e.target.value })}>
              {ligasDoJogo.map((l) => (
                <option key={l.nome} value={l.nome}>{l.nome} · {l.clubes.length} clubes</option>
              ))}
            </select>
            <select className={inputCls} value={form.formato}
              onChange={(e) => setForm({ ...form, formato: e.target.value as FormatoTorneio })}>
              {(Object.keys(NOME_FORMATO) as FormatoTorneio[]).map((f) => (
                <option key={f} value={f}>{NOME_FORMATO[f]}</option>
              ))}
            </select>
            <input className={inputCls} type="number" min={2} placeholder="Participantes (vagas)" value={form.vagas}
              onChange={(e) => setForm({ ...form, vagas: e.target.value })} />
            <input className={inputCls} type="number" min={0} placeholder="Taxa R$ (0 = grátis)" value={form.taxa}
              onChange={(e) => setForm({ ...form, taxa: e.target.value })} />
            <input className={inputCls} placeholder="WhatsApp do ADM (pagamento/comprovante)" value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            <button onClick={criar} disabled={ocupado} className={btnCls}>Criar e abrir inscrições</button>
          </div>
          {ligaEscolhida && (
            <p className="mt-3 text-xs font-bold text-white/50">
              Clubes no sorteio: {ligaEscolhida.clubes.slice(0, 8).map((c) => c.nome).join(', ')}
              {ligaEscolhida.clubes.length > 8 ? ` e mais ${ligaEscolhida.clubes.length - 8}` : ''}
            </p>
          )}
        </section>

        {torneios.length > 0 && (
          <section className="mt-6 flex flex-wrap gap-2">
            {torneios.map((t) => (
              <button key={t.id} onClick={() => carregar(t.id)}
                className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${t.id === torneioId ? 'bg-violet-400 text-black ring-violet-300' : 'bg-white/10 ring-white/20'}`}>
                {t.nome}
              </button>
            ))}
          </section>
        )}

        {torneio && (
          <>
            <section className="mt-4 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
              <h2 className="text-2xl font-black italic">{torneio.nome}</h2>
              <p className="mt-1 text-sm font-bold text-white/65">
                {NOME_JOGO[torneio.jogo || ''] || ''} · {torneio.liga_nome} · {NOME_FORMATO[torneio.formato as FormatoTorneio] || torneio.formato}
                {' '}· {NOME_FASE[torneio.fase] || torneio.fase} · {confirmadas.length}/{torneio.vagas} confirmados
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={sortearEGerar} disabled={ocupado} className={btnCls}>
                  🎲 Sortear clubes e gerar jogos
                </button>
                {jogos.length > 0 && torneio.fase !== 'encerrado' && (
                  <button onClick={avancarFase} disabled={ocupado} className={btnGhost}>
                    Avançar fase →
                  </button>
                )}
              </div>

              {pendentes.length > 0 && (
                <div className="mt-5">
                  <h3 className="font-black">Inscrições pendentes ({pendentes.length})</h3>
                  <div className="mt-2 grid gap-2">
                    {pendentes.map((i) => (
                      <div key={i.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/30 p-3 text-sm font-bold ring-1 ring-white/10">
                        <span>{i.nome || i.usuario} {i.gamertag ? `· ${i.gamertag}` : ''} · código {i.codigo}</span>
                        <span className="ml-auto flex gap-2">
                          <button onClick={() => decidirInscricao(i, 'confirmada')} disabled={ocupado} className="rounded-full bg-emerald-400 px-3 py-1.5 text-black">Confirmar</button>
                          <button onClick={() => decidirInscricao(i, 'recusada')} disabled={ocupado} className="rounded-full bg-red-400 px-3 py-1.5 text-black">Recusar</button>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {confirmadas.length > 0 && (
                <div className="mt-5">
                  <h3 className="font-black">Participantes e clubes sorteados</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {confirmadas.map((i) => (
                      <div key={i.id} className="rounded-2xl bg-black/30 p-3 text-sm font-bold ring-1 ring-white/10">
                        {i.clube_sorteado ? <>🛡️ <span className="text-violet-200">{i.clube_sorteado}</span> · </> : ''}
                        {i.nome || i.usuario}{i.grupo ? ` · Grupo ${i.grupo}` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {tabela.length > 0 && jogos.some((j) => ['pontos_corridos', 'grupos'].includes(j.fase)) && (
              <section className="mt-4 overflow-x-auto rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
                <h3 className="font-black italic">Tabela</h3>
                <table className="mt-3 w-full text-left text-sm font-bold">
                  <thead className="text-white/50"><tr>
                    <th className="py-1 pr-2">#</th><th className="py-1 pr-2">Clube (jogador)</th>
                    <th className="py-1 pr-2">Pts</th><th className="py-1 pr-2">J</th><th className="py-1 pr-2">V</th>
                    <th className="py-1 pr-2">E</th><th className="py-1 pr-2">D</th><th className="py-1">SG</th>
                  </tr></thead>
                  <tbody>
                    {tabela.map((l, idx) => (
                      <tr key={l.id} className="border-t border-white/10">
                        <td className="py-1.5 pr-2">{idx + 1}</td>
                        <td className="py-1.5 pr-2">{l.nome}{l.grupo ? ` · ${l.grupo}` : ''}</td>
                        <td className="py-1.5 pr-2">{l.pts}</td><td className="py-1.5 pr-2">{l.j}</td>
                        <td className="py-1.5 pr-2">{l.v}</td><td className="py-1.5 pr-2">{l.e}</td>
                        <td className="py-1.5 pr-2">{l.d}</td><td className="py-1.5">{l.sg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {jogos.length > 0 && (
              <section className="mt-4 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
                <h3 className="font-black italic">Jogos ({jogos.length})</h3>
                <div className="mt-3 grid gap-2">
                  {jogos.map((j) => (
                    <div key={j.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/30 p-3 text-sm font-bold ring-1 ring-white/10">
                      <span className="text-[11px] font-black uppercase tracking-wider text-violet-300">
                        {NOME_FASE[j.fase] || j.fase}{j.grupo ? ` ${j.grupo}` : ''}{j.etapa?.startsWith('rodada_') ? ` · R${j.etapa.slice(7)}` : ''}
                      </span>
                      <span className="w-full sm:w-auto">{nomePorId.get(j.mandante_id) || '?'} × {nomePorId.get(j.visitante_id) || '?'}</span>
                      <span className="ml-auto flex items-center gap-1.5">
                        <input className="w-14 rounded-lg bg-white/10 px-2 py-1.5 text-center ring-1 ring-white/20"
                          type="number" min={0} placeholder={j.gols_mandante?.toString() ?? '-'}
                          value={placares[j.id]?.m ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: e.target.value, v: placares[j.id]?.v ?? '' } })} />
                        <span>×</span>
                        <input className="w-14 rounded-lg bg-white/10 px-2 py-1.5 text-center ring-1 ring-white/20"
                          type="number" min={0} placeholder={j.gols_visitante?.toString() ?? '-'}
                          value={placares[j.id]?.v ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: placares[j.id]?.m ?? '', v: e.target.value } })} />
                        <button onClick={() => lancarPlacar(j)} disabled={ocupado} className="rounded-full bg-violet-400 px-3 py-1.5 text-black">Lançar</button>
                      </span>
                      {j.gols_mandante != null && (
                        <span className="w-full text-xs text-emerald-300">
                          ✅ {j.gols_mandante} × {j.gols_visitante}{j.wo_vencedor_id ? ` · pênaltis: ${nomePorId.get(j.wo_vencedor_id)}` : ''}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}
