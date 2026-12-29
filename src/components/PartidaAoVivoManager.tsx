'use client'

// ProLiga Manager — rodada AO VIVO DE VERDADE (Bruno, 2026-12-29).
// Tela principal: lista de jogos do campeonato do técnico, placar
// andando no mesmo relógio da partida dele. Clicou no jogo dele,
// abre a página da partida com campinho desenhado — escalação dos
// dois times com nome na posição, bolinha se mexendo conforme a
// posse, jogadores se movendo em volta da posição (time sobe
// atacando, recua defendendo), narração lance a lance — e o tempo
// PAUSA nessa página pra substituir com calma; fechar volta o
// relógio. A partida dele simula minuto a minuto de verdade
// (managerPartidaAoVivo), grava só no apito final.
// Gol: som de narrador + bandeirinha/escudo comemorando; gol do
// rival com grito de zoeira. Botão de mudo.

import { useEffect, useMemo, useRef, useState } from 'react'
import EscudoClube from '@/components/EscudoClube'
import {
  criarPartidaAoVivo, avancarMinuto, substituicao,
  MAX_SUBSTITUICOES_AO_VIVO,
  type EstadoPartidaAoVivo, type JogadorPartidaAoVivo,
  type LadoPartidaAoVivo,
} from '@/utils/managerPartidaAoVivo'
import { ehCraque, mediaOverallElenco, corEnergia } from '@/utils/managerEnergia'
import { coordenadasCampinho, slotsDaFormacao } from '@/utils/managerEscalacao'
import { identidadeDoClube } from '@/utils/identidadeClube'
import { tocarSomGol, somEstaMudo, definirMudo, type TipoSomGol } from '@/utils/managerSomGol'
import type { ClubeManagerRow, ElencoManagerRow } from '@/utils/managerClient'
import type { GolManager, EventoPartidaManager } from '@/utils/managerRegras'
import type { JogoAoVivo } from '@/utils/managerRodadaAoVivo'

export type ResultadoPartidaAoVivoReal = {
  gols_mandante: number
  gols_visitante: number
  artilheiros: GolManager[]
  eventos: EventoPartidaManager[]
  minutos: { jogador_id: string; clube_id: string; minutos: number; posicao: string }[]
}

type Comemoracao = { clubeId: string; nome: string; tipo: TipoSomGol; texto: string }

const nomeCurto = (nome: string) => {
  const partes = nome.trim().split(/\s+/)
  return partes.length > 1 ? `${partes[0][0]}. ${partes[partes.length - 1]}` : nome
}

