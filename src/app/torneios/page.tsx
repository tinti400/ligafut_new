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
import EscudoClube from '@/components/EscudoClube'

const inputCls = 'w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-violet-300'

export default function TorneiosPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [torneios, setTorneios] = useState<Torneio[]>([])
  const [minhas, setMinhas] = useState<Inscricao[]>([])
  const [contagens, setContagens] = useState<Record<string, number>>({})
  const [usuario, setUsuario] = useState('')
  const [nome, setNome] = useState('')
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [gamertag, setGamertag] = useState('')
  const [contato, setContato] = useState('')
  const [senha, setSenha] = useState('')
  const [cadastro, setCadastro] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  // Gamertag/WhatsApp só aparecem ao inscrever num torneio específico.
  const [inscrevendoId, setInscrevendoId] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const s = sessaoAtual()
    setSessao(s)
    setCarregando(false)
    if (!s) return
    const { data } = await supabase.from('torneios').select('*').neq('status', 'cancelado').order('created_at', { ascending: false })
    setTorneios((data || []) as Torneio[])
    const { data: insc } = await supabase.from('torneio_inscricoes').select('torneio_id,status,usuario')
    const cont: Record<string, number> = {}
    ;(insc || []).forEach((i: any) => { if (i.status === 'confirmada') cont[i.torneio_id] = (cont[i.torneio_id] || 0) + 1 })
    setContagens(cont)
    const { data: minhasData } = await supabase.from('torneio_inscricoes').select('*').eq('usuario', s.usuario)
    setMinhas((minhasData || []) as Inscricao[])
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
          p_nome_exibicao: nomeExibicao.trim() || null,
        })
        if (error || !data?.ok) return toast.error('Não foi possível criar a conta (usuário pode já existir).')
        // Token de sessão: se o cadastro não emitir, autentica na sequência.
        let authCadastro = data
        if (!data.sessao_token) {
          const { data: auth } = await supabase.rpc('autenticar_usuario', { p_usuario: u, p_senha: senha.trim() })
          if (auth?.ok && auth.sessao_token) {
            authCadastro = { ...data, sessao_token: auth.sessao_token, auth_version: auth.auth_version ?? data.auth_version }
          }
        }
        salvarSessao(montarSessao({ ...authCadastro, administrador: false, clubes: [], papel_torneio: 'jogador' }))
        toast.success('Conta criada! Agora é só se inscrever.')
      } else {
        const { data, error } = await supabase.rpc('autenticar_usuario', { p_usuario: u, p_senha: senha.trim() })
        if (error || !data?.ok) return toast.error('Usuário ou senha inválidos.')
        if (data.precisa_trocar_senha) return toast.error('Senha temporária: troque pelo login principal primeiro.')
        salvarSessao(montarSessao(data))
        toast.success(`Bem-vindo, ${(data as any).nome_exibicao || data.nome?.trim().split(/\s+/)[0] || u}!`)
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
      setInscrevendoId(null)
      toast.success('Pedido criado! Chame o ADM no WhatsApp e envie o comprovante.')
      await carregar()
      if (t.whatsapp_pagamento) window.open(linkWhatsAppInscricao(t, data as Inscricao), '_blank')
    } finally { setOcupado(false) }
  }

  const admin = ehAdminTorneio(sessao)
  const nomeBoasVindas =
    (sessao as any)?.nome_exibicao || sessao?.nome?.trim().split(/\s+/)[0] || sessao?.usuario || ''

  if (carregando) return <main className="min-h-screen bg-[#0b0618]" />

  // Sem sessão: só boas-vindas + login/cadastro, sem a lista de torneios.
  if (!sessao) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#0b0618] text-white">
        <Toaster />
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.35),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(217,70,239,0.18),transparent_45%)]" />
        <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 pb-10 pt-6 sm:px-6">
          <header>
            <Link href="/inicio" className="text-sm font-black text-white/60 hover:text-white">← ProLiga FC</Link>
          </header>
          <section className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.35em] text-violet-300">Torneios rápidos</p>
            <h1 className="mt-3 text-5xl font-black italic uppercase leading-none sm:text-7xl">
              Torneios <span className="bg-gradient-to-r from-violet-300 to-fuchsia-400 bg-clip-text text-transparent">Rápidos</span>
            </h1>
            <p className="mt-4 max-w-md text-sm font-bold text-white/70 sm:text-base">Entre para ver os torneios e se inscrever. Seu clube é sorteado.</p>

            <div className="mt-8 w-full max-w-md rounded-[1.75rem] bg-white/5 p-5 text-left ring-1 ring-violet-300/30 backdrop-blur">
              <h2 className="text-xl font-black italic">{cadastro ? 'Criar conta' : 'Entrar'}</h2>
              <div className="mt-4 grid gap-3">
                <input className={inputCls} placeholder="Usuário" value={usuario} onChange={(e) => setUsuario(e.target.value)} />
                {cadastro && <input className={inputCls} placeholder="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} />}
                {cadastro && <input className={inputCls} placeholder="Como quer ser chamado?" value={nomeExibicao} onChange={(e) => setNomeExibicao(e.target.value)} />}
                <input className={inputCls} type="password" placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
                <button onClick={entrar} disabled={ocupado} className="rounded-full bg-violet-400 py-3 text-sm font-black uppercase text-black transition hover:bg-violet-300 disabled:opacity-50">
                  {cadastro ? 'Criar conta e entrar' : 'Entrar'}
                </button>
                <button onClick={() => setCadastro(!cadastro)} className="text-sm font-bold text-violet-300">
                  {cadastro ? 'Já tenho conta' : 'Não tenho conta — criar agora'}
                </button>
                {!cadastro && (
                  <Link href="/login?returnTo=/torneios" className="text-center text-xs font-bold text-white/50 hover:text-white">
                    Entrar pela tela principal de login →
                  </Link>
                )}
              </div>
            </div>
            <Link href="/administrador" className="mt-6 text-xs font-black text-white/60 underline-offset-4 transition hover:text-white hover:underline">
              Quero virar ADM e criar minhas ligas
            </Link>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#0b0618] text-white">
      <Toaster />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.35),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(217,70,239,0.18),transparent_45%)]" />
      <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link href="/inicio" className="text-sm font-black text-white/60 hover:text-white">← ProLiga FC</Link>
          <div className="ml-auto flex gap-2">
            <Link href="/torneios/jogador" className="rounded-full bg-violet-400 px-4 py-2 text-sm font-black text-black">Meu torneio</Link>
            {admin && <Link href="/torneios/admin" className="rounded-full bg-fuchsia-400 px-4 py-2 text-sm font-black text-black">Painel ADM</Link>}
            <button onClick={deslogar} className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20">Sair</button>
          </div>
        </header>

        <section className="py-10">
          <p className="text-sm font-black text-violet-300">Bem-vindo, {nomeBoasVindas}!</p>
          <h1 className="mt-2 text-4xl font-black italic uppercase leading-none sm:text-6xl">
            Torneios <span className="bg-gradient-to-r from-violet-300 to-fuchsia-400 bg-clip-text text-transparent">Rápidos</span>
          </h1>
          {!admin && (
            <Link href="/administrador" className="mt-5 inline-block rounded-full bg-white/5 px-4 py-2 text-xs font-black text-white/75 ring-1 ring-white/20 transition hover:bg-white/10 hover:text-white">
              Quero virar ADM e criar minhas ligas →
            </Link>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {torneios.length === 0 && (
            <p className="col-span-full rounded-3xl bg-white/5 p-8 text-center font-bold text-white/60 ring-1 ring-white/10">
              Nenhum torneio aberto ainda.
            </p>
          )}
          {torneios.map((t) => {
            const minha = minhas.find((m) => m.torneio_id === t.id)
            const confirmadas = contagens[t.id] || 0
            const aberto = t.fase === 'inscricoes'
            return (
              <article key={t.id} className="relative overflow-hidden rounded-[1.75rem] bg-white/5 p-5 ring-1 ring-violet-300/25 backdrop-blur transition hover:ring-violet-300/50">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-400 to-fuchsia-400" />
                <p className="text-[11px] font-black uppercase tracking-[0.25em] text-violet-300">
                  {[NOME_JOGO[t.jogo || ''] || 'ProLiga', t.liga_nome, NOME_FORMATO[t.formato as FormatoTorneio]].filter(Boolean).join(' · ')}
                </p>
                <h3 className="mt-2 text-2xl font-black italic leading-tight">{t.nome}</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-bold text-white/75">
                  <span>{Number(t.taxa) > 0 ? `R$ ${Number(t.taxa).toFixed(2).replace('.', ',')}` : 'Grátis'}</span>
                  <span>{confirmadas}/{t.vagas} confirmados</span>
                  <span>{NOME_FASE[t.fase] || t.fase}</span>
                  <span>Até {formatarDataHora(t.prazo_inscricao)}</span>
                </div>
                {minha ? (
                  <div className="mt-4 rounded-2xl bg-black/30 p-3 text-sm font-bold ring-1 ring-white/10">
                    {minha.status === 'confirmada' && (
                      <span className="flex items-center gap-2 text-emerald-300">
                        {minha.clube_sorteado && <EscudoClube clube={minha.clube_sorteado} className="h-9 w-9 shrink-0" />}
                        ✅ Confirmada{minha.clube_sorteado ? ` · ${minha.clube_sorteado}` : ' · clube a sortear'}{minha.grupo ? ` · Grupo ${minha.grupo}` : ''}
                      </span>
                    )}
                    {minha.status === 'pendente' && (
                      <span className="text-yellow-200">⏳ Aguardando validação · código {minha.codigo}
                        {t.whatsapp_pagamento && <a className="ml-2 underline" target="_blank" href={linkWhatsAppInscricao(t, minha)}>Chamar ADM no WhatsApp</a>}
                      </span>
                    )}
                    {minha.status === 'recusada' && <span className="text-red-300">❌ Inscrição recusada — fale com o ADM.</span>}
                  </div>
                ) : inscrevendoId === t.id ? (
                  <div className="mt-4 grid gap-2">
                    <input className={inputCls} placeholder="Sua gamertag (PSN/Xbox/PC)" value={gamertag} onChange={(e) => setGamertag(e.target.value)} />
                    <input className={inputCls} placeholder="Seu WhatsApp com DDD" value={contato} onChange={(e) => setContato(e.target.value)} />
                    <div className="flex gap-2">
                      <button onClick={() => inscrever(t)} disabled={ocupado} className="flex-1 rounded-full bg-violet-400 py-3 text-sm font-black text-black transition hover:bg-violet-300 disabled:opacity-50">
                        Confirmar inscrição
                      </button>
                      <button onClick={() => setInscrevendoId(null)} className="rounded-full bg-white/10 px-4 text-sm font-black ring-1 ring-white/20">Voltar</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setInscrevendoId(t.id)} disabled={!aberto}
                    className="mt-4 w-full rounded-full bg-violet-400 py-3 text-sm font-black uppercase text-black transition hover:bg-violet-300 disabled:opacity-40">
                    {aberto ? 'Quero me inscrever' : 'Inscrições encerradas'}
                  </button>
                )}
              </article>
            )
          })}
        </section>
      </div>
    </main>
  )
}
