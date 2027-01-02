'use client'

// Sala do Evento de Leilão ao vivo.
// O evento é a moldura agendada do leilão existente: jogadores da fila
// (vinculados pelo ADM) entram um por vez no martelo por 90s, com as mesmas
// RPCs de lance/finalização da tela /leilao (+R$ 2 mi, anti-snipe +15s).
// Presença e narração vêm do servidor (ping + trigger no banco); a sala só
// faz polling curto (2s) — sem websocket, sem depender de realtime.
// Antes da migração scripts/migracao-leilao-evento-ao-vivo.sql ser aplicada,
// a sala avisa e aponta pro leilão normal: nada quebra.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import { createClient } from '@/lib/supabaseLiga'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import { validarLance, LEILAO_INCREMENTO_MINIMO } from '@/utils/leilaoRegras'
import {
  faseEvento,
  formatarContagem,
  msAteInicio,
  presencaOnline,
  validarAgendamento,
  PRESENCA_PING_MS,
  SALA_POLL_MS,
  type EventoLeilao,
} from '@/utils/leilaoEventoRegras'
import CardJogadorLeilao from '@/components/CardJogadorLeilao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type ItemEvento = {
  id: string
  nome: string
  posicao: string
  overall: number
  nacionalidade?: string | null
  imagem_url?: string | null
  valor_atual: number
  nome_time_vencedor?: string | null
  id_time_vencedor?: string | null
  fim: string
  criado_em: string
  status: string
  ordem_evento?: number | null
  anterior?: string | null
}

type FeedItem = { id: number; tipo: string; texto: string; criado_em: string }
type Presenca = { usuario: string; time_id?: string | null; nome_time?: string | null; ultimo_ping: string }
type Clube = { id: string; nome: string; logo_url?: string | null }

const brl = (v?: number | null) =>
  typeof v === 'number'
    ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
    : '—'

const tabelaAusente = (erro: any) =>
  !!erro && (erro.code === '42P01' || erro.code === 'PGRST205' || /does not exist|schema cache/i.test(erro.message || ''))

