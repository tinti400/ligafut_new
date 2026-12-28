'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import {
  REGIOES,
  BASES,
  nomeBase,
  PLATAFORMAS,
  seloPlataforma,
  nomePlataforma,
  filtrarLigas,
  linkWhatsAppAdm,
  solicitacaoDuplicada,
  resumoRegras,
  type PlataformaLiga,
  type PlataformaSolicitacao,
} from '@/utils/plataforma'
import { ativarClube, clubeDaLiga, PAGINA_DO_TIME, type ClubeDoUsuario } from '@/utils/sessao'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const brl = (v: number) =>
  v > 0
    ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    : 'Grátis'

export default function VitrineLigas({
  destaque = false,
  baseFixa,
  ocultarLigaIds = [],
  returnTo = '/vitrine',
  onSolicitou,
}: {
  destaque?: boolean
  /** Trava a vitrine num jogo só (EA FC ou eFootball), sem misturar. */
  baseFixa?: string
  /** Ligas que não aparecem aqui (ex.: as que o jogador já está inscrito). */
  ocultarLigaIds?: string[]
  /** Pra onde voltar depois de criar login ao solicitar acesso. */
  returnTo?: string
  /** Avisa a página pra recarregar "Ligas que me inscrevi". */
  onSolicitou?: () => void
}) {
  const [ligas, setLigas] = useState<PlataformaLiga[]>([])
  const [carregando, setCarregando] = useState(true)
  const [regiao, setRegiao] = useState('Todas')
  const [base, setBase] = useState(baseFixa || 'Todas')
  const [plataforma, setPlataforma] = useState('Todas')
  const [busca, setBusca] = useState('')
  const [solicitando, setSolicitando] = useState<string | null>(null)
  const [contatando, setContatando] = useState<string | null>(null)
  const [mensagemInteresse, setMensagemInteresse] = useState('')
  const [nome, setNome] = useState('')
  const [contato, setContato] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [enviando, setEnviando] = useState(false)

  const sessao = useMemo(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      if (!ud) return null
      return {
        usuario: (ud.usuario || ud.email || '').toLowerCase() || null,
        nome: ud.nome || ud.usuario || '',
        clubes: Array.isArray(ud.clubes) ? ud.clubes : [],
      }
    } catch {
      return null
    }
  }, [])
  const usuarioLogado = sessao?.usuario || null
  const meuClubeNaLiga = (ligaId: string): ClubeDoUsuario | null =>
    clubeDaLiga((sessao?.clubes || []) as ClubeDoUsuario[], ligaId)
  const jaNaLiga = (ligaId: string) => !!meuClubeNaLiga(ligaId)
  // Dono/administrador da liga não solicita acesso como jogador na própria
  // liga: na vitrine ele só administra (aceita/recusa e linka clubes em
  // Minhas Ligas).
  const ehDonoDaLiga = (liga: PlataformaLiga) =>
    !!usuarioLogado &&
    (liga.dono_usuario || '').trim().toLowerCase() === usuarioLogado

  useEffect(() => {
    supabase
      .from('plataforma_ligas')
      .select('*')
      .eq('ativa', true)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setLigas((data as PlataformaLiga[]) || [])
        setCarregando(false)
      })
  }, [])

  // Com vagas primeiro; lotadas depois (com contato com o ADM).
  const visiveis = filtrarLigas(ligas, { regiao, base: baseFixa || base, plataforma, busca })
    .filter((l) => !ocultarLigaIds.includes(l.id))
    .sort((a, b) => Number(b.vagas || 0) - Number(a.vagas || 0))

  async function solicitar(liga: PlataformaLiga, tipo: 'acesso' | 'interesse' = 'acesso') {
    if (ehDonoDaLiga(liga)) {
      setMensagem('Você administra esta liga — aceite ou recuse solicitações em Minhas Ligas.')
      return
    }
    setMensagem('')
    const nomeFinal = (sessao?.nome || nome || usuarioLogado || '').trim()
    if (!nomeFinal) {
      setMensagem('Informe seu nome pra solicitar acesso.')
      return
    }
    setEnviando(true)
    try {
      // Mesmo login nunca repete na mesma liga: já tem clube, nem solicita.
      if (usuarioLogado) {
        const { data: vinculo } = await supabase
          .from('usuario_clubes')
          .select('id')
          .eq('liga_id', liga.id)
          .ilike('usuario', usuarioLogado)
          .maybeSingle()
        if (vinculo || jaNaLiga(liga.id)) {
          setMensagem('Você já tem clube nesta liga.')
          return
        }
      }
      const { data: existentes } = await supabase
        .from('plataforma_solicitacoes')
        .select('*')
        .eq('liga_id', liga.id)
        .in('status', ['pendente', 'aceita'])
      if (
        ((existentes as PlataformaSolicitacao[]) || []).some(
          (s) => s.status === 'aceita' && (s.usuario || '').toLowerCase() === usuarioLogado
        )
      ) {
        setMensagem('Você já tem clube nesta liga.')
        return
      }
      if (
        solicitacaoDuplicada((existentes as PlataformaSolicitacao[]) || [], {
          liga_id: liga.id,
          usuario: usuarioLogado,
          contato,
        })
      ) {
        setMensagem(
          tipo === 'interesse'
            ? 'Você já manifestou interesse nesta liga. O ADM já foi avisado — acompanhe em Ligas que me inscrevi.'
            : 'Você já solicitou acesso a esta liga. Aguarde o administrador responder.'
        )
        return
      }
      const { error } = await supabase.from('plataforma_solicitacoes').insert({
        liga_id: liga.id,
        usuario: usuarioLogado,
        nome: nomeFinal,
        contato: contato.trim() || null,
        status: 'pendente',
        tipo,
        mensagem: tipo === 'interesse' ? mensagemInteresse.trim() || null : null,
      })
      if (error) {
        // Índice único no banco barra o mesmo login duas vezes na mesma liga.
        if ((error as any).code === '23505') {
          setMensagem('Você já tem um pedido pendente nesta liga. Acompanhe em Ligas que me inscrevi.')
          return
        }
        throw error
      }
      setMensagem(
        tipo === 'interesse'
          ? `Interesse registrado na ${liga.nome}! O ADM foi avisado e, se abrir vaga, ele te chama. Acompanhe em Ligas que me inscrevi.`
          : `Solicitação enviada pra ${liga.nome} com seu login @${usuarioLogado}! O administrador decide e linka seu login a um clube. Acompanhe em Ligas que me inscrevi.`
      )
      setSolicitando(null)
      setContatando(null)
      setMensagemInteresse('')
      onSolicitou?.()
    } catch {
      setMensagem('Não foi possível enviar agora. Tente de novo em instantes.')
    } finally {
      setEnviando(false)
    }
  }

  const chip = (ativo: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-black ring-1 transition ${
      ativo
        ? 'bg-emerald-400 text-black ring-emerald-300'
        : 'bg-white/5 text-white/80 ring-white/15 hover:bg-white/10'
    }`

  return (
    <section className="w-full">
      {!destaque && (
        <div className="mb-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase tracking-widest text-white/50">Região</span>
            {['Todas', ...REGIOES].map((r) => (
              <button key={r} type="button" onClick={() => setRegiao(r)} className={chip(regiao === r)}>
                {r}
              </button>
            ))}
          </div>
          {!baseFixa && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-white/50">Base</span>
              {['Todas', ...BASES.map((b) => b.id)].map((b) => (
                <button key={b} type="button" onClick={() => setBase(b)} className={chip(base === b)}>
                  {b === 'Todas' ? 'Todas' : nomeBase(b)}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase tracking-widest text-white/50">Plataforma</span>
            <button type="button" onClick={() => setPlataforma('Todas')} className={chip(plataforma === 'Todas')}>Todas</button>
            {PLATAFORMAS.map((p) => (
              <button key={p.id} type="button" onClick={() => setPlataforma(p.id)} className={chip(plataforma === p.id)}>
                {p.emoji} {p.nome}
              </button>
            ))}
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar liga…"
              className="ml-auto w-full max-w-[220px] rounded-xl bg-white/5 px-3 py-2 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40 focus:ring-emerald-400/60"
            />
          </div>
        </div>
      )}

      {mensagem && (
        <div className="mb-4 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">
          {mensagem}
        </div>
      )}

      {carregando ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl bg-white/5 ring-1 ring-white/10" />
          ))}
        </div>
      ) : visiveis.length === 0 ? (
        <div className="rounded-3xl bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
          <div className="text-4xl">🏟️</div>
          <p className="mt-2 font-black text-white">
            {baseFixa ? `Nenhuma liga de ${nomeBase(baseFixa)} com esse filtro ainda.` : 'Nenhuma liga com esse filtro ainda.'}
          </p>
          <p className="text-sm text-white/60">
            {baseFixa
              ? 'Troque a região ou a plataforma — ou crie a primeira liga do seu jogo como administrador.'
              : 'Troque a região ou a base — ou crie a primeira liga da sua região como administrador.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visiveis.map((liga) => (
            <article
              key={liga.id}
              className="group flex flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-white/10 to-white/[0.03] ring-1 ring-white/12 shadow-[0_22px_55px_rgba(0,0,0,0.55)] transition hover:-translate-y-1 hover:ring-emerald-400/50"
            >
              <div className="relative h-32 overflow-hidden">
                <img
                  src={liga.base === 'ea_fc' ? '/capa-ea-fc.webp' : '/capa-efootball.webp'}
                  alt={nomeBase(liga.base)}
                  className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-black/35 to-transparent" />
                <span
                  className={`absolute left-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black backdrop-blur ${
                    liga.base === 'ea_fc'
                      ? 'bg-emerald-400/85 text-black'
                      : 'bg-yellow-300/90 text-black'
                  }`}
                >
                  {nomeBase(liga.base)}
                </span>
                <span className={`absolute right-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black backdrop-blur ${liga.vagas > 0 ? 'bg-emerald-400 text-black' : 'bg-black/60 text-white/80 ring-1 ring-white/25'}`}>
                  {liga.vagas > 0 ? `${liga.vagas} vaga(s) aberta(s)` : 'Lotada'}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-4 pb-2">
                  <h3 className="text-2xl font-black italic leading-none tracking-tight text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)]">{liga.nome}</h3>
                  {liga.dono_usuario && (
                    <p className="mt-1 text-xs font-black text-yellow-200/90">👑 ADM @{liga.dono_usuario}</p>
                  )}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-5 pt-3">
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold text-white/70">
                <span className="rounded-full bg-sky-400/15 px-2.5 py-1 font-black text-sky-300 ring-1 ring-sky-400/40">{seloPlataforma(liga.plataforma)}</span>
                <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">📍 {liga.regiao}</span>
                <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">{brl(Number(liga.preco || 0))}</span>
                <span className="rounded-full bg-white/5 px-2.5 py-1 ring-1 ring-white/10">
                  {liga.total_clubes || liga.vagas} clube(s) · caixa {Number(liga.caixa_inicial || 1600000000).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
                </span>
              </div>
              <p className="mt-2 text-xs font-bold text-white/50">📜 {resumoRegras(liga.regras)}</p>
              {liga.descricao && (
                <p className="mt-3 line-clamp-3 text-sm text-white/60">{liga.descricao}</p>
              )}
              <div className="mt-auto pt-4">
                {ehDonoDaLiga(liga) ? (
                  <div className="flex flex-col gap-2">
                    <p className="rounded-xl bg-yellow-400/10 px-3 py-2 text-center text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">
                      👑 Você administra esta liga
                    </p>
                    <a
                      href="/minhas-ligas"
                      className="block w-full rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-3 py-2.5 text-center text-sm font-black text-black transition hover:brightness-110"
                    >
                      Administrar liga →
                    </a>
                  </div>
                ) : solicitando === liga.id ? (
                  <div className="flex flex-col gap-2">
                    <p className="rounded-xl bg-sky-400/10 px-3 py-2 text-xs font-bold text-sky-200 ring-1 ring-sky-400/30">
                      {seloPlataforma(liga.plataforma)} — esta liga é {nomePlataforma(liga.plataforma)}. Celular não joga contra console: só solicite se você joga nessa plataforma.
                    </p>
                    {!usuarioLogado && (
                      <input
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder="Seu nome"
                        className="rounded-xl bg-black/40 px-3 py-2 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40"
                      />
                    )}
                    <input
                      value={contato}
                      onChange={(e) => setContato(e.target.value)}
                      placeholder="WhatsApp ou e-mail (opcional)"
                      className="rounded-xl bg-black/40 px-3 py-2 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => solicitar(liga)}
                        className="flex-1 rounded-xl bg-emerald-400 px-3 py-2.5 text-sm font-black text-black transition hover:bg-emerald-300 disabled:opacity-60"
                      >
                        {enviando ? 'Enviando…' : 'Enviar solicitação'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSolicitando(null)}
                        className="rounded-xl bg-white/5 px-3 py-2.5 text-sm font-black text-white/80 ring-1 ring-white/15"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : contatando === liga.id ? (
                  <div className="flex flex-col gap-2">
                    <p className="rounded-xl bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">
                      A {liga.nome} está sem vagas. Registre seu interesse — o ADM é avisado e te chama se abrir vaga.
                    </p>
                    <textarea
                      value={mensagemInteresse}
                      onChange={(e) => setMensagemInteresse(e.target.value)}
                      placeholder="Mensagem pro ADM (opcional): ex.: jogo todo dia, tenho clube pronto…"
                      rows={2}
                      className="rounded-xl bg-black/40 px-3 py-2 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40"
                    />
                    <input
                      value={contato}
                      onChange={(e) => setContato(e.target.value)}
                      placeholder="WhatsApp ou e-mail (opcional)"
                      className="rounded-xl bg-black/40 px-3 py-2 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => solicitar(liga, 'interesse')}
                        className="flex-1 rounded-xl bg-yellow-300 px-3 py-2.5 text-sm font-black text-black transition hover:bg-yellow-200 disabled:opacity-60"
                      >
                        {enviando ? 'Enviando…' : 'Registrar interesse'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setContatando(null)}
                        className="rounded-xl bg-white/5 px-3 py-2.5 text-sm font-black text-white/80 ring-1 ring-white/15"
                      >
                        Cancelar
                      </button>
                    </div>
                    {linkWhatsAppAdm(liga, sessao?.nome) && (
                      <a
                        href={linkWhatsAppAdm(liga, sessao?.nome)!}
                        target="_blank"
                        rel="noreferrer"
                        className="block w-full rounded-xl bg-emerald-500/15 px-3 py-2.5 text-center text-sm font-black text-emerald-300 ring-1 ring-emerald-400/40 transition hover:bg-emerald-500/25"
                      >
                        💬 Chamar o ADM no WhatsApp
                      </a>
                    )}
                  </div>
                ) : jaNaLiga(liga.id) ? (
                  <button
                    type="button"
                    onClick={() => {
                      const clube = meuClubeNaLiga(liga.id)
                      if (clube) { ativarClube(clube); window.location.href = PAGINA_DO_TIME }
                    }}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-2.5 text-sm font-black text-black transition hover:brightness-110"
                  >
                    ⚽ Entrar no meu clube ({meuClubeNaLiga(liga.id)?.clube}) →
                  </button>
                ) : !usuarioLogado ? (
                  <a
                    href={`/login?modo=cadastro&returnTo=${returnTo}`}
                    className="block w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-2.5 text-center text-sm font-black text-black transition hover:brightness-110"
                  >
                    {Number(liga.vagas || 0) > 0 ? 'Criar login pra solicitar acesso' : 'Criar login pra falar com o ADM'}
                  </a>
                ) : Number(liga.vagas || 0) > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSolicitando(liga.id)}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-2.5 text-sm font-black text-black transition hover:brightness-110"
                  >
                    Solicitar acesso como @{usuarioLogado}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setContatando(liga.id)}
                    className="w-full rounded-xl bg-white/5 px-3 py-2.5 text-sm font-black text-yellow-200 ring-1 ring-yellow-300/40 transition hover:bg-yellow-300 hover:text-black"
                  >
                    💬 Entrar em contato com o ADM
                  </button>
                )}
              </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