export default function PartidaAoVivoManager({
  competicao, mandante, visitante, elencoMandante, elencoVisitante,
  meuClubeId, tecnicosOnline, clubesOnlineIds = [], listaJogos = [],
  nomeClube, onFim,
}: {
  competicao: string
  mandante: ClubeManagerRow
  visitante: ClubeManagerRow
  elencoMandante: ElencoManagerRow[]
  elencoVisitante: ElencoManagerRow[]
  meuClubeId: string
  tecnicosOnline: number
  clubesOnlineIds?: string[]
  listaJogos?: JogoAoVivo[]
  nomeClube?: (id: string) => string
  onFim: (resultado: ResultadoPartidaAoVivoReal) => void
}) {
  const solo = tecnicosOnline <= 1
  const [estado, setEstado] = useState<EstadoPartidaAoVivo>(() => criarPartidaAoVivo({
    mandante: { ...mandante },
    visitante: { ...visitante },
    elencoMandante: elencoMandante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
    elencoVisitante: elencoVisitante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
  }))
  const [vista, setVista] = useState<'lista' | 'partida'>('lista')
  const [velocidade, setVelocidade] = useState(1)
  const [pausadoManual, setPausadoManual] = useState(false)
  const [saiId, setSaiId] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [mudo, setMudo] = useState(() => somEstaMudo())
  const [comemoracao, setComemoracao] = useState<Comemoracao | null>(null)
  const [narracao, setNarracao] = useState<string[]>(['Apita o árbitro, bola rolando!'])
  const fimEntregue = useRef(false)
  const estadoRef = useRef(estado)
  estadoRef.current = estado
  const mudoRef = useRef(mudo)
  mudoRef.current = mudo
  const golsListaVistos = useRef<Set<string>>(new Set())

  // Tempo pausa na página da partida (substituir com calma) e no
  // pause manual solo. Fechar a página volta o relógio.
  const pausado = vista === 'partida' || (solo && pausadoManual)

  const meuLado = estado.mandante.clube.id === meuClubeId ? estado.mandante : estado.visitante
  const rivalLado = estado.mandante.clube.id === meuClubeId ? estado.visitante : estado.mandante
  const mediaMeuElenco = useMemo(
    () => mediaOverallElenco(meuLado.jogadores), [meuLado.jogadores])
  const mediaRivalElenco = useMemo(
    () => mediaOverallElenco(rivalLado.jogadores), [rivalLado.jogadores])
  const nomeDoClube = (id: string) =>
    id === estado.mandante.clube.id ? estado.mandante.clube.nome
      : id === estado.visitante.clube.id ? estado.visitante.clube.nome
        : nomeClube?.(id) || '—'

  const comemorar = (clubeId: string, tipo: TipoSomGol, texto: string) => {
    const nome = nomeDoClube(clubeId)
    setComemoracao({ clubeId, nome, tipo, texto })
    tocarSomGol(tipo, nome, mudoRef.current)
    window.setTimeout(() => setComemoracao((c) => (c?.clubeId === clubeId ? null : c)), 4200)
  }

  // Relógio: 1x = 1 minuto de jogo por segundo real.
  useEffect(() => {
    if (estado.encerrada || pausado) return
    const ms = 1000 / (solo ? velocidade : 1)
    const timer = setInterval(() => {
      const { estado: novo, eventos } = avancarMinuto(estadoRef.current)
      setEstado(novo)
      const linhas: string[] = []
      for (const ev of eventos) {
        if (ev.tipo === 'gol') {
          linhas.push(`⚽ ${ev.minuto}' GOOOL do ${nomeDoClube(ev.clube_id)}! ${ev.gol.narracao || `${ev.gol.nome} marca!`}`)
          comemorar(ev.clube_id, ev.clube_id === meuClubeId ? 'meu' : 'rival',
            ev.gol.narracao || `${ev.gol.nome} marca!`)
        } else if (ev.tipo === 'chance') {
          linhas.push(`🎯 ${ev.minuto}' ${ev.chance.nome} finaliza pelo ${nomeDoClube(ev.clube_id)}… não entra!`)
        } else if (ev.tipo === 'lesao') {
          linhas.push(`🩹 ${ev.minuto}' ${ev.evento.narracao || `${ev.evento.nome} se machuca!`}`)
        } else if (ev.tipo === 'cartao_amarelo' || ev.tipo === 'cartao_vermelho') {
          linhas.push(`${ev.tipo === 'cartao_vermelho' ? '🟥' : '🟨'} ${ev.minuto}' ${ev.evento.nome} (${nomeDoClube(ev.clube_id)})`)
        } else if (ev.tipo === 'posse' && ev.minuto % 3 === 0) {
          linhas.push(`${ev.minuto}' ${ev.narracao}`)
        }
      }
      // Gol de outro técnico online na lista do campeonato também
      // comemora (o resto só muda o placar, regra do Bruno).
      for (const jogo of listaJogos) {
        if (jogo.mandante_id === meuClubeId || jogo.visitante_id === meuClubeId) continue
        for (const gol of jogo.artilheiros || []) {
          if (gol.minuto !== novo.minuto) continue
          const chave = `${jogo.mandante_id}|${jogo.visitante_id}|${gol.clube_id}|${gol.minuto}|${gol.nome}`
          if (golsListaVistos.current.has(chave)) continue
          golsListaVistos.current.add(chave)
          if (clubesOnlineIds.includes(gol.clube_id)) {
            linhas.push(`⚽ ${gol.minuto}' Gol do ${nomeDoClube(gol.clube_id)} (${gol.nome})`)
            comemorar(gol.clube_id, 'online', `${gol.nome} marca pro ${nomeDoClube(gol.clube_id)}!`)
          }
        }
      }
      if (linhas.length) setNarracao((atual) => [...linhas.reverse(), ...atual].slice(0, 30))
    }, ms)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.encerrada, pausado, velocidade, solo])

  // Apito final: entrega o resultado pra gravar (uma vez só).
  useEffect(() => {
    if (!estado.encerrada || fimEntregue.current) return
    const timer = setTimeout(() => {
      if (fimEntregue.current) return
      fimEntregue.current = true
      const e = estadoRef.current
      onFim({
        gols_mandante: e.gols_mandante,
        gols_visitante: e.gols_visitante,
        artilheiros: e.gols,
        eventos: e.eventos,
        minutos: [...e.mandante.jogadores, ...e.visitante.jogadores]
          .filter((j) => j.minutos_jogados > 0)
          .map((j) => ({
            jogador_id: j.id, clube_id: j.clube_id,
            minutos: j.minutos_jogados, posicao: j.posicao,
          })),
      })
    }, 3000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.encerrada])

  function pularProFinal() {
    if (!solo) return
    setEstado((atual) => {
      let e = atual
      while (!e.encerrada) e = avancarMinuto(e).estado
      return e
    })
  }

  function clicarEmCampo(jogador: JogadorPartidaAoVivo) {
    if (estado.encerrada || jogador.clube_id !== meuClubeId) return
    setSaiId((atual) => atual === jogador.id ? null : jogador.id)
    setAviso('')
  }

  function clicarBanco(jogador: JogadorPartidaAoVivo) {
    if (estado.encerrada || jogador.clube_id !== meuClubeId) return
    if (!saiId) { setAviso('Clica primeiro em quem sai do campinho.'); return }
    const resultado = substituicao(estado, meuClubeId, saiId, jogador.id)
    if (!resultado.ok) { setAviso(resultado.motivo || 'Substituição não permitida.'); return }
    setEstado(resultado.estado)
    setSaiId(null)
    setAviso(`🔁 ${resultado.evento?.sai_nome} sai, ${resultado.evento?.entra_nome} entra — vale do minuto ${resultado.evento?.minuto}'.`)
    setNarracao((atual) => [
      `🔁 ${estado.minuto}' Substituição no ${meuLado.clube.nome}: ${resultado.evento?.entra_nome} no lugar de ${resultado.evento?.sai_nome}.`,
      ...atual,
    ].slice(0, 30))
  }

  const eventosDoLado = (clubeId: string) => [
    ...estado.gols.filter((g) => g.clube_id === clubeId).map((g) => ({
      minuto: g.minuto, texto: `⚽ ${g.minuto}' ${g.nome}${g.cenario === 'penalti' ? ' (pênalti)' : g.cenario === 'falta' ? ' (falta)' : ''}`,
    })),
    ...estado.eventos.filter((e) => e.clube_id === clubeId).map((e) => ({
      minuto: e.minuto,
      texto: e.tipo === 'substituicao'
        ? `🔁 ${e.minuto}' ${e.entra_nome} no lugar de ${e.sai_nome}`
        : e.tipo === 'lesao'
          ? `🩹 ${e.minuto}' ${e.nome} (${e.lesao_rotulo || 'lesão'})`
          : `${e.tipo === 'cartao_vermelho' ? '🟥' : '🟨'} ${e.minuto}' ${e.nome}`,
    })),
  ].sort((a, b) => a.minuto - b.minuto)

  const bancoMeu = meuLado.jogadores.filter((j) => !j.em_campo && !j.saiu && !j.expulso && !j.machucado)
  const machucadoEmCampo = meuLado.jogadores.find((j) => j.em_campo && j.machucado)

  // Placar parcial dos outros jogos no minuto atual.
  const parcialLista = (jogo: JogoAoVivo) => {
    if (jogo.mandante_id === estado.mandante.clube.id &&
        jogo.visitante_id === estado.visitante.clube.id) {
      return { gm: estado.gols_mandante, gv: estado.gols_visitante }
    }
    const contar = (clubeId: string) => (jogo.artilheiros || [])
      .filter((g) => g.clube_id === clubeId && g.minuto <= estado.minuto).length
    return { gm: contar(jogo.mandante_id), gv: contar(jogo.visitante_id) }
  }
  const jogosLista = listaJogos.length ? listaJogos : [{
    competicao, rodada: 0,
    mandante_id: estado.mandante.clube.id, visitante_id: estado.visitante.clube.id,
    gols_mandante: null, gols_visitante: null, artilheiros: [], eventos_partida: [],
  } as JogoAoVivo]

  // Campinho dos dois times: mandante embaixo atacando pra cima,
  // visitante em cima atacando pra baixo. Jogador se move em volta
  // da posição; o time sobe com a posse no ataque e recua defendendo.
  const renderLadoCampinho = (lado: LadoPartidaAoVivo, ehMandante: boolean) => {
    const formacao = lado.clube.formacao || '4-4-2'
    const coords = coordenadasCampinho(formacao)
    const slots = slotsDaFormacao(formacao)
    const emCampo = lado.jogadores.filter((j) => j.em_campo)
    // Ordena em campo pelos slots da formação (posição certa de cada um).
    const ordenados = [...emCampo].sort((a, b) => {
      const ia = slots.findIndex((s) => s.posicao === a.posicao)
      const ib = slots.findIndex((s) => s.posicao === b.posicao)
      return ia - ib
    })
    const comPosse = estado.posse.clube_id === lado.clube.id
    const avanco = comPosse
      ? (estado.posse.zona === 'ataque' ? 4 : estado.posse.zona === 'meio' ? 1.5 : -1)
      : -2.5
    const media = ehMandante === (estado.mandante.clube.id === meuClubeId)
      ? mediaMeuElenco : mediaRivalElenco
    const identidade = identidadeDoClube(lado.clube.nome)
    return ordenados.map((j, i) => {
      const base = coords[i] || { x: 50, y: 50 }
      // Mandante: metade de baixo (y 52–96); visitante espelhado no topo.
      let x = ehMandante ? base.x : 100 - base.x
      let y = ehMandante ? 52 + (base.y / 100) * 44 : 48 - (base.y / 100) * 44
      // Sobe/recua conforme a posse + vagabundagem natural por minuto.
      const direcao = ehMandante ? -1 : 1
      y += direcao * avanco
      const semente = (j.id.charCodeAt(0) + j.id.charCodeAt(j.id.length - 1) + estado.minuto * 7) % 11
      x += (semente - 5) * 0.55
      y += ((semente * 3) % 7 - 3) * 0.5
      x = Math.max(4, Math.min(96, x))
      y = Math.max(3, Math.min(97, y))
      const meu = j.clube_id === meuClubeId
      const selecionado = saiId === j.id
      return (
        <button key={j.id} type="button"
          onClick={() => clicarEmCampo(j)}
          disabled={!meu || estado.encerrada}
          aria-label={`${j.nome}, ${j.posicao}, overall ${j.overall}${j.machucado ? ', machucado' : ''}`}
          className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-1000 ease-in-out"
          style={{ left: `${x}%`, top: `${y}%` }}>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-black text-white ring-2 sm:h-8 sm:w-8 ${
            selecionado ? 'bg-yellow-300 text-black ring-yellow-100'
              : j.machucado ? 'bg-red-500 ring-red-200' : 'ring-white/70'}`}
            style={selecionado || j.machucado ? undefined : { backgroundColor: identidade.primaria }}>
            {j.posicao}
          </span>
          <span className="mt-0.5 max-w-20 truncate rounded bg-black/65 px-1 text-[9px] font-black leading-tight text-white sm:text-[10px]">
            {ehCraque(j.overall, media) ? '⭐' : ''}{nomeCurto(j.nome)}
            {j.amarelos > 0 ? ' 🟨' : ''}{j.machucado ? ' 🩹' : ''}
          </span>
          <span className="block h-1 w-10 overflow-hidden rounded-full bg-black/60">
            <span className={`block h-full bg-gradient-to-r ${corEnergia(j.energia)}`}
              style={{ width: `${j.energia}%` }} />
          </span>
        </button>
      )
    })
  }

  const identidadeComemoracao = comemoracao ? identidadeDoClube(comemoracao.nome) : null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/98 p-3 text-white sm:p-5" role="dialog" aria-label="Rodada ao vivo">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <p className="text-center text-xs font-black uppercase tracking-[0.25em] text-emerald-300">
            🔴 Ao vivo de verdade · {competicao}
          </p>
          <button type="button"
            onClick={() => { const novo = !mudo; setMudo(novo); definirMudo(novo) }}
            aria-label={mudo ? 'Ligar som do gol' : 'Mutar som do gol'}
            className="rounded-full bg-white/10 px-3 py-1 text-xs font-black ring-1 ring-white/25">
            {mudo ? '🔇 Som desligado' : '🔊 Som do gol'}
          </button>
        </div>

        {/* Comemoração de gol: bandeirinha/escudo do time tremulando */}
        {comemoracao && (
          <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center p-4"
            role="status" aria-label={`Gol do ${comemoracao.nome}`}>
            <div className="animate-bounce rounded-[2rem] px-8 py-6 text-center shadow-2xl ring-4 ring-white/60"
              style={{ backgroundColor: identidadeComemoracao?.primaria || '#065f46' }}>
              <div className="mx-auto w-fit origin-bottom -rotate-6">
                <EscudoClube clube={comemoracao.nome} className="h-28 w-28 sm:h-36 sm:w-36" />
              </div>
              <p className="mt-2 text-4xl font-black italic text-white drop-shadow sm:text-5xl">
                {comemoracao.tipo === 'rival' ? 'Gol deles… 😤' : 'GOOOOL!'}
              </p>
              <p className="mt-1 text-lg font-black text-white">{comemoracao.nome}</p>
              <p className="mx-auto mt-1 max-w-sm text-sm font-bold text-white/85">{comemoracao.texto}</p>
            </div>
          </div>
        )}

        {/* Placar com eventos embaixo de cada escudo */}
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-start gap-2 rounded-[1.75rem] bg-black/50 p-4 ring-1 ring-white/15 sm:gap-4 sm:p-5">
          {[estado.mandante, estado.visitante].map((lado, i) => (
            <div key={lado.clube.id} className={i === 0 ? 'text-left' : 'text-right'}>
              <div className={`flex items-center gap-2 ${i === 1 ? 'flex-row-reverse' : ''}`}>
                <EscudoClube clube={lado.clube.nome} className="h-12 w-12 shrink-0 sm:h-16 sm:w-16" />
                <span className="min-w-0 truncate text-base font-black italic sm:text-2xl">
                  {lado.clube.nome}
                </span>
              </div>
              <div className="mt-2 space-y-0.5 text-xs font-bold text-white/75 sm:text-sm">
                {eventosDoLado(lado.clube.id).map((ev, k) => (
                  <p key={k} className="truncate">{ev.texto}</p>
                ))}
              </div>
            </div>
          )).reduce<React.ReactNode[]>((acc, el, i) => i === 0 ? [el] : [...acc,
            <div key="placar" className="text-center">
              <p className="text-4xl font-black tabular-nums sm:text-6xl">
                {estado.gols_mandante} <span className="text-white/40">×</span> {estado.gols_visitante}
              </p>
              <p className="mt-1 text-2xl font-black tabular-nums text-emerald-300">
                {estado.encerrada ? 'FIM' : `${estado.minuto}'`}
              </p>
              <p className="text-[11px] font-black uppercase tracking-widest text-white/45">
                {estado.encerrada ? 'apito final — gravando…'
                  : vista === 'partida' ? '⏸ pausado pra substituir'
                    : pausado ? 'pausado' : 'bola rolando'}
              </p>
            </div>, el], [])}
        </div>

        {/* Controles do relógio */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {vista === 'partida' ? (
            <button onClick={() => setVista('lista')}
              className="rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black">
              ▶ Fechar e voltar o relógio
            </button>
          ) : solo ? (
            <>
              {[1, 2, 4].map((v) => (
                <button key={v} onClick={() => { setVelocidade(v); setPausadoManual(false) }}
                  className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${velocidade === v && !pausadoManual ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/25'}`}>
                  {v}x
                </button>
              ))}
              <button onClick={() => setPausadoManual((p) => !p)} disabled={estado.encerrada}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
                {pausadoManual ? '▶ Retomar' : '⏸ Pausar'}
              </button>
              <button onClick={pularProFinal} disabled={estado.encerrada}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
                ⏭ Pular pro final
              </button>
            </>
          ) : (
            <p className="text-xs font-bold text-white/55">
              👥 {tecnicosOnline} técnicos online — relógio igual pra todo mundo na lista;
              abrindo teu jogo, o tempo pausa pra você substituir.
            </p>
          )}
        </div>

        {vista === 'lista' ? (
          <>
            {/* Tela principal: jogos do campeonato do técnico */}
            <section className="mt-4 grid gap-2" aria-label={`Jogos do ${competicao}`}>
              <h3 className="text-sm font-black uppercase tracking-widest text-emerald-300">
                🏟️ {competicao} · rodada ao vivo
              </h3>
              {jogosLista.map((jogo, i) => {
                const parcial = parcialLista(jogo)
                const meuJogo = jogo.mandante_id === meuClubeId || jogo.visitante_id === meuClubeId
                const conteudo = (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-black">
                    <span className="flex min-w-0 items-center gap-2">
                      <EscudoClube clube={nomeDoClube(jogo.mandante_id)} className="h-9 w-9 shrink-0" />
                      <span className="truncate">{nomeDoClube(jogo.mandante_id)}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-400 px-3 py-1 tabular-nums text-black">
                      {parcial.gm} × {parcial.gv}
                    </span>
                    <span className="flex min-w-0 items-center justify-end gap-2">
                      <span className="truncate">{nomeDoClube(jogo.visitante_id)}</span>
                      <EscudoClube clube={nomeDoClube(jogo.visitante_id)} className="h-9 w-9 shrink-0" />
                    </span>
                  </div>
                )
                return meuJogo ? (
                  <button key={`${jogo.mandante_id}-${jogo.visitante_id}-${i}`} type="button"
                    onClick={() => setVista('partida')}
                    aria-label="Abrir meu jogo no campinho e pausar pra substituir"
                    className="rounded-2xl bg-emerald-400/15 px-4 py-3 text-left ring-2 ring-emerald-300 transition hover:bg-emerald-400/25">
                    <p className="mb-1 text-[11px] font-black uppercase tracking-widest text-emerald-300">
                      ⭐ Teu jogo — clica pra abrir o campinho e substituir (tempo pausa)
                    </p>
                    {conteudo}
                  </button>
                ) : (
                  <article key={`${jogo.mandante_id}-${jogo.visitante_id}-${i}`}
                    className="rounded-2xl bg-black/45 px-4 py-3 ring-1 ring-white/12">
                    {conteudo}
                  </article>
                )
              })}
            </section>

            <section className="mt-4 rounded-[1.5rem] bg-black/45 p-4 ring-1 ring-white/15">
              <h3 className="mb-2 text-lg font-black italic">🎙️ Narração</h3>
              <ul className="grid gap-1.5 text-sm font-bold text-white/85">
                {narracao.slice(0, 12).map((linha, i) => (
                  <li key={i} className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">{linha}</li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <>
            {/* Página da partida: campinho dos dois times, tempo pausado */}
            {machucadoEmCampo && !estado.encerrada && (
              <p className="mt-3 rounded-2xl bg-red-400/20 px-4 py-3 text-center text-sm font-black text-red-100 ring-1 ring-red-300/50">
                🩹 {machucadoEmCampo.nome} se machucou e não consegue continuar — substitui ele!
              </p>
            )}
            <div className="mt-4 grid items-start gap-3 lg:grid-cols-[1.6fr_1fr]">
              <div className="relative h-[620px] overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-emerald-800 via-emerald-900 to-emerald-950 ring-1 ring-emerald-300/35"
                aria-label={`Campinho ao vivo: ${estado.mandante.clube.nome} contra ${estado.visitante.clube.nome}`}>
                <div aria-hidden className="absolute inset-3 rounded-xl border-2 border-white/30" />
                <div aria-hidden className="absolute left-3 right-3 top-1/2 border-t-2 border-white/30" />
                <div aria-hidden className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/30" />
                <div aria-hidden className="absolute left-1/2 top-3 h-16 w-52 -translate-x-1/2 border-2 border-t-0 border-white/30" />
                <div aria-hidden className="absolute bottom-3 left-1/2 h-16 w-52 -translate-x-1/2 border-2 border-b-0 border-white/30" />
                <p className="absolute left-1/2 top-1 z-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[11px] font-black text-white">
                  {estado.visitante.clube.nome} · {estado.visitante.clube.formacao || '4-4-2'}
                </p>
                <p className="absolute bottom-1 left-1/2 z-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[11px] font-black text-white">
                  {estado.mandante.clube.nome} · {estado.mandante.clube.formacao || '4-4-2'}
                </p>
                {renderLadoCampinho(estado.visitante, false)}
                {renderLadoCampinho(estado.mandante, true)}
                {/* Bolinha conforme a posse */}
                <span aria-hidden
                  className="absolute z-20 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[11px] shadow-[0_0_14px_rgba(255,255,255,0.9)] ring-2 ring-black/40 transition-all duration-1000 ease-in-out"
                  style={{ left: `${estado.posse.x}%`, top: `${estado.posse.y}%` }}>
                  ⚽
                </span>
              </div>

              <div className="grid gap-3">
                <div className="rounded-[1.75rem] bg-black/50 p-3 ring-1 ring-white/15 sm:p-4">
                  <p className="text-xs font-black uppercase tracking-widest text-white/55">
                    🪑 Banco do {meuLado.clube.nome} · subs {meuLado.substituicoes_usadas}/{MAX_SUBSTITUICOES_AO_VIVO}
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-white/50">
                    Tempo pausado: clica em quem sai no campinho, depois em quem entra.
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {bancoMeu.map((j) => (
                      <button key={j.id} onClick={() => clicarBanco(j)}
                        className="flex w-full items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-left ring-1 ring-white/10 transition hover:bg-white/10">
                        <span className="w-10 shrink-0 text-xs font-black text-emerald-300">{j.posicao}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-bold">
                          {ehCraque(j.overall, mediaMeuElenco) ? '⭐ ' : ''}{j.nome}
                        </span>
                        <span className="shrink-0 text-xs font-black tabular-nums text-white/70">
                          {j.overall} · ⚡{Math.round(j.energia)}
                        </span>
                      </button>
                    ))}
                    {bancoMeu.length === 0 && (
                      <p className="text-sm font-bold text-white/50">Banco vazio.</p>
                    )}
                  </div>
                  {aviso && <p className="mt-3 rounded-xl bg-yellow-300/15 px-3 py-2 text-xs font-bold text-yellow-100 ring-1 ring-yellow-300/40">{aviso}</p>}
                </div>

                <div className="rounded-[1.75rem] bg-black/50 p-3 ring-1 ring-white/15 sm:p-4">
                  <p className="text-xs font-black uppercase tracking-widest text-white/55">🎙️ Narração lance a lance</p>
                  <p className="mt-2 rounded-xl bg-emerald-400/15 px-3 py-2 text-sm font-black text-emerald-100 ring-1 ring-emerald-300/40">
                    {estado.minuto}&apos; {estado.posse.narracao}
                  </p>
                  <ul className="mt-2 grid max-h-56 gap-1.5 overflow-y-auto text-sm font-bold text-white/80">
                    {narracao.slice(0, 14).map((linha, i) => (
                      <li key={i} className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">{linha}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
