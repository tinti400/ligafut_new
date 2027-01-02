'use client'

import Link from 'next/link'
import React, { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import {
  REGIOES,
  PLANOS,
  planoInfo,
  bloqueioPlano,
  nomeBase,
  PLATAFORMAS,
  seloPlataforma,
  type PlataformaJogo,
  validarNovaLiga,
  validarClubesCaixa,
  avisoCaixa,
  CLUBES_PRESETS,
  CAIXA_PRESETS,
  CAIXA_PADRAO,
  PRESETS_REGULAMENTO,
  regrasDoPreset,
  resumoRegras,
  type RegrasLiga,
  type BaseLiga,
  type PlataformaBase,
  type PlataformaLiga,
  type PlataformaSolicitacao,
} from '@/utils/plataforma'
import BotaoSair from '@/components/BotaoSair'
import BotaoOficializarLiga from '@/components/BotaoOficializarLiga'
import { lerSessao, ativarClube, ativarLigaComoDono, clubeDaLiga, PAGINA_DO_TIME, type ClubeDoUsuario } from '@/utils/sessao'
import { formatarTelefone, whatsappValido } from '@/utils/moeda'
import { planoEfetivo, statusPlano, type AssinaturaAdmin } from '@/utils/comercial'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type SolicitacaoComLiga = PlataformaSolicitacao & { liga_nome?: string }

export default function MinhasLigasPage() {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [plano, setPlano] = useState<string>('basico')
  const [assinatura, setAssinatura] = useState<AssinaturaAdmin | null>(null)
  const [ligas, setLigas] = useState<PlataformaLiga[]>([])
  const [bases, setBases] = useState<PlataformaBase[]>([])
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoComLiga[]>([])
  const [mensagem, setMensagem] = useState('')
  const [criando, setCriando] = useState(false)
  const [carregado, setCarregado] = useState(false)
  const [mostrarCriar, setMostrarCriar] = useState(false)
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [meusClubes, setMeusClubes] = useState<ClubeDoUsuario[]>([])
  const [minhasInscricoes, setMinhasInscricoes] = useState<SolicitacaoComLiga[]>([])

  const [jogo, setJogo] = useState<BaseLiga | null>(null)
  const [nome, setNome] = useState('')
  const [regiao, setRegiao] = useState('Sudeste')
  const [plataforma, setPlataforma] = useState<PlataformaJogo>('console_pc')
  const [clubes, setClubes] = useState(16)
  const [caixa, setCaixa] = useState(CAIXA_PADRAO)
  const [regras, setRegras] = useState<RegrasLiga>(regrasDoPreset('classica'))
  const [preco, setPreco] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [whatsapp, setWhatsapp] = useState('')

  const [totalBase] = useState<number | null>(null)

  const [clubesLivres, setClubesLivres] = useState<Record<string, { id: string; nome: string }[]>>({})
  const [clubeEscolhido, setClubeEscolhido] = useState<Record<string, string>>({})
  const [alvoPlano, setAlvoPlano] = useState('')
  const [pedidosMoedas, setPedidosMoedas] = useState<any[]>([])
  const [numeroPagamento, setNumeroPagamento] = useState<Record<string, string>>({})
  const [novoPlano, setNovoPlano] = useState('medio')

  const info = planoInfo(planoEfetivo(assinatura ?? { plano }))
  const statusAssinatura = statusPlano(assinatura ?? { plano })
  const bloqueio = bloqueioPlano(planoEfetivo(assinatura ?? { plano }), ligas.length)

  const carregar = useCallback(async (dono: string) => {
    const [{ data: minhasLigas }, { data: admin }, { data: minhasBases }] = await Promise.all([
      supabase.from('plataforma_ligas').select('*').eq('dono_usuario', dono).order('created_at'),
      supabase.from('plataforma_admins').select('*').eq('usuario', dono).maybeSingle(),
      supabase.from('plataforma_bases').select('*').eq('dono_usuario', dono),
    ])
    const lista = (minhasLigas as PlataformaLiga[]) || []
    setLigas(lista)
    setBases((minhasBases as PlataformaBase[]) || [])
    if (admin) setAssinatura(admin as AssinaturaAdmin)
    if (admin?.plano) setPlano(admin.plano)
    else if (lista.length) {
      // Dono de liga é ADM dela: garante a linha do plano. Jogador comum
      // não vira administrador só por abrir esta página.
      await supabase.from('plataforma_admins').insert({ usuario: dono, plano: 'basico' })
      setPlano('basico')
    }
    const { data: minhas } = await supabase
      .from('plataforma_solicitacoes')
      .select('*, plataforma_ligas(nome)')
      .eq('usuario', dono)
      .order('created_at', { ascending: false })
    setMinhasInscricoes(((minhas as any[]) || []).map((x) => ({ ...x, liga_nome: x.plataforma_ligas?.nome })))
    if (lista.length) {
      // Painel do ADM mostra só pendentes: atendida (aceita/recusada) some
      // daqui, mas o registro continua no banco pro status do jogador.
      const { data: sols } = await supabase
        .from('plataforma_solicitacoes')
        .select('*, plataforma_ligas(nome)')
        .in('liga_id', lista.map((l) => l.id))
        .eq('status', 'pendente')
        .order('created_at', { ascending: false })
      const listaSols = ((sols as any[]) || []).map((s) => ({ ...s, liga_nome: s.plataforma_ligas?.nome }))
      setSolicitacoes(listaSols)
      const ligasPendentes = [...new Set(listaSols.filter((s: any) => s.status === 'pendente').map((s: any) => s.liga_id))]
      const livres: Record<string, { id: string; nome: string }[]> = {}
      await Promise.all(
        ligasPendentes.map(async (ligaId) => {
          const { data } = await supabase.rpc('clubes_livres_liga', { p_liga_id: ligaId })
          livres[ligaId as string] = ((data as any[]) || []).map((c) => ({ id: c.id, nome: c.nome }))
        })
      )
      setClubesLivres(livres)
      const { data: pedidos } = await supabase
        .from('moedas_pedidos')
        .select('*, plataforma_ligas(nome)')
        .in('liga_id', lista.map((l) => l.id))
        .eq('status', 'pendente')
        .order('created_at', { ascending: false })
      setPedidosMoedas(((pedidos as any[]) || []).map((pd) => ({ ...pd, liga_nome: pd.plataforma_ligas?.nome })))
      setNumeroPagamento(Object.fromEntries(lista.map((l) => [l.id, l.whatsapp_pagamento || ''])))
    }
    setCarregado(true)
  }, [])

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      const u = ud?.usuario || ud?.nome || ud?.email || null
      setUsuario(u)
      setIsAdmin(ud?.administrador === true || ud?.isAdmin === true)
      const sessao = lerSessao()
      setMeusClubes(sessao?.clubes || [])
      setNomeExibicao((sessao as any)?.nome_exibicao || sessao?.nome?.trim().split(/\s+/)[0] || '')
      if (u) carregar(u)
      else setCarregado(true)
    } catch {}
  }, [carregar])


  async function garantirBase(dono: string, base: BaseLiga): Promise<string | null> {
    const existente = bases.find((b) => b.base === base)
    if (existente) return existente.id
    const { data, error } = await supabase
      .from('plataforma_bases')
      .insert({
        dono_usuario: dono,
        base,
        nome: `Base ${nomeBase(base)} do ${dono}`,
        total_jogadores: totalBase ?? (base === 'ea_fc' ? 7151 : 0),
      })
      .select('id')
      .single()
    if (error) return null
    return data.id
  }

  async function criarLiga() {
    setMensagem('')
    if (!usuario) return setMensagem('Entre na sua conta pra criar uma liga.')
    if (!jogo) return setMensagem('Escolha primeiro o jogo da liga: EA FC ou eFootball.')
    if (bloqueio) return setMensagem(bloqueio)
    const erro = validarNovaLiga({ nome, base: jogo, regiao, vagas: clubes, preco, plataforma }) || validarClubesCaixa(clubes, caixa)
    if (erro) return setMensagem(erro)
    setCriando(true)
    try {
      // Revalida o limite na hora de criar (outra aba pode ter criado).
      const { count } = await supabase
        .from('plataforma_ligas')
        .select('id', { count: 'exact', head: true })
        .eq('dono_usuario', usuario)
      const bloqueioAgora = bloqueioPlano(planoEfetivo(assinatura ?? { plano }), count ?? ligas.length)
      if (bloqueioAgora) return setMensagem(bloqueioAgora)
      const baseId = await garantirBase(usuario, jogo)
      const { data: novaLiga, error } = await supabase.from('plataforma_ligas').insert({
        nome: nome.trim(),
        base: jogo,
        base_id: baseId,
        plataforma,
        regiao,
        dono_usuario: usuario,
        vagas: clubes,
        total_clubes: clubes,
        caixa_inicial: caixa,
        regras,
        preco,
        descricao: descricao.trim() || null,
        whatsapp_opcional: whatsapp.trim() || null,
        ativa: true,
      }).select('id').single()
      if (error) throw error
      if (novaLiga?.id) {
        const { data: mundo } = await supabase.rpc('gerar_mundo_liga', { p_liga_id: novaLiga.id })
        setMensagem(
          mundo?.ok
            ? `Liga "${nome.trim()}" criada com mundo próprio: ${mundo.clubes} clubes com ${Number(mundo.caixa).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0})} cada, base de ${Number(mundo.base).toLocaleString('pt-BR')} jogadores copiada e mercado inicial com ${Number(mundo.mercado).toLocaleString('pt-BR')} atletas overall até ${regras.mercadoOverallMax}. Regulamento ${resumoRegras(regras)}. Já está na vitrine.`
            : `Liga "${nome.trim()}" criada na vitrine, mas o mundo dela não gerou agora. Tente de novo pelo botão da liga.`
        )
      }
      // Oferta fundador: se estiver aberta e houver vaga, quem cria a 1ª
      // liga ganha o vitalício (servidor decide; erro aqui não trava nada).
      try {
        const { data: fund } = await supabase.rpc('reivindicar_fundador')
        if (fund?.ok && !fund?.idempotente) {
          setMensagem((prev) => `${prev} 👑 Você é o Fundador nº ${fund.fundador_numero} da ProLiga FC: acesso vitalício, sem mensalidade!`)
        }
      } catch {}
      setNome('')
      setDescricao('')
      carregar(usuario)
    } catch {
      setMensagem('Não foi possível criar a liga agora. Tente de novo.')
    } finally {
      setCriando(false)
    }
  }

  async function decidir(sol: SolicitacaoComLiga, status: 'aceita' | 'recusada') {
    if (status === 'aceita') {
      if (!sol.usuario) {
        setMensagem('Essa solicitação antiga não tem login vinculado. Peça pro jogador criar a conta e solicitar de novo pela vitrine.')
        return
      }
      const clubeId = clubeEscolhido[sol.id] || clubesLivres[sol.liga_id]?.[0]?.id || null
      if (!clubeId) {
        setMensagem('Sem clube livre nesta liga pra linkar o jogador.')
        return
      }
      const { data: aceite } = await supabase.rpc('aceitar_solicitacao_liga', {
        p_solicitacao_id: sol.id,
        p_clube_id: clubeId,
      })
      if (aceite?.ok) {
        setSolicitacoes((prev) => prev.filter((s) => s.id !== sol.id))
        setMensagem(`${sol.nome} (@${sol.usuario}) aceito e linkado ao clube ${aceite.clube}. Vaga consumida — no próximo login ele cai direto no painel desse clube.`)
        if (usuario) carregar(usuario)
      } else {
        setMensagem(
          aceite?.erro === 'jogador ja tem clube nesta liga'
            ? 'Esse jogador já tem clube nesta liga.'
            : 'Não foi possível aceitar: clube não está livre ou solicitação já decidida.'
        )
      }
      return
    }
    const { data } = await supabase
      .from('plataforma_solicitacoes')
      .update({ status })
      .eq('id', sol.id)
      .eq('status', 'pendente')
      .select('id')
    if (data && data.length) {
      setSolicitacoes((prev) => prev.filter((s) => s.id !== sol.id))
      setMensagem(`Solicitação de ${sol.nome} recusada.`)
    }
  }

  async function salvarNumeroPagamento(liga: PlataformaLiga) {
    const numero = (numeroPagamento[liga.id] || '').replace(/\D/g, '')
    if (numero && !whatsappValido(numero)) {
      return setMensagem('Número inválido: informe DDD + número, ex.: 11951178128.')
    }
    const { error } = await supabase
      .from('plataforma_ligas')
      .update({ whatsapp_pagamento: numero || null })
      .eq('id', liga.id)
    if (error) return setMensagem('Não foi possível salvar o número de pagamento.')
    setMensagem(numero
      ? `Número de pagamento da liga "${liga.nome}" salvo: ${formatarTelefone(numero)}. É esse número que o jogador vê ao comprar moedas.`
      : `Número de pagamento da liga "${liga.nome}" removido — compra de moedas fica bloqueada até cadastrar outro.`)
    if (usuario) carregar(usuario)
  }

  async function decidirPedidoMoedas(pedido: any, acao: 'pagar' | 'recusar') {
    if (!usuario) return
    const { data, error } = await supabase.rpc('validar_pedido_moedas', {
      p_pedido: pedido.id,
      p_validador: usuario,
      p_acao: acao,
    })
    if (error) return setMensagem(`Não foi possível ${acao === 'pagar' ? 'validar' : 'recusar'} o pedido ${pedido.codigo}.`)
    setPedidosMoedas((prev) => prev.filter((pd) => pd.id !== pedido.id))
    setMensagem(acao === 'pagar'
      ? `Pedido ${pedido.codigo} validado: ${Number(pedido.moedas_credito).toLocaleString('pt-BR')} moedas creditadas pra @${pedido.usuario}${pedido.clube ? ` (${pedido.clube})` : ''}.`
      : `Pedido ${pedido.codigo} recusado.`)
    void data
  }

  async function alterarPlano() {
    if (!alvoPlano.trim()) return setMensagem('Informe o usuário do administrador.')
    const { error } = await supabase
      .from('plataforma_admins')
      .upsert({ usuario: alvoPlano.trim(), plano: novoPlano, updated_at: new Date().toISOString() })
    if (error) return setMensagem('Não foi possível alterar o plano.')
    setMensagem(`Plano de ${alvoPlano.trim()} alterado pra ${planoInfo(novoPlano).nome} (${planoInfo(novoPlano).limiteLigas} liga(s) simultânea(s)).`)
    if (usuario && alvoPlano.trim() === usuario) carregar(usuario)
  }

  const input =
    'w-full rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40 focus:ring-emerald-400/60'
  const label = 'text-xs font-black uppercase tracking-widest text-white/50'

  const ehAdm = isAdmin || ligas.length > 0
  const pendencias = solicitacoes.length + pedidosMoedas.length

  const cabecalho = (
    <header className="flex items-center gap-3">
      <Link href="/inicio" className="flex items-center gap-3">
        <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-2xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/50" />
        <span className="leading-none">
          <span className="block text-xl font-black italic tracking-tight">ProLiga <span className="text-yellow-300">FC</span></span>
          <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">
            {ehAdm ? '👑 Área do administrador' : 'Minhas ligas'}
          </span>
        </span>
      </Link>
      <div className="ml-auto flex items-center gap-2">
        <Link href="/inicio" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">← Início</Link>
        {usuario && <BotaoSair />}
      </div>
    </header>
  )

  const moldura = (conteudo: React.ReactNode) => (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[320px]">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-45 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-transparent to-[#07111f]/40" />
      </div>
      <div className="relative mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        {cabecalho}
        {conteudo}
      </div>
    </main>
  )

  if (!usuario) {
    return moldura(
      <div className="mt-14 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
        <h1 className="text-3xl font-black italic tracking-tight">Minhas ligas</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm font-bold text-white/60">Entre pra ver suas ligas.</p>
        <Link href="/login?returnTo=/minhas-ligas" className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black hover:brightness-110">Entrar →</Link>
      </div>
    )
  }

  if (!carregado) {
    return moldura(<p className="mt-14 text-center text-sm font-bold text-white/55">Carregando suas ligas…</p>)
  }

  // Jogador comum: só o essencial, sem criar liga nem plano.
  if (!ehAdm) {
    return moldura(
      <>
        <h1 className="mt-8 text-3xl font-black italic tracking-tight sm:text-4xl">
          Bem-vindo{nomeExibicao ? `, ${nomeExibicao}` : ''}!
        </h1>

        {meusClubes.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-black">Ligas que participo</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {meusClubes.map((c) => (
                <button
                  key={c.time_id}
                  type="button"
                  onClick={() => { ativarClube(c); window.location.href = PAGINA_DO_TIME }}
                  className="rounded-3xl bg-white/5 p-5 text-left ring-1 ring-emerald-400/40 transition hover:-translate-y-0.5 hover:ring-emerald-300/70"
                >
                  <span className="text-[11px] font-black uppercase tracking-widest text-emerald-300">{nomeBase((c.base as BaseLiga) || 'ea_fc')}</span>
                  <span className="mt-1 block text-2xl font-black italic leading-none">{c.clube}</span>
                  <span className="mt-1 block text-xs font-bold text-yellow-200/90">{c.liga || 'Liga'}</span>
                  <span className="mt-4 block rounded-xl bg-gradient-to-r from-emerald-400 to-yellow-300 px-3 py-2.5 text-center text-sm font-black text-black">Entrar no meu elenco →</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {minhasInscricoes.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-black">Ligas que me inscrevi</h2>
            <div className="mt-3 grid gap-2">
              {minhasInscricoes.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <span className="min-w-0">
                    <strong className="block truncate">{s.liga_nome || 'Liga'}</strong>
                    <span className="text-xs font-bold text-white/50">{s.status === 'pendente' ? 'Aguardando o ADM' : s.tipo === 'interesse' ? 'Interesse registrado' : 'Solicitação de acesso'}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${s.status === 'aceita' ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40' : s.status === 'recusada' ? 'bg-red-400/15 text-red-300 ring-red-400/40' : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'}`}>{s.status}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <Link href="/sou-jogador" className="mt-8 block rounded-3xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-5 text-center text-base font-black text-black transition hover:brightness-110">
          ⚽ Ver ligas abertas
        </Link>
        <p className="mt-6 text-center">
          <Link href="/administrador" className="text-xs font-black text-white/55 underline-offset-4 hover:text-white hover:underline">
            Quero virar ADM e criar minhas ligas
          </Link>
        </p>
      </>
    )
  }

  // ADM: ligas limpas + criar em destaque; resto recolhido.
  return moldura(
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black italic tracking-tight sm:text-4xl">Minhas ligas</h1>
          <p className="mt-1 text-sm font-bold text-white/55">
            Plano {info.nome} · {ligas.length} de {info.limiteLigas} liga(s) · {statusAssinatura.rotulo}
            {pendencias > 0 && <span className="text-yellow-300"> · {pendencias} pendência(s)</span>}
            {' · '}<Link href="/meu-plano" className="text-yellow-300 underline-offset-4 hover:underline">Meu plano</Link>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMostrarCriar((v) => !v)}
          className="rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black transition hover:brightness-110"
        >
          {mostrarCriar ? 'Fechar' : '+ Criar liga'}
        </button>
      </div>

      {mensagem && (
        <div className="mt-5 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">{mensagem}</div>
      )}

      {mostrarCriar && (
        <section className="mt-6 rounded-[2rem] bg-white/5 p-5 ring-1 ring-yellow-300/30 sm:p-6">
          <h2 className="text-xl font-black">Criar liga</h2>
          {bloqueio ? (
            <p className="mt-3 rounded-2xl bg-yellow-400/10 px-4 py-3 text-sm font-bold text-yellow-200 ring-1 ring-yellow-400/30">{bloqueio}</p>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'ea_fc' as BaseLiga, titulo: 'EA FC', capa: '/capa-ea-fc.webp' },
                    { id: 'efootball' as BaseLiga, titulo: 'eFootball', capa: '/capa-efootball.webp' },
                  ]
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setJogo(op.id)}
                    className={`relative overflow-hidden rounded-3xl text-left ring-1 transition ${jogo === op.id ? 'ring-4 ring-emerald-400' : 'ring-white/15 hover:ring-emerald-300/50'}`}
                  >
                    <img src={op.capa} alt={op.titulo} className="aspect-[16/9] w-full object-cover object-top" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" />
                    <span className="absolute bottom-0 left-0 p-4 text-2xl font-black italic">{op.titulo}{jogo === op.id ? ' ✓' : ''}</span>
                  </button>
                ))}
              </div>

              {jogo && (
                <div className="mt-5 grid gap-3">
                  <div>
                    <label className={label}>Nome da liga</label>
                    <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Master Liga Zona Leste" className={input} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={label}>Plataforma</label>
                      <select value={plataforma} onChange={(e) => setPlataforma(e.target.value as PlataformaJogo)} className={input}>
                        {PLATAFORMAS.map((p) => (
                          <option key={p.id} value={p.id} className="bg-[#07111f]">{p.emoji} {p.nome}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={label}>Região</label>
                      <select value={regiao} onChange={(e) => setRegiao(e.target.value)} className={input}>
                        {REGIOES.map((r) => (
                          <option key={r} value={r} className="bg-[#07111f]">{r}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={label}>Clubes</label>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {CLUBES_PRESETS.map((c) => (
                          <button key={c} type="button" onClick={() => setClubes(c)}
                            className={`rounded-full px-3 py-1.5 text-sm font-black ring-1 ${clubes === c ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/5 text-white/75 ring-white/15 hover:bg-white/10'}`}>{c}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={label}>Caixa por clube</label>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {CAIXA_PRESETS.map((v) => (
                          <button key={v} type="button" onClick={() => setCaixa(v)}
                            className={`rounded-full px-3 py-1.5 text-sm font-black ring-1 ${caixa === v ? 'bg-yellow-300 text-black ring-yellow-200' : 'bg-white/5 text-white/75 ring-white/15 hover:bg-white/10'}`}>
                            {v >= 1e9 ? `R$ ${(v / 1e9).toFixed(1).replace('.', ',')} bi` : `R$ ${v / 1e6} mi`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {avisoCaixa(caixa) && <p className="rounded-xl bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">{avisoCaixa(caixa)}</p>}

                  <details className="rounded-2xl bg-black/30 px-4 py-3 ring-1 ring-white/10">
                    <summary className="cursor-pointer text-sm font-black text-white/80">Opções avançadas</summary>
                    <div className="mt-4 grid gap-3">
                      <div>
                        <label className={label}>Regulamento</label>
                        <div className="mt-1 grid gap-2 sm:grid-cols-3">
                          {PRESETS_REGULAMENTO.map((p) => (
                            <button key={p.id} type="button" onClick={() => setRegras(regrasDoPreset(p.id))}
                              className={`rounded-2xl p-3 text-left ring-1 ${regras.preset === p.id ? 'bg-emerald-400/10 ring-2 ring-emerald-400/70' : 'bg-black/30 ring-white/10 hover:bg-white/5'}`}>
                              <span className="text-sm font-black">{p.emoji} {p.nome}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs font-bold text-white/60">
                        <label>Mercado até
                          <input type="number" min={65} max={85} value={regras.mercadoOverallMax} onChange={(e) => setRegras({ ...regras, mercadoOverallMax: Number(e.target.value) })} className={input} /></label>
                        <label>Leilão (s)
                          <input type="number" min={30} max={300} step={15} value={regras.leilaoSegundos} onChange={(e) => setRegras({ ...regras, leilaoSegundos: Number(e.target.value) })} className={input} /></label>
                        <label>Limite elenco
                          <input type="number" min={18} max={35} value={regras.limiteElenco} onChange={(e) => setRegras({ ...regras, limiteElenco: Number(e.target.value) })} className={input} /></label>
                        <label className="flex items-center gap-2 pt-4"><input type="checkbox" checked={regras.roubo} onChange={(e) => setRegras({ ...regras, roubo: e.target.checked })} /> Evento roubo</label>
                        <label className="flex items-center gap-2 pt-4"><input type="checkbox" checked={regras.direitosFracionados} onChange={(e) => setRegras({ ...regras, direitosFracionados: e.target.checked })} /> Direitos fracionados</label>
                        <label>Preço (R$)
                          <input type="number" min={0} step="0.01" value={preco} onChange={(e) => setPreco(Number(e.target.value))} className={input} /></label>
                      </div>
                      <div>
                        <label className={label}>Descrição</label>
                        <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={2} placeholder="Regras resumidas, dias de jogo…" className={input} />
                      </div>
                      <div>
                        <label className={label}>WhatsApp (opcional)</label>
                        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Só se quiser contato direto" className={input} />
                      </div>
                    </div>
                  </details>

                  <button
                    type="button"
                    disabled={criando}
                    onClick={criarLiga}
                    className="rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-60"
                  >
                    {criando ? 'Criando…' : `Criar liga de ${nomeBase(jogo)} e publicar na vitrine`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        {ligas.map((liga) => (
          <article key={liga.id} className="group overflow-hidden rounded-[1.75rem] bg-white/5 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:ring-yellow-300/50">
            <div className="relative h-24 overflow-hidden">
              <img src={liga.base === 'ea_fc' ? '/capa-ea-fc.webp' : '/capa-efootball.webp'} alt={nomeBase(liga.base)} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-black/35 to-transparent" />
              <span className={`absolute left-4 top-3 rounded-full px-2.5 py-1 text-[11px] font-black ${liga.base === 'ea_fc' ? 'bg-emerald-400 text-black' : 'bg-yellow-300 text-black'}`}>{nomeBase(liga.base)}</span>
              <span className={`absolute right-4 top-3 rounded-full px-2.5 py-1 text-[11px] font-black ${liga.vagas > 0 ? 'bg-emerald-400 text-black' : 'bg-black/60 text-white/80 ring-1 ring-white/25'}`}>{liga.vagas > 0 ? `${liga.vagas} vaga(s)` : 'Lotada'}</span>
              <h3 className="absolute inset-x-0 bottom-0 truncate p-4 pb-1 text-2xl font-black italic leading-none tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)]">{liga.nome}</h3>
            </div>
            <div className="p-4">
              <p className="text-xs font-bold text-white/55">
                {seloPlataforma(liga.plataforma)} · 📍 {liga.regiao} · {liga.total_clubes || liga.vagas} clubes
                {Number(liga.preco) > 0 ? ` · ${Number(liga.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ' · Grátis'}
              </p>
              {!(liga as any).mundo_gerado ? (
                <button
                  type="button"
                  onClick={async () => {
                    const { data: mundo } = await supabase.rpc('gerar_mundo_liga', { p_liga_id: liga.id })
                    setMensagem(mundo?.ok ? `Mundo da liga "${liga.nome}" gerado: ${mundo.clubes} clubes e mercado inicial pronto.` : 'Não foi possível gerar o mundo agora.')
                    if (usuario) carregar(usuario)
                  }}
                  className="mt-3 w-full rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-3 py-2.5 text-sm font-black text-black hover:brightness-110"
                >
                  Gerar mundo da liga
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    // Entrar na própria liga: se o dono tem clube nela, ativa
                    // o clube DELE; sem clube, entra em modo admin/dono sem
                    // id_time — nunca assume o primeiro clube da liga (que é
                    // de um técnico dele). Quem autoriza é o servidor
                    // (pode_liga: dono), o cliente só monta a sessão.
                    const sessao = lerSessao()
                    const meuClube = clubeDaLiga(sessao?.clubes || meusClubes, liga.id)
                    if (meuClube) {
                      ativarClube(meuClube)
                      window.location.href = PAGINA_DO_TIME
                    } else if (ativarLigaComoDono(liga.id)) {
                      window.location.href = '/'
                    } else {
                      setMensagem('Entre na sua conta pra abrir esta liga.')
                    }
                  }}
                  className="mt-3 w-full rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-3 py-2.5 text-sm font-black text-black hover:brightness-110"
                >
                  Entrar nesta liga →
                </button>
              )}
              <BotaoOficializarLiga ligaId={liga.id} />
              <details className="mt-3 rounded-2xl bg-black/30 px-3 py-2 ring-1 ring-white/10">
                <summary className="cursor-pointer text-xs font-black text-white/65">🪙 Número de pagamento</summary>
                <div className="mt-2 flex gap-2">
                  <input
                    value={numeroPagamento[liga.id] ?? liga.whatsapp_pagamento ?? ''}
                    onChange={(e) => setNumeroPagamento((prev) => ({ ...prev, [liga.id]: e.target.value }))}
                    placeholder="Ex.: 11951178128"
                    inputMode="tel"
                    className={input}
                  />
                  <button type="button" onClick={() => salvarNumeroPagamento(liga)} className="shrink-0 rounded-xl bg-yellow-300 px-3 py-2 text-sm font-black text-black hover:bg-yellow-200">Salvar</button>
                </div>
                <p className="mt-1 text-[11px] font-bold text-white/45">WhatsApp pra onde o jogador transfere ao comprar moedas.</p>
              </details>
            </div>
          </article>
        ))}
        {ligas.length === 0 && (
          <div className="rounded-3xl bg-white/5 px-6 py-10 text-center ring-1 ring-white/10 sm:col-span-2">
            <p className="font-black">Você ainda não tem liga.</p>
            <p className="mt-1 text-sm text-white/60">Toque em “+ Criar liga” pra publicar a primeira na vitrine.</p>
          </div>
        )}
      </section>

      {solicitacoes.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-black">📩 Solicitações <span className="text-yellow-300">({solicitacoes.length})</span></h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {solicitacoes.map((sol) => (
              <div key={sol.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-white/10">
                <strong>{sol.nome}</strong>
                <p className="mt-1 text-xs font-bold text-white/55">
                  {sol.tipo === 'interesse' ? '💬 Interesse (liga lotada) · ' : ''}
                  {sol.liga_nome || 'Liga'}{sol.usuario ? ` · @${sol.usuario}` : ' · sem login'}
                </p>
                {sol.mensagem && <p className="mt-2 rounded-xl bg-white/5 px-3 py-2 text-xs font-bold text-white/75 ring-1 ring-white/10">“{sol.mensagem}”</p>}
                {sol.usuario ? (
                  <select
                    value={clubeEscolhido[sol.id] || clubesLivres[sol.liga_id]?.[0]?.id || ''}
                    onChange={(e) => setClubeEscolhido((prev) => ({ ...prev, [sol.id]: e.target.value }))}
                    className={`${input} mt-3`}
                    aria-label="Clube pra linkar o jogador"
                  >
                    {(clubesLivres[sol.liga_id] || []).map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#07111f]">{c.nome}</option>
                    ))}
                    {(clubesLivres[sol.liga_id] || []).length === 0 && <option value="" className="bg-[#07111f]">Nenhum clube livre</option>}
                  </select>
                ) : (
                  <p className="mt-3 rounded-xl bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">Sem login: peça pro jogador criar a conta e solicitar de novo.</p>
                )}
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => decidir(sol, 'aceita')} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">Aceitar e linkar</button>
                  <button type="button" onClick={() => decidir(sol, 'recusada')} className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">Recusar</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {pedidosMoedas.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-black">🪙 Pedidos de moedas <span className="text-yellow-300">({pedidosMoedas.length})</span></h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {pedidosMoedas.map((pedido) => (
              <div key={pedido.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-yellow-300/25">
                <div className="flex items-center justify-between gap-2">
                  <strong>🧾 {pedido.codigo}</strong>
                  <span className="text-sm font-black text-yellow-300">R$ {Number(pedido.valor_brl).toFixed(2).replace('.', ',')}</span>
                </div>
                <p className="mt-1 text-xs font-bold text-white/55">
                  🪙 {Number(pedido.moedas_credito).toLocaleString('pt-BR')} moedas · {pedido.liga_nome || 'Liga'}{pedido.clube ? ` · ${pedido.clube}` : ''} · @{pedido.usuario}
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => decidirPedidoMoedas(pedido, 'pagar')} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">✅ Validar</button>
                  <button type="button" onClick={() => decidirPedidoMoedas(pedido, 'recusar')} className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">Recusar</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {isAdmin && (
        <details className="mt-8 rounded-2xl bg-black/30 px-4 py-3 ring-1 ring-yellow-300/25">
          <summary className="cursor-pointer text-sm font-black text-yellow-200/90">Admin master · planos</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <div>
              <label className={label}>Usuário do administrador</label>
              <input value={alvoPlano} onChange={(e) => setAlvoPlano(e.target.value)} placeholder="usuário" className={input} />
            </div>
            <div>
              <label className={label}>Plano</label>
              <select value={novoPlano} onChange={(e) => setNovoPlano(e.target.value)} className={input}>
                {PLANOS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#07111f]">{p.nome} · {p.limiteLigas} liga(s)</option>
                ))}
              </select>
            </div>
            <button type="button" onClick={alterarPlano} className="rounded-xl bg-yellow-300 px-4 py-2.5 text-sm font-black text-black hover:bg-yellow-200">Alterar plano</button>
          </div>
        </details>
      )}
    </>
  )
}