function paraInputLocal(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function SalaEventoLeilaoPage() {
  const [idTime, setIdTime] = useState<string | null>(null)
  const [nomeTime, setNomeTime] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [ligaId, setLigaId] = useState<string | null>(null)

  const [indisponivel, setIndisponivel] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [evento, setEvento] = useState<EventoLeilao | null>(null)
  const [itens, setItens] = useState<ItemEvento[]>([])
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [presenca, setPresenca] = useState<Presenca[]>([])
  const [clubes, setClubes] = useState<Clube[]>([])
  const [filaAvulsa, setFilaAvulsa] = useState(0)
  const [saldo, setSaldo] = useState<number | null>(null)
  const [proposta, setProposta] = useState('')
  const [dandoLance, setDandoLance] = useState(false)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [agoraTick, setAgoraTick] = useState(Date.now())

  // formulário do ADM
  const [titulo, setTitulo] = useState('Noite de Leilão')
  const [inicioLocal, setInicioLocal] = useState('')
  const [salvandoAdm, setSalvandoAdm] = useState(false)
  const [msgAdm, setMsgAdm] = useState('')

  const avancoRef = useRef<{ chave: string; em: number }>({ chave: '', em: 0 })
  const propostaParaRef = useRef<string>('')

  const agoraMs = agoraTick + serverOffsetMs
  const fase = faseEvento(evento, agoraMs)

  const martelo = useMemo(
    () => itens.find((i) => i.status === 'ativo' && Date.parse(i.fim) > agoraMs) || null,
    [itens, agoraMs]
  )
  const marteloExpirado = useMemo(
    () => itens.find((i) => i.status === 'ativo' && Date.parse(i.fim) <= agoraMs) || null,
    [itens, agoraMs]
  )
  const proximos = useMemo(
    () =>
      itens
        .filter((i) => i.status === 'fila')
        .sort((a, b) => (a.ordem_evento ?? 1e9) - (b.ordem_evento ?? 1e9)),
    [itens]
  )
  const arrematados = useMemo(
    () => itens.filter((i) => i.status === 'concluido' || i.status === 'leiloado'),
    [itens]
  )

  useEffect(() => {
    let usuario = ''
    try {
      setIdTime(localStorage.getItem('id_time'))
      setNomeTime(localStorage.getItem('nome_time'))
      const raw = localStorage.getItem('user')
      const obj = raw ? JSON.parse(raw) : null
      usuario = String(obj?.usuario || obj?.email || '').toLowerCase()
      setIsAdmin(obj?.administrador === true || obj?.isAdmin === true)
    } catch {}
    const liga = getLigaAtivaId()
    setLigaId(liga)
    // ADM fundador é dono da liga sem ser administrador global: o painel
    // aparece pra ele também (quem autoriza de verdade é dono_liga no servidor).
    if (liga && usuario) {
      supabase
        .from('plataforma_ligas')
        .select('dono_usuario')
        .eq('id', liga)
        .maybeSingle()
        .then(({ data }) => {
          if (data && String((data as any).dono_usuario || '').toLowerCase() === usuario) setIsAdmin(true)
        })
    }
    const tick = setInterval(() => setAgoraTick(Date.now()), 500)
    return () => clearInterval(tick)
  }, [])

  const sincronizarRelogio = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('servertime_ms')
      if (!error && typeof data === 'number') setServerOffsetMs(data - Date.now())
    } catch {}
  }, [])

  const carregar = useCallback(async () => {
    const { data: eventos, error } = await supabase
      .from('leilao_eventos')
      .select('id, liga_id, titulo, inicio, status')
      .order('inicio', { ascending: false })
      .limit(5)
    if (error) {
      if (tabelaAusente(error)) setIndisponivel(true)
      setCarregando(false)
      return
    }
    setIndisponivel(false)
    const lista = (eventos || []) as EventoLeilao[]
    const atual =
      lista.find((e) => e.status === 'ao_vivo') ||
      lista
        .filter((e) => e.status === 'agendado')
        .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))[0] ||
      lista[0] ||
      null
    setEvento(atual)

    const [{ data: times }, { count: filaCount }] = await Promise.all([
      supabase.from('times').select('id, nome, logo_url').order('nome'),
      supabase
        .from('leiloes_sistema')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'fila')
        .is('evento_id', null),
    ])
    setClubes((times || []) as Clube[])
    setFilaAvulsa(filaCount || 0)

    if (atual) {
      const [{ data: itensData }, { data: feedData }, { data: presencaData }] = await Promise.all([
        supabase
          .from('leiloes_sistema')
          .select('id, nome, posicao, overall, nacionalidade, imagem_url, valor_atual, nome_time_vencedor, id_time_vencedor, fim, criado_em, status, ordem_evento, anterior')
          .eq('evento_id', atual.id)
          .order('ordem_evento', { ascending: true, nullsFirst: false }),
        supabase
          .from('leilao_evento_feed')
          .select('id, tipo, texto, criado_em')
          .eq('evento_id', atual.id)
          .order('id', { ascending: false })
          .limit(50),
        supabase
          .from('leilao_evento_presenca')
          .select('usuario, time_id, nome_time, ultimo_ping')
          .eq('evento_id', atual.id),
      ])
      setItens((itensData || []) as ItemEvento[])
      setFeed((feedData || []) as FeedItem[])
      setPresenca((presencaData || []) as Presenca[])
    } else {
      setItens([])
      setFeed([])
      setPresenca([])
    }

    if (idTime) {
      const { data } = await supabase.from('times').select('saldo').eq('id', idTime).maybeSingle()
      if (data) setSaldo((data as any).saldo)
    }
    setCarregando(false)
  }, [idTime])

  useEffect(() => {
    sincronizarRelogio()
    carregar()
    const poll = setInterval(carregar, SALA_POLL_MS)
    const relogio = setInterval(sincronizarRelogio, 30_000)
    return () => {
      clearInterval(poll)
      clearInterval(relogio)
    }
  }, [carregar, sincronizarRelogio])

  // Presença: heartbeat enquanto a sala está aberta e o evento não acabou.
  useEffect(() => {
    if (!evento || indisponivel || fase === 'encerrado' || fase === 'cancelado') return
    const ping = () =>
      supabase.rpc('leilao_evento_presenca_ping', {
        p_evento_id: evento.id,
        p_time_id: idTime || null,
      })
    ping()
    const t = setInterval(ping, PRESENCA_PING_MS)
    return () => clearInterval(t)
  }, [evento?.id, fase, idTime, indisponivel]) // eslint-disable-line react-hooks/exhaustive-deps

  // Ritual andando sozinho: na hora marcada (ou entre um martelo e outro),
  // quem está na sala finaliza o expirado e puxa o próximo. O servidor
  // trava a linha do evento e só aceita membro da liga a partir do início,
  // então várias salas chamando ao mesmo tempo não duplicam martelo.
  useEffect(() => {
    if (!evento || indisponivel || fase !== 'ao_vivo' || martelo) return
    if (!idTime && !isAdmin) return
    const chave = `${evento.id}:${marteloExpirado?.id || 'sem-martelo'}:${proximos.length}`
    const agora = Date.now()
    if (avancoRef.current.chave === chave && agora - avancoRef.current.em < 4000) return
    avancoRef.current = { chave, em: agora }
    ;(async () => {
      if (marteloExpirado) {
        await supabase.rpc('finalizar_leilao_sistema', { p_leilao_id: String(marteloExpirado.id) })
      }
      await supabase.rpc('leilao_evento_iniciar_proximo', { p_evento_id: evento.id })
      carregar()
    })()
  }, [evento, fase, martelo, marteloExpirado, proximos.length, idTime, isAdmin, indisponivel, carregar])

  // Proposta padrão acompanha o martelo (mínimo = atual + 2 mi).
  useEffect(() => {
    if (!martelo) return
    const chave = `${martelo.id}:${martelo.valor_atual}`
    if (propostaParaRef.current !== chave) {
      propostaParaRef.current = chave
      setProposta(String(Number(martelo.valor_atual) + LEILAO_INCREMENTO_MINIMO))
    }
  }, [martelo])

  async function darLance(novoValor: number) {
    if (!martelo || dandoLance) return
    if (!idTime || !nomeTime) {
      toast.error('Entre com seu clube pra dar lance.')
      return
    }
    const restanteSeg = (Date.parse(martelo.fim) - agoraMs) / 1000
    const validacao = validarLance({
      valorAtual: Number(martelo.valor_atual),
      novoValor,
      saldo,
      idTime,
      idTimeVencedorAtual: martelo.id_time_vencedor,
      restanteSeg,
      status: martelo.status,
    })
    if (!validacao.ok) {
      toast.error(validacao.erro)
      return
    }
    setDandoLance(true)
    try {
      const { error } = await supabase.rpc('dar_lance_no_leilao', {
        p_leilao_id: martelo.id,
        p_valor_novo: Math.floor(novoValor),
        p_id_time_vencedor: idTime,
        p_nome_time_vencedor: nomeTime,
        p_estender: validacao.estender,
      })
      if (error) throw new Error(error.message)
      toast.success(`Lance registrado: ${brl(Math.floor(novoValor))}`)
      await carregar()
    } catch (e: any) {
      toast.error(e?.message || 'Falha ao registrar lance.')
    } finally {
      setDandoLance(false)
    }
  }

  // ---------- ADM ----------
  useEffect(() => {
    if (evento && evento.status === 'agendado') {
      setTitulo(evento.titulo)
      setInicioLocal(paraInputLocal(evento.inicio))
    }
  }, [evento?.id, evento?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  async function agendarOuEditar() {
    if (!ligaId) {
      setMsgAdm('❌ Selecione a liga antes (entre por Minhas Ligas).')
      return
    }
    const editando = !!evento && evento.status === 'agendado'
    const inicioMs = inicioLocal ? new Date(inicioLocal).getTime() : NaN
    const v = validarAgendamento({ titulo, inicioMs, agoraMs, editando })
    if (!v.ok) {
      setMsgAdm(`❌ ${v.erro}`)
      return
    }
    setSalvandoAdm(true)
    try {
      const { data, error } = await supabase.rpc('leilao_evento_agendar', {
        p_liga_id: ligaId,
        p_titulo: titulo.trim(),
        p_inicio: new Date(inicioMs).toISOString(),
        p_evento_id: editando ? evento!.id : null,
      })
      if (error || !(data as any)?.ok)
        throw new Error(error?.message || (data as any)?.erro || 'sem_permissao')
      setMsgAdm(editando ? '✅ Evento atualizado.' : '✅ Evento agendado! Vincule a fila abaixo.')
      await carregar()
    } catch (e: any) {
      setMsgAdm(`❌ ${e?.message === 'sem_permissao' ? 'Só o ADM da liga agenda evento.' : e?.message}`)
    } finally {
      setSalvandoAdm(false)
    }
  }

  async function acaoAdm(rpc: string, okMsg: string) {
    if (!evento) return
    setSalvandoAdm(true)
    try {
      const { data, error } = await supabase.rpc(rpc, { p_evento_id: evento.id })
      if (error || !(data as any)?.ok)
        throw new Error(error?.message || (data as any)?.erro || 'sem_permissao')
      const extra =
        rpc === 'leilao_evento_vincular_fila' ? ` ${(data as any).vinculados} jogador(es) na fila do evento.` : ''
      setMsgAdm(okMsg + extra)
      await carregar()
    } catch (e: any) {
      setMsgAdm(`❌ ${e?.message === 'sem_permissao' ? 'Só o ADM da liga faz isso.' : e?.message}`)
    } finally {
      setSalvandoAdm(false)
    }
  }

  const onlinePorTime = useMemo(() => {
    const map = new Map<string, boolean>()
    for (const p of presenca) {
      if (p.time_id && presencaOnline(p.ultimo_ping, agoraMs)) map.set(p.time_id, true)
    }
    return map
  }, [presenca, agoraMs])
  const admOnline = presenca.some((p) => !p.time_id && presencaOnline(p.ultimo_ping, agoraMs))
  const totalOnline = clubes.filter((c) => onlinePorTime.has(c.id)).length + (admOnline ? 1 : 0)

  const tempoRestante = martelo ? Math.max(0, Math.floor((Date.parse(martelo.fim) - agoraMs) / 1000)) : 0
  const pctRestante = martelo
    ? Math.min(100, Math.max(0, ((Date.parse(martelo.fim) - agoraMs) / 90_000) * 100))
    : 0
  const logoVencedor = martelo?.nome_time_vencedor
    ? clubes.find((c) => c.nome === martelo.nome_time_vencedor)?.logo_url || undefined
    : undefined

  return (
    <main className="min-h-screen bg-[#050b16] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(234,179,8,0.18),transparent_32%),radial-gradient(circle_at_top_right,rgba(16,185,129,0.16),transparent_34%)]" />
      <Toaster position="top-center" toastOptions={{ style: { background: '#0a0a0a', color: '#e5e7eb', border: '1px solid #27272a' } }} />

      <div className="relative mx-auto w-full max-w-6xl px-3 pb-10 pt-4 sm:px-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-11 w-11 rounded-2xl object-cover ring-1 ring-yellow-300/40" />
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-300/80">
                ProLiga FC • Evento ao vivo • 90s por jogador
              </p>
              <h1 className="bg-gradient-to-r from-yellow-200 via-amber-400 to-emerald-300 bg-clip-text text-2xl font-black text-transparent sm:text-3xl">
                🎙️ {evento?.titulo || 'Sala do Leilão'}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            {saldo !== null && (
              <span className="rounded-xl border border-emerald-900/40 bg-emerald-950/40 px-3 py-2 text-emerald-200">
                💳 <b className="tabular-nums">{brl(saldo)}</b>
              </span>
            )}
            <Link href="/leilao" className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2 hover:bg-zinc-800">
              Leilão normal
            </Link>
          </div>
        </header>

        {carregando ? (
          <div className="mt-6 animate-pulse rounded-3xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-zinc-400">
            Abrindo a sala…
          </div>
        ) : indisponivel ? (
          <div className="mx-auto mt-8 max-w-md rounded-3xl border border-yellow-900/40 bg-yellow-950/30 p-6 text-center">
            <h2 className="text-lg font-black text-yellow-200">Evento ainda não ativado no banco</h2>
            <p className="mt-2 text-sm text-yellow-100/70">
              A sala ao vivo entra no ar assim que a migração do evento for aplicada. Enquanto isso, o
              leilão segue normal.
            </p>
            <Link href="/leilao" className="mt-4 inline-block rounded-xl bg-emerald-500 px-4 py-2 font-black text-emerald-950">
              Ir pro leilão
            </Link>
          </div>
        ) : (
          <>
            {/* Estado do evento */}
            <section className="mt-5 rounded-3xl border border-zinc-800 bg-zinc-900/50 p-4 text-center sm:p-6">
              {fase === 'sem_evento' && (
                <>
                  <p className="text-lg font-black">Nenhum evento agendado nesta liga</p>
                  <p className="mt-1 text-sm text-zinc-400">
                    {isAdmin
                      ? 'Agende abaixo, vincule a fila de jogadores e chame a galera no WhatsApp.'
                      : 'Quando o ADM marcar a noite de leilão, a contagem aparece aqui.'}
                  </p>
                </>
              )}
              {fase === 'contagem' && evento && (
                <>
                  <p className="text-xs font-black uppercase tracking-[0.25em] text-yellow-300/80">Começa em</p>
                  <p className="mt-1 text-5xl font-black tabular-nums text-yellow-200 sm:text-6xl">
                    {formatarContagem(msAteInicio(evento.inicio, agoraMs))}
                  </p>
                  <p className="mt-2 text-sm text-zinc-400">
                    {new Date(evento.inicio).toLocaleString('pt-BR', {
                      weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                    })}{' '}
                    • {proximos.length} jogador(es) na fila do evento • fica na sala que o martelo começa sozinho
                  </p>
                </>
              )}
              {fase === 'ao_vivo' && (
                <>
                  <p className="text-xs font-black uppercase tracking-[0.25em] text-red-400">
                    <span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 align-middle" />
                    Ao vivo
                  </p>
                  <p className="mt-1 text-2xl font-black">
                    {martelo
                      ? `${martelo.nome} no martelo — ${tempoRestante}s`
                      : proximos.length
                        ? 'Preparando o próximo jogador…'
                        : 'Fechando o evento…'}
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">
                    {arrematados.length} arrematado(s) • {proximos.length} na fila • incremento +R$ 2 mi • anti-snipe +15s
                  </p>
                </>
              )}
              {(fase === 'encerrado' || fase === 'cancelado') && evento && (
                <>
                  <p className="text-lg font-black">
                    {fase === 'encerrado' ? '🎉 Evento encerrado' : '🚫 Evento cancelado'}
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">
                    {arrematados.length} jogador(es) arrematado(s).{' '}
                    {isAdmin ? 'Agende o próximo abaixo.' : 'Até a próxima noite de leilão!'}
                  </p>
                </>
              )}
            </section>

            <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
              {/* Destaque / martelo */}
              <section>
                {martelo ? (
                  <CardJogadorLeilao
                    leilao={martelo}
                    index={0}
                    travadoPorIdentidade={!idTime ? 'Entre com seu clube pra dar lance.' : null}
                    saldo={saldo}
                    isAdmin={false}
                    tempoRestante={tempoRestante}
                    pctRestante={pctRestante}
                    disabledPorCooldown={dandoLance}
                    minimoPermitido={Number(martelo.valor_atual) + LEILAO_INCREMENTO_MINIMO}
                    valorProposto={proposta}
                    setValorProposto={(v) => setProposta(String(v || '').replace(/[^\d]/g, ''))}
                    logoVencedor={logoVencedor}
                    meuTimeLiderando={!!idTime && martelo.id_time_vencedor === idTime}
                    onDarLanceManual={(valor) => darLance(valor)}
                    onDarLanceInc={(inc) => darLance(Number(martelo.valor_atual) + inc)}
                    onResetMinimo={() =>
                      setProposta(String(Number(martelo.valor_atual) + LEILAO_INCREMENTO_MINIMO + 20_000_000))
                    }
                  />
                ) : (
                  <div className="rounded-3xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <h2 className="font-black">🔜 Próximos no martelo</h2>
                    {proximos.length === 0 ? (
                      <p className="mt-2 text-sm text-zinc-400">
                        {fase === 'contagem' || fase === 'sem_evento'
                          ? 'A fila do evento ainda está vazia. O ADM monta a fila em Admin → Leilão (importar planilha) e vincula aqui.'
                          : 'Ninguém na fila.'}
                      </p>
                    ) : (
                      <ol className="mt-3 space-y-2">
                        {proximos.slice(0, 12).map((p, i) => (
                          <li key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-neutral-950/60 px-3 py-2 text-sm">
                            <span className="min-w-0 truncate">
                              <b className="text-zinc-500">{i + 1}.</b> {p.nome}{' '}
                              <span className="text-zinc-500">{p.posicao} • OVR {p.overall}</span>
                            </span>
                            <span className="shrink-0 font-bold text-emerald-300">{brl(Number(p.valor_atual))}</span>
                          </li>
                        ))}
                        {proximos.length > 12 && (
                          <li className="text-xs text-zinc-500">…e mais {proximos.length - 12} jogador(es)</li>
                        )}
                      </ol>
                    )}
                    {arrematados.length > 0 && (
                      <>
                        <h2 className="mt-5 font-black">🏆 Arrematados</h2>
                        <ul className="mt-3 space-y-2">
                          {arrematados.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-900/40 bg-emerald-950/20 px-3 py-2 text-sm">
                              <span className="min-w-0 truncate">{p.nome} → <b>{p.nome_time_vencedor || '—'}</b></span>
                              <span className="shrink-0 font-bold text-emerald-300">{brl(Number(p.valor_atual))}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
              </section>

              {/* Presença + narração */}
              <section className="space-y-5">
                <div className="rounded-3xl border border-zinc-800 bg-zinc-900/40 p-4">
                  <h2 className="font-black">
                    🟢 Na sala agora <span className="text-zinc-500">({totalOnline})</span>
                  </h2>
                  <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    {clubes.map((c) => {
                      const online = onlinePorTime.has(c.id)
                      return (
                        <li key={c.id} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${online ? 'border-emerald-900/50 bg-emerald-950/30' : 'border-zinc-800 bg-neutral-950/50 opacity-50'}`}>
                          <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                          {c.logo_url ? (
                            <img src={c.logo_url} alt="" className="h-6 w-6 shrink-0 rounded-md object-contain" />
                          ) : null}
                          <span className="min-w-0 truncate">{c.nome}</span>
                        </li>
                      )
                    })}
                    {admOnline && (
                      <li className="flex items-center gap-2 rounded-xl border border-amber-900/50 bg-amber-950/30 px-2.5 py-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                        <span className="truncate">ADM da liga</span>
                      </li>
                    )}
                  </ul>
                  {clubes.length === 0 && <p className="mt-2 text-sm text-zinc-500">Nenhum clube nesta liga ainda.</p>}
                </div>

                <div className="rounded-3xl border border-zinc-800 bg-zinc-900/40 p-4">
                  <h2 className="font-black">🎙️ Narração</h2>
                  {feed.length === 0 ? (
                    <p className="mt-2 text-sm text-zinc-500">Os lances aparecem aqui em tempo real.</p>
                  ) : (
                    <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1 text-sm">
                      {feed.map((f) => (
                        <li key={f.id} className="rounded-xl border border-zinc-800/70 bg-neutral-950/60 px-3 py-2">
                          {f.texto}
                          <span className="ml-2 text-xs text-zinc-600">
                            {new Date(f.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* Painel do ADM */}
            {isAdmin && (
              <section className="mt-5 rounded-3xl border border-amber-500/25 bg-amber-500/5 p-4 sm:p-5">
                <h2 className="font-black text-amber-200">🛠️ ADM — agendar o evento desta liga</h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Monte a fila em <Link href="/admin/leilao" className="font-bold text-emerald-300 underline">Admin → Leilão</Link>{' '}
                  (importar planilha manda pra fila), vincule a fila ao evento e marque a hora. Na hora, a sala
                  começa sozinha com quem estiver presente — um jogador por vez, 90s cada.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
                  <input
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Título (ex.: Noite de Leilão)"
                    className="rounded-xl border border-zinc-800 bg-neutral-950 px-4 py-3 text-sm outline-none focus:border-amber-400"
                  />
                  <input
                    type="datetime-local"
                    value={inicioLocal}
                    onChange={(e) => setInicioLocal(e.target.value)}
                    className="rounded-xl border border-zinc-800 bg-neutral-950 px-4 py-3 text-sm outline-none focus:border-amber-400 [color-scheme:dark]"
                  />
                  <button
                    type="button"
                    disabled={salvandoAdm}
                    onClick={agendarOuEditar}
                    className="rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-amber-950 disabled:opacity-50"
                  >
                    {evento?.status === 'agendado' ? 'Salvar edição' : 'Agendar evento'}
                  </button>
                </div>
                {evento && evento.status !== 'encerrado' && evento.status !== 'cancelado' && (
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    <button
                      type="button"
                      disabled={salvandoAdm}
                      onClick={() => acaoAdm('leilao_evento_vincular_fila', '✅ Fila vinculada.')}
                      className="rounded-xl border border-emerald-800 bg-emerald-950/50 px-3 py-2 font-bold text-emerald-200 disabled:opacity-50"
                    >
                      Vincular fila atual ({filaAvulsa} aguardando)
                    </button>
                    <button
                      type="button"
                      disabled={salvandoAdm}
                      onClick={() => acaoAdm('leilao_evento_iniciar_proximo', '✅ Martelo iniciado.')}
                      className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 font-bold disabled:opacity-50"
                    >
                      {fase === 'contagem' ? 'Começar agora (antecipar)' : 'Puxar próximo jogador'}
                    </button>
                    <button
                      type="button"
                      disabled={salvandoAdm}
                      onClick={() => {
                        if (confirm('Cancelar o evento? A fila volta a ser fila avulsa, ninguém perde jogador.'))
                          acaoAdm('leilao_evento_cancelar', '✅ Evento cancelado.')
                      }}
                      className="rounded-xl border border-red-900/60 bg-red-950/40 px-3 py-2 font-bold text-red-200 disabled:opacity-50"
                    >
                      Cancelar evento
                    </button>
                  </div>
                )}
                {msgAdm && <p className="mt-3 text-sm">{msgAdm}</p>}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}
