'use client'

// ProLiga Manager — partida AO VIVO DE VERDADE do clube do técnico
// (Bruno, 2026-12-29): não é replay de resultado pré-salvo. O motor
// minuto a minuto (managerPartidaAoVivo) sorteia gol/cartão/chance a
// cada minuto com força, tática, energia e quem está em campo; o
// técnico substitui a qualquer hora e a troca vale do minuto
// seguinte. No apito final o resultado é entregue pra gravar.
// Outros jogos da rodada simulam em segundo plano, como sempre.
// Velocidades 1x/2x/4x, pausar e pular só com 1 técnico online;
// com 2+, relógio travado em 1x igual pra todo mundo.

import { useEffect, useMemo, useRef, useState } from 'react'
import EscudoClube from '@/components/EscudoClube'
import {
  criarPartidaAoVivo, avancarMinuto, substituicao,
  MAX_SUBSTITUICOES_AO_VIVO,
  type EstadoPartidaAoVivo, type JogadorPartidaAoVivo,
} from '@/utils/managerPartidaAoVivo'
import { ehCraque, mediaOverallElenco, corEnergia } from '@/utils/managerEnergia'
import type { ClubeManagerRow, ElencoManagerRow } from '@/utils/managerClient'
import type { GolManager, EventoPartidaManager } from '@/utils/managerRegras'

export type ResultadoPartidaAoVivoReal = {
  gols_mandante: number
  gols_visitante: number
  artilheiros: GolManager[]
  eventos: EventoPartidaManager[]
  /** Minutos jogados por jogador (energia/desgaste pós-jogo). */
  minutos: { jogador_id: string; clube_id: string; minutos: number; posicao: string }[]
}

const SETOR_ORDEM: Record<string, number> = { GOL: 0, DEF: 1, MEI: 2, ATA: 3 }
const SETOR_POSICAO: Record<string, string> = {
  GOL: 'GOL', LD: 'DEF', ZAG: 'DEF', LE: 'DEF',
  VOL: 'MEI', MC: 'MEI', MEI: 'MEI', PE: 'ATA', PD: 'ATA', ATA: 'ATA',
}

