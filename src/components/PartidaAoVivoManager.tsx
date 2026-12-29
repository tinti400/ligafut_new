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
import { posicionarJogadoresCampinho } from '@/utils/managerEscalacao'
import { identidadeDoClube } from '@/utils/identidadeClube'
import {
  tocarSomGol, tocarApito, tocarTesteSomGol, somEstaMudo, definirMudo,
  instalarDesbloqueioSomGol, type TipoSomGol,
} from '@/utils/managerSomGol'
import type { ClubeManagerRow, ElencoManagerRow } from '@/utils/managerClient'
import type { GolManager, EventoPartidaManager } from '@/utils/managerRegras'
import { notificacoesDoLado, selecionarJogosCompeticaoAoVivo, type JogoAoVivo } from '@/utils/managerRodadaAoVivo'
import {
  criarDisputaPenaltis, executarCobrancaPenalti, cobradoresDisponiveis,
  sortearZonaPenalti, ZONAS_PENALTI, ROTULO_ZONA_PENALTI,
  type EstadoDisputaPenaltis, type CobrancaPenalti, type ZonaPenalti,
} from '@/utils/managerPenaltis'

export type ResultadoPartidaAoVivoReal = {
  gols_mandante: number
  gols_visitante: number
  artilheiros: GolManager[]
  eventos: EventoPartidaManager[]
  minutos: { jogador_id: string; clube_id: string; minutos: number; posicao: string }[]
  /** Vencedor da janela de pênaltis (mata-mata decisivo empatado). */
  vencedor_penaltis_id?: string | null
  /** Cobranças da disputa, pra gravar junto do jogo. */
  penaltis?: CobrancaPenalti[]
}

type Comemoracao = { clubeId: string; nome: string; tipo: TipoSomGol; texto: string }

const nomeCurto = (nome: string) => {
  const partes = nome.trim().split(/\s+/)
  return partes.length > 1 ? `${partes[0][0]}. ${partes[partes.length - 1]}` : nome
}

