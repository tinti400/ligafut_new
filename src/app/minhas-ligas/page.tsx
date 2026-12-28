'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { proxyFoto } from '@/utils/fotoJogador'
import BotaoSair from '@/components/BotaoSair'
import { formatarTelefone, whatsappValido } from '@/utils/moeda'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type SolicitacaoComLiga = PlataformaSolicitacao & { liga_nome?: string }
type JogadorBase = {
  id: string
  nome: string
  posicao: string
  overall: number
  nacionalidade?: string | null
  time_origem?: string | null
  imagem_url?: string | null
  foto?: string | null
}

const POSICOES = ['Todas', 'GOL', 'LD', 'LE', 'ZAG', 'VOL', 'MC', 'MEI', 'MD', 'ME', 'PD', 'PE', 'ATA']

export default function MinhasLigasPage() {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [plano, setPlano] = useState<string>('basico')
  const [ligas, setLigas] = useState<PlataformaLiga[]>([])
  const [bases, setBases] = useState<PlataformaBase[]>([])
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoComLiga[]>([])
  const [mensagem, setMensagem] = useState('')
  const [criando, setCriando] = useState(false)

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

  const [buscaBase, setBuscaBase] = useState('')
  const [posBase, setPosBase] = useState('Todas')
  const [clubeBase, setClubeBase] = useState('')
  const [clubesBase, setClubesBase] = useState<{ clube: string; qtd: number }[]>([])
  const [ovrBase, setOvrBase] = useState(68)
  const [jogadoresBase, setJogadoresBase] = useState<JogadorBase[]>([])
  const [totalBase, setTotalBase] = useState<number | null>(null)

  const [clubesLivres, setClubesLivres] = useState<Record<string, { id: string; nome: string }[]>>({})
  const [clubeEscolhido, setClubeEscolhido] = useState<Record<string, string>>({})
  const [alvoPlano, setAlvoPlano] = useState('')
  const [pedidosMoedas, setPedidosMoedas] = useState<any[]>([])
  const [numeroPagamento, setNumeroPagamento] = useState<Record<string, string>>({})
  const [novoPlano, setNovoPlano] = useState('medio')

  const info = planoInfo(plano)
  const bloqueio = bloqueioPlano(plano, ligas.length)

  const carregar = useCallback(async (dono: string) => {
    const [{ data: minhasLigas }, { data: admin }, { data: minhasBases }] = await Promise.all([
      supabase.from('plataforma_ligas').select('*').eq('dono_usuario', dono).order('created_at'),
      supabase.from('plataforma_admins').select('*').eq('usuario', dono).maybeSingle(),
      supabase.from('plataforma_bases').select('*').eq('dono_usuario', dono),
    ])
    const lista = (minhasLigas as PlataformaLiga[]) || []
    setLigas(lista)
    setBases((minhasBases as PlataformaBase[]) || [])
    if (admin?.plano) setPlano(admin.plano)
    else {
      await supabase.from('plataforma_admins').insert({ usuario: dono, plano: 'basico' })
      setPlano('basico')
    }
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
  }, [])

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      const u = ud?.usuario || ud?.nome || ud?.email || null
      setUsuario(u)
      setIsAdmin(ud?.administrador === true || ud?.isAdmin === true)
      if (u) carregar(u)
    } catch {}
  }, [carregar])

  const buscarBase = useCallback(async () => {
    let q = supabase
      .from(jogo === 'efootball' ? 'jogadores_base_efootball' : 'jogadores_base_liga')
      .select('id,nome,posicao,overall,nacionalidade,time_origem,imagem_url,foto', { count: 'exact' })
      .gte('overall', ovrBase)
      .order('overall', { ascending: false })
      .limit(24)
    if (posBase !== 'Todas') q = q.eq('posicao', posBase)
    if (clubeBase) q = q.eq('time_origem', clubeBase)
    if (buscaBase.trim()) q = q.ilike('nome', `%${buscaBase.trim()}%`)
    const { data, count } = await q
    setJogadoresBase((data as JogadorBase[]) || [])
    setTotalBase(count)
  }, [buscaBase, posBase, clubeBase, ovrBase, jogo])

  useEffect(() => {
    if (jogo) buscarBase()
  }, [jogo, buscarBase])

  useEffect(() => {
    if (!jogo) return
    setClubeBase('')
    ;(async () => {
      const { data } = await supabase.rpc('clubes_da_base', { p_base: jogo })
      setClubesBase(((data as any[]) || []).map((c) => ({ clube: c.clube, qtd: Number(c.qtd) })))
    })()
  }, [jogo])

  const baseDoJogo = useMemo(() => bases.find((b) => b.base === jogo), [bases, jogo])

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
      const bloqueioAgora = bloqueioPlano(plano, count ?? ligas.length)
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

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px]">
        <img src="/hero-proliga.webp" alt="" className="h-full w-full object-cover object-[68%_center] opacity-55 sm:object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07111f] via-[#07111f]/78 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-transparent to-[#07111f]/40" />
      </div>
      <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center gap-4">
          <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-16 w-16 rounded-3xl object-cover shadow-[0_0_45px_rgba(234,179,8,0.45)] ring-2 ring-yellow-300/50" />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-yellow-300">👑 Área do administrador</p>
            <h1 className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-4xl font-black italic tracking-tight text-transparent drop-shadow sm:text-6xl">Minhas ligas</h1>
            <p className="mt-1 text-sm font-bold text-white/70">Crie, publique na vitrine e comande suas Master Ligas.</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/inicio" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">← Início</Link>
            <Link href="/vitrine" className="rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">Vitrine</Link>
            {usuario && <BotaoSair />}
          </div>
        </header>

        {!usuario ? (
          <div className="mt-10 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
            <div className="text-5xl">👑</div>
            <h2 className="mt-3 text-2xl font-black">Entre pra comandar suas ligas</h2>
            <p className="mx-auto mt-2 max-w-md text-sm font-bold text-white/60">
              Administrador escolhe o jogo — EA FC ou eFootball — cria a liga na base dele, define a região e aprova quem entra.
            </p>
            <Link href="/login?returnTo=/minhas-ligas" className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black hover:brightness-110">Entrar →</Link>
          </div>
        ) : (
          <>
            {mensagem && (
              <div className="mt-6 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">{mensagem}</div>
            )}

            {/* Plano + contador */}
            <section className="mt-8 rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className={label}>Seu plano de administrador</p>
                  <h2 className="mt-1 text-2xl font-black">
                    {info.nome}{' '}
                    <span className="text-base font-bold text-white/55">
                      · {ligas.length} de {info.limiteLigas} liga(s) simultânea(s)
                    </span>
                  </h2>
                </div>
                <div className="h-3 w-full max-w-xs overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400"
                    style={{ width: `${Math.min(100, (ligas.length / info.limiteLigas) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {PLANOS.map((p) => (
                  <article
                    key={p.id}
                    className={`rounded-3xl p-5 ring-1 ${p.id === plano ? 'bg-emerald-400/10 ring-2 ring-emerald-400/60' : 'bg-black/30 ring-white/10'}`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black">{p.nome}</h3>
                      {p.id === plano && (
                        <span className="rounded-full bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-black">SEU PLANO</span>
                      )}
                    </div>
                    <p className="mt-2 text-4xl font-black">
                      {p.limiteLigas} <span className="text-sm font-bold text-white/55">liga(s) simultânea(s)</span>
                    </p>
                    <p className="mt-1 text-sm font-bold text-white/55">{p.destaque}</p>
                  </article>
                ))}
              </div>
              <p className="mt-3 text-xs font-bold text-white/45">
                Upgrade de plano é liberado pelo administrador master da plataforma nesta fase; pagamento de plano entra depois.
              </p>
              {isAdmin && (
                <div className="mt-4 grid gap-3 rounded-2xl bg-black/30 p-4 ring-1 ring-yellow-300/25 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                  <div>
                    <label className={label}>Admin master · usuário</label>
                    <input value={alvoPlano} onChange={(e) => setAlvoPlano(e.target.value)} placeholder="usuário do administrador" className={input} />
                  </div>
                  <div>
                    <label className={label}>Plano</label>
                    <select value={novoPlano} onChange={(e) => setNovoPlano(e.target.value)} className={input}>
                      {PLANOS.map((p) => (
                        <option key={p.id} value={p.id} className="bg-[#07111f]">{p.nome} · {p.limiteLigas} liga(s)</option>
                      ))}
                    </select>
                  </div>
                  <button type="button" onClick={alterarPlano} className="rounded-xl bg-yellow-300 px-4 py-2.5 text-sm font-black text-black hover:bg-yellow-200">
                    Alterar plano
                  </button>
                </div>
              )}
            </section>

            {/* Qual jogo? */}
            <section className="mt-10">
              <h2 className="text-center text-3xl font-black sm:text-4xl">
                Qual jogo você quer fazer a <span className="bg-gradient-to-r from-yellow-300 to-emerald-400 bg-clip-text text-transparent">liga</span>?
              </h2>
              <p className="mt-2 text-center text-sm font-bold text-white/55">
                Escolha o jogo primeiro — a liga nasce vinculada à sua base de dados daquele jogo.
              </p>
              <div className="mx-auto mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
                {(
                  [
                    { id: 'ea_fc' as BaseLiga, titulo: 'EA FC', capa: '/capa-ea-fc.webp', texto: 'Base com 7.151 jogadores · overall 68–91 · foto e atributos' },
                    { id: 'efootball' as BaseLiga, titulo: 'eFootball', capa: '/capa-efootball.webp', texto: 'Base com 13.853 jogadores · 950 brasileiros · overall 68–89 · foto' },
                  ]
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setJogo(op.id)}
                    className={`group relative overflow-hidden rounded-[2rem] text-left ring-1 transition hover:-translate-y-1 ${
                      jogo === op.id
                        ? 'ring-4 ring-emerald-400 shadow-[0_0_55px_rgba(16,185,129,0.45)]'
                        : 'ring-white/15 hover:ring-emerald-300/50'
                    }`}
                  >
                    <img src={op.capa} alt={`Capa ${op.titulo}`} className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <h3 className="text-4xl font-black italic tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">{op.titulo}</h3>
                      <p className="mt-1 text-sm font-bold text-white/85">{op.texto}</p>
                      {jogo === op.id && (
                        <p className="mt-3 inline-block rounded-full bg-emerald-400 px-3 py-1 text-xs font-black uppercase tracking-widest text-black">
                          Jogo escolhido ✓
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {jogo && (
              <section className="mt-8 grid gap-6 lg:grid-cols-2">
                {/* Base do jogo escolhido */}
                <div className="rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
                  <h2 className="text-xl font-black">
                    Sua base {nomeBase(jogo)}
                    {baseDoJogo && (
                      <span className="ml-2 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-black text-emerald-300 ring-1 ring-emerald-400/40">
                        {baseDoJogo.total_jogadores.toLocaleString('pt-BR')} jogadores
                      </span>
                    )}
                  </h2>
                  {(
                    <>
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <input value={buscaBase} onChange={(e) => setBuscaBase(e.target.value)} placeholder="Buscar jogador" className={`${input} col-span-3 sm:col-span-1`} />
                        <select value={posBase} onChange={(e) => setPosBase(e.target.value)} className={input}>
                          {POSICOES.map((p) => (
                            <option key={p} value={p} className="bg-[#07111f]">{p}</option>
                          ))}
                        </select>
                        <select value={clubeBase} onChange={(e) => setClubeBase(e.target.value)} className={`${input} col-span-3 sm:col-span-1`}>
                          <option value="" className="bg-[#07111f]">🏟️ Todos os clubes</option>
                          {clubesBase.map((c) => (
                            <option key={c.clube} value={c.clube} className="bg-[#07111f]">{c.clube} ({c.qtd})</option>
                          ))}
                        </select>
                        <select value={ovrBase} onChange={(e) => setOvrBase(Number(e.target.value))} className={input}>
                          {[68, 75, 80, 85, 88].map((o) => (
                            <option key={o} value={o} className="bg-[#07111f]">Overall {o}+</option>
                          ))}
                        </select>
                      </div>
                      <p className="mt-3 text-xs font-bold text-white/50">
                        {totalBase === null ? 'Carregando…' : `${totalBase.toLocaleString('pt-BR')} jogador(es) no filtro · mostrando os melhores`}
                      </p>
                      <div className="mt-3 grid max-h-[420px] gap-2 overflow-y-auto pr-1">
                        {jogadoresBase.map((j) => (
                          <div key={j.id} className="flex items-center gap-3 rounded-2xl bg-black/30 px-3 py-2 ring-1 ring-white/10">
                            <img
                              src={proxyFoto(j.imagem_url || j.foto || '')}
                              alt={j.nome}
                              className="h-11 w-11 rounded-xl object-cover bg-white/5"
                              onError={(e) => ((e.target as HTMLImageElement).src = '/player-placeholder.png')}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-black">{j.nome}</p>
                              <p className="truncate text-xs font-bold text-white/50">{j.posicao}{j.time_origem ? ` · 🏟️ ${j.time_origem}` : ''}{j.nacionalidade ? ` · ${j.nacionalidade}` : ''}</p>
                            </div>
                            <span className="rounded-full bg-yellow-300/15 px-2.5 py-1 text-sm font-black text-yellow-300 ring-1 ring-yellow-300/40">{j.overall}</span>
                          </div>
                        ))}
                        {jogadoresBase.length === 0 && <p className="text-sm font-bold text-white/55">Nenhum jogador nesse filtro.</p>}
                      </div>
                    </>
                  )}
                </div>

                {/* Criar liga */}
                <div className="rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
                  <h2 className="text-xl font-black">
                    Criar liga de {nomeBase(jogo)}
                    <span className="ml-2 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-black text-white/60 ring-1 ring-white/15">
                      {ligas.length}/{info.limiteLigas} do plano {info.nome}
                    </span>
                  </h2>
                  {bloqueio ? (
                    <div className="mt-4 rounded-2xl bg-yellow-400/10 px-4 py-4 text-sm font-bold text-yellow-200 ring-1 ring-yellow-400/30">
                      {bloqueio} Veja os planos acima — Básico 1, Médio 3, Premium 6 ligas simultâneas.
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3">
                      <div>
                        <label className={label}>Nome da liga</label>
                        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Master Liga Zona Leste" className={input} />
                      </div>
                      <div>
                        <label className={label}>Plataforma da liga</label>
                        <div className="mt-1 grid grid-cols-2 gap-2">
                          {PLATAFORMAS.map((p) => (
                            <button key={p.id} type="button" onClick={() => setPlataforma(p.id)}
                              className={`rounded-2xl p-3 text-left ring-1 transition ${plataforma === p.id ? 'bg-emerald-400/10 ring-2 ring-emerald-400/70' : 'bg-black/30 ring-white/10 hover:bg-white/5'}`}>
                              <span className="font-black">{p.emoji} {p.nome}</span>
                              <span className="mt-0.5 block text-xs font-bold text-white/55">{p.descricao}</span>
                            </button>
                          ))}
                        </div>
                        <p className="mt-1 text-xs font-bold text-yellow-200/90">⚠️ Celular não joga contra console. Escolha a plataforma de todos os jogadores da liga.</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={label}>Jogo (base)</label>
                          <input value={nomeBase(jogo)} disabled className={`${input} opacity-70`} />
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
                          <label className={label}>Preço (R$)</label>
                          <input type="number" min={0} step="0.01" value={preco} onChange={(e) => setPreco(Number(e.target.value))} className={input} />
                        </div>
                      </div>
                      <div>
                        <label className={label}>Quantos clubes?</label>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {CLUBES_PRESETS.map((c) => (
                            <button key={c} type="button" onClick={() => setClubes(c)}
                              className={`rounded-full px-3 py-1.5 text-sm font-black ring-1 ${clubes === c ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/5 text-white/75 ring-white/15 hover:bg-white/10'}`}>{c} clubes</button>
                          ))}
                          <input type="number" min={4} max={32} step={2} value={clubes} onChange={(e) => setClubes(Number(e.target.value))} className="w-24 rounded-full bg-black/40 px-3 py-1.5 text-sm font-black text-white ring-1 ring-white/15 outline-none" aria-label="Quantidade de clubes (4 a 32, par)" />
                        </div>
                        <p className="mt-1 text-xs font-bold text-white/45">De 4 a 32, sempre par pra tabela fechar. Vagas na vitrine = clubes livres.</p>
                      </div>
                      <div>
                        <label className={label}>Caixa inicial de cada clube</label>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {CAIXA_PRESETS.map((v) => (
                            <button key={v} type="button" onClick={() => setCaixa(v)}
                              className={`rounded-full px-3 py-1.5 text-sm font-black ring-1 ${caixa === v ? 'bg-yellow-300 text-black ring-yellow-200' : 'bg-white/5 text-white/75 ring-white/15 hover:bg-white/10'}`}>
                              {v >= 1e9 ? `R$ ${(v / 1e9).toFixed(1).replace('.', ',')} bi` : `R$ ${v / 1e6} mi`}
                            </button>
                          ))}
                          <input type="number" min={1} value={Math.round(caixa / 1e6)} onChange={(e) => setCaixa(Number(e.target.value) * 1e6)} className="w-28 rounded-full bg-black/40 px-3 py-1.5 text-sm font-black text-white ring-1 ring-white/15 outline-none" aria-label="Caixa inicial em milhões de reais" />
                          <span className="self-center text-xs font-bold text-white/45">milhões por clube</span>
                        </div>
                        {avisoCaixa(caixa) && <p className="mt-2 rounded-xl bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">{avisoCaixa(caixa)}</p>}
                      </div>
                      <div>
                        <label className={label}>Regulamento da liga</label>
                        <div className="mt-1 grid gap-2">
                          {PRESETS_REGULAMENTO.map((p) => (
                            <button key={p.id} type="button" onClick={() => setRegras(regrasDoPreset(p.id))}
                              className={`rounded-2xl p-3 text-left ring-1 transition ${regras.preset === p.id ? 'bg-emerald-400/10 ring-2 ring-emerald-400/70' : 'bg-black/30 ring-white/10 hover:bg-white/5'}`}>
                              <span className="font-black">{p.emoji} {p.nome}</span>
                              <span className="mt-0.5 block text-xs font-bold text-white/55">{p.descricao}</span>
                            </button>
                          ))}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-bold text-white/60 sm:grid-cols-3">
                          <label>Mercado até
                            <input type="number" min={65} max={85} value={regras.mercadoOverallMax} onChange={(e) => setRegras({ ...regras, mercadoOverallMax: Number(e.target.value) })} className={input} /></label>
                          <label>Leilão (segundos)
                            <input type="number" min={30} max={300} step={15} value={regras.leilaoSegundos} onChange={(e) => setRegras({ ...regras, leilaoSegundos: Number(e.target.value) })} className={input} /></label>
                          <label>Limite de elenco
                            <input type="number" min={18} max={35} value={regras.limiteElenco} onChange={(e) => setRegras({ ...regras, limiteElenco: Number(e.target.value) })} className={input} /></label>
                          <label className="flex items-center gap-2 pt-5"><input type="checkbox" checked={regras.roubo} onChange={(e) => setRegras({ ...regras, roubo: e.target.checked })} /> Evento roubo</label>
                          <label className="flex items-center gap-2 pt-5"><input type="checkbox" checked={regras.direitosFracionados} onChange={(e) => setRegras({ ...regras, direitosFracionados: e.target.checked })} /> Direitos fracionados</label>
                        </div>
                        <p className="mt-1 text-xs font-bold text-white/45">O preset preenche, não trava: ajuste item a item se quiser.</p>
                      </div>
                      <div className="rounded-2xl bg-black/40 px-4 py-3 text-sm font-bold text-white/75 ring-1 ring-white/10">
                        <strong className="text-white">Resumo:</strong> {clubes} clubes × {caixa.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })} = {(clubes * caixa).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })} de orçamento total · base {nomeBase(jogo)} · {seloPlataforma(plataforma)} · mercado inicial overall até {regras.mercadoOverallMax} · {resumoRegras(regras)}
                      </div>
                      <div>
                        <label className={label}>Descrição</label>
                        <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} placeholder="Regras resumidas, dias de jogo, nível da resenha…" className={input} />
                      </div>
                      <div>
                        <label className={label}>WhatsApp (opcional)</label>
                        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Só se quiser contato direto" className={input} />
                      </div>
                      <button
                        type="button"
                        disabled={criando}
                        onClick={criarLiga}
                        className="rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-60"
                      >
                        {criando ? 'Criando…' : `Criar liga de ${nomeBase(jogo)} e publicar na vitrine`}
                      </button>
                      <p className="text-xs font-bold text-white/45">
                        A liga nasce vinculada à sua base {nomeBase(jogo)}. O motor de jogo isolado de cada liga é a próxima fase.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Ligas existentes */}
            <section className="mt-10">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-yellow-300">Painel de ligas</p><h2 className="mt-1 text-3xl font-black italic tracking-tight">Suas ligas</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ligas.map((liga) => {
                  const baseLiga = bases.find((b) => b.id === (liga as any).base_id) || bases.find((b) => b.base === liga.base)
                  return (
                    <article key={liga.id} className="group overflow-hidden rounded-[1.75rem] bg-white/5 ring-1 ring-white/12 shadow-[0_22px_55px_rgba(0,0,0,0.5)] transition hover:-translate-y-1 hover:ring-yellow-300/50">
                      <div className="relative h-28 overflow-hidden">
                        <img src={liga.base === 'ea_fc' ? '/capa-ea-fc.webp' : '/capa-efootball.webp'} alt={nomeBase(liga.base)} className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#07111f] via-black/35 to-transparent" />
                        <span className={`absolute left-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black ${liga.base === 'ea_fc' ? 'bg-emerald-400/85 text-black' : 'bg-yellow-300/90 text-black'}`}>{nomeBase(liga.base)}</span>
                        <span className={`absolute right-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-black ${liga.vagas > 0 ? 'bg-emerald-400 text-black' : 'bg-black/60 text-white/80 ring-1 ring-white/25'}`}>{liga.vagas > 0 ? `${liga.vagas} vaga(s)` : 'Lotada'}</span>
                        <h3 className="absolute inset-x-0 bottom-0 p-4 pb-2 text-2xl font-black italic leading-none tracking-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)]">{liga.nome}</h3>
                      </div>
                      <div className="p-5 pt-3">
                      <p className="mt-2 text-xs font-bold text-white/60">
                        {seloPlataforma(liga.plataforma)} · 📍 {liga.regiao} · {liga.total_clubes || liga.vagas} clube(s) · {liga.vagas} vaga(s) · caixa {Number(liga.caixa_inicial || 1600000000).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0})} ·{' '}
                        {Number(liga.preco) > 0
                          ? Number(liga.preco).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                          : 'Grátis'}
                      </p>
                      <p className="mt-1 text-xs font-bold text-white/50">
                        🗄️ Base {nomeBase(liga.base)}
                        {baseLiga ? ` · ${baseLiga.total_jogadores.toLocaleString('pt-BR')} jogadores` : ''}
                      </p>
                      <p className="mt-1 text-xs font-bold text-white/50">📜 {resumoRegras(liga.regras)}</p>
                      {liga.descricao && <p className="mt-2 line-clamp-2 text-sm text-white/55">{liga.descricao}</p>}
                      <p className="mt-3 text-xs font-black text-yellow-300/90">
                        {(liga as any).mundo_gerado
                          ? 'Mundo isolado ativo: clubes, base e mercado próprios.'
                          : 'Mundo ainda não gerado.'}
                      </p>
                      {!(liga as any).mundo_gerado && (
                        <button
                          type="button"
                          onClick={async () => {
                            const { data: mundo } = await supabase.rpc('gerar_mundo_liga', { p_liga_id: liga.id })
                            setMensagem(mundo?.ok ? `Mundo da liga "${liga.nome}" gerado: ${mundo.clubes} clubes, base de ${Number(mundo.base).toLocaleString('pt-BR')} jogadores e mercado inicial com ${Number(mundo.mercado).toLocaleString('pt-BR')} atletas.` : 'Não foi possível gerar o mundo agora.')
                            if (usuario) carregar(usuario)
                          }}
                          className="mt-3 w-full rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-3 py-2 text-sm font-black text-black hover:brightness-110"
                        >
                          Gerar mundo da liga
                        </button>
                      )}
                      <div className="mt-3 rounded-2xl bg-black/30 p-3 ring-1 ring-yellow-300/25">
                        <label className={label}>🪙 Número de pagamento (WhatsApp do ADM)</label>
                        <div className="mt-1 flex gap-2">
                          <input
                            value={numeroPagamento[liga.id] ?? liga.whatsapp_pagamento ?? ''}
                            onChange={(e) => setNumeroPagamento((prev) => ({ ...prev, [liga.id]: e.target.value }))}
                            placeholder="Ex.: 11951178128"
                            inputMode="tel"
                            className={input}
                          />
                          <button type="button" onClick={() => salvarNumeroPagamento(liga)} className="shrink-0 rounded-xl bg-yellow-300 px-3 py-2 text-sm font-black text-black hover:bg-yellow-200">Salvar</button>
                        </div>
                        <p className="mt-1 text-xs font-bold text-white/45">É pra esse número que o jogador transfere ao comprar moedas e manda o comprovante no WhatsApp.</p>
                      </div>
                      {(liga as any).mundo_gerado && (
                        <button
                          type="button"
                          onClick={async () => {
                            localStorage.setItem('liga_id', liga.id)
                            const { data: clubes } = await supabase
                              .from('times').select('id,nome').eq('liga_id', liga.id).order('nome').limit(1)
                            if (clubes?.[0]) {
                              localStorage.setItem('id_time', clubes[0].id)
                              localStorage.setItem('time_id', clubes[0].id)
                              localStorage.setItem('nome_time', clubes[0].nome)
                            }
                            window.location.href = '/'
                          }}
                          className="mt-3 w-full rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-3 py-2 text-sm font-black text-black hover:brightness-110"
                        >
                          Entrar nesta liga →
                        </button>
                      )}
                      </div>
                    </article>
                  )
                })}
                {ligas.length === 0 && (
                  <div className="rounded-3xl bg-white/5 px-6 py-10 text-center ring-1 ring-white/10 sm:col-span-2 lg:col-span-3">
                    <p className="font-black">Você ainda não tem liga na plataforma.</p>
                    <p className="text-sm text-white/60">Escolha o jogo acima e crie a primeira.</p>
                  </div>
                )}
              </div>
            </section>

            {/* Pedidos de moedas */}
            <section className="mt-10 rounded-[2rem] bg-white/5 p-6 ring-1 ring-yellow-300/25">
              <h2 className="text-xl font-black">🪙 Pedidos de moedas pendentes</h2>
              <p className="mt-1 text-sm font-bold text-white/55">Confira o comprovante que o jogador mandou no seu WhatsApp e valide — as moedas caem na carteira dele e a compra aparece no BID.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {pedidosMoedas.length === 0 && (
                  <p className="text-sm font-bold text-white/55">Nenhum pedido pendente. Quando um jogador gerar um pedido na página Moedas, ele aparece aqui.</p>
                )}
                {pedidosMoedas.map((pedido) => (
                  <div key={pedido.id} className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>🧾 {pedido.codigo}</strong>
                      <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-black text-amber-300 ring-1 ring-amber-400/40">aguardando comprovante</span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-white/70">
                      🪙 {Number(pedido.moedas_credito).toLocaleString('pt-BR')} moedas · R$ {Number(pedido.valor_brl).toFixed(2).replace('.', ',')}
                    </p>
                    <p className="mt-1 text-xs font-bold text-white/55">
                      {pedido.liga_nome || 'Liga'}{pedido.clube ? ` · ⚽ ${pedido.clube}` : ''} · login @{pedido.usuario}
                      {pedido.created_at ? ` · ${new Date(pedido.created_at).toLocaleString('pt-BR')}` : ''}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" onClick={() => decidirPedidoMoedas(pedido, 'pagar')} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">✅ Validar e creditar</button>
                      <button type="button" onClick={() => decidirPedidoMoedas(pedido, 'recusar')} className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">Recusar</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Solicitações */}
            <section className="mt-10 rounded-[2rem] bg-white/5 p-6 ring-1 ring-white/10">
              <h2 className="text-xl font-black">Solicitações recebidas</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {solicitacoes.length === 0 && (
                  <p className="text-sm font-bold text-white/55">Nenhuma solicitação pendente. Quando um jogador pedir acesso na vitrine, aparece aqui — aceitou ou recusou, sai da lista.</p>
                )}
                {solicitacoes.map((sol) => (
                  <div key={sol.id} className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{sol.nome}</strong>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${
                        sol.status === 'aceita'
                          ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40'
                          : sol.status === 'recusada'
                            ? 'bg-red-400/15 text-red-300 ring-red-400/40'
                            : 'bg-yellow-400/15 text-yellow-300 ring-yellow-400/40'
                      }`}>{sol.status}</span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-white/55">
                      {sol.tipo === 'interesse' ? '💬 Interesse (liga lotada) · ' : ''}
                      {sol.liga_nome || 'Liga'}
                      {sol.usuario ? ` · login @${sol.usuario}` : ' · sem login vinculado'}
                      {sol.contato ? ` · ${sol.contato}` : ''}
                      {sol.created_at ? ` · ${new Date(sol.created_at).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                    {sol.mensagem && (
                      <p className="mt-2 rounded-xl bg-white/5 px-3 py-2 text-xs font-bold text-white/75 ring-1 ring-white/10">
                        “{sol.mensagem}”
                      </p>
                    )}
                    {sol.status === 'pendente' && (
                      <div className="mt-3 grid gap-2">
                        {sol.usuario ? (
                          <div>
                            <label className={label}>Linkar o login dele a qual clube?</label>
                            <select
                              value={clubeEscolhido[sol.id] || clubesLivres[sol.liga_id]?.[0]?.id || ''}
                              onChange={(e) => setClubeEscolhido((prev) => ({ ...prev, [sol.id]: e.target.value }))}
                              className={input}
                            >
                              {(clubesLivres[sol.liga_id] || []).map((c) => (
                                <option key={c.id} value={c.id} className="bg-[#07111f]">{c.nome}</option>
                              ))}
                              {(clubesLivres[sol.liga_id] || []).length === 0 && (
                                <option value="" className="bg-[#07111f]">Nenhum clube livre</option>
                              )}
                            </select>
                          </div>
                        ) : (
                          <p className="rounded-xl bg-yellow-400/10 px-3 py-2 text-xs font-bold text-yellow-200 ring-1 ring-yellow-400/30">
                            Solicitação antiga sem login: peça pro jogador criar a conta e solicitar de novo.
                          </p>
                        )}
                        <div className="flex gap-2">
                          <button type="button" onClick={() => decidir(sol, 'aceita')} className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">Aceitar e linkar</button>
                          <button type="button" onClick={() => decidir(sol, 'recusada')} className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">Recusar</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
