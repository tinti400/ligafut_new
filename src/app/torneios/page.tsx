'use client'

// Torneios rápidos ProLiga: clubes já prontos sorteados pros participantes.
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import { montarSessao, salvarSessao, deslogar, type Sessao } from '@/utils/sessao'
import {
  supabaseTorneio as supabase, ehAdminTorneio, sessaoAtual, formatarDataHora,
  linkWhatsAppInscricao, NOME_FASE, NOME_JOGO, type Torneio, type Inscricao,
} from '@/utils/torneioClient'
import { NOME_FORMATO, type FormatoTorneio } from '@/utils/torneioRapidoRegras'
import { codigoInscricao } from '@/utils/torneioRegras'

const inputCls = 'w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-violet-300'

export default function TorneiosPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [minhas, setMinhas] = useState<Inscricao[]>([])
  const [contagens, setContagens] = useState<Record<string, number>>({})
  const [usuario, setUsuario] = useState('')
  const [nome, setNome] = useState('')
  const [gamertag, setGamertag] = useState('')
  const [contato, setContato] = useState('')
  const [senha, setSenha] = useState('')
  const [cadastro, setCadastro] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const s = sessaoAtual()
    setSessao(s)
    const { data } = await supabase.from('torneios').select('*').neq('status', 'cancelado').order('created_at', { ascending: false })
    setTorneios((data || []) as Torneio[])
    const { data: insc } = await supabase.from('torneio_inscricoes').select('torneio_id,status,usuario')
    const cont: Record<string, number> = {}
    ;(insc || []).forEach((i: any) => { if (i.status === 'confirmada') cont[i.torneio_id] = (cont[i.torneio_id] || 0) + 1 })
    setContagens(cont)
    if (s?.usuario) {
      const { data: minhasData } = await supabase.from('torneio_inscricoes').select('*').eq('usuario', s.usuario)
      setMinhas((minhasData || []) as Inscricao[])
    } else setMinhas([])
  }, [])

  useEffect(() => { carregar() }, [carregar])

  async function entrar() {
    if (ocupado) return
    setOcupado(true)
    try {
      const u = usuario.trim().toLowerCase()
      if (cadastro) {
        const { data, error } = await supabase.rpc('cadastrar_jogador', {
          p_usuario: u, p_nome: nome.trim(), p_senha: senha.trim(), p_contato: contato.trim() || null,
        })
        if (error || !data?.ok) return toast.error('Não foi possível criar a conta (usuário pode já existir).')
        salvarSessao(montarSessao({ ...data, administrador: false, clubes: [], papel_torneio: 'jogador' }))
        toast.success('Conta criada! Agora é só se inscrever.')
      } else {
        const { data, error } = await supabase.rpc('autenticar_usuario', { p_usuario: u, p_senha: senha.trim() })
        if (error || !data?.ok) return toast.error('Usuário ou senha inválidos.')
        if (data.precisa_trocar_senha) return toast.error('Senha temporária: troque pelo login principal primeiro.')
        salvarSessao(montarSessao(data))
        toast.success(`Bem-vindo, ${data.nome || u}!`)
      }
      await carregar()
    } finally { setOcupado(false) }
  }

  async function inscrever(t: Torneio) {
    if (!sessao) return toast.error('Entre ou crie sua conta primeiro.')
    if (ocupado) return
    setOcupado(true)
    try {
      const codigo = codigoInscricao()
      const { data, error } = await supabase.from('torneio_inscricoes').insert({
        torneio_id: t.id, usuario: sessao.usuario, nome: sessao.nome,
        gamertag: gamertag.trim() || null, contato: contato.trim() || null, codigo, status: 'pendente',
      }).select().single()
      if (error) return toast.error('Você já tem inscrição neste torneio.')
      toast.success('Pedido criado! Chame o ADM no WhatsApp e envie o comprovante.')
      await carregar()
      if (t.whatsapp_pagamento) window.open(linkWhatsAppInscricao(t, data as Inscricao), '_blank')
    } finally { setOcupado(false) }
  }

  const admin = ehAdminTorneio(sessao)

  return (
    <main className="min-h-screen bg-[#0b0618] text-white">
      <Toaster />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.35),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(217,70,239,0.18),transparent_45%)]" />
      <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/inicio" className="text-sm font-black text-white/60 hover:text-white">← ProLiga FC</Link>
          <div className="ml-auto flex gap-2">
            {sessao && <Link href="/torneios/jogador" className="rounded-full bg-violet-400 px-4 py-2 text-sm font-black text-black">Meu torneio</Link>}
            {admin && <Link href="/torneios/admin" className="rounded-full bg-fuchsia-400 px-4 py-2 text-sm font-black text-black">Painel ADM</Link>}
            {sessao && <button onClick={deslogar} className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20">Sair</button>}
          </div>
        </header>

        <section className="py-10 text-center">
          <p className="text-[11px] font-black uppercase tracking-[0.35em] text-violet-300">Torneios rápidos · clubes sorteados</p>
          <h1 className="mt-3 text-5xl font-black italic leading-none sm:text-7xl">Torneios <span className="bg-gradient-to-r from-violet-300 to-fuchsia-400 bg-clip-text text-transparent">Rápidos</span></h1>
          <p className="mx-auto mt-4 max-w-xl text-sm font-bold text-white/70 sm:text-base">
            O ADM escolhe a liga e o formato, o sistema sorteia seu clube. Pontos corridos, mata-mata ou Copa do Mundo — entrou, jogou.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-black text-white/85">
            {['🎲 Clube sorteado da liga', '📊 Pontos corridos', '⚔️ Mata-mata', '🌍 Sistema Copa do Mundo'].map((c) => (
              <span key={c} className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">{c}</span>
            ))}
          </div>
        </section>

        {!sessao && (
          <section className="mx-auto mb-10 max-w-md rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-violet-300/30 backdrop-blur">
            <h2 className="text-xl font-black italic">{cadastro ? 'Criar conta de jogador' : 'Entrar no torneio'}</h2>
            <div className="mt-4 grid gap-3">
              <input className={inputCls} placeholder="Usuário" value={usuario} onChange={(e) => setUsuario(e.target.value)} />
              {cadastro && <input className={inputCls} placeholder="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} />}
              {cadastro && <input className={inputCls} placeholder="Gamertag (PSN/Xbox/PC)" value={gamertag} onChange={(e) => setGamertag(e.target.value)} />}
              {cadastro && <input className={inputCls} placeholder="WhatsApp com DDD" value={contato} onChange={(e) => setContato(e.target.value)} />}
              <input className={inputCls} type="password" placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
              <button onClick={entrar} disabled={ocupado} className="rounded-full bg-violet-400 py-3 text-sm font-black text-black disabled:opacity-50">
                {cadastro ? 'Criar conta e entrar' : 'Entrar'}
              </button>
              <button onClick={() => setCadastro(!cadastro)} className="text-sm font-bold text-violet-300">
                {cadastro ? 'Já tenho conta' : 'Não tenho conta — criar agora'}
              </button>
            </div>
          </section>
        )}

        {sessao && (
          <section className="mx-auto mb-8 grid max-w-2xl gap-3 sm:grid-cols-2">
            <input className={inputCls} placeholder="Sua gamertag (PSN/Xbox/PC)" value={gamertag} onChange={(e) => setGamertag(e.target.value)} />
            <input className={inputCls} placeholder="Seu WhatsApp com DDD" value={contato} onChange={(e) => setContato(e.target.value)} />
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-2">
          {torneios.length === 0 && (
            <p className="col-span-full rounded-3xl bg-white/5 p-8 text-center font-bold text-white/60 ring-1 ring-white/10">
              Nenhum torneio aberto ainda. O próximo aparece aqui.
            </p>
          )}
          {torneios.map((t) => {
            const minha = minhas.find((m) => m.torneio_id === t.id)
            const confirmadas = contagens[t.id] || 0
            return (
              <article key={t.id} className="relative overflow-hidden rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-violet-300/25 backdrop-blur">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-400 to-fuchsia-400" />
                <p className="text-[11px] font-black uppercase tracking-[0.25em] text-violet-300">{NOME_JOGO[t.jogo || ''] || 'ProLiga'} · {t.liga_nome || ''} · {NOME_FORMATO[t.formato as FormatoTorneio] || ''}</p>
                <h3 className="mt-2 text-2xl font-black italic leading-tight">{t.nome}</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-bold text-white/75">
                  <span>🎟️ {Number(t.taxa) > 0 ? `Taxa: R$ ${Number(t.taxa).toFixed(2).replace('.', ',')}` : 'Grátis'}</span>
                  <span>👥 {confirmadas}/{t.vagas} confirmados</span>
                  <span>🏁 {NOME_FASE[t.fase] || t.fase}</span>
                  <span>⏰ Inscrição até {formatarDataHora(t.prazo_inscricao)}</span>
                </div>
                {minha ? (
                  <div className="mt-4 rounded-2xl bg-black/30 p-3 text-sm font-bold ring-1 ring-white/10">
                    {minha.status === 'confirmada' && <span className="text-emerald-300">✅ Inscrição confirmada{minha.clube_sorteado ? ` · 🛡️ ${minha.clube_sorteado}` : ' · clube a sortear'}{minha.grupo ? ` · Grupo ${minha.grupo}` : ''}</span>}
                    {minha.status === 'pendente' && (
                      <span className="text-yellow-200">⏳ Aguardando validação do pagamento · código {minha.codigo}
                        {t.whatsapp_pagamento && <a className="ml-2 underline" target="_blank" href={linkWhatsAppInscricao(t, minha)}>Chamar ADM no WhatsApp</a>}
                      </span>
                    )}
                    {minha.status === 'recusada' && <span className="text-red-300">❌ Inscrição recusada — fale com o ADM.</span>}
                  </div>
                ) : (
                  <button onClick={() => inscrever(t)} disabled={ocupado || t.fase !== 'inscricoes'}
                    className="mt-4 w-full rounded-full bg-violet-400 py-3 text-sm font-black text-black disabled:opacity-40">
                    {t.fase === 'inscricoes' ? 'Quero me inscrever' : 'Inscrições encerradas'}
                  </button>
                )}
              </article>
            )
          })}
        </section>

        <footer className="mt-12 text-center text-sm font-bold text-white/45">
          ProLiga FC · área de torneios — gestão no site, resenha no grupo de WhatsApp.
        </footer>
      </div>
    </main>
  )
}