export default function PartidaAoVivoManager({
  competicao, mandante, visitante, elencoMandante, elencoVisitante,
  meuClubeId, tecnicosOnline, onFim,
}: {
  competicao: string
  mandante: ClubeManagerRow
  visitante: ClubeManagerRow
  elencoMandante: ElencoManagerRow[]
  elencoVisitante: ElencoManagerRow[]
  meuClubeId: string
  tecnicosOnline: number
  onFim: (resultado: ResultadoPartidaAoVivoReal) => void
}) {
  const solo = tecnicosOnline <= 1
  const [estado, setEstado] = useState<EstadoPartidaAoVivo>(() => criarPartidaAoVivo({
    mandante: { ...mandante },
    visitante: { ...visitante },
    elencoMandante: elencoMandante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
    elencoVisitante: elencoVisitante.map((j) => ({ ...j, energia: j.energia ?? 100 })),
  }))
  const [velocidade, setVelocidade] = useState(1)
  const [pausado, setPausado] = useState(false)
  const [saiId, setSaiId] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const fimEntregue = useRef(false)
  const estadoRef = useRef(estado)
  estadoRef.current = estado

  const meuLado = estado.mandante.clube.id === meuClubeId ? estado.mandante : estado.visitante
  const mediaMeuElenco = useMemo(
    () => mediaOverallElenco(meuLado.jogadores), [meuLado.jogadores])

  // Relógio: 1x = 1 minuto de jogo por segundo real.
  useEffect(() => {
    if (estado.encerrada || pausado) return
    const ms = 1000 / (solo ? velocidade : 1)
    const timer = setInterval(() => {
      setEstado((atual) => atual.encerrada ? atual : avancarMinuto(atual).estado)
    }, ms)
    return () => clearInterval(timer)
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
  }

  const eventosDoLado = (clubeId: string) => [
    ...estado.gols.filter((g) => g.clube_id === clubeId).map((g) => ({
      minuto: g.minuto, texto: `⚽ ${g.minuto}' ${g.nome}${g.cenario === 'penalti' ? ' (pênalti)' : g.cenario === 'falta' ? ' (falta)' : ''}`,
    })),
    ...estado.eventos.filter((e) => e.clube_id === clubeId).map((e) => ({
      minuto: e.minuto,
      texto: e.tipo === 'substituicao'
        ? `🔁 ${e.minuto}' ${e.entra_nome} no lugar de ${e.sai_nome}`
        : `${e.tipo === 'cartao_vermelho' ? '🟥' : '🟨'} ${e.minuto}' ${e.nome}`,
    })),
  ].sort((a, b) => a.minuto - b.minuto)

  const emCampoMeu = meuLado.jogadores.filter((j) => j.em_campo)
  const bancoMeu = meuLado.jogadores.filter((j) => !j.em_campo && !j.saiu && !j.expulso)
  const linhasCampinho = ['ATA', 'MEI', 'DEF', 'GOL'].map((setor) =>
    emCampoMeu.filter((j) => (SETOR_POSICAO[j.posicao] || 'MEI') === setor))

  const ultimoGol = estado.gols[estado.gols.length - 1]
  const bannerGol = ultimoGol && estado.minuto - ultimoGol.minuto <= 1 && !estado.encerrada

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/98 p-3 text-white sm:p-5" role="dialog" aria-label="Partida ao vivo">
      <div className="mx-auto max-w-4xl">
        <p className="text-center text-xs font-black uppercase tracking-[0.25em] text-emerald-300">
          🔴 Ao vivo de verdade · {competicao}
        </p>
        {bannerGol && (
          <p className="mx-auto mt-3 max-w-xl rounded-2xl bg-emerald-400 px-5 py-3 text-center text-lg font-black text-black">
            GOOOL! {ultimoGol.narracao || `${ultimoGol.nome} marca!`}
          </p>
        )}

        {/* Placar com eventos embaixo de cada escudo (regra do Bruno) */}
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
                {estado.encerrada ? 'apito final — gravando…' : pausado ? 'pausado' : 'bola rolando'}
              </p>
            </div>, el], [])}
        </div>

        {/* Controles do relógio */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {solo ? (
            <>
              {[1, 2, 4].map((v) => (
                <button key={v} onClick={() => { setVelocidade(v); setPausado(false) }}
                  className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${velocidade === v && !pausado ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/25'}`}>
                  {v}x
                </button>
              ))}
              <button onClick={() => setPausado((p) => !p)} disabled={estado.encerrada}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
                {pausado ? '▶ Retomar' : '⏸ Pausar'}
              </button>
              <button onClick={pularProFinal} disabled={estado.encerrada}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
                ⏭ Pular pro final
              </button>
            </>
          ) : (
            <p className="text-xs font-bold text-white/55">
              👥 {tecnicosOnline} técnicos online — relógio igual pra todo mundo, sem pausar nem acelerar.
            </p>
          )}
        </div>

        {/* Campinho do meu time + banco pra substituir a qualquer hora */}
        <div className="mt-4 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-[1.75rem] bg-gradient-to-b from-emerald-900/80 to-emerald-950 p-3 ring-1 ring-emerald-300/30 sm:p-4">
            <p className="text-center text-xs font-black uppercase tracking-widest text-emerald-200/80">
              ⚽ {meuLado.clube.nome} · {meuLado.clube.formacao || '4-4-2'} · {meuLado.clube.tatica || 'equilibrada'}
              {' '}· subs {meuLado.substituicoes_usadas}/{MAX_SUBSTITUICOES_AO_VIVO}
            </p>
            <div className="mt-2 space-y-2">
              {linhasCampinho.map((linha, i) => (
                <div key={i} className="flex flex-wrap justify-center gap-1.5">
                  {linha.map((j) => (
                    <button key={j.id} onClick={() => clicarEmCampo(j)}
                      className={`w-[31%] min-w-24 rounded-xl px-2 py-1.5 text-left ring-1 transition sm:w-auto sm:min-w-32 ${saiId === j.id ? 'bg-yellow-300 text-black ring-yellow-200' : 'bg-black/45 ring-white/20'}`}>
                      <span className="block truncate text-xs font-black">
                        {ehCraque(j.overall, mediaMeuElenco) ? '⭐ ' : ''}{j.nome}
                        {j.amarelos > 0 ? ' 🟨' : ''}
                      </span>
                      <span className={`block text-[11px] font-bold ${saiId === j.id ? 'text-black/70' : 'text-white/60'}`}>
                        {j.posicao} · {j.overall} · ⚡{Math.round(j.energia)}
                      </span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/15">
                        <span className={`block h-full rounded-full bg-gradient-to-r ${corEnergia(j.energia)}`} style={{ width: `${j.energia}%` }} />
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-[11px] font-bold text-emerald-100/60">
              Clica em quem sai, depois em quem entra do banco — vale do minuto seguinte.
            </p>
          </div>

          <div className="rounded-[1.75rem] bg-black/50 p-3 ring-1 ring-white/15 sm:p-4">
            <p className="text-xs font-black uppercase tracking-widest text-white/55">🪑 Banco de reservas</p>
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
        </div>
      </div>
    </div>
  )
}
