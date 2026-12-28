'use client'

// Painel do jogador de torneio: meu torneio, meus jogos, placar com foto,
// posição, próximo adversário e manifestação de W.O.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import type { Sessao } from '@/utils/sessao'
import {
  supabaseTorneio as supabase, sessaoAtual, formatarDataHora, fotoParaDataUrl,
  NOME_FASE, type Torneio, type Inscricao, type JogoTorneioRow,
} from '@/utils/torneioClient'
import { tabelaTorneio } from '@/utils/torneioRegras'
import EscudoClube from '@/components/EscudoClube'

export default function JogadorTorneioPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([])
  const [todasInscricoes, setTodasInscricoes] = useState<Inscricao[]>([])
  const [jogos, setJogos] = useState<JogoTorneioRow[]>([])
  const [torneioId, setTorneioId] = useState('')
  const [placares, setPlacares] = useState<Record<string, { m: string; v: string }>>({})
  const [fotos, setFotos] = useState<Record<string, string>>({})
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const s = sessaoAtual()
    setSessao(s)
    if (!s?.usuario) return
    const { data: minhas } = await supabase.from('torneio_inscricoes').select('*').eq('usuario', s.usuario)
    const lista = (minhas || []) as Inscricao[]
    setInscricoes(lista)
    const ids = lista.map((i) => i.torneio_id)
    if (!ids.length) return
    const [{ data: ts }, { data: todas }, { data: js }] = await Promise.all([
      supabase.from('torneios').select('*').in('id', ids),
      supabase.from('torneio_inscricoes').select('*').in('torneio_id', ids),
      supabase.from('torneio_jogos').select('*').in('torneio_id', ids).order('created_at'),
    ])
    setTorneios((ts || []) as Torneio[])
    setTodasInscricoes((todas || []) as Inscricao[])
    setJogos((js || []) as JogoTorneioRow[])
    setTorneioId((atual) => atual || ids[0])
  }, [])

  useEffect(() => { carregar() }, [carregar])

  const torneio = torneios.find((t) => t.id === torneioId)
  const minha = inscricoes.find((i) => i.torneio_id === torneioId)
  const inscritosTorneio = useMemo(
    () => todasInscricoes.filter((i) => i.torneio_id === torneioId && i.status === 'confirmada'),
    [todasInscricoes, torneioId]
  )
  const clubeDe = useCallback((id: string) =>
    todasInscricoes.find((x) => x.id === id)?.clube_sorteado || null, [todasInscricoes])
  const nomeDe = useCallback((id: string) => {
    const i = todasInscricoes.find((x) => x.id === id)
    const quem = i?.gamertag || i?.nome || i?.usuario || '—'
    return i?.clube_sorteado ? `${i.clube_sorteado} (${quem})` : quem
  }, [todasInscricoes])
  const meusJogos = useMemo(
    () => jogos.filter((j) => j.torneio_id === torneioId && minha && (j.mandante_id === minha.id || j.visitante_id === minha.id)),
    [jogos, torneioId, minha]
  )
  const tabela = useMemo(() => {
    const faseJogos = jogos.filter((j) => j.torneio_id === torneioId && ['pontos_corridos', 'grupos'].includes(j.fase))
    const base = torneio?.formato === 'copa_mundo' && minha?.grupo
      ? inscritosTorneio.filter((i) => i.grupo === minha.grupo)
      : inscritosTorneio
    return tabelaTorneio(
      base.map((i) => ({ id: i.id, nome: nomeDe(i.id), grupo: i.grupo })),
      faseJogos.map((j) => ({ ...j, mandante_id: j.mandante_id, visitante_id: j.visitante_id }))
    )
  }, [jogos, torneioId, torneio, inscritosTorneio, minha, nomeDe])
  const posicao = minha ? tabela.findIndex((l) => l.id === minha.id) + 1 : 0
  const proximo = meusJogos.find((j) => j.status === 'agendado')

  async function lancarPlacar(j: JogoTorneioRow) {
    const p = placares[j.id]
    if (!p || p.m === '' || p.v === '') return toast.error('Preencha os dois placares.')
    if (ocupado) return
    setOcupado(true)
    try {
      const historico = [...(Array.isArray(j.historico) ? j.historico : []),
        { em: new Date().toISOString(), por: sessao?.usuario, acao: 'placar', gols_mandante: Number(p.m), gols_visitante: Number(p.v) }]
      const { error } = await supabase.from('torneio_jogos').update({
        gols_mandante: Number(p.m), gols_visitante: Number(p.v),
        foto_url: fotos[j.id] || j.foto_url || null, status: 'jogado', historico,
      }).eq('id', j.id)
      if (error) return toast.error('Não foi possível lançar o placar.')
      toast.success('Placar lançado!')
      await carregar()
    } finally { setOcupado(false) }
  }

  async function manifestarWo(j: JogoTorneioRow) {
    if (!minha || ocupado) return
    const motivo = window.prompt('Motivo do W.O. (adversário não apareceu/não respondeu):')
    if (!motivo) return
    setOcupado(true)
    try {
      const { error } = await supabase.from('torneio_jogos').update({
        wo_manifestacao_por: minha.id, wo_motivo: motivo,
      }).eq('id', j.id)
      if (error) return toast.error('Não foi possível manifestar.')
      toast.success('Manifestação registrada. O ADM vai julgar.')
      await carregar()
    } finally { setOcupado(false) }
  }

  if (!sessao) return (
    <main className="grid min-h-screen place-items-center bg-[#0b0618] text-white">
      <div className="text-center">
        <p className="font-bold text-white/70">Entre para ver seu torneio.</p>
        <Link href="/torneios" className="mt-4 inline-block rounded-full bg-violet-400 px-5 py-3 text-sm font-black text-black">Ir para Torneios</Link>
      </div>
    </main>
  )

  return (
    <main className="min-h-screen bg-[#0b0618] text-white">
      <Toaster />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.3),transparent_55%)]" />
      <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/torneios" className="text-sm font-black text-white/60 hover:text-white">← Torneios</Link>
          <h1 className="text-2xl font-black italic">Meu torneio</h1>
          <span className="ml-auto rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/15">{sessao.nome} · {sessao.usuario}</span>
        </header>

        {inscricoes.length === 0 && (
          <p className="mt-10 rounded-3xl bg-white/5 p-8 text-center font-bold text-white/60 ring-1 ring-white/10">
            Você ainda não está inscrito em nenhum torneio. <Link href="/torneios" className="text-violet-300 underline">Ver torneios abertos</Link>
          </p>
        )}

        {torneios.length > 1 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {torneios.map((t) => (
              <button key={t.id} onClick={() => setTorneioId(t.id)}
                className={`rounded-full px-4 py-2 text-sm font-black ${t.id === torneioId ? 'bg-violet-400 text-black' : 'bg-white/10 ring-1 ring-white/15'}`}>
                {t.nome}
              </button>
            ))}
          </div>
        )}

        {torneio && minha && (
          <>
            {minha.clube_sorteado && (
              <div className="mt-6 flex items-center gap-4 rounded-3xl bg-white/5 p-4 ring-1 ring-violet-300/25">
                <EscudoClube clube={minha.clube_sorteado} className="h-16 w-16 shrink-0" />
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-violet-300">Meu clube sorteado</p>
                  <p className="text-2xl font-black italic leading-tight">{minha.clube_sorteado}</p>
                </div>
              </div>
            )}
            <section className="mt-6 grid gap-3 sm:grid-cols-4">
              {[
                ['🏁 Fase', NOME_FASE[torneio.fase] || torneio.fase],
                ['📍 Sua posição', posicao ? `${posicao}º` : '—'],
                ['🛡️ Meu clube', minha.clube_sorteado ? `${minha.clube_sorteado}${minha.grupo ? ` · Grupo ${minha.grupo}` : ''}` : 'A sortear'],
                ['⚔️ Próximo jogo', proximo ? `${nomeDe(proximo.mandante_id === minha.id ? proximo.visitante_id : proximo.mandante_id)} · até ${formatarDataHora(proximo.prazo)}` : 'Nenhum agendado'],
              ].map(([rotulo, valor]) => (
                <div key={rotulo} className="rounded-3xl bg-white/5 p-4 ring-1 ring-violet-300/20">
                  <p className="text-[11px] font-black uppercase tracking-widest text-violet-300">{rotulo}</p>
                  <p className="mt-1 font-black">{valor}</p>
                </div>
              ))}
            </section>

            <section className="mt-8">
              <h2 className="text-xl font-black italic">Meus jogos</h2>
              <div className="mt-3 grid gap-3">
                {meusJogos.length === 0 && <p className="rounded-3xl bg-white/5 p-6 font-bold text-white/60 ring-1 ring-white/10">Nenhum jogo gerado ainda — o ADM libera as fases no painel.</p>}
                {meusJogos.map((j) => (
                  <article key={j.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-black text-white/55">
                      <span className="rounded-full bg-violet-400/20 px-2.5 py-1 text-violet-200">{NOME_FASE[j.fase] || j.fase}{j.grupo ? ` ${j.grupo}` : ''}{j.etapa?.startsWith('rodada_') ? ` · Rodada ${j.etapa.slice(7)}` : ''}</span>
                      <span>⏰ até {formatarDataHora(j.prazo)}</span>
                      <span className="ml-auto">{j.status === 'jogado' ? '✅ jogado' : j.status === 'wo' ? '🚫 W.O. julgado' : j.status === '0x0' ? '0x0' : '🕐 agendado'}</span>
                    </div>
                    <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-lg font-black">
                      <EscudoClube clube={clubeDe(j.mandante_id)} className="h-9 w-9 shrink-0" />
                      {nomeDe(j.mandante_id)} <span className="text-violet-300">{j.gols_mandante ?? '–'} × {j.gols_visitante ?? '–'}</span>
                      <EscudoClube clube={clubeDe(j.visitante_id)} className="h-9 w-9 shrink-0" />
                      {nomeDe(j.visitante_id)}
                    </p>
                    {j.foto_url && <img src={j.foto_url} alt="Foto do placar" className="mx-auto mt-3 max-h-56 rounded-2xl ring-1 ring-white/15" />}
                    {j.wo_manifestacao_por && !j.wo_decisao && <p className="mt-2 text-center text-sm font-bold text-yellow-200">⚖️ W.O. manifestado — aguardando julgamento do ADM.</p>}
                    {j.wo_decisao && <p className="mt-2 text-center text-sm font-bold text-white/70">⚖️ Decisão: {j.wo_decisao}</p>}
                    {j.status === 'agendado' && (
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <input type="number" min={0} className="w-16 rounded-xl bg-white/10 px-2 py-2 text-center font-black ring-1 ring-white/20"
                          placeholder="0" value={placares[j.id]?.m ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: e.target.value, v: placares[j.id]?.v ?? '' } })} />
                        <span className="font-black text-white/50">×</span>
                        <input type="number" min={0} className="w-16 rounded-xl bg-white/10 px-2 py-2 text-center font-black ring-1 ring-white/20"
                          placeholder="0" value={placares[j.id]?.v ?? ''} onChange={(e) => setPlacares({ ...placares, [j.id]: { m: placares[j.id]?.m ?? '', v: e.target.value } })} />
                        <label className="cursor-pointer rounded-full bg-white/10 px-3 py-2 text-xs font-black ring-1 ring-white/20">
                          📸 {fotos[j.id] ? 'Foto anexada' : 'Foto do placar'}
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return
                            try { setFotos({ ...fotos, [j.id]: await fotoParaDataUrl(f) }) } catch { toast.error('Foto inválida.') }
                          }} />
                        </label>
                        <button onClick={() => lancarPlacar(j)} disabled={ocupado} className="rounded-full bg-violet-400 px-4 py-2 text-sm font-black text-black disabled:opacity-50">Lançar placar</button>
                        {!j.wo_manifestacao_por && <button onClick={() => manifestarWo(j)} className="rounded-full bg-red-400/20 px-4 py-2 text-sm font-black text-red-200 ring-1 ring-red-300/40">Manifestar W.O.</button>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>

            <section className="mt-8">
              <h2 className="text-xl font-black italic">{torneio.formato === 'copa_mundo' ? 'Tabela do meu grupo' : 'Tabela'}</h2>
              <div className="mt-3 overflow-x-auto rounded-3xl bg-white/5 ring-1 ring-white/10">
                <table className="w-full text-left text-sm font-bold">
                  <thead className="text-white/50"><tr>{['#', 'Jogador', 'Pts', 'J', 'V', 'E', 'D', 'SG', 'GP'].map((h) => <th key={h} className="px-3 py-2.5">{h === 'Jogador' ? 'Clube (jogador)' : h}</th>)}</tr></thead>
                  <tbody>
                    {tabela.map((l, idx) => (
                      <tr key={l.id} className={l.id === minha.id ? 'bg-violet-400/20 text-violet-100' : 'border-t border-white/5'}>
                        <td className="px-3 py-2.5">{idx + 1}</td>
                        <td className="px-3 py-2.5"><span className="flex items-center gap-2"><EscudoClube clube={clubeDe(l.id)} className="h-7 w-7 shrink-0" />{l.nome}</span></td>
                        <td className="px-3 py-2.5">{l.pts}</td><td className="px-3 py-2.5">{l.j}</td>
                        <td className="px-3 py-2.5">{l.v}</td><td className="px-3 py-2.5">{l.e}</td>
                        <td className="px-3 py-2.5">{l.d}</td><td className="px-3 py-2.5">{l.sg}</td><td className="px-3 py-2.5">{l.gp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
