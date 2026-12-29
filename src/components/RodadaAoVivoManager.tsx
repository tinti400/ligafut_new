'use client'

// ProLiga Manager — tela "rodada ao vivo": apresentação minuto a
// minuto de uma rodada já simulada e gravada. Relógio acelerado
// (1x = 90 minutos de jogo em ~90 segundos reais), gol aparece na
// hora com artilheiro, tabela mexendo ao vivo e destaque pro jogo
// do clube do usuário.
//
// Regra do Bruno pro botão pular: só pula pro final se tiver só 1
// jogador online na liga. Com 2+ online, o tempo passa igual pra
// todo mundo — relógio compartilhado a partir do giro da rodada,
// sem pular, sem pausar e sem mudar velocidade — pra ninguém ver
// o resultado antes dos outros. Replay de rodada antiga é livre.
//
// Regra do Bruno (2026-12-28) pra tela: mostra a competição dos
// times que são online. Time que é só parte do universo continua
// simulado, mas não roda ao vivo na tela — só aparece se alguém
// pesquisar aquela competição na busca.

import { useEffect, useMemo, useRef, useState } from 'react'
import EscudoClube from '@/components/EscudoClube'
import { identidadeDoClube } from '@/utils/identidadeClube'
import {
  tocarSomGol, tocarApito, tocarTesteSomGol, somEstaMudo, definirMudo,
  instalarDesbloqueioSomGol,
} from '@/utils/managerSomGol'
import {
  MINUTO_FINAL, eventosAoVivo, eventosPorJogo, placarDosEventos,
  tabelaAoVivo, rotuloRelogio, filtrarGruposPorBusca, eventoNotificaGol,
  estadoRelogioAoVivo, avancarMinutoAoVivo, notificacoesDoLado,
  ROTULO_CENARIO,
  type GrupoAoVivo, type JogoAoVivo,
} from '@/utils/managerRodadaAoVivo'

export type GrupoExibicaoAoVivo = GrupoAoVivo & {
  rotulo: string
  /** Competição com clube de técnico humano online: roda ao vivo. */
  online: boolean
  clubesTabela: { id: string; nome: string }[]
  jogosAnteriores: JogoAoVivo[]
  mostrarTabela: boolean
}

const VELOCIDADES = [1, 2, 4]