export default function PartidaAoVivoManager({
  competicao, fase, mandante, visitante, elencoMandante, elencoVisitante,
  meuClubeId, tecnicosOnline, clubesOnlineIds = [], listaJogos = [],
  nomeClube, penaltisDecisivo = null, onFim,
}: {
  competicao: string
  /** Rótulo completo competição + fase ("Paulistão · Quartas de final"). */
  fase?: string
  mandante: ClubeManagerRow
  visitante: ClubeManagerRow
  elencoMandante: ElencoManagerRow[]
  elencoVisitante: ElencoManagerRow[]
  meuClubeId: string
  tecnicosOnline: number
  clubesOnlineIds?: string[]
  listaJogos?: JogoAoVivo[]
  nomeClube?: (id: string) => string
  /** Mata-mata decisivo: agregado ANTES deste jogo (ida). Empate no
   *  agregado ao apito final abre a janela de pênaltis (Bruno,
   *  2026-12-29) em vez de sortear o vencedor. */
  penaltisDecisivo?: { agregadoMandante: number; agregadoVisitante: number } | null
  onFim: (resultado: ResultadoPartidaAoVivoReal) => void
}) {
  const solo = tecnicosOnline <= 1
  const [estado, setEstado] = useState<EstadoPartidaAoVivo>(() => criarPartidaAoVivo({
    mandante: { ...mandante },
    visitante: { ...visitante },
    elencoMandante: elencoMandante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
    elencoVisitante: elencoVisitante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
  }))
  // Bruno reprovou abrir direto no campinho: a tela principal é a
  // lista de jogos do campeonato; o campinho só abre no clique.
  const [vista, setVista] = useState<'lista' | 'partida'>('lista')
  const [tickVisual, setTickVisual] = useState(0)
  const [velocidade, setVelocidade] = useState(1)
  const [pausadoManual, setPausadoManual] = useState(false)
  const [saiId, setSaiId] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [mudo, setMudo] = useState(() => somEstaMudo())
  const [comemoracao, setComemoracao] = useState<Comemoracao | null>(null)
  const [narracao, setNarracao] = useState<string[]>(['Apita o árbitro, bola rolando!'])
  // Janela de pênaltis estilo Brasfoot: abre no apito final se o
  // mata-mata decisivo empatar no agregado.
  const [disputa, setDisputa] = useState<EstadoDisputaPenaltis | null>(null)
  const [cobradorId, setCobradorId] = useState<string | null>(null)
  const [ultimaCobranca, setUltimaCobranca] = useState<CobrancaPenalti | null>(null)
  const [mostrandoCobranca, setMostrandoCobranca] = useState(false)
  const fimEntregue = useRef(false)
  const estadoRef = useRef(estado)
  estadoRef.current = estado
  const mudoRef = useRef(mudo)
  mudoRef.current = mudo
  const golsListaVistos = useRef<Set<string>>(new Set())
  const apitoInicialTocou = useRef(false)

  // Áudio: desbloqueia no primeiro toque nesta tela (o START já
  // desbloqueia no clique; isto cobre replay/entrada direta) e
  // apita o começo do jogo uma vez só.
  useEffect(() => instalarDesbloqueioSomGol(), [])
  useEffect(() => {
    if (apitoInicialTocou.current) return
    apitoInicialTocou.current = true
    tocarApito('inicial', mudoRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Tempo pausa na página da partida (substituir com calma) e no
  // pause manual solo. Fechar a página volta o relógio.
  const pausado = vista === 'partida' || (solo && pausadoManual)

  // Movimento visual do campinho: mesmo com o relógio pausado pra
  // substituir, jogadores e bola continuam se mexendo em volta das
  // posições. Isto não avança minuto nem muda o resultado.
  useEffect(() => {
    if (vista !== 'partida' || estado.encerrada) return
    const timer = setInterval(() => setTickVisual((t) => t + 1), 650)
    return () => clearInterval(timer)
  }, [vista, estado.encerrada])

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
      // Apitos do árbitro nos marcos do jogo.
      if (novo.minuto === 45) {
        tocarApito('intervalo', mudoRef.current)
        linhas.push(`⏸ 45' Apita o árbitro: fim do primeiro tempo!`)
      } else if (novo.minuto === 46) {
        tocarApito('segundo_tempo', mudoRef.current)
        linhas.push(`▶ 46' Começa o segundo tempo!`)
      } else if (novo.encerrada) {
        tocarApito('final', mudoRef.current)
        linhas.push(`🏁 ${novo.minuto}' Apito final!`)
      }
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
        } else if (ev.tipo === 'posse') {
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

  const precisaPenaltis = !!penaltisDecisivo && estado.encerrada &&
    penaltisDecisivo.agregadoMandante + estado.gols_mandante ===
      penaltisDecisivo.agregadoVisitante + estado.gols_visitante

  const entregarResultado = (disputaFinal?: EstadoDisputaPenaltis | null) => {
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
      vencedor_penaltis_id: disputaFinal?.vencedor_id || null,
      penaltis: disputaFinal?.cobrancas || [],
    })
  }

  // Apito final empatado em mata-mata decisivo: abre a janela de
  // pênaltis em vez de entregar (o vencedor sai da disputa).
  useEffect(() => {
    if (!precisaPenaltis || disputa) return
    const timer = setTimeout(() => {
      setDisputa(criarDisputaPenaltis(estado.mandante.clube.id, estado.visitante.clube.id))
      setNarracao((atual) => [
        '🥅 Empate no agregado! Vai pros pênaltis — você comanda a disputa!',
        ...atual,
      ].slice(0, 30))
    }, 1800)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [precisaPenaltis, disputa])

  // Apito final: entrega o resultado pra gravar (uma vez só). Com
  // pênaltis pendentes, quem entrega é o fim da disputa.
  useEffect(() => {
    if (!estado.encerrada || fimEntregue.current || precisaPenaltis) return
    const timer = setTimeout(() => entregarResultado(null), 3000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.encerrada, precisaPenaltis])

  function pularProFinal() {
    if (!solo) return
    tocarApito('final', mudoRef.current)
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
  const jogosLista = useMemo(() => {
    const meuNaLista = listaJogos.find((j) =>
      j.mandante_id === estado.mandante.clube.id &&
      j.visitante_id === estado.visitante.clube.id)
    return selecionarJogosCompeticaoAoVivo(listaJogos, {
      competicao,
      divisao: meuNaLista?.divisao || null,
      rodada: meuNaLista?.rodada ?? null,
      mandanteId: estado.mandante.clube.id,
      visitanteId: estado.visitante.clube.id,
      meuClubeId,
    })
  }, [listaJogos, competicao, estado.mandante.clube.id,
    estado.visitante.clube.id, meuClubeId])

  // Campinho dos dois times: mandante embaixo atacando pra cima,
  // visitante em cima atacando pra baixo. Jogador se move em volta
  // da posição; o time sobe com a posse no ataque e recua defendendo.
  const renderLadoCampinho = (lado: LadoPartidaAoVivo, ehMandante: boolean) => {
    const formacao = lado.clube.formacao || '4-4-2'
    const emCampo = lado.jogadores.filter((j) => j.em_campo)
    const posicionados = posicionarJogadoresCampinho(emCampo, formacao)
    const comPosse = estado.posse.clube_id === lado.clube.id
    const avanco = comPosse
      ? (estado.posse.zona === 'ataque' ? 5 : estado.posse.zona === 'meio' ? 2 : -1)
      : -3
    const media = lado.clube.id === meuClubeId ? mediaMeuElenco : mediaRivalElenco
    const identidade = identidadeDoClube(lado.clube.nome)
    return posicionados.map(({ jogador: j, slot, x: baseX, y: baseY }) => {
      // Mandante defende embaixo e ataca pra cima; visitante, o inverso.
      // Cada um fica na sua metade, mas a linha inteira sobe/recua com
      // a posse e cada jogador oscila em volta do slot (movimento vivo
      // mesmo com o relógio pausado pra substituição).
      let x = ehMandante ? baseX : 100 - baseX
      let y = ehMandante ? 52 + (baseY / 100) * 43 : 48 - (baseY / 100) * 43
      y += (ehMandante ? -1 : 1) * avanco
      const hash = [...j.id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      const fase = hash * 0.37 + tickVisual * 0.85 + estado.minuto * 0.21
      x += Math.sin(fase) * 1.35
      y += Math.cos(fase * 0.83) * 1.05
      x = Math.max(5, Math.min(95, x))
      y = Math.max(4, Math.min(96, y))
      const meu = j.clube_id === meuClubeId
      const selecionado = saiId === j.id
      return (
        <button key={j.id} type="button"
          onClick={() => clicarEmCampo(j)}
          disabled={!meu || estado.encerrada}
          aria-label={`${j.nome}, ${slot.rotulo}, overall ${j.overall}${j.machucado ? ', machucado' : ''}`}
          title={`${j.nome} · ${slot.rotulo} · OVR ${j.overall}`}
          className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-700 ease-in-out disabled:cursor-default"
          style={{ left: `${x}%`, top: `${y}%` }}>
          <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black text-white shadow-lg sm:h-9 sm:w-9 ${
            selecionado ? 'bg-yellow-300 text-black' : j.machucado ? 'bg-red-500' : ''}`}
            style={selecionado || j.machucado ? {
              boxShadow: '0 0 0 2px rgba(255,255,255,.9), 0 4px 10px rgba(0,0,0,.45)',
            } : {
              backgroundColor: identidade.primaria,
              boxShadow: `0 0 0 2px ${identidade.secundaria}, 0 0 0 3px rgba(255,255,255,.75), 0 4px 10px rgba(0,0,0,.45)`,
            }}>
            {slot.posicao}
          </span>
          <span className="mt-0.5 max-w-[5.5rem] truncate rounded-md bg-black/75 px-1.5 py-px text-[9px] font-black leading-tight text-white shadow sm:text-[10px]">
            {ehCraque(j.overall, media) ? '⭐' : ''}{nomeCurto(j.nome)}
            {j.amarelos > 0 ? ' 🟨' : ''}{j.machucado ? ' 🩹' : ''}
          </span>
          <span className="mt-px block h-1 w-10 overflow-hidden rounded-full bg-black/65 ring-1 ring-white/25">
            <span className={`block h-full bg-gradient-to-r ${corEnergia(j.energia)}`}
              style={{ width: `${j.energia}%` }} />
          </span>
        </button>
      )
    })
  }

  // Bola visual: acompanha a posse do motor e passeia em volta dela,
  // inclusive na página pausada de substituição.
  const bolaVisual = {
    x: Math.max(4, Math.min(96,
      estado.posse.x + Math.sin(tickVisual * 0.9) * 3.2)),
    y: Math.max(4, Math.min(96,
      estado.posse.y + Math.cos(tickVisual * 0.75) * 2.4)),
  }


  // --- Janela de pênaltis (Brasfoot) ---
  const emCampoDoLado = (lado: LadoPartidaAoVivo) =>
    lado.jogadores.filter((j) => j.em_campo && !j.expulso)
  const goleiroDoLado = (lado: LadoPartidaAoVivo) =>
    emCampoDoLado(lado).find((j) => j.posicao === 'GOL') ||
    [...emCampoDoLado(lado)].sort((a, b) => b.overall - a.overall)[0]
  const minhaVezBater = !!disputa && !disputa.encerrada &&
    disputa.vez_clube_id === meuClubeId
  const cobradoresMeus = disputa
    ? [...cobradoresDisponiveis(disputa, meuClubeId, emCampoDoLado(meuLado))]
        .sort((a, b) => b.overall - a.overall)
    : []
  const cobradorEscolhido = cobradoresMeus.find((j) => j.id === cobradorId) ||
    cobradoresMeus[0] || null

  function baterPenalti(zonaEscolhida: ZonaPenalti) {
    if (!disputa || disputa.encerrada || mostrandoCobranca) return
    let entrada
    if (minhaVezBater) {
      // Eu bato: escolhi o cobrador e o canto; o goleiro da máquina pula.
      if (!cobradorEscolhido) return
      const goleiro = goleiroDoLado(rivalLado)
      entrada = {
        clube_id: meuClubeId,
        jogador_id: cobradorEscolhido.id, nome: cobradorEscolhido.nome,
        posicao: cobradorEscolhido.posicao,
        overall_cobrador: cobradorEscolhido.overall,
        zona: zonaEscolhida, zona_goleiro: sortearZonaPenalti(),
        goleiro_id: goleiro.id, goleiro_nome: goleiro.nome,
        overall_goleiro: goleiro.overall,
      }
    } else {
      // Adversário bate: a máquina escolhe o melhor cobrador e o
      // canto; eu escolhi onde meu goleiro pula.
      const cobradores = [...cobradoresDisponiveis(
        disputa, rivalLado.clube.id, emCampoDoLado(rivalLado))]
        .sort((a, b) => b.overall - a.overall)
      const cobrador = cobradores[0]
      const goleiro = goleiroDoLado(meuLado)
      if (!cobrador || !goleiro) return
      entrada = {
        clube_id: rivalLado.clube.id,
        jogador_id: cobrador.id, nome: cobrador.nome,
        posicao: cobrador.posicao,
        overall_cobrador: cobrador.overall,
        zona: sortearZonaPenalti(), zona_goleiro: zonaEscolhida,
        goleiro_id: goleiro.id, goleiro_nome: goleiro.nome,
        overall_goleiro: goleiro.overall,
      }
    }
    const { estado: novaDisputa, cobranca } = executarCobrancaPenalti(disputa, entrada)
    if (!cobranca) return
    setDisputa(novaDisputa)
    setUltimaCobranca(cobranca)
    setMostrandoCobranca(true)
    setCobradorId(null)
    setNarracao((atual) => [
      `🥅 Pênaltis ${novaDisputa.gols_mandante} × ${novaDisputa.gols_visitante} — ${cobranca.narracao}`,
      ...atual,
    ].slice(0, 30))
    if (cobranca.resultado === 'gol') {
      comemorar(cobranca.clube_id,
        cobranca.clube_id === meuClubeId ? 'meu' : 'rival', cobranca.narracao)
    } else if (cobranca.clube_id !== meuClubeId) {
      tocarApito('inicial', mudoRef.current)
    }
    window.setTimeout(() => setMostrandoCobranca(false), 2100)
  }

  const bolinhasDisputa = (clubeId: string) => {
    if (!disputa) return []
    const minhas = disputa.cobrancas.filter((c) => c.clube_id === clubeId)
    const total = Math.max(5, minhas.length)
    return Array.from({ length: total }, (_, i) =>
      minhas[i] ? (minhas[i].resultado === 'gol' ? '🟢' : '🔴') : '⚪')
  }

  const identidadeComemoracao = comemoracao ? identidadeDoClube(comemoracao.nome) : null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/98 p-3 text-white sm:p-5" role="dialog" aria-label="Rodada ao vivo">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <p className="text-center text-xs font-black uppercase tracking-[0.25em] text-emerald-300">
            🔴 Ao vivo de verdade · {fase || competicao}
          </p>
          <button type="button"
            onClick={() => { const novo = !mudo; setMudo(novo); definirMudo(novo); if (!novo) tocarTesteSomGol() }}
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


        {/* Janela de pênaltis estilo Brasfoot */}
        {disputa && (
          <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#020d07]/97 p-3 sm:p-5"
            role="dialog" aria-label="Disputa de pênaltis">
            <div className="mx-auto max-w-2xl pt-4">
              <p className="text-center text-xs font-black uppercase tracking-[0.25em] text-yellow-300">
                🥅 Disputa de pênaltis · {fase || competicao}
                {disputa.morte_subita && !disputa.encerrada ? ' · morte súbita' : ''}
              </p>

              {/* Placar da disputa com a sequência de cobranças */}
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[1.75rem] bg-black/55 p-4 ring-1 ring-white/15 sm:p-5">
                {[estado.mandante, estado.visitante].map((lado, i) => (
                  <div key={lado.clube.id} className={i === 0 ? 'text-left' : 'text-right'}>
                    <div className={`flex items-center gap-2 ${i === 1 ? 'flex-row-reverse' : ''}`}>
                      <EscudoClube clube={lado.clube.nome} className="h-12 w-12 shrink-0" />
                      <span className="min-w-0 truncate text-base font-black italic sm:text-xl">
                        {lado.clube.nome}
                      </span>
                    </div>
                    <p className="mt-2 text-base tracking-[0.2em]" aria-label="Sequência de cobranças">
                      {bolinhasDisputa(lado.clube.id).join(' ')}
                    </p>
                  </div>
                )).reduce<React.ReactNode[]>((acc, el, i) => i === 0 ? [el] : [...acc,
                  <div key="placar-penaltis" className="text-center">
                    <p className="text-5xl font-black tabular-nums sm:text-6xl">
                      {disputa.gols_mandante} <span className="text-white/40">×</span> {disputa.gols_visitante}
                    </p>
                    <p className="mt-1 text-[11px] font-black uppercase tracking-widest text-white/45">
                      nos pênaltis
                    </p>
                  </div>, el], [])}
              </div>

              {ultimaCobranca && (
                <p className={`mt-3 rounded-2xl px-4 py-3 text-center text-base font-black ring-1 ${
                  ultimaCobranca.resultado === 'gol'
                    ? ultimaCobranca.clube_id === meuClubeId
                      ? 'bg-emerald-400/20 text-emerald-100 ring-emerald-300/50'
                      : 'bg-red-400/20 text-red-100 ring-red-300/50'
                    : 'bg-yellow-300/15 text-yellow-100 ring-yellow-300/40'}`}
                  role="status">
                  {ultimaCobranca.narracao}
                </p>
              )}

              {disputa.encerrada ? (
                <div className="mt-5 text-center">
                  <p className="text-3xl font-black italic">
                    {disputa.vencedor_id === meuClubeId ? '🏆 É TEU! ' : ''}
                    {nomeDoClube(disputa.vencedor_id || '')} vence nos pênaltis!
                  </p>
                  <button onClick={() => entregarResultado(disputa)}
                    className="mt-4 rounded-full bg-emerald-400 px-7 py-3.5 text-base font-black text-black">
                    ✅ Confirmar e gravar a rodada
                  </button>
                </div>
              ) : (
                <>
                  <p className="mt-4 text-center text-lg font-black">
                    {mostrandoCobranca
                      ? '…'
                      : minhaVezBater
                        ? `⚽ Tua vez de bater, ${meuLado.clube.nome}! Escolhe o cobrador e clica onde ele bate:`
                        : `🧤 ${rivalLado.clube.nome} vai bater. Clica onde teu goleiro pula:`}
                  </p>

                  {minhaVezBater && !mostrandoCobranca && (
                    <div className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Escolher cobrador">
                      {cobradoresMeus.map((j) => (
                        <button key={j.id} onClick={() => setCobradorId(j.id)}
                          className={`rounded-full px-3 py-1.5 text-xs font-black ring-1 ${
                            cobradorEscolhido?.id === j.id
                              ? 'bg-yellow-300 text-black ring-yellow-200'
                              : 'bg-white/10 ring-white/25'}`}>
                          {j.posicao} · {nomeCurto(j.nome)} · {j.overall}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* O gol: 6 zonas clicáveis, como no Brasfoot */}
                  <div className="relative mx-auto mt-4 max-w-xl rounded-t-[2rem] border-4 border-b-0 border-white/85 bg-gradient-to-b from-emerald-900/80 to-emerald-700/60 p-2 shadow-2xl"
                    aria-label="Gol — escolhe a zona">
                    <div className="grid grid-cols-3 gap-2">
                      {ZONAS_PENALTI.map((zona) => {
                        const bolaAqui = mostrandoCobranca && ultimaCobranca?.zona === zona
                        const goleiroAqui = mostrandoCobranca && ultimaCobranca?.zona_goleiro === zona
                        return (
                          <button key={zona} type="button"
                            disabled={mostrandoCobranca}
                            onClick={() => baterPenalti(zona)}
                            aria-label={minhaVezBater
                              ? `Bater no ${ROTULO_ZONA_PENALTI[zona]}`
                              : `Goleiro pular no ${ROTULO_ZONA_PENALTI[zona]}`}
                            className={`relative flex h-24 flex-col items-center justify-center rounded-2xl text-center ring-1 transition sm:h-28 ${
                              bolaAqui
                                ? ultimaCobranca?.resultado === 'gol'
                                  ? 'bg-emerald-400 text-black ring-emerald-200'
                                  : 'bg-red-400/70 text-white ring-red-200'
                                : 'bg-white/8 ring-white/25 hover:bg-yellow-300/30 active:bg-yellow-300/50'}`}>
                            <span className="text-3xl" aria-hidden>
                              {bolaAqui ? '⚽' : goleiroAqui ? '🧤' : minhaVezBater ? '🎯' : '🧤'}
                            </span>
                            <span className="mt-1 px-1 text-[11px] font-black uppercase tracking-wide">
                              {ROTULO_ZONA_PENALTI[zona]}
                            </span>
                            {goleiroAqui && bolaAqui && (
                              <span className="absolute right-2 top-2 text-xl" aria-hidden>🧤</span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                    <p className="py-2 text-center text-xs font-bold text-white/70">
                      {minhaVezBater
                        ? `Cobrador: ${cobradorEscolhido?.nome || '—'} · goleiro adversário: ${goleiroDoLado(rivalLado)?.nome || '—'}`
                        : `Teu goleiro: ${goleiroDoLado(meuLado)?.nome || '—'} · cobrador adversário: o melhor deles que ainda não bateu`}
                    </p>
                  </div>
                </>
              )}

              {/* Histórico da disputa */}
              {disputa.cobrancas.length > 0 && (
                <section className="mx-auto mt-4 max-w-xl rounded-[1.5rem] bg-black/50 p-4 ring-1 ring-white/15">
                  <h3 className="mb-2 text-sm font-black uppercase tracking-widest text-white/55">
                    🎙️ Cobrança a cobrança
                  </h3>
                  <ul className="grid gap-1.5 text-sm font-bold text-white/85">
                    {[...disputa.cobrancas].reverse().map((c) => (
                      <li key={c.numero} className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                        {c.resultado === 'gol' ? '⚽' : c.resultado === 'defesa' ? '🧤' : '❌'}{' '}
                        {c.numero}ª · {nomeDoClube(c.clube_id)} — {c.narracao}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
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
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h3 className="text-sm font-black uppercase tracking-widest text-emerald-300">
                  🏟️ {fase || competicao} · ao vivo
                </h3>
                <p className="text-xs font-bold text-white/55">
                  {jogosLista.length} jogo{jogosLista.length === 1 ? '' : 's'} do campeonato · placar andando
                </p>
              </div>
              {jogosLista.map((jogo, i) => {
                const parcial = parcialLista(jogo)
                const meuJogo = jogo.mandante_id === meuClubeId || jogo.visitante_id === meuClubeId
                const notasMandante = meuJogo
                  ? eventosDoLado(jogo.mandante_id).map((e) => e.texto)
                  : notificacoesDoLado(jogo, jogo.mandante_id, estado.minuto).map((n) => n.texto)
                const notasVisitante = meuJogo
                  ? eventosDoLado(jogo.visitante_id).map((e) => e.texto)
                  : notificacoesDoLado(jogo, jogo.visitante_id, estado.minuto).map((n) => n.texto)
                const conteudo = (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 font-black">
                    <div className="min-w-0">
                      <span className="flex min-w-0 items-center gap-2">
                        <EscudoClube clube={nomeDoClube(jogo.mandante_id)} className="h-9 w-9 shrink-0" />
                        <span className="truncate">{nomeDoClube(jogo.mandante_id)}</span>
                      </span>
                      <ul className="mt-1 grid gap-0.5 text-xs font-bold text-white/70">
                        {notasMandante.map((texto, k) => <li key={k} className="truncate">{texto}</li>)}
                      </ul>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-400 px-3 py-1 tabular-nums text-black">
                      {parcial.gm} × {parcial.gv}
                    </span>
                    <div className="min-w-0 text-right">
                      <span className="flex min-w-0 items-center justify-end gap-2">
                        <span className="truncate">{nomeDoClube(jogo.visitante_id)}</span>
                        <EscudoClube clube={nomeDoClube(jogo.visitante_id)} className="h-9 w-9 shrink-0" />
                      </span>
                      <ul className="mt-1 grid gap-0.5 text-xs font-bold text-white/70">
                        {notasVisitante.map((texto, k) => <li key={k} className="truncate">{texto}</li>)}
                      </ul>
                    </div>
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
              <div className="relative h-[640px] overflow-hidden rounded-[1.75rem] shadow-2xl ring-1 ring-emerald-200/40 sm:h-[680px]"
                style={{
                  background:
                    'repeating-linear-gradient(to bottom, #15803d 0 56px, #166534 56px 112px)',
                  boxShadow: 'inset 0 0 70px rgba(0,0,0,.5)',
                }}
                aria-label={`Campinho ao vivo: ${estado.mandante.clube.nome} contra ${estado.visitante.clube.nome}`}>
                {/* Linhas do campo */}
                <div aria-hidden className="absolute inset-3 rounded-md border-2 border-white/75" />
                <div aria-hidden className="absolute left-3 right-3 top-1/2 border-t-2 border-white/75" />
                <div aria-hidden className="absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/75" />
                <div aria-hidden className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85" />
                {/* Áreas de cima (visitante defende) */}
                <div aria-hidden className="absolute left-1/2 top-3 h-[17%] w-[58%] -translate-x-1/2 border-2 border-t-0 border-white/75" />
                <div aria-hidden className="absolute left-1/2 top-3 h-[7%] w-[28%] -translate-x-1/2 border-2 border-t-0 border-white/75" />
                <div aria-hidden className="absolute left-1/2 top-[13%] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/85" />
                <div aria-hidden className="absolute left-1/2 top-[17%] h-10 w-24 -translate-x-1/2 rounded-b-full border-2 border-t-0 border-white/60" />
                <div aria-hidden className="absolute left-1/2 top-1 h-2.5 w-16 -translate-x-1/2 rounded-b bg-white/85 ring-1 ring-black/30" />
                {/* Áreas de baixo (mandante defende) */}
                <div aria-hidden className="absolute bottom-3 left-1/2 h-[17%] w-[58%] -translate-x-1/2 border-2 border-b-0 border-white/75" />
                <div aria-hidden className="absolute bottom-3 left-1/2 h-[7%] w-[28%] -translate-x-1/2 border-2 border-b-0 border-white/75" />
                <div aria-hidden className="absolute bottom-[13%] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/85" />
                <div aria-hidden className="absolute bottom-[17%] left-1/2 h-10 w-24 -translate-x-1/2 rounded-t-full border-2 border-b-0 border-white/60" />
                <div aria-hidden className="absolute bottom-1 left-1/2 h-2.5 w-16 -translate-x-1/2 rounded-t bg-white/85 ring-1 ring-black/30" />
                {/* Escanteios */}
                <div aria-hidden className="absolute left-3 top-3 h-5 w-5 rounded-br-full border-b-2 border-r-2 border-white/60" />
                <div aria-hidden className="absolute right-3 top-3 h-5 w-5 rounded-bl-full border-b-2 border-l-2 border-white/60" />
                <div aria-hidden className="absolute bottom-3 left-3 h-5 w-5 rounded-tr-full border-r-2 border-t-2 border-white/60" />
                <div aria-hidden className="absolute bottom-3 right-3 h-5 w-5 rounded-tl-full border-l-2 border-t-2 border-white/60" />
                {/* Identificação dos dois times, um em cada metade */}
                <p className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-[11px] font-black text-white ring-1 ring-white/30">
                  <EscudoClube clube={estado.visitante.clube.nome} className="h-5 w-5" />
                  {estado.visitante.clube.nome} · {estado.visitante.clube.formacao || '4-4-2'}
                  {estado.posse.clube_id === estado.visitante.clube.id ? ' · ⚽' : ''}
                </p>
                <p className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-[11px] font-black text-white ring-1 ring-white/30">
                  <EscudoClube clube={estado.mandante.clube.nome} className="h-5 w-5" />
                  {estado.mandante.clube.nome} · {estado.mandante.clube.formacao || '4-4-2'}
                  {estado.posse.clube_id === estado.mandante.clube.id ? ' · ⚽' : ''}
                </p>
                {renderLadoCampinho(estado.visitante, false)}
                {renderLadoCampinho(estado.mandante, true)}
                {/* Bolinha andando conforme a posse */}
                <span aria-hidden
                  className="absolute z-30 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[13px] shadow-[0_0_18px_rgba(255,255,255,0.95)] ring-2 ring-black/50 transition-all duration-700 ease-in-out"
                  style={{ left: `${bolaVisual.x}%`, top: `${bolaVisual.y}%` }}>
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
