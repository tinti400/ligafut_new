'use client'

// Painel ADM dos torneios rápidos — padrão premium limpo, igual à entrada:
// lista de torneios com status, criação em passos simples
// (jogo → liga → formato → participantes → revisão/sorteio) e gestão
// por abas (inscritos, jogos, tabela), pouca informação por tela.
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
import EscudoClube from '@/components/EscudoClube'

type LigaCatalogo = { nome: string; clubes: { nome: string; jogadores: number; overall: number }[] }
const CATALOGO = catalogo as unknown as Record<string, LigaCatalogo[]>

const FORMATOS: { id: FormatoTorneio; titulo: string; texto: string; icone: string }[] = [
  { id: 'pontos_corridos', titulo: 'Pontos corridos', texto: 'Todos contra todos. Campeão é o 1º da tabela.', icone: '🏁' },
  { id: 'mata_mata', titulo: 'Mata-mata', texto: 'Jogo único, perdeu tá fora. Empate vai pros pênaltis.', icone: '⚔️' },
  { id: 'copa_mundo', titulo: 'Sistema Copa do Mundo', texto: 'Grupos de 4, os 2 primeiros avançam pro mata-mata.', icone: '🌎' },
]

const PASSOS = ['Jogo', 'Liga', 'Formato', 'Participantes', 'Revisão']

const inputCls = 'w-full rounded-2xl bg-black/40 px-4 py-3 text-base font-bold text-white placeholder:text-white/35 ring-1 ring-white/15 outline-none transition focus:ring-2 focus:ring-fuchsia-300'
const btnPrimario = 'rounded-full bg-gradient-to-r from-fuchsia-400 to-violet-400 px-6 py-3 text-sm font-black text-black shadow-[0_16px_40px_-16px_rgba(217,70,239,0.8)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40'
const btnGhost = 'rounded-full bg-white/5 px-5 py-3 text-sm font-black ring-1 ring-white/20 transition hover:bg-white/10 active:scale-[0.99] disabled:opacity-40'
const cardCls = 'rounded-3xl bg-white/[0.04] ring-1 ring-white/10 backdrop-blur'

