'use client'

// Painel do administrador FIFANIACOS — identidade própria de torneio
// individual, totalmente diferente do painel da Master Liga.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import type { Sessao } from '@/utils/sessao'
import {
  supabaseTorneio as supabase, ehAdminTorneio, sessaoAtual, formatarDataHora,
  NOME_MODO, NOME_FASE, type Torneio, type Inscricao, type JogoTorneioRow,
} from '@/utils/torneioClient'
import {
  tabelaTorneio, gerarNivelamento, dividirBlocos, sortearGrupos,
  cruzamentoMataMata, gerarIdaVolta, vencedorAgregado, precisaJogo3,
} from '@/utils/torneioRegras'

const inputCls = 'w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-fuchsia-300'
const btnCls = 'rounded-full bg-fuchsia-400 px-4 py-2.5 text-sm font-black text-black disabled:opacity-40'
const btnGhost = 'rounded-full bg-white/10 px-4 py-2.5 text-sm font-black ring-1 ring-white/20 disabled:opacity-40'

export default function AdminFifaniacosPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [torneioId, setTorneioId] = useState('')
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([])
  const [jogos, setJogos] = useState<JogoTorneioRow[]>([])
  const [sorteios, setSorteios] = useState<any[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [placares, setPlacares] = useState<Record<string, { m: string; v: string }>>({})
  const [promover, setPromover] = useState('')
  const [form, setForm] = useState({
    nome: '', modo: 'ultimate_team', vagas: '64', taxa: '35', whatsapp: '',
    prazo_inscricao: '', prazo_fase1: '', prazo_fase2: '', prazo_fase3: '',
  })

  const carregar = useCallback(async (idAtual?: string) => {
    const s = sessaoAtual()
    setSessao(s)
    const { data: ts } = await supabase.from('torneios').select('*').order('created_at', { ascending: false })
    const lista = (ts || []) as Torneio[]
    setTorneios(lista)
    const id = idAtual || torneioId || lista[0]?.id || ''
    if (!id) return
    setTorneioId(id)
    const [{ data: insc }, { data: js }, { data: sort }] = await Promise.all([
      supabase.from('torneio_inscricoes').select('*').eq('torneio_id', id).order('created_at'),
      supabase.from('torneio_jogos').select('*').eq('torneio_id', id).order('created_at'),
      supabase.from('torneio_sorteios').select('*').eq('torneio_id', id).order('created_at', { ascending: false }),
    ])
    setInscricoes((insc || []) as Inscricao[])
    setJogos((js || []) as JogoTorneioRow[])
    setSorteios(sort || [])
  }, [torneioId])

  useEffect(() => { carregar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const torneio = torneios.find((t) => t.id === torneioId)
  const confirmadas = useMemo(() => inscricoes.filter((i) => i.status === 'confirmada'), [inscricoes])
  const pendentes = inscricoes.filter((i) => i.status === 'pendente')
  const woPendentes = jogos.filter((j) => j.wo_manifestacao_por && !j.wo_decisao)
  const nomeDe = useCallback((id: string) => {
    const i = inscricoes.find((x) => x.id === id)
    return i?.gamertag || i?.nome || i?.usuario || '—'
  }, [inscricoes])
  const tabelaNivelamento = useMemo(() => tabelaTorneio(
    confirmadas.map((i) => ({ id: i.id, nome: i.gamertag || i.nome || i.usuario, pote: i.pote, bloco: i.bloco, grupo: i.grupo })),
    jogos.filter((j) => j.fase === 'nivelamento')
  ), [confirmadas, jogos])

  async function acao(fn: () => Promise<void>, sucesso: string) {
    if (ocupado) return
    setOcupado(true)
    try { await fn(); toast.success(sucesso); await carregar(torneioId) }
    catch (e: any) { toast.error(e?.message || 'Algo deu errado.') }
    finally { setOcupado(false) }
  }

  async function criarTorneio() {
    if (!form.nome.trim()) return toast.error('Dê um nome ao torneio.')
    await acao(async () => {
      const { data, error } = await supabase.from('torneios').insert({
        nome: form.nome.trim(), organizacao: 'FIFANIACOS', modo: form.modo,
        vagas: Number(form.vagas) || 64, taxa: Number(form.taxa) || 0,
        whatsapp_pagamento: form.whatsapp.trim() || null,
        prazo_inscricao: form.prazo_inscricao || null, prazo_fase1: form.prazo_fase1 || null,
        prazo_fase2: form.prazo_fase2 || null, prazo_fase3: form.prazo_fase3 || null,
        fase: 'inscricoes', status: 'aberto', criado_por: sessao?.usuario,
      }).select().single()
      if (error) throw error
      setTorneioId(data.id)
      setForm({ ...form, nome: '' })
    }, 'Torneio criado e aberto para inscrições!')
  }

  async function validarInscricao(i: Inscricao, status: 'confirmada' | 'recusada') {
    await acao(async () => {
      const { error } = await supabase.from('torneio_inscricoes').update({ status }).eq('id', i.id)
      if (error) throw error
    }, status === 'confirmada' ? 'Inscrição confirmada!' : 'Inscrição recusada.')
  }

  async function distribuirPotes() {
    await acao(async () => {
      const ordenados = [...confirmadas]
      for (let idx = 0; idx < ordenados.length; idx++) {
        const pote = (idx % 5) + 1
        const { error } = await supabase.from('torneio_inscricoes').update({ pote }).eq('id', ordenados[idx].id)
        if (error) throw error
      }
    }, 'Potes distribuídos (ajuste manual na lista, se quiser).')
  }

  async function definirPote(i: Inscricao, pote: string) {
    const { error } = await supabase.from('torneio_inscricoes').update({ pote: pote ? Number(pote) : null }).eq('id', i.id)
    if (error) return toast.error('Erro ao salvar pote.')
    await carregar(torneioId)
  }

  async function gerarFase1() {
    if (!torneio) return
    if (confirmadas.some((i) => !i.pote)) return toast.error('Distribua os potes antes de gerar o nivelamento.')
    await acao(async () => {
      await supabase.from('torneio_jogos').delete().eq('torneio_id', torneio.id).eq('fase', 'nivelamento')
      const pares = gerarNivelamento(confirmadas.map((i) => ({ id: i.id, nome: i.nome || i.usuario, pote: i.pote })))
      const { error } = await supabase.from('torneio_jogos').insert(pares.map((p) => ({
        torneio_id: torneio.id, fase: 'nivelamento', mandante_id: p.mandante_id, visitante_id: p.visitante_id,
        status: 'agendado', prazo: torneio.prazo_fase1,
      })))
      if (error) throw error
      await supabase.from('torneios').update({ fase: 'nivelamento' }).eq('id', torneio.id)
    }, 'Fase 1 gerada: 10 jogos por jogador.')
  }

  async function fecharFase1() {
    if (!torneio) return
    await acao(async () => {
      const blocos = dividirBlocos(tabelaNivelamento)
      for (const b of blocos) {
        const { error } = await supabase.from('torneio_inscricoes').update({ bloco: b.bloco, grupo: null }).eq('id', b.id)
        if (error) throw error
      }
      await supabase.from('torneios').update({ fase: 'grupos' }).eq('id', torneio.id)
    }, 'Blocos de 16 definidos pela campanha!')
  }

  async function sortearGruposBloco(bloco: number) {
    if (!torneio) return
    await acao(async () => {
      const doBloco = confirmadas.filter((i) => i.bloco === bloco)
      const seed = `${torneio.id}-${bloco}-${Date.now()}`
      const resultado = sortearGrupos(doBloco.map((i) => ({ id: i.id, nome: i.nome || i.usuario, bloco })), seed)
      await supabase.from('torneio_sorteios').insert({
        torneio_id: torneio.id, tipo: `grupos_bloco_${bloco}`,
        resultado: { seed, grupos: resultado.grupos },
        criado_por: sessao?.usuario,
      })
      for (const a of resultado.grupos) {
        await supabase.from('torneio_inscricoes').update({ grupo: a.grupo }).eq('id', a.id)
      }
      await supabase.from('torneio_jogos').delete().eq('torneio_id', torneio.id).eq('fase', 'grupos').eq('bloco', bloco)
      const { error } = await supabase.from('torneio_jogos').insert(resultado.jogos.map((j: any) => ({
        torneio_id: torneio.id, fase: 'grupos', bloco, grupo: j.grupo,
        mandante_id: j.mandante_id, visitante_id: j.visitante_id, status: 'agendado', prazo: torneio.prazo_fase2,
      })))
      if (error) throw error
    }, `Grupos do Bloco ${bloco} sorteados e registrados!`)
  }

  async function gerarMataMata(bloco: number) {
    if (!torneio) return
    await acao(async () => {
      const doBloco = confirmadas.filter((i) => i.bloco === bloco)
      const grupos = [...new Set(doBloco.map((i) => i.grupo).filter(Boolean))] as string[]
      const classificados: any[] = []
      grupos.forEach((g) => {
        const membros = doBloco.filter((i) => i.grupo === g)
        const tab = tabelaTorneio(
          membros.map((i) => ({ id: i.id, nome: i.nome || i.usuario, bloco, grupo: g })),
          jogos.filter((j) => j.fase === 'grupos' && j.bloco === bloco && j.grupo === g)
        )
        tab.slice(0, 2).forEach((l, idx) => classificados.push({ id: l.id, grupo: g, posicao: idx + 1, pts: l.pts, sg: l.sg, gp: l.gp }))
      })
      const confrontos = cruzamentoMataMata(classificados)
      const pares = gerarIdaVolta(confrontos, 'quartas')
      await supabase.from('torneio_jogos').delete().eq('torneio_id', torneio.id).eq('fase', 'mata_mata').eq('bloco', bloco)
      const { error } = await supabase.from('torneio_jogos').insert(pares.map((p: any) => ({
        torneio_id: torneio.id, fase: 'mata_mata', bloco, confronto: p.confronto, etapa: p.etapa,
        mandante_id: p.mandante_id, visitante_id: p.visitante_id, status: 'agendado', prazo: torneio.prazo_fase3,
      })))
      if (error) throw error
      await supabase.from('torneios').update({ fase: 'mata_mata' }).eq('id', torneio.id)
    }, `Mata-mata do Bloco ${bloco} gerado (quartas, ida e volta)!`)
  }

  async function avancarMataMata(bloco: number, etapaAtual: string, proxima: string) {
    if (!torneio) return
    await acao(async () => {
      const doBloco = jogos.filter((j) => j.fase === 'mata_mata' && j.bloco === bloco)
      const confrontos = [...new Set(doBloco.filter((j) => (j.confronto || '').startsWith(etapaAtual)).map((j) => j.confronto))] as string[]
      const vencedores: string[] = []
      for (const c of confrontos.sort()) {
        const js = doBloco.filter((j) => j.confronto === c)
        const v = vencedorAgregado(js as any)
        if (!v) throw new Error(`Confronto ${c} ainda sem vencedor (jogo 3 pendente?).`)
        vencedores.push(v)
      }
      const novos: any[] = []
      for (let i = 0; i + 1 < vencedores.length; i += 2) {
        novos.push({ confronto: `${proxima}_${i / 2 + 1}`, mandante_id: vencedores[i], visitante_id: vencedores[i + 1] })
      }
      const pares = gerarIdaVolta(novos, proxima)
      const { error } = await supabase.from('torneio_jogos').insert(pares.map((p: any) => ({
        torneio_id: torneio.id, fase: 'mata_mata', bloco, confronto: p.confronto, etapa: p.etapa,
        mandante_id: p.mandante_id, visitante_id: p.visitante_id, status: 'agendado', prazo: torneio.prazo_fase3,
      })))
      if (error) throw error
    }, `${proxima === 'semi' ? 'Semifinais' : 'Final'} do Bloco ${bloco} gerada(s)!`)
  }

  async function gerarJogo3(j: JogoTorneioRow) {
    if (!torneio) return
    await acao(async () => {
      const { error } = await supabase.from('torneio_jogos').insert({
        torneio_id: torneio.id, fase: 'mata_mata', bloco: j.bloco, confronto: j.confronto, etapa: 'jogo3',
        mandante_id: j.mandante_id, visitante_id: j.visitante_id, status: 'agendado', prazo: torneio.prazo_fase3,
      })
      if (error) throw error
    }, 'Jogo 3 de desempate gerado!')
  }

  async function salvarPlacar(j: JogoTorneioRow) {
    const p = placares[j.id]
    if (!p || p.m === '' || p.v === '') return toast.error('Preencha os dois placares.')
    await acao(async () => {
      const historico = [...(Array.isArray(j.historico) ? j.historico : []),
        { em: new Date().toISOString(), por: sessao?.usuario, acao: 'correcao_adm', gols_mandante: Number(p.m), gols_visitante: Number(p.v) }]
      const { error } = await supabase.from('torneio_jogos').update({
        gols_mandante: Number(p.m), gols_visitante: Number(p.v), status: 'jogado', historico,
      }).eq('id', j.id)
      if (error) throw error
    }, 'Placar salvo (histórico preservado).')
  }

  async function julgarWo(j: JogoTorneioRow, vencedorId: string | null) {
    await acao(async () => {
      const decisao = vencedorId
        ? `W.O. para ${nomeDe(vencedorId)}`
        : 'Sem manifestação válida: 0x0'
      const { error } = await supabase.from('torneio_jogos').update({
        status: vencedorId ? 'wo' : '0x0', wo_vencedor_id: vencedorId, wo_decisao: decisao,
        gols_mandante: vencedorId === j.mandante_id ? 1 : 0,
        gols_visitante: vencedorId === j.visitante_id ? 1 : 0,
      }).eq('id', j.id)
      if (error) throw error
    }, 'W.O. julgado e registrado.')
  }

  async function promoverAdmin() {
    const u = promover.trim().toLowerCase()
    if (!u) return
    await acao(async () => {
      const { data, error } = await supabase.from('usuarios').update({ papel_torneio: 'admin_fifaniacos' }).eq('usuario', u).select('usuario')
      if (error) throw error
      if (!data?.length) throw new Error('Usuário não encontrado (ele precisa criar a conta primeiro).')
      setPromover('')
    }, `${u} agora é ADM FIFANIACOS.`)
  }

  if (!ehAdminTorneio(sessao)) return (
    <main className="grid min-h-screen place-items-center bg-[#0b0618] px-4 text-white">
      <div className="text-center">
        <p className="text-4xl">🔒</p>
        <p className="mt-3 font-bold text-white/70">Painel restrito ao administrador FIFANIACOS.</p>
        <Link href="/torneios" className="mt-4 inline-block rounded-full bg-fuchsia-400 px-5 py-3 text-sm font-black text-black">Ir para Torneios</Link>
      </div>
    </main>
  )

  const blocos = [...new Set(confirmadas.map((i) => i.bloco).filter(Boolean))] as number[]

  return (
    <main className="min-h-screen bg-[#0b0618] text-white">
      <Toaster />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(217,70,239,0.28),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(139,92,246,0.22),transparent_45%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-14 pt-6 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/torneios" className="text-sm font-black text-white/60 hover:text-white">← Torneios</Link>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.35em] text-fuchsia-300">FIFANIACOS · administração</p>
            <h1 className="text-3xl font-black italic leading-none">Painel do Torneio</h1>
          </div>
          <span className="ml-auto rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/15">
            {sessao?.administrador ? 'ADM master' : 'ADM FIFANIACOS'} · {sessao?.usuario}
          </span>
        </header>

        {/* Criar torneio */}
        <section className="mt-8 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-fuchsia-300/25">
          <h2 className="text-xl font-black italic">➕ Novo torneio</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputCls} placeholder="Nome (ex.: Super 10 #11)" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <select className={inputCls} value={form.modo} onChange={(e) => setForm({ ...form, modo: e.target.value })}>
              <option value="ultimate_team" className="text-black">Ultimate Team</option>
              <option value="times_normais" className="text-black">Times Normais</option>
            </select>
            <input className={inputCls} type="number" placeholder="Vagas" value={form.vagas} onChange={(e) => setForm({ ...form, vagas: e.target.value })} />
            <input className={inputCls} type="number" placeholder="Taxa R$" value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} />
            <input className={inputCls} placeholder="WhatsApp de pagamento (DDD+número)" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            <label className="text-xs font-black text-white/60">Prazo inscrição<input className={inputCls} type="datetime-local" value={form.prazo_inscricao} onChange={(e) => setForm({ ...form, prazo_inscricao: e.target.value })} /></label>
            <label className="text-xs font-black text-white/60">Prazo Fase 1<input className={inputCls} type="datetime-local" value={form.prazo_fase1} onChange={(e) => setForm({ ...form, prazo_fase1: e.target.value })} /></label>
            <label className="text-xs font-black text-white/60">Prazo Fases 2/3<input className={inputCls} type="datetime-local" value={form.prazo_fase2} onChange={(e) => setForm({ ...form, prazo_fase2: e.target.value, prazo_fase3: e.target.value })} /></label>
          </div>
          <button onClick={criarTorneio} disabled={ocupado} className={`${btnCls} mt-4`}>Criar torneio</button>
        </section>

        {/* Seletor */}
        {torneios.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {torneios.map((t) => (
              <button key={t.id} onClick={() => carregar(t.id)}
                className={`rounded-full px-4 py-2 text-sm font-black ${t.id === torneioId ? 'bg-fuchsia-400 text-black' : 'bg-white/10 ring-1 ring-white/15'}`}>
                {t.nome} · {NOME_MODO[t.modo]}
              </button>
            ))}
          </div>
        )}

        {torneio && (
          <>
            <section className="mt-6 grid gap-3 sm:grid-cols-4">
              {[
                ['🏁 Fase atual', NOME_FASE[torneio.fase] || torneio.fase],
                ['✅ Confirmados', `${confirmadas.length}/${torneio.vagas}`],
                ['⏳ Pagamentos pendentes', String(pendentes.length)],
                ['⚖️ W.O. para julgar', String(woPendentes.length)],
              ].map(([r, v]) => (
                <div key={r} className="rounded-3xl bg-white/5 p-4 ring-1 ring-fuchsia-300/20">
                  <p className="text-[11px] font-black uppercase tracking-widest text-fuchsia-300">{r}</p>
                  <p className="mt-1 text-xl font-black">{v}</p>
                </div>
              ))}
            </section>

            {/* Inscritos e pagamentos */}
            <section className="mt-8 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
              <h2 className="text-xl font-black italic">🎟️ Inscritos e pagamentos</h2>
              <p className="mt-1 text-sm font-bold text-white/55">Jogador chama no WhatsApp com o código, manda o comprovante e você valida aqui.</p>
              <div className="mt-4 grid gap-2">
                {inscricoes.length === 0 && <p className="font-bold text-white/50">Nenhuma inscrição ainda.</p>}
                {inscricoes.map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/30 px-3 py-2.5 ring-1 ring-white/10">
                    <span className="font-black">{i.gamertag || i.nome || i.usuario}</span>
                    <span className="text-xs font-bold text-white/50">{i.usuario} · código {i.codigo}{i.contato ? ` · ${i.contato}` : ''}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-black ${i.status === 'confirmada' ? 'bg-emerald-400/20 text-emerald-200' : i.status === 'pendente' ? 'bg-yellow-400/20 text-yellow-200' : 'bg-red-400/20 text-red-200'}`}>{i.status}</span>
                    {i.status === 'confirmada' && (
                      <select value={i.pote ?? ''} onChange={(e) => definirPote(i, e.target.value)}
                        className="rounded-full bg-white/10 px-2 py-1 text-xs font-black ring-1 ring-white/20">
                        <option value="" className="text-black">Sem pote</option>
                        {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p} className="text-black">Pote {p}</option>)}
                      </select>
                    )}
                    {i.bloco && <span className="text-xs font-black text-violet-300">Bloco {i.bloco}{i.grupo ? ` · Grupo ${i.grupo}` : ''}</span>}
                    {i.status === 'pendente' && (
                      <span className="ml-auto flex gap-2">
                        <button onClick={() => validarInscricao(i, 'confirmada')} disabled={ocupado} className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-black text-black">✅ Validar pagamento</button>
                        <button onClick={() => validarInscricao(i, 'recusada')} disabled={ocupado} className="rounded-full bg-red-400/20 px-3 py-1.5 text-xs font-black text-red-200 ring-1 ring-red-300/40">Recusar</button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Fases */}
            <section className="mt-6 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
              <h2 className="text-xl font-black italic">🏁 Comando das fases</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={distribuirPotes} disabled={ocupado || !confirmadas.length} className={btnGhost}>🎲 Distribuir potes</button>
                <button onClick={gerarFase1} disabled={ocupado || !confirmadas.length} className={btnCls}>▶️ Gerar Fase 1 · Nivelamento</button>
                <button onClick={fecharFase1} disabled={ocupado || torneio.fase !== 'nivelamento'} className={btnCls}>🧱 Fechar Fase 1 → Blocos de 16</button>
                {blocos.map((b) => (
                  <span key={b} className="flex flex-wrap gap-2">
                    <button onClick={() => sortearGruposBloco(b)} disabled={ocupado} className={btnGhost}>👥 Sortear grupos · Bloco {b}</button>
                    <button onClick={() => gerarMataMata(b)} disabled={ocupado} className={btnGhost}>⚔️ Mata-mata · Bloco {b}</button>
                    <button onClick={() => avancarMataMata(b, 'quartas', 'semi')} disabled={ocupado} className={btnGhost}>Semis · Bloco {b}</button>
                    <button onClick={() => avancarMataMata(b, 'semi', 'final')} disabled={ocupado} className={btnGhost}>Final · Bloco {b}</button>
                  </span>
                ))}
              </div>
              {sorteios.length > 0 && (
                <p className="mt-3 text-xs font-bold text-white/50">
                  Sorteios registrados: {sorteios.map((s) => `${s.tipo} (${formatarDataHora(s.created_at)})`).join(' · ')}
                </p>
              )}
            </section>

            {/* Tabela nivelamento */}
            {jogos.some((j) => j.fase === 'nivelamento') && (
              <section className="mt-6">
                <h2 className="text-xl font-black italic">📊 Tabela do nivelamento</h2>
                <div className="mt-3 overflow-x-auto rounded-3xl bg-white/5 ring-1 ring-white/10">
                  <table className="w-full text-left text-sm font-bold">
                    <thead className="text-white/50"><tr>{['#', 'Jogador', 'Pote', 'Pts', 'J', 'V', 'E', 'D', 'SG', 'GP', 'W.O.'].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr></thead>
                    <tbody>
                      {tabelaNivelamento.map((l, idx) => (
                        <tr key={l.id} className="border-t border-white/5">
                          <td className="px-3 py-2.5">{idx + 1}</td><td className="px-3 py-2.5">{l.nome}</td>
                          <td className="px-3 py-2.5">{l.pote ?? '—'}</td><td className="px-3 py-2.5">{l.pts}</td>
                          <td className="px-3 py-2.5">{l.j}</td><td className="px-3 py-2.5">{l.v}</td>
                          <td className="px-3 py-2.5">{l.e}</td><td className="px-3 py-2.5">{l.d}</td>
                          <td className="px-3 py-2.5">{l.sg}</td><td className="px-3 py-2.5">{l.gp}</td>
                          <td className="px-3 py-2.5">{l.wo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Jogos e W.O. */}
            <section className="mt-8">
              <h2 className="text-xl font-black italic">⚽ Jogos, placares e W.O.</h2>
              <div className="mt-3 grid gap-3">
                {jogos.length === 0 && <p className="rounded-3xl bg-white/5 p-6 font-bold text-white/60 ring-1 ring-white/10">Nenhum jogo gerado ainda.</p>}
                {jogos.map((j) => {
                  const confrontoJogos = j.confronto ? jogos.filter((x) => x.confronto === j.confronto && x.bloco === j.bloco) : []
                  const pedeJogo3 = j.fase === 'mata_mata' && j.etapa === 'volta' && precisaJogo3(confrontoJogos as any)
                    && !confrontoJogos.some((x) => x.etapa === 'jogo3')
                  return (
                    <article key={j.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-black text-white/55">
                        <span className="rounded-full bg-fuchsia-400/20 px-2.5 py-1 text-fuchsia-200">{j.fase}{j.bloco ? ` · Bloco ${j.bloco}` : ''}{j.grupo ? ` · Grupo ${j.grupo}` : ''}{j.confronto ? ` · ${j.confronto}` : ''}{j.etapa ? ` · ${j.etapa}` : ''}</span>
                        <span>⏰ até {formatarDataHora(j.prazo)}</span>
                        <span className="ml-auto">{j.status}</span>
                      </div>
                      <p className="mt-2 text-center text-lg font-black">
                        {nomeDe(j.mandante_id)} <span className="text-fuchsia-300">{j.gols_mandante ?? '–'} × {j.gols_visitante ?? '–'}</span> {nomeDe(j.visitante_id)}
                      </p>
                      {j.foto_url && <img src={j.foto_url} alt="Foto do placar" className="mx-auto mt-2 max-h-44 rounded-2xl ring-1 ring-white/15" />}
                      {j.wo_manifestacao_por && !j.wo_decisao && (
                        <div className="mt-3 rounded-2xl bg-yellow-400/10 p-3 text-sm font-bold text-yellow-100 ring-1 ring-yellow-300/30">
                          ⚖️ W.O. manifestado por {nomeDe(j.wo_manifestacao_por)}: “{j.wo_motivo}”
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button onClick={() => julgarWo(j, j.mandante_id)} disabled={ocupado} className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-black text-black">W.O. p/ {nomeDe(j.mandante_id)}</button>
                            <button onClick={() => julgarWo(j, j.visitante_id)} disabled={ocupado} className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-black text-black">W.O. p/ {nomeDe(j.visitante_id)}</button>
                            <button onClick={() => julgarWo(j, null)} disabled={ocupado} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/25">0x0</button>
                          </div>
                        </div>
                      )}
                      {j.wo_decisao && <p className="mt-2 text-center text-sm font-bold text-white/65">⚖️ {j.wo_decisao}</p>}
                      {pedeJogo3 && (
                        <div className="mt-3 text-center">
                          <button onClick={() => gerarJogo3(j)} disabled={ocupado} className={btnCls}>Agregado empatado — gerar Jogo 3</button>
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <input type="number" min={0} className="w-16 rounded-xl bg-white/10 px-2 py-2 text-center font-black ring-1 ring-white/20" placeholder="0"
                          value={placares[j.id]?.m ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: e.target.value, v: placares[j.id]?.v ?? '' } })} />
                        <span className="font-black text-white/50">×</span>
                        <input type="number" min={0} className="w-16 rounded-xl bg-white/10 px-2 py-2 text-center font-black ring-1 ring-white/20" placeholder="0"
                          value={placares[j.id]?.v ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: placares[j.id]?.m ?? '', v: e.target.value } })} />
                        <button onClick={() => salvarPlacar(j)} disabled={ocupado} className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">Salvar/corrigir placar</button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          </>
        )}

        {sessao?.administrador && (
          <section className="mt-8 rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-white/10">
            <h2 className="text-xl font-black italic">👑 Acesso ADM FIFANIACOS</h2>
            <p className="mt-1 text-sm font-bold text-white/55">A pessoa cria a conta em Torneios e você promove o usuário aqui. Ela não acessa as ligas da Master Liga.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input className={`${inputCls} max-w-xs`} placeholder="Usuário a promover" value={promover} onChange={(e) => setPromover(e.target.value)} />
              <button onClick={promoverAdmin} disabled={ocupado} className={btnCls}>Promover a ADM FIFANIACOS</button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