export default function RodadaAoVivoManager({
  titulo,
  grupos,
  meuClubeId,
  nomeClube,
  jornal,
  modo,
  inicioCompartilhadoEm,
  tecnicosOnline,
  clubesOnlineIds = [],
  onFechar,
}: {
  titulo: string
  grupos: GrupoExibicaoAoVivo[]
  meuClubeId: string | null
  nomeClube: (id: string) => string
  jornal?: string | null
  /** 'ao_vivo' = rodada que acabou de girar; 'replay' = rodada antiga. */
  modo: 'ao_vivo' | 'replay'
  /** Instante em que a rodada girou (simulada_em), pro relógio igual. */
  inicioCompartilhadoEm?: string | null
  /** Técnicos com clube online na liga agora (heartbeat). */
  tecnicosOnline: number
  /** Clubes com técnico online: só gol deles vira notificação/banner. */
  clubesOnlineIds?: string[]
  onFechar: () => void
}) {
  const gruposOnline = grupos.filter((g) => g.online)
  const gruposUniverso = grupos.filter((g) => !g.online)
  const [grupoChave, setGrupoChave] = useState(
    (gruposOnline[0] || grupos[0])?.chave || '')
  const grupo = grupos.find((g) => g.chave === grupoChave) || gruposOnline[0] || grupos[0]
  const [buscaCompeticao, setBuscaCompeticao] = useState('')
  const resultadosBusca = filtrarGruposPorBusca(
    gruposUniverso, buscaCompeticao, (g) => g.rotulo).slice(0, 30)

  // Com 2+ online na rodada ao vivo: relógio compartilhado e travado.
  // Solo/replay: do 0', no ritmo 1x/2x/4x. Início velho nunca abre a
  // tela já no fim (estadoRelogioAoVivo devolve exibição livre do 0').
  const relogioInicial = useMemo(
    () => estadoRelogioAoVivo(modo, tecnicosOnline, inicioCompartilhadoEm),
    // Só na abertura da tela: presença mudando no meio não reinicia
    // nem pula o relógio de quem já está assistindo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const compartilhado = relogioInicial.compartilhado
  const podeControlar = !compartilhado

  const minutoCompartilhado = () => {
    if (!inicioCompartilhadoEm) return 0
    const decorridoSeg = (Date.now() - new Date(inicioCompartilhadoEm).getTime()) / 1000
    return Math.max(0, Math.min(MINUTO_FINAL, decorridoSeg))
  }

  // Performance: o relógio anda num ref e o estado (que re-renderiza a
  // tela inteira) só muda quando o minuto inteiro vira — 1 render por
  // minuto de jogo, não 5 por segundo.
  const minutoRef = useRef(relogioInicial.minutoInicial)
  const [minuto, setMinuto] = useState(() => Math.floor(minutoRef.current))
  const [rodando, setRodando] = useState(true)
  const [velocidade, setVelocidade] = useState(1)
  const [mostrarTodosJogos, setMostrarTodosJogos] = useState(false)
  const [mudo, setMudo] = useState(() => somEstaMudo())
  const ultimoGolSonoro = useRef<string>('')
  const minutoAnteriorSom = useRef<number | null>(null)
  const apitosTocados = useRef<Set<string>>(new Set())

  // Áudio: desbloqueia no primeiro toque nesta tela (o START já
  // desbloqueia no clique; isto cobre replay/entrada direta).
  useEffect(() => instalarDesbloqueioSomGol(), [])

  // Apitos do árbitro nos marcos da exibição: inicial (se pegou o
  // começo), fim do 1º tempo (45'), começo do 2º (46') e final.
  useEffect(() => {
    const anterior = minutoAnteriorSom.current
    minutoAnteriorSom.current = minuto
    const apitar = (chave: string, tipo: 'inicial' | 'intervalo' | 'segundo_tempo' | 'final') => {
      if (apitosTocados.current.has(chave)) return
      apitosTocados.current.add(chave)
      tocarApito(tipo, mudo)
    }
    if (anterior === null) {
      if (minuto <= 1) apitar('inicial', 'inicial')
      return
    }
    if (minuto < anterior) { apitosTocados.current.clear(); return } // replay reiniciado
    if (anterior < 45 && minuto >= 45) apitar('intervalo', 'intervalo')
    if (anterior < 46 && minuto >= 46) apitar('segundo_tempo', 'segundo_tempo')
    if (anterior < MINUTO_FINAL && minuto >= MINUTO_FINAL) apitar('final', 'final')
  }, [minuto, mudo])
  const ultimoTick = useRef<number>(Date.now())

  const aplicarMinuto = (valor: number) => {
    minutoRef.current = Math.max(0, Math.min(MINUTO_FINAL, valor))
    const inteiro = Math.floor(minutoRef.current)
    setMinuto((anterior) => (anterior === inteiro ? anterior : inteiro))
  }

  useEffect(() => {
    ultimoTick.current = Date.now()
    const timer = setInterval(() => {
      const agora = Date.now()
      const deltaSeg = (agora - ultimoTick.current) / 1000
      ultimoTick.current = agora
      if (document.hidden) return
      if (compartilhado) aplicarMinuto(minutoCompartilhado())
      else if (rodando) aplicarMinuto(avancarMinutoAoVivo(minutoRef.current, deltaSeg, velocidade))
    }, 200)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compartilhado, rodando, velocidade, inicioCompartilhadoEm])

  const acabou = minuto >= MINUTO_FINAL
  const eventos = useMemo(() => (grupo ? eventosAoVivo(grupo.jogos) : []), [grupo])
  const porJogo = useMemo(() => eventosPorJogo(eventos), [eventos])
  const eventosAteAgora = useMemo(
    () => eventos.filter((e) => e.minuto <= minuto), [eventos, minuto])
  // Notificação de gol só de clube com técnico online (regra do Bruno);
  // o resto só muda o placar e entra na lista de gols.
  const onlineSet = useMemo(() => new Set(clubesOnlineIds), [clubesOnlineIds])
  const ultimoEvento = useMemo(() => {
    for (let i = eventosAteAgora.length - 1; i >= 0; i--) {
      if (eventoNotificaGol(eventosAteAgora[i], onlineSet, meuClubeId)) {
        return eventosAteAgora[i]
      }
    }
    return null
  }, [eventosAteAgora, onlineSet, meuClubeId])
  // Comemoração de gol (Bruno, 2026-12-29): som de narrador pro meu
  // clube e pra outro técnico online; gol contra mim, grito de zoeira.
  useEffect(() => {
    if (!ultimoEvento || minuto - ultimoEvento.minuto >= 2 || acabou) return
    const chave = `${ultimoEvento.jogo.mandante_id}|${ultimoEvento.jogo.visitante_id}|${ultimoEvento.minuto}|${ultimoEvento.gol.nome}`
    if (ultimoGolSonoro.current === chave) return
    ultimoGolSonoro.current = chave
    const contraMim = !!meuClubeId && ultimoEvento.gol.clube_id !== meuClubeId &&
      (ultimoEvento.jogo.mandante_id === meuClubeId ||
        ultimoEvento.jogo.visitante_id === meuClubeId)
    tocarSomGol(
      ultimoEvento.gol.clube_id === meuClubeId ? 'meu' : contraMim ? 'rival' : 'online',
      nomeClube(ultimoEvento.gol.clube_id), mudo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimoEvento?.minuto, ultimoEvento?.gol.nome, minuto, acabou, mudo])

  const tabela = useMemo(
    () => (grupo?.mostrarTabela
      ? tabelaAoVivo(grupo.clubesTabela, grupo.jogosAnteriores, grupo.jogos, minuto)
      : []),
    [grupo, minuto]
  )

  // Hooks sempre antes de qualquer retorno antecipado.
  const jogosOrdenados = useMemo(() => [...(grupo?.jogos || [])].sort((a, b) => {
    const meuA = meuClubeId && (a.mandante_id === meuClubeId || a.visitante_id === meuClubeId) ? 0 : 1
    const meuB = meuClubeId && (b.mandante_id === meuClubeId || b.visitante_id === meuClubeId) ? 0 : 1
    const onlineA = onlineSet.has(a.mandante_id) || onlineSet.has(a.visitante_id) ? 0 : 1
    const onlineB = onlineSet.has(b.mandante_id) || onlineSet.has(b.visitante_id) ? 0 : 1
    return meuA - meuB || onlineA - onlineB
  }), [grupo, meuClubeId, onlineSet])
  // Volume: renderiza os primeiros jogos (teu + online na frente) e o
  // resto só sob demanda — tela leve mesmo em rodada do universo todo.
  const LIMITE_JOGOS = 24
  const jogosVisiveis = mostrarTodosJogos
    ? jogosOrdenados : jogosOrdenados.slice(0, LIMITE_JOGOS)

  if (!grupo) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/97 p-3 text-white sm:p-5" role="dialog" aria-label="Rodada ao vivo">
      <div className="mx-auto max-w-5xl">
        <header className="rounded-[1.75rem] bg-black/55 p-4 ring-1 ring-emerald-300/35 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.25em] text-emerald-300">
                {modo === 'ao_vivo' ? '🔴 Rodada ao vivo' : '▶️ Replay da rodada'}
              </p>
              <h2 className="mt-1 text-xl font-black italic sm:text-3xl">{titulo}</h2>
              <p className="mt-1 text-sm font-bold text-white/65">
                {grupo.rotulo} · {tecnicosOnline} técnico{tecnicosOnline === 1 ? '' : 's'} online na liga
                {compartilhado ? ' · relógio igual pra todo mundo' : ''}
              </p>
            </div>
            <span className="flex gap-2">
              <button type="button"
                onClick={() => { const novo = !mudo; setMudo(novo); definirMudo(novo); if (!novo) tocarTesteSomGol() }}
                aria-label={mudo ? 'Ligar som do gol' : 'Mutar som do gol'}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                {mudo ? '🔇 Som desligado' : '🔊 Som do gol'}
              </button>
              <button onClick={onFechar} aria-label="Fechar rodada ao vivo"
                className="rounded-full bg-white/10 px-4 py-2 font-black ring-1 ring-white/25">✕ Fechar</button>
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className={`rounded-2xl px-5 py-3 text-3xl font-black tabular-nums ring-1 ${acabou ? 'bg-white/10 ring-white/25' : 'bg-emerald-400 text-black ring-emerald-300'}`}>
              {Math.floor(minuto)}&apos;
            </span>
            <div className="min-w-40 flex-1">
              <p className="font-black">{rotuloRelogio(minuto)}</p>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
                  style={{ width: `${(minuto / MINUTO_FINAL) * 100}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
              🟢 Competições com time online
            </p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {gruposOnline.map((g) => (
                <button key={g.chave} onClick={() => setGrupoChave(g.chave)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-black ring-1 ${g.chave === grupo.chave ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/25'}`}>
                  {g.rotulo}
                </button>
              ))}
            </div>
            {!grupo.online && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-white/70">
                <span className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/25">
                  🌎 {grupo.rotulo} · só parte do universo
                </span>
                <button onClick={() => setGrupoChave((gruposOnline[0] || grupos[0]).chave)}
                  className="rounded-full bg-emerald-400 px-3 py-1.5 font-black text-black">
                  ← Voltar pras online
                </button>
              </p>
            )}
            {gruposUniverso.length > 0 && (
              <div className="mt-3">
                <input value={buscaCompeticao}
                  onChange={(e) => setBuscaCompeticao(e.target.value)}
                  placeholder="🔎 Pesquisar outra competição do universo…"
                  aria-label="Pesquisar competição do universo"
                  className="w-full max-w-md rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold ring-1 ring-white/25 placeholder:text-white/40" />
                {buscaCompeticao.trim() && (
                  resultadosBusca.length === 0
                    ? <p className="mt-2 text-sm font-bold text-white/55">
                        Nenhuma competição do universo com esse nome nesta rodada.
                      </p>
                    : <div className="mt-2 flex max-h-44 flex-wrap gap-2 overflow-y-auto">
                        {resultadosBusca.map((g) => (
                          <button key={g.chave}
                            onClick={() => { setGrupoChave(g.chave); setBuscaCompeticao('') }}
                            className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${g.chave === grupo.chave ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/5 ring-white/20'}`}>
                            🌎 {g.rotulo}
                          </button>
                        ))}
                      </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {podeControlar ? (
              <>
                <button onClick={() => { if (acabou) { aplicarMinuto(0); setRodando(true) } else setRodando((r) => !r) }}
                  className="rounded-full bg-emerald-400 px-4 py-2 font-black text-black">
                  {acabou ? '↺ Assistir de novo' : rodando ? '⏸️ Pausar' : '▶️ Continuar'}
                </button>
                {VELOCIDADES.map((v) => (
                  <button key={v} onClick={() => setVelocidade(v)}
                    className={`rounded-full px-3 py-2 text-sm font-black ring-1 ${velocidade === v ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/25'}`}>
                    {String(v).replace('.', ',')}x
                  </button>
                ))}
                {!acabou && (
                  <button onClick={() => { aplicarMinuto(MINUTO_FINAL); setRodando(false) }}
                    className="rounded-full bg-white/10 px-4 py-2 font-black ring-1 ring-white/25">
                    ⏭️ Pular pro final
                  </button>
                )}
              </>
            ) : (
              <p className="rounded-2xl bg-amber-400/15 px-4 py-2.5 text-sm font-bold text-amber-100 ring-1 ring-amber-300/40">
                🔒 {tecnicosOnline} técnicos online: sem pular nem acelerar — o tempo passa igual pra todo mundo,
                pra ninguém ver o resultado antes dos outros.
              </p>
            )}
          </div>
        </header>

        {ultimoEvento && minuto - ultimoEvento.minuto < 4 && !acabou && (
          <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center p-4"
            role="status" aria-label={`Gol do ${nomeClube(ultimoEvento.gol.clube_id)}`}>
            <div className="animate-bounce rounded-[2rem] px-8 py-6 text-center shadow-2xl ring-4 ring-white/60"
              style={{ backgroundColor: identidadeDoClube(nomeClube(ultimoEvento.gol.clube_id)).primaria }}>
              <div className="mx-auto w-fit origin-bottom -rotate-6">
                <EscudoClube clube={nomeClube(ultimoEvento.gol.clube_id)} className="h-28 w-28 sm:h-36 sm:w-36" />
              </div>
              <p className="mt-2 text-4xl font-black italic text-white drop-shadow sm:text-5xl">
                {meuClubeId && ultimoEvento.gol.clube_id !== meuClubeId &&
                  (ultimoEvento.jogo.mandante_id === meuClubeId ||
                    ultimoEvento.jogo.visitante_id === meuClubeId)
                  ? 'Gol deles… 😤' : 'GOOOOL!'}
              </p>
              <p className="mt-1 text-lg font-black text-white">
                {nomeClube(ultimoEvento.gol.clube_id)}
                {ultimoEvento.gol.cenario ? ` · ${ROTULO_CENARIO[ultimoEvento.gol.cenario] || ultimoEvento.gol.cenario}` : ''}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm font-bold text-white/85">
                {ultimoEvento.gol.narracao || `${ultimoEvento.gol.nome} aos ${ultimoEvento.minuto}'`}
                {' '}— {nomeClube(ultimoEvento.jogo.mandante_id)} {ultimoEvento.placar_mandante} × {ultimoEvento.placar_visitante} {nomeClube(ultimoEvento.jogo.visitante_id)}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
          <section className="grid gap-2">
            {jogosVisiveis.map((jogo, i) => {
              const eventosDoJogo = porJogo.get(jogo) || []
              const parcial = placarDosEventos(jogo, eventosDoJogo, minuto)
              const meuJogo = !!meuClubeId && (jogo.mandante_id === meuClubeId || jogo.visitante_id === meuClubeId)
              const golsJogo = eventosDoJogo.filter((e) => e.minuto <= minuto)
              const golRecente = golsJogo.some(
                (e) => minuto - e.minuto < 4 && eventoNotificaGol(e, onlineSet, meuClubeId))
              return (
                <article key={jogo.id || `${jogo.mandante_id}-${jogo.visitante_id}-${i}`}
                  className={`rounded-2xl px-4 py-3 ring-1 transition-colors ${golRecente && !acabou ? 'bg-emerald-400/25 ring-emerald-300' : meuJogo ? 'bg-emerald-400/10 ring-emerald-300/60' : 'bg-black/45 ring-white/12'}`}>
                  {meuJogo && <p className="mb-1 text-[11px] font-black uppercase tracking-widest text-emerald-300">⭐ Teu jogo</p>}
                  {/* Notificação embaixo de cada escudo (Bruno, 2026-12-29):
                      gol/cartão/substituição do mandante embaixo do escudo
                      dele; do visitante, embaixo do escudo visitante. */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 font-black">
                    <div className="min-w-0">
                      <span className="flex min-w-0 items-center gap-2">
                        <EscudoClube clube={nomeClube(jogo.mandante_id)} className="h-9 w-9 shrink-0" />
                        <span className="truncate">{nomeClube(jogo.mandante_id)}</span>
                      </span>
                      <ul className="mt-1.5 grid gap-0.5 text-xs font-bold leading-relaxed text-white/70">
                        {notificacoesDoLado(jogo, jogo.mandante_id, minuto).map((n, k) => (
                          <li key={k} className={n.tipo === 'cartao_vermelho' ? 'text-red-300' : n.tipo === 'gol' ? 'text-emerald-200' : ''}>
                            {n.texto}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-400 px-3 py-1 tabular-nums text-black">
                      {parcial.gols_mandante} × {parcial.gols_visitante}
                    </span>
                    <div className="min-w-0 text-right">
                      <span className="flex min-w-0 items-center justify-end gap-2">
                        <span className="truncate">{nomeClube(jogo.visitante_id)}</span>
                        <EscudoClube clube={nomeClube(jogo.visitante_id)} className="h-9 w-9 shrink-0" />
                      </span>
                      <ul className="mt-1.5 grid gap-0.5 text-xs font-bold leading-relaxed text-white/70">
                        {notificacoesDoLado(jogo, jogo.visitante_id, minuto).map((n, k) => (
                          <li key={k} className={n.tipo === 'cartao_vermelho' ? 'text-red-300' : n.tipo === 'gol' ? 'text-emerald-200' : ''}>
                            {n.texto}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {acabou && jogo.vencedor_penaltis_id && (
                    <p className="mt-1.5 text-xs font-black text-amber-200">
                      🥅 {nomeClube(jogo.vencedor_penaltis_id)} venceu nos pênaltis
                    </p>
                  )}
                </article>
              )
            })}
            {!mostrarTodosJogos && jogosOrdenados.length > LIMITE_JOGOS && (
              <button onClick={() => setMostrarTodosJogos(true)}
                className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-black ring-1 ring-white/25">
                Mostrar todos os {jogosOrdenados.length} jogos da competição
              </button>
            )}
          </section>

          <div className="grid gap-4">
            {grupo.mostrarTabela && tabela.length > 0 && (
              <section className="overflow-x-auto rounded-[1.5rem] bg-black/45 p-4 ring-1 ring-white/15">
                <h3 className="mb-2 text-lg font-black italic">📊 Tabela ao vivo</h3>
                <table className="w-full min-w-[340px] text-sm font-bold">
                  <thead className="text-left text-white/50">
                    <tr><th className="p-1.5">#</th><th className="p-1.5">Clube</th><th className="p-1.5">P</th><th className="p-1.5">J</th><th className="p-1.5">SG</th><th className="p-1.5" aria-label="Variação" /></tr>
                  </thead>
                  <tbody>
                    {tabela.map((l, i) => {
                      const variacao = l.posicao_anterior == null ? 0 : l.posicao_anterior - (i + 1)
                      return (
                        <tr key={l.clube_id}
                          className={`border-t border-white/10 ${l.clube_id === meuClubeId ? 'bg-emerald-400/15' : ''}`}>
                          <td className="p-1.5 font-black">{i + 1}</td>
                          <td className="p-1.5">
                            <span className="flex items-center gap-2">
                              <EscudoClube clube={l.nome} className="h-6 w-6 shrink-0" />
                              <span className="truncate">{l.nome}</span>
                            </span>
                          </td>
                          <td className="p-1.5 font-black">{l.pontos}</td>
                          <td className="p-1.5">{l.jogos}</td>
                          <td className="p-1.5">{l.saldo}</td>
                          <td className="p-1.5 text-xs">
                            {minuto > 0 && variacao > 0 && <span className="font-black text-emerald-300">▲{variacao}</span>}
                            {minuto > 0 && variacao < 0 && <span className="font-black text-red-300">▼{-variacao}</span>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </section>
            )}

            <section className="rounded-[1.5rem] bg-black/45 p-4 ring-1 ring-white/15">
              <h3 className="mb-2 text-lg font-black italic">⚽ Gols da rodada</h3>
              {eventosAteAgora.length === 0
                ? <p className="text-sm font-bold text-white/55">Nenhum gol ainda…</p>
                : <ul className="grid gap-1.5 text-sm font-bold">
                    {[...eventosAteAgora].reverse().slice(0, 30).map((e, i) => (
                      <li key={`${e.minuto}-${e.gol.nome}-${i}`} className="rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                        <span className="text-emerald-300">{e.minuto}&apos;</span> {e.gol.nome} ({nomeClube(e.gol.clube_id)})
                        {e.gol.cenario ? ` · ${ROTULO_CENARIO[e.gol.cenario] || e.gol.cenario}` : ''} —
                        {' '}{nomeClube(e.jogo.mandante_id)} {e.placar_mandante} × {e.placar_visitante} {nomeClube(e.jogo.visitante_id)}
                      </li>
                    ))}
                  </ul>}
            </section>
          </div>
        </div>

        {acabou && jornal && (
          <p className="mt-4 rounded-[1.5rem] bg-black/55 p-5 text-sm font-bold leading-relaxed ring-1 ring-emerald-300/35">
            {jornal}
          </p>
        )}
        {acabou && (
          <button onClick={onFechar}
            className="mt-4 w-full rounded-full bg-emerald-400 px-5 py-3 font-black text-black">
            Ver tabela, artilharia e jornal da rodada
          </button>
        )}
      </div>
    </div>
  )
}