function statusTorneio(t: Torneio): { rotulo: string; classe: string } {
  if (t.fase === 'encerrado' || t.status === 'encerrado')
    return { rotulo: 'Encerrado', classe: 'bg-white/10 text-white/60 ring-white/20' }
  if (t.fase === 'inscricoes')
    return { rotulo: 'Inscrições abertas', classe: 'bg-emerald-400/15 text-emerald-300 ring-emerald-300/40' }
  return { rotulo: NOME_FASE[t.fase] || 'Em andamento', classe: 'bg-fuchsia-400/15 text-fuchsia-300 ring-fuchsia-300/40' }
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function AdminTorneiosPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [torneioId, setTorneioId] = useState('')
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([])
  const [jogos, setJogos] = useState<JogoTorneioRow[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [placares, setPlacares] = useState<Record<string, { m: string; v: string }>>({})
  const [vista, setVista] = useState<'lista' | 'criar' | 'gestao'>('lista')
  const [passo, setPasso] = useState(1)
  const [aba, setAba] = useState<'inscritos' | 'jogos' | 'tabela'>('inscritos')
  const [filtroJogos, setFiltroJogos] = useState<'pendentes' | 'finalizados' | 'todos'>('pendentes')
  const [buscaLiga, setBuscaLiga] = useState('')
  const [fotoAberta, setFotoAberta] = useState<string | null>(null)
  const [form, setForm] = useState({
    nome: '', jogo: 'efootball', liga: 'Brasileirão',
    formato: 'copa_mundo' as FormatoTorneio, vagas: '16', taxa: '0', whatsapp: '',
  })

  const ligasDoJogo = CATALOGO[form.jogo] || []
  const ligaEscolhida = ligasDoJogo.find((l) => l.nome === form.liga) || ligasDoJogo[0]
  const ligasFiltradas = ligasDoJogo.filter((l) => semAcento(l.nome).includes(semAcento(buscaLiga)))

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
  const recusadas = inscricoes.filter((i) => i.status === 'recusada')
  const woPendentes = jogos.filter((j) => j.wo_manifestacao_por && !j.wo_decisao)
  const jogosSemPlacar = jogos.filter((j) => j.gols_mandante == null && j.status !== 'wo')
  const clubePorId = useMemo(() => {
    const mapa = new Map<string, string | null>()
    inscricoes.forEach((i) => mapa.set(i.id, i.clube_sorteado || null))
    return mapa
  }, [inscricoes])
  const nomePorId = useMemo(() => {
    const mapa = new Map<string, string>()
    inscricoes.forEach((i) => mapa.set(i.id, i.clube_sorteado ? `${i.clube_sorteado} (${i.nome || i.usuario})` : (i.nome || i.usuario)))
    return mapa
  }, [inscricoes])

  function abrirGestao(id: string) {
    setAba('inscritos')
    setVista('gestao')
    carregar(id)
  }

  function validarPasso(): boolean {
    if (passo === 2 && !ligaEscolhida) { toast.error('Escolhe uma liga.'); return false }
    if (passo === 4) {
      if (!form.nome.trim()) { toast.error('Dá um nome pro torneio.'); return false }
      const vagas = Number(form.vagas) || 0
      if (vagas < 2) { toast.error('Pelo menos 2 participantes.'); return false }
      if (ligaEscolhida && vagas > ligaEscolhida.clubes.length) {
        toast.error(`${ligaEscolhida.nome} tem ${ligaEscolhida.clubes.length} clubes — vagas até esse número.`)
        return false
      }
      if (form.formato === 'copa_mundo' && vagas < 8) {
        toast.error('Copa do Mundo precisa de pelo menos 8 participantes.')
        return false
      }
    }
    return true
  }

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
      setPasso(1)
      setAba('inscritos')
      setVista('gestao')
      await carregar(data.id)
    } finally { setOcupado(false) }
  }

  async function decidirInscricao(insc: Inscricao, status: 'confirmada' | 'recusada') {
    setOcupado(true)
    try {
      const { error } = await supabase.from('torneio_inscricoes').update({ status }).eq('id', insc.id)
      if (error) return toast.error('Erro ao atualizar inscrição.')
      toast.success(status === 'confirmada' ? 'Inscrição confirmada!' : 'Inscrição recusada.')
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
      setAba('jogos')
      await carregar(torneio.id)
    } catch (e: any) {
      toast.error(e?.message || 'Erro no sorteio.')
    } finally { setOcupado(false) }
  }

  async function lancarPlacar(jogo: JogoTorneioRow) {
    const p = placares[jogo.id]
    const m = Number(p?.m), v = Number(p?.v)
    if (p?.m === '' || p?.v === '' || p?.m == null || p?.v == null || Number.isNaN(m) || Number.isNaN(v)) return toast.error('Preenche os dois placares.')
    let wo: string | null = jogo.wo_vencedor_id || null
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
        .update({ gols_mandante: m, gols_visitante: v, wo_vencedor_id: wo, status: 'jogado' })
        .eq('id', jogo.id)
      if (error) return toast.error('Erro ao lançar placar.')
      toast.success('Placar lançado!')
      await carregar(torneioId)
    } finally { setOcupado(false) }
  }

  /** Julga manifestação de W.O.: vitória 3×0 pro vencedor ou recusa. */
  async function julgarWo(jogo: JogoTorneioRow, vencedorId: string | null) {
    setOcupado(true)
    try {
      const dados = vencedorId
        ? {
            status: 'wo', wo_vencedor_id: vencedorId,
            gols_mandante: vencedorId === jogo.mandante_id ? 3 : 0,
            gols_visitante: vencedorId === jogo.visitante_id ? 3 : 0,
            wo_decisao: `W.O. julgado pelo ADM: vitória de ${nomePorId.get(vencedorId) || 'vencedor'} por 3×0.`,
          }
        : {
            wo_manifestacao_por: null, wo_motivo: null,
            wo_decisao: 'Manifestação de W.O. recusada pelo ADM — jogo segue valendo.',
          }
      const { error } = await supabase.from('torneio_jogos').update(dados).eq('id', jogo.id)
      if (error) return toast.error('Erro ao julgar o W.O.')
      toast.success(vencedorId ? 'W.O. julgado: 3×0 lançado.' : 'Manifestação recusada.')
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
      <main className="relative grid min-h-svh place-items-center overflow-hidden bg-[#0b0618] px-4 text-center text-white">
        <img src="/modo-torneios.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0618] via-[#0b0618]/70 to-transparent" aria-hidden />
        <div className="relative">
          <p className="text-3xl font-black uppercase italic">Painel só do ADM</p>
          <p className="mt-2 text-sm font-bold text-white/70">Torneios rápidos são criados e geridos pelo administrador.</p>
          <Link href="/torneios" className={`mt-5 inline-block ${btnPrimario}`}>Voltar pros torneios</Link>
        </div>
      </main>
    )
  }

  const tabela = torneio && jogos.some((j) => ['pontos_corridos', 'grupos'].includes(j.fase))
    ? tabelaTorneio(
        confirmadas.map((i) => ({ id: i.id, nome: nomePorId.get(i.id) || i.usuario, grupo: i.grupo })),
        jogos.filter((j) => ['pontos_corridos', 'grupos'].includes(j.fase)),
      )
    : []

  const jogosVisiveis = jogos.filter((j) => {
    if (filtroJogos === 'pendentes') return j.gols_mandante == null || (j.wo_manifestacao_por && !j.wo_decisao)
    if (filtroJogos === 'finalizados') return j.gols_mandante != null
    return true
  }).sort((a, b) =>
    Number(!!(b.wo_manifestacao_por && !b.wo_decisao)) - Number(!!(a.wo_manifestacao_por && !a.wo_decisao)))

  // Próxima ação óbvia da gestão, conforme o estado do torneio.
  const proximaAcao = !torneio || torneio.fase === 'encerrado' ? null
    : pendentes.length > 0
      ? { texto: `${pendentes.length} inscrição(ões) aguardando confirmação`, botao: 'Validar inscritos', acao: () => setAba('inscritos') }
      : woPendentes.length > 0
        ? { texto: `${woPendentes.length} W.O. aguardando julgamento`, botao: 'Julgar W.O.', acao: () => { setAba('jogos'); setFiltroJogos('pendentes') } }
        : jogos.length === 0
          ? { texto: `${confirmadas.length} confirmado(s) — pronto pro sorteio`, botao: '🎲 Sortear clubes e gerar jogos', acao: sortearEGerar }
          : jogosSemPlacar.length > 0
            ? { texto: `${jogosSemPlacar.length} jogo(s) sem placar`, botao: 'Ver jogos', acao: () => { setAba('jogos'); setFiltroJogos('pendentes') } }
            : { texto: 'Fase completa — pode avançar', botao: 'Avançar fase →', acao: avancarFase }

  return (
    <main className="relative min-h-svh overflow-hidden bg-[#0b0618] text-white antialiased">
      <Toaster />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[26rem]" aria-hidden>
        <img src="/modo-torneios.webp" alt="" className="h-full w-full object-cover object-[80%_center] opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0618]/60 via-[#0b0618]/55 to-[#0b0618]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_60%_at_85%_0%,rgba(217,70,239,0.28),transparent_65%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6 sm:pt-5">
        <header className="flex items-center gap-3">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC"
            className="h-11 w-11 rounded-xl object-cover shadow-[0_0_36px_rgba(234,179,8,0.45)] ring-1 ring-yellow-300/70" />
          <div className="leading-none">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-fuchsia-300">ADM · Torneios Rápidos</p>
            <h1 className="mt-1 text-2xl font-black uppercase italic tracking-tight drop-shadow sm:text-3xl">
              {vista === 'criar' ? 'Novo torneio' : vista === 'gestao' && torneio ? torneio.nome : 'Meus torneios'}
            </h1>
          </div>
          <Link href="/torneios"
            className="ml-auto rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/20 backdrop-blur transition hover:bg-white/10">
            ← Torneios
          </Link>
        </header>

        {/* ── Lista de torneios ─────────────────────────────── */}
        {vista === 'lista' && (
          <section className="mt-8">
            <button onClick={() => { setPasso(1); setVista('criar') }}
              className="group relative block w-full overflow-hidden rounded-3xl text-left ring-1 ring-fuchsia-300/40 shadow-[0_24px_60px_-24px_rgba(217,70,239,0.55)] transition hover:ring-fuchsia-300/80 active:scale-[0.99]">
              <img src="/modo-torneios.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[82%_center] transition duration-700 group-hover:scale-[1.05]" aria-hidden />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-transparent" aria-hidden />
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-fuchsia-400 to-violet-400" aria-hidden />
              <div className="relative flex min-h-[9.5rem] flex-col justify-end p-5 sm:p-6">
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-fuchsia-300">Torneio rápido</p>
                <p className="mt-1 text-3xl font-black uppercase italic leading-none drop-shadow">Criar torneio</p>
                <p className="mt-2 text-sm font-semibold text-white/85">Jogo, liga, formato — clube sorteado pra cada um.</p>
              </div>
              <span className="absolute bottom-5 right-5 grid h-11 w-11 place-items-center rounded-full bg-fuchsia-400 text-2xl font-black text-fuchsia-950 shadow-lg transition group-hover:translate-x-1" aria-hidden>+</span>
            </button>

            {torneios.length === 0 ? (
              <p className="mt-8 text-center text-sm font-bold text-white/55">
                Nenhum torneio ainda. Cria o primeiro aqui em cima. 👆
              </p>
            ) : (
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {torneios.map((t) => {
                  const st = statusTorneio(t)
                  return (
                    <button key={t.id} onClick={() => abrirGestao(t.id)}
                      className={`${cardCls} group relative overflow-hidden p-5 text-left transition hover:-translate-y-0.5 hover:ring-fuchsia-300/50 active:scale-[0.99]`}>
                      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-fuchsia-400/70 to-violet-400/70" aria-hidden />
                      <span className={`inline-block rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest ring-1 ${st.classe}`}>
                        {st.rotulo}
                      </span>
                      <p className="mt-3 text-xl font-black uppercase italic leading-tight">{t.nome}</p>
                      <p className="mt-1.5 text-sm font-bold text-white/60">
                        {NOME_JOGO[t.jogo || ''] || ''}{t.liga_nome ? ` · ${t.liga_nome}` : ''}
                        {t.formato ? ` · ${NOME_FORMATO[t.formato as FormatoTorneio] || t.formato}` : ''}
                      </p>
                      <p className="mt-3 flex items-center gap-2 text-sm font-black text-white/80">
                        <span>{t.vagas} vagas</span>
                        <span className="text-white/30" aria-hidden>·</span>
                        <span>{Number(t.taxa) > 0 ? `R$ ${Number(t.taxa).toFixed(2).replace('.', ',')}` : 'Grátis'}</span>
                        <span className="ml-auto grid h-8 w-8 place-items-center rounded-full bg-white/10 ring-1 ring-white/20 transition group-hover:translate-x-0.5" aria-hidden>→</span>
                      </p>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* ── Criar em passos ───────────────────────────────── */}
        {vista === 'criar' && (
          <section className="mt-8">
            <ol className="flex items-center gap-1.5" aria-label="Passos da criação">
              {PASSOS.map((nome, idx) => {
                const n = idx + 1
                return (
                  <li key={nome} className="flex flex-1 items-center gap-1.5">
                    <button onClick={() => n < passo && setPasso(n)} disabled={n >= passo}
                      className={`flex min-w-0 items-center gap-2 rounded-full px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wide ring-1 transition sm:px-3 ${
                        n === passo ? 'bg-fuchsia-400 text-black ring-fuchsia-300'
                          : n < passo ? 'bg-fuchsia-400/15 text-fuchsia-300 ring-fuchsia-300/40'
                            : 'bg-white/5 text-white/40 ring-white/10'}`}>
                      <span aria-hidden>{n < passo ? '✓' : n}</span>
                      <span className="hidden truncate sm:inline">{nome}</span>
                    </button>
                    {n < PASSOS.length && <span className="h-px flex-1 bg-white/15" aria-hidden />}
                  </li>
                )
              })}
            </ol>

            <div className={`${cardCls} mt-5 p-5 sm:p-7`}>
              {passo === 1 && (
                <>
                  <h2 className="text-2xl font-black uppercase italic">Qual é o jogo?</h2>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {(['efootball', 'eafc'] as const).map((j) => (
                      <button key={j}
                        onClick={() => setForm({ ...form, jogo: j, liga: CATALOGO[j]?.find((l) => l.nome === 'Brasileirão')?.nome || CATALOGO[j][0]?.nome || '' })}
                        className={`rounded-3xl p-6 text-left ring-1 transition active:scale-[0.99] ${
                          form.jogo === j
                            ? 'bg-gradient-to-br from-fuchsia-400/25 to-violet-400/10 ring-2 ring-fuchsia-300'
                            : 'bg-black/30 ring-white/10 hover:ring-white/30'}`}>
                        <p className="text-3xl font-black uppercase italic">{NOME_JOGO[j]}</p>
                        <p className="mt-1 text-sm font-bold text-white/60">
                          {(CATALOGO[j] || []).length} ligas · {(CATALOGO[j] || []).reduce((s, l) => s + l.clubes.length, 0)} clubes
                        </p>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {passo === 2 && (
                <>
                  <h2 className="text-2xl font-black uppercase italic">Qual liga?</h2>
                  <p className="mt-1 text-sm font-bold text-white/60">Os clubes dela entram no sorteio.</p>
                  <input className={`${inputCls} mt-4`} placeholder="🔎 Buscar liga…" value={buscaLiga}
                    onChange={(e) => setBuscaLiga(e.target.value)} />
                  <div className="mt-3 grid max-h-[22rem] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {ligasFiltradas.map((l) => (
                      <button key={l.nome} onClick={() => setForm({ ...form, liga: l.nome })}
                        className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-black ring-1 transition active:scale-[0.99] ${
                          form.liga === l.nome
                            ? 'bg-fuchsia-400 text-black ring-fuchsia-300'
                            : 'bg-black/30 ring-white/10 hover:ring-white/30'}`}>
                        <span className="min-w-0 flex-1 truncate">{l.nome}</span>
                        <span className={`shrink-0 text-xs ${form.liga === l.nome ? 'text-black/60' : 'text-white/45'}`}>
                          {l.clubes.length} clubes
                        </span>
                      </button>
                    ))}
                    {ligasFiltradas.length === 0 && (
                      <p className="py-6 text-center text-sm font-bold text-white/50 sm:col-span-2">Nenhuma liga com esse nome.</p>
                    )}
                  </div>
                  {ligaEscolhida && (
                    <p className="mt-3 text-xs font-bold text-white/50">
                      No sorteio: {ligaEscolhida.clubes.slice(0, 8).map((c) => c.nome).join(', ')}
                      {ligaEscolhida.clubes.length > 8 ? ` e mais ${ligaEscolhida.clubes.length - 8}` : ''}
                    </p>
                  )}
                </>
              )}

              {passo === 3 && (
                <>
                  <h2 className="text-2xl font-black uppercase italic">Qual formato?</h2>
                  <div className="mt-5 grid gap-3">
                    {FORMATOS.map((f) => (
                      <button key={f.id} onClick={() => setForm({ ...form, formato: f.id })}
                        className={`flex items-center gap-4 rounded-3xl p-5 text-left ring-1 transition active:scale-[0.99] ${
                          form.formato === f.id
                            ? 'bg-gradient-to-br from-fuchsia-400/25 to-violet-400/10 ring-2 ring-fuchsia-300'
                            : 'bg-black/30 ring-white/10 hover:ring-white/30'}`}>
                        <span className="text-3xl" aria-hidden>{f.icone}</span>
                        <span>
                          <span className="block text-lg font-black uppercase italic">{f.titulo}</span>
                          <span className="mt-0.5 block text-sm font-bold text-white/60">{f.texto}</span>
                        </span>
                        {form.formato === f.id && <span className="ml-auto text-xl text-fuchsia-300" aria-hidden>✓</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {passo === 4 && (
                <>
                  <h2 className="text-2xl font-black uppercase italic">Participantes</h2>
                  <div className="mt-5 grid gap-4">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-white/55">Nome do torneio</span>
                      <input className={inputCls} placeholder="Ex.: Copa Brasileirão" value={form.nome}
                        onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                    </label>
                    <div>
                      <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-white/55">
                        Vagas{ligaEscolhida ? ` (máx. ${ligaEscolhida.clubes.length} clubes)` : ''}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {[8, 16, 32].map((n) => (
                          <button key={n} onClick={() => setForm({ ...form, vagas: String(n) })}
                            className={`rounded-full px-5 py-2.5 text-sm font-black ring-1 transition active:scale-[0.99] ${
                              form.vagas === String(n) ? 'bg-fuchsia-400 text-black ring-fuchsia-300' : 'bg-black/30 ring-white/15 hover:ring-white/35'}`}>
                            {n}
                          </button>
                        ))}
                        <input className="w-24 rounded-2xl bg-black/40 px-4 py-2.5 text-center text-base font-bold ring-1 ring-white/15 outline-none focus:ring-2 focus:ring-fuchsia-300"
                          type="number" min={2} value={form.vagas} aria-label="Número de vagas"
                          onChange={(e) => setForm({ ...form, vagas: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-white/55">Taxa R$ (0 = grátis)</span>
                        <input className={inputCls} type="number" min={0} value={form.taxa}
                          onChange={(e) => setForm({ ...form, taxa: e.target.value })} />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-white/55">WhatsApp do ADM</span>
                        <input className={inputCls} placeholder="Pagamento / comprovante" value={form.whatsapp}
                          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {passo === 5 && ligaEscolhida && (
                <>
                  <h2 className="text-2xl font-black uppercase italic">Tudo certo?</h2>
                  <dl className="mt-5 grid gap-2 text-sm font-bold">
                    {[
                      ['Torneio', form.nome || '—'],
                      ['Jogo', NOME_JOGO[form.jogo]],
                      ['Liga', `${ligaEscolhida.nome} · ${ligaEscolhida.clubes.length} clubes no sorteio`],
                      ['Formato', NOME_FORMATO[form.formato]],
                      ['Vagas', form.vagas],
                      ['Taxa', Number(form.taxa) > 0 ? `R$ ${Number(form.taxa).toFixed(2).replace('.', ',')}` : 'Grátis'],
                    ].map(([rotulo, valor]) => (
                      <div key={rotulo} className="flex items-center gap-3 rounded-2xl bg-black/30 px-4 py-3 ring-1 ring-white/10">
                        <dt className="w-24 shrink-0 text-xs font-black uppercase tracking-widest text-white/50">{rotulo}</dt>
                        <dd className="min-w-0">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 rounded-2xl bg-fuchsia-400/10 px-4 py-3 text-sm font-bold text-fuchsia-200 ring-1 ring-fuchsia-300/30">
                    🎲 Depois de confirmar os inscritos, um toque sorteia os clubes e gera os jogos. Ninguém escolhe time.
                  </p>
                </>
              )}

              <div className="mt-6 flex items-center gap-2">
                <button onClick={() => (passo === 1 ? setVista('lista') : setPasso(passo - 1))} className={btnGhost}>
                  ← Voltar
                </button>
                {passo < 5 ? (
                  <button onClick={() => validarPasso() && setPasso(passo + 1)} className={`ml-auto ${btnPrimario}`}>
                    Continuar →
                  </button>
                ) : (
                  <button onClick={criar} disabled={ocupado} className={`ml-auto ${btnPrimario}`}>
                    {ocupado ? 'Criando…' : 'Criar e abrir inscrições'}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── Gestão do torneio ─────────────────────────────── */}
        {vista === 'gestao' && torneio && (
          <section className="mt-8">
            <button onClick={() => setVista('lista')} className="text-sm font-black text-white/60 transition hover:text-white">
              ← Meus torneios
            </button>

            <div className={`${cardCls} relative mt-3 overflow-hidden p-5 sm:p-6`}>
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-fuchsia-400 to-violet-400" aria-hidden />
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest ring-1 ${statusTorneio(torneio).classe}`}>
                  {statusTorneio(torneio).rotulo}
                </span>
                <span className="text-sm font-bold text-white/60">
                  {NOME_JOGO[torneio.jogo || ''] || ''} · {torneio.liga_nome} · {NOME_FORMATO[torneio.formato as FormatoTorneio] || torneio.formato}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  [`${confirmadas.length}/${torneio.vagas}`, 'confirmados'],
                  [String(pendentes.length), 'pendentes'],
                  [String(jogos.length), 'jogos'],
                ].map(([valor, rotulo]) => (
                  <div key={rotulo} className="rounded-2xl bg-black/30 px-2 py-3 ring-1 ring-white/10">
                    <p className="text-2xl font-black tabular-nums">{valor}</p>
                    <p className="text-[11px] font-black uppercase tracking-widest text-white/50">{rotulo}</p>
                  </div>
                ))}
              </div>
              {proximaAcao && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-fuchsia-400/10 px-4 py-3 ring-1 ring-fuchsia-300/30">
                  <p className="min-w-0 flex-1 text-sm font-black text-fuchsia-100">{proximaAcao.texto}</p>
                  <button onClick={proximaAcao.acao} disabled={ocupado} className={btnPrimario}>{proximaAcao.botao}</button>
                </div>
              )}
              {jogos.length > 0 && torneio.fase !== 'encerrado' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={sortearEGerar} disabled={ocupado} className={btnGhost}>🎲 Sortear de novo</button>
                  <button onClick={avancarFase} disabled={ocupado} className={btnGhost}>Avançar fase →</button>
                </div>
              )}
            </div>

            <nav className="mt-5 flex gap-2" aria-label="Seções do torneio">
              {([
                ['inscritos', `Inscritos${pendentes.length ? ` (${pendentes.length})` : ''}`],
                ['jogos', `Jogos${woPendentes.length ? ` ⚖️${woPendentes.length}` : ''}`],
                ['tabela', 'Tabela'],
              ] as const).map(([id, rotulo]) => (
                <button key={id} onClick={() => setAba(id)}
                  className={`rounded-full px-5 py-2.5 text-sm font-black ring-1 transition active:scale-[0.99] ${
                    aba === id ? 'bg-fuchsia-400 text-black ring-fuchsia-300' : 'bg-white/5 ring-white/15 hover:bg-white/10'}`}>
                  {rotulo}
                </button>
              ))}
            </nav>

            {aba === 'inscritos' && (
              <div className="mt-4 grid gap-5">
                {pendentes.length > 0 && (
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-widest text-yellow-300">
                      Aguardando confirmação{Number(torneio.taxa) > 0 ? ' / pagamento' : ''} ({pendentes.length})
                    </h3>
                    <div className="mt-2 grid gap-2">
                      {pendentes.map((i) => (
                        <div key={i.id} className="flex flex-wrap items-center gap-2 rounded-3xl bg-yellow-400/[0.07] p-4 text-sm font-bold ring-1 ring-yellow-300/30">
                          <span className="min-w-0">
                            <span className="block font-black">{i.nome || i.usuario}</span>
                            <span className="block text-xs text-white/55">
                              {i.gamertag ? `${i.gamertag} · ` : ''}código {i.codigo}
                              {Number(torneio.taxa) > 0 ? ` · taxa R$ ${Number(torneio.taxa).toFixed(2).replace('.', ',')}` : ''}
                              {i.contato ? ` · ${i.contato}` : ''}
                            </span>
                          </span>
                          <span className="ml-auto flex gap-2">
                            <button onClick={() => decidirInscricao(i, 'confirmada')} disabled={ocupado}
                              className="rounded-full bg-emerald-400 px-4 py-2 font-black text-black transition hover:brightness-110 disabled:opacity-40">Confirmar</button>
                            <button onClick={() => decidirInscricao(i, 'recusada')} disabled={ocupado}
                              className="rounded-full bg-red-400/15 px-4 py-2 font-black text-red-300 ring-1 ring-red-300/40 transition hover:bg-red-400/25 disabled:opacity-40">Recusar</button>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-black uppercase tracking-widest text-white/55">
                    Confirmados ({confirmadas.length})
                  </h3>
                  {confirmadas.length === 0 ? (
                    <p className="mt-2 text-sm font-bold text-white/50">Ninguém confirmado ainda — as inscrições aparecem aqui.</p>
                  ) : (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {confirmadas.map((i) => (
                        <div key={i.id} className="flex items-center gap-3 rounded-3xl bg-white/[0.04] p-4 text-sm font-bold ring-1 ring-white/10">
                          {i.clube_sorteado && <EscudoClube clube={i.clube_sorteado} className="h-10 w-10 shrink-0" />}
                          <span className="min-w-0">
                          {i.clube_sorteado
                            ? <><span className="font-black text-fuchsia-200">{i.clube_sorteado}</span><span className="text-white/60"> · {i.nome || i.usuario}</span></>
                            : <span className="font-black">{i.nome || i.usuario}</span>}
                          </span>
                          {i.grupo && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-black uppercase">Grupo {i.grupo}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {recusadas.length > 0 && (
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-widest text-white/40">Recusadas ({recusadas.length})</h3>
                    <div className="mt-2 grid gap-2">
                      {recusadas.map((i) => (
                        <div key={i.id} className="flex items-center gap-2 rounded-3xl bg-white/[0.02] p-3.5 text-sm font-bold text-white/50 ring-1 ring-white/10">
                          <span className="line-through">{i.nome || i.usuario}</span>
                          <button onClick={() => decidirInscricao(i, 'confirmada')} disabled={ocupado}
                            className="ml-auto rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-black text-white ring-1 ring-white/20 transition hover:bg-white/15 disabled:opacity-40">
                            Reativar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {aba === 'jogos' && (
              <div className="mt-4">
                {jogos.length === 0 ? (
                  <div className={`${cardCls} p-6 text-center`}>
                    <p className="text-4xl" aria-hidden>🎲</p>
                    <p className="mt-2 font-black">Nenhum jogo ainda</p>
                    <p className="mt-1 text-sm font-bold text-white/60">
                      Confirma os inscritos e sorteia os clubes pra gerar os jogos.
                    </p>
                    <button onClick={sortearEGerar} disabled={ocupado} className={`mt-4 ${btnPrimario}`}>
                      Sortear clubes e gerar jogos
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-2">
                      {([
                        ['pendentes', `Pendentes (${jogosSemPlacar.length + woPendentes.length})`],
                        ['finalizados', 'Finalizados'],
                        ['todos', `Todos (${jogos.length})`],
                      ] as const).map(([id, rotulo]) => (
                        <button key={id} onClick={() => setFiltroJogos(id)}
                          className={`rounded-full px-4 py-2 text-xs font-black uppercase tracking-wide ring-1 transition active:scale-[0.99] ${
                            filtroJogos === id ? 'bg-white text-black ring-white' : 'bg-white/5 text-white/70 ring-white/15 hover:bg-white/10'}`}>
                          {rotulo}
                        </button>
                      ))}
                    </div>

                    {jogosVisiveis.length === 0 ? (
                      <p className="mt-6 text-center text-sm font-bold text-white/50">Nada aqui — tudo lançado. ✅</p>
                    ) : (
                      <div className="mt-3 grid gap-2">
                        {jogosVisiveis.map((j) => {
                          const woAberto = !!(j.wo_manifestacao_por && !j.wo_decisao)
                          const finalizado = j.gols_mandante != null
                          return (
                            <article key={j.id}
                              className={`rounded-3xl p-4 ring-1 ${woAberto ? 'bg-red-400/[0.07] ring-red-300/40' : 'bg-white/[0.04] ring-white/10'}`}>
                              <p className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-widest text-fuchsia-300">
                                {NOME_FASE[j.fase] || j.fase}{j.grupo ? ` · Grupo ${j.grupo}` : ''}
                                {j.etapa?.startsWith('rodada_') ? ` · Rodada ${j.etapa.slice(7)}` : ''}
                                <span className="ml-auto normal-case tracking-normal text-white/50">
                                  {j.status === 'wo' ? '🚫 W.O. julgado' : finalizado ? '✅ finalizado' : '🕐 agendado'}
                                </span>
                              </p>
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-black leading-snug">
                                <EscudoClube clube={clubePorId.get(j.mandante_id)} className="h-8 w-8 shrink-0" />
                                {nomePorId.get(j.mandante_id) || '?'}
                                <span className="text-white/40">×</span>
                                <EscudoClube clube={clubePorId.get(j.visitante_id)} className="h-8 w-8 shrink-0" />
                                {nomePorId.get(j.visitante_id) || '?'}
                              </p>

                              {woAberto && (
                                <div className="mt-3 rounded-2xl bg-black/30 p-3.5 ring-1 ring-red-300/30">
                                  <p className="text-sm font-black text-red-200">
                                    ⚖️ W.O. manifestado por {nomePorId.get(j.wo_manifestacao_por!) || 'jogador'}
                                  </p>
                                  {j.wo_motivo && <p className="mt-1 text-sm font-bold text-white/70">“{j.wo_motivo}”</p>}
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    <button onClick={() => julgarWo(j, j.mandante_id)} disabled={ocupado}
                                      className="rounded-full bg-emerald-400 px-4 py-2 text-xs font-black text-black transition hover:brightness-110 disabled:opacity-40">
                                      Vitória {nomePorId.get(j.mandante_id)} 3×0
                                    </button>
                                    <button onClick={() => julgarWo(j, j.visitante_id)} disabled={ocupado}
                                      className="rounded-full bg-emerald-400 px-4 py-2 text-xs font-black text-black transition hover:brightness-110 disabled:opacity-40">
                                      Vitória {nomePorId.get(j.visitante_id)} 3×0
                                    </button>
                                    <button onClick={() => julgarWo(j, null)} disabled={ocupado}
                                      className="rounded-full bg-white/10 px-4 py-2 text-xs font-black ring-1 ring-white/25 transition hover:bg-white/15 disabled:opacity-40">
                                      Recusar manifestação
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                {j.foto_url && (
                                  <button onClick={() => setFotoAberta(j.foto_url!)}
                                    className="group relative overflow-hidden rounded-xl ring-1 ring-white/25 transition hover:ring-fuchsia-300"
                                    aria-label="Ver foto do placar">
                                    <img src={j.foto_url} alt="Foto do placar" className="h-12 w-16 object-cover" />
                                    <span className="absolute inset-0 grid place-items-center bg-black/35 text-sm" aria-hidden>📸</span>
                                  </button>
                                )}
                                <span className="ml-auto flex items-center gap-1.5">
                                  <input className="w-14 rounded-xl bg-black/40 px-2 py-2 text-center text-base font-black tabular-nums ring-1 ring-white/15 outline-none focus:ring-2 focus:ring-fuchsia-300"
                                    type="number" min={0} placeholder={j.gols_mandante?.toString() ?? '-'}
                                    aria-label="Gols do mandante"
                                    value={placares[j.id]?.m ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: e.target.value, v: placares[j.id]?.v ?? '' } })} />
                                  <span className="font-black text-white/40">×</span>
                                  <input className="w-14 rounded-xl bg-black/40 px-2 py-2 text-center text-base font-black tabular-nums ring-1 ring-white/15 outline-none focus:ring-2 focus:ring-fuchsia-300"
                                    type="number" min={0} placeholder={j.gols_visitante?.toString() ?? '-'}
                                    aria-label="Gols do visitante"
                                    value={placares[j.id]?.v ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: placares[j.id]?.m ?? '', v: e.target.value } })} />
                                  <button onClick={() => lancarPlacar(j)} disabled={ocupado}
                                    className="rounded-full bg-fuchsia-400 px-4 py-2 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-40">
                                    {finalizado ? 'Corrigir' : 'Lançar'}
                                  </button>
                                </span>
                              </div>
                              {finalizado && (
                                <p className="mt-2 text-xs font-bold text-emerald-300">
                                  ✅ {j.gols_mandante} × {j.gols_visitante}
                                  {j.status !== 'wo' && j.wo_vencedor_id ? ` · pênaltis: ${nomePorId.get(j.wo_vencedor_id)}` : ''}
                                </p>
                              )}
                              {j.wo_decisao && !woAberto && (
                                <p className="mt-1 text-xs font-bold text-white/55">⚖️ {j.wo_decisao}</p>
                              )}
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {aba === 'tabela' && (
              <div className="mt-4">
                {tabela.length === 0 ? (
                  <p className={`${cardCls} p-6 text-center text-sm font-bold text-white/55`}>
                    A tabela aparece depois do sorteio, nos pontos corridos e na fase de grupos.
                  </p>
                ) : (
                  <div className={`${cardCls} overflow-x-auto p-5`}>
                    <table className="w-full text-left text-sm font-bold">
                      <thead className="text-[11px] uppercase tracking-widest text-white/45">
                        <tr>
                          <th className="py-1.5 pr-2">#</th><th className="py-1.5 pr-2">Clube (jogador)</th>
                          <th className="py-1.5 pr-2">Pts</th><th className="py-1.5 pr-2">J</th><th className="py-1.5 pr-2">V</th>
                          <th className="py-1.5 pr-2">E</th><th className="py-1.5 pr-2">D</th><th className="py-1.5">SG</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tabela.map((l, idx) => (
                          <tr key={l.id} className="border-t border-white/10">
                            <td className="py-2 pr-2 tabular-nums text-white/50">{idx + 1}</td>
                            <td className="py-2 pr-2"><span className="flex items-center gap-2"><EscudoClube clube={clubePorId.get(l.id)} className="h-7 w-7 shrink-0" />{l.nome}{l.grupo ? <span className="text-white/45"> · {l.grupo}</span> : ''}</span></td>
                            <td className="py-2 pr-2 font-black tabular-nums">{l.pts}</td>
                            <td className="py-2 pr-2 tabular-nums">{l.j}</td><td className="py-2 pr-2 tabular-nums">{l.v}</td>
                            <td className="py-2 pr-2 tabular-nums">{l.e}</td><td className="py-2 pr-2 tabular-nums">{l.d}</td>
                            <td className="py-2 tabular-nums">{l.sg}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {fotoAberta && (
        <button onClick={() => setFotoAberta(null)} aria-label="Fechar foto do placar"
          className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4 backdrop-blur-sm">
          <img src={fotoAberta} alt="Foto do placar" className="max-h-[85svh] max-w-full rounded-3xl ring-1 ring-white/25" />
        </button>
      )}
    </main>
  )
}
