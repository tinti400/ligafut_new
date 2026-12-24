'use client'

// Página do estádio enxuta: capacidade, nível, preço do ingresso, público
// esperado, renda estimada e upgrade. O público é atrelado à fase do clube
// (moral da torcida + posição + forma) e o preço tem elasticidade forte —
// ingresso caro esvazia e rende menos no total. Métrica em estadioRegras.ts.

import { useEffect, useMemo, useState } from 'react'
import CabecalhoClube from '@/components/CabecalhoClube'
import { coresDoClube } from '@/components/CamisaClube'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabaseLiga'
import { beneficiosPatrocinio } from '@/utils/patrocinioRegras'
import {
  NIVEL_MAXIMO_ESTADIO,
  PRECO_MAXIMO,
  PRECO_MINIMO,
  PRECO_PADRAO,
  calcularFaseClube,
  capacidadeDoNivel,
  custoUpgradeEstadio,
  rotuloFase,
  simularEstadio,
  type FaseClube,
} from '@/utils/estadioRegras'

const Estadio3D = dynamic(() => import('@/components/Estadio3D'), { ssr: false })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

type EstadioRow = {
  id_time: string
  nome: string
  nivel: number
  capacidade: number
  preco_ingresso?: number | null
}

export default function EstadioPage() {
  const [estadio, setEstadio] = useState<EstadioRow | null>(null)
  const [preco, setPreco] = useState(PRECO_PADRAO)
  const [precoSalvo, setPrecoSalvo] = useState(PRECO_PADRAO)
  const [saldo, setSaldo] = useState(0)
  const [emprestimoAtivo, setEmprestimoAtivo] = useState(false)
  const [fase, setFase] = useState<FaseClube>(() => calcularFaseClube({}))
  const [salvando, setSalvando] = useState(false)
  const [evoluindo, setEvoluindo] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [descontoUpgradePct, setDescontoUpgradePct] = useState(0)

  const idTime = typeof window !== 'undefined' ? localStorage.getItem('id_time') || '' : ''
  const nomeTime = typeof window !== 'undefined' ? localStorage.getItem('nome_time') || '' : ''

  useEffect(() => {
    if (!idTime) return
    void Promise.all([carregarEstadio(), carregarSaldo(), carregarFase(), verificarEmprestimo(), carregarDescontoPatrocinio()])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idTime])

  async function carregarEstadio() {
    const { data } = await supabase.from('estadios').select('*').eq('id_time', idTime).maybeSingle()
    if (!data) {
      const novo: EstadioRow = {
        id_time: idTime,
        nome: nomeTime ? `Estádio ${nomeTime}` : 'Estádio ProLiga FC',
        nivel: 1,
        capacidade: capacidadeDoNivel(1),
        preco_ingresso: PRECO_PADRAO,
      }
      await supabase.from('estadios').insert(novo)
      setEstadio(novo)
      setPreco(PRECO_PADRAO)
      setPrecoSalvo(PRECO_PADRAO)
      return
    }
    const p = Number((data as EstadioRow).preco_ingresso)
    const precoAtual = Number.isFinite(p) && p > 0 ? Math.round(p) : PRECO_PADRAO
    setEstadio(data as EstadioRow)
    setPreco(precoAtual)
    setPrecoSalvo(precoAtual)
  }

  async function carregarSaldo() {
    const { data } = await supabase.from('times').select('saldo').eq('id', idTime).maybeSingle()
    if (data?.saldo != null) setSaldo(Number(data.saldo))
  }

  async function verificarEmprestimo() {
    const { data } = await supabase
      .from('emprestimos')
      .select('id')
      .eq('id_time', idTime)
      .eq('status', 'ativo')
      .limit(1)
    setEmprestimoAtivo(!!data?.length)
  }

  /** Fase real do clube: moral da torcida + posição na tabela + últimos 5 jogos. */
  async function carregarFase() {
    const [{ data: time }, { data: tabela }, { data: rodadas }] = await Promise.all([
      supabase.from('times').select('moral_torcida').eq('id', idTime).maybeSingle(),
      supabase
        .from('classificacao')
        .select('id_time, pontos, vitorias, gols_pro, gols_contra, jogos'),
      supabase.from('rodadas').select('numero, jogos').order('numero', { ascending: false }).limit(30),
    ])

    let posicao: number | null = null
    let totalClubes = 8
    if (tabela?.length) {
      const ordenada = [...tabela].sort(
        (a: any, b: any) =>
          (b.pontos || 0) - (a.pontos || 0) ||
          (b.vitorias || 0) - (a.vitorias || 0) ||
          (b.gols_pro || 0) - (b.gols_contra || 0) - ((a.gols_pro || 0) - (a.gols_contra || 0))
      )
      totalClubes = ordenada.length
      const jaJogou = ordenada.some((t: any) => Number(t.jogos || 0) > 0)
      const idx = ordenada.findIndex((t: any) => t.id_time === idTime)
      if (jaJogou && idx >= 0) posicao = idx + 1
    }

    const recentes: Array<'V' | 'E' | 'D'> = []
    for (const rodada of rodadas || []) {
      for (const jogo of (rodada as any).jogos || []) {
        if (recentes.length >= 5) break
        if (jogo.gols_mandante == null || jogo.gols_visitante == null) continue
        if (jogo.mandante === idTime) {
          recentes.push(
            jogo.gols_mandante > jogo.gols_visitante ? 'V' : jogo.gols_mandante === jogo.gols_visitante ? 'E' : 'D'
          )
        } else if (jogo.visitante === idTime) {
          recentes.push(
            jogo.gols_visitante > jogo.gols_mandante ? 'V' : jogo.gols_visitante === jogo.gols_mandante ? 'E' : 'D'
          )
        }
      }
      if (recentes.length >= 5) break
    }

    setFase(
      calcularFaseClube({
        moralTorcida: time?.moral_torcida,
        posicao,
        totalClubes,
        resultadosRecentes: recentes,
      })
    )
  }

  async function carregarDescontoPatrocinio() {
    const { data: esc } = await supabase.from('patrocinios_escolhidos')
      .select('id_patrocinio_master, id_patrocinio_fornecedor, id_patrocinio_secundario')
      .eq('id_time', idTime).maybeSingle()
    const ids = [esc?.id_patrocinio_master, esc?.id_patrocinio_fornecedor, esc?.id_patrocinio_secundario].filter(Boolean) as string[]
    if (!ids.length) return
    const { data: pats } = await supabase.from('patrocinios').select('regra').in('id', ids)
    setDescontoUpgradePct(beneficiosPatrocinio((pats || []).map((x: any) => x.regra)).descontoUpgradeEstadioPct)
  }

  const nivel = estadio?.nivel ?? 1
  const capacidade = estadio?.capacidade ?? capacidadeDoNivel(1)
  const custoUpgradeCheio = custoUpgradeEstadio(nivel)
  const custoUpgrade = Math.round(custoUpgradeCheio * (1 - descontoUpgradePct)) // material ProGear: −25%

  const sim = useMemo(
    () => simularEstadio({ nivel, capacidade, preco, fase: fase.fase }),
    [nivel, capacidade, preco, fase.fase]
  )

  const precoMudou = preco !== precoSalvo
  const dentroDaFaixa = preco >= sim.faixaIdeal.min && preco <= sim.faixaIdeal.max

  async function salvarPreco() {
    setSalvando(true)
    setMsg(null)
    const { error } = await supabase
      .from('estadios')
      .update({ preco_ingresso: preco })
      .eq('id_time', idTime)
    setSalvando(false)
    if (error) {
      setMsg(`Erro ao salvar o preço: ${error.message}`)
      return
    }
    setPrecoSalvo(preco)
    setMsg(`Ingresso salvo em ${brl(preco)}. Vale já no próximo jogo em casa.`)
  }

  async function evoluirEstadio() {
    if (!estadio || nivel >= NIVEL_MAXIMO_ESTADIO) return
    if (emprestimoAtivo) {
      setMsg('Upgrade bloqueado: existe empréstimo ativo. Quite antes de evoluir o estádio.')
      return
    }
    if (saldo < custoUpgrade) {
      setMsg('Saldo insuficiente para evoluir o estádio.')
      return
    }
    setEvoluindo(true)
    setMsg(null)
    const novoNivel = nivel + 1
    const novaCapacidade = capacidadeDoNivel(novoNivel)
    const novoSaldo = saldo - custoUpgrade

    // Débito condicional primeiro: dois cliques/abas não evoluem duas vezes.
    const { data: debitado, error: e2 } = await supabase
      .from('times')
      .update({ saldo: novoSaldo })
      .eq('id', idTime)
      .eq('saldo', saldo)
      .select('id')
    if (e2 || !debitado?.length) {
      setEvoluindo(false)
      setMsg(e2?.message || 'Saldo mudou durante a operação. Atualize e tente de novo.')
      await carregarSaldo()
      return
    }

    const { error: e1 } = await supabase
      .from('estadios')
      .update({ nivel: novoNivel, capacidade: novaCapacidade })
      .eq('id_time', idTime)
      .eq('nivel', nivel)
    if (e1) {
      await supabase.from('times').update({ saldo }).eq('id', idTime) // rollback
      setEvoluindo(false)
      setMsg(e1.message || 'Erro ao evoluir estádio.')
      return
    }

    await supabase.from('estadios_historico').insert({
      id_time: idTime,
      nome_time: nomeTime,
      nivel_antigo: nivel,
      nivel_novo: novoNivel,
      capacidade_antiga: capacidade,
      capacidade_nova: novaCapacidade,
      custo: custoUpgrade,
      saldo_apos: novoSaldo,
      criado_em: new Date().toISOString(),
    })
    await supabase.from('movimentacoes').insert({
      id_time: idTime,
      tipo: 'saida',
      valor: custoUpgrade,
      descricao: `Evolução do estádio: nível ${nivel} para ${novoNivel}`,
      data: new Date().toISOString(),
    })

    setEstadio((e) => (e ? { ...e, nivel: novoNivel, capacidade: novaCapacidade } : e))
    setSaldo(novoSaldo)
    setEvoluindo(false)
    setMsg(`Estádio evoluído pro nível ${novoNivel}: ${novaCapacidade.toLocaleString('pt-BR')} lugares.`)
  }

  if (!idTime) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070b] px-4 text-white">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] px-8 py-6 text-center">
          <p className="font-black">Você precisa estar logado para ver o estádio do seu clube.</p>
          <a href="/login" className="mt-4 inline-block rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-black text-black hover:bg-emerald-400">
            🔑 Entrar
          </a>
        </div>
      </div>
    )
  }

  if (!estadio) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070b] text-white">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] px-8 py-6 font-black">
          Carregando estádio...
        </div>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-[#05070b] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,197,94,0.22),transparent_32%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.20),transparent_30%),linear-gradient(180deg,#05070b,#090d14)]" />
      <div className="relative mx-auto max-w-5xl px-4 py-6 md:px-8">
        <CabecalhoClube
          pagina="Estádio"
          subtitulo={`${estadio.nome} • Nível ${nivel} de ${NIVEL_MAXIMO_ESTADIO} • ${capacidade.toLocaleString('pt-BR')} lugares`}
          clubeNome={nomeTime || null}
          mostrarUniformes={false}
          className="mb-6"
        >
          <div className="grid grid-cols-3 gap-3 lg:min-w-[480px]">
            <KPI label="Capacidade" value={capacidade.toLocaleString('pt-BR')} />
            <KPI label="Público esperado" value={sim.publico.toLocaleString('pt-BR')} />
            <KPI label="Renda estimada" value={brl(sim.renda)} green />
          </div>
        </CabecalhoClube>

        {msg && (
          <div className="mb-5 rounded-2xl border border-white/10 bg-black/40 px-5 py-4 text-sm font-bold text-slate-100">
            {msg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] shadow-2xl backdrop-blur-xl">
              <Estadio3D
                capacidade={capacidade}
                publico={sim.publico}
                nivel={nivel}
                nomeEstadio={estadio.nome}
                corPrimaria={coresDoClube(nomeTime).primaria}
                corSecundaria={coresDoClube(nomeTime).secundaria}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm font-bold">
                <span>{rotuloFase(fase.fase)}</span>
                <span className="text-slate-400">
                  Ocupação esperada: {Math.round(sim.ocupacao * 100)}% da casa
                </span>
              </div>
            </section>

            <section className="rounded-[28px] border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300">Ingresso</p>
              <h2 className="mb-1 mt-1 text-xl font-black">Preço do ingresso</h2>
              <p className="mb-5 text-sm text-slate-400">
                Faixa ideal pra fase atual do clube:{' '}
                <b className="text-emerald-300">
                  {brl(sim.faixaIdeal.min)} – {brl(sim.faixaIdeal.max)}
                </b>{' '}
                (ideal {brl(sim.precoIdeal)}). Acima disso a arquibancada esvazia e a renda cai.
              </p>

              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={PRECO_MINIMO}
                  max={PRECO_MAXIMO}
                  step={5}
                  value={preco}
                  onChange={(e) => setPreco(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-black/40 px-3 py-2">
                  <span className="text-sm font-bold text-slate-400">R$</span>
                  <input
                    type="number"
                    min={PRECO_MINIMO}
                    max={PRECO_MAXIMO}
                    step={5}
                    value={preco}
                    onChange={(e) =>
                      setPreco(Math.max(PRECO_MINIMO, Math.min(PRECO_MAXIMO, Number(e.target.value) || PRECO_MINIMO)))
                    }
                    className="w-16 bg-transparent text-right text-lg font-black outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center text-sm font-bold">
                {brl(preco)} × {sim.publico.toLocaleString('pt-BR')} torcedores ={' '}
                <span className="text-lg font-black text-emerald-300">{brl(sim.renda)}</span>
                {!dentroDaFaixa && sim.renda < sim.rendaNoIdeal && (
                  <span className="mt-1 block text-xs text-amber-300">
                    No preço ideal ({brl(sim.precoIdeal)}) seriam {sim.publicoNoIdeal.toLocaleString('pt-BR')}{' '}
                    torcedores e {brl(sim.rendaNoIdeal)}.
                  </span>
                )}
              </div>

              <button
                onClick={salvarPreco}
                disabled={salvando || !precoMudou}
                className="mt-4 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-blue-600 px-5 py-4 text-sm font-black uppercase text-white shadow-xl shadow-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {salvando ? 'Salvando...' : precoMudou ? `Salvar ingresso em ${brl(preco)}` : 'Ingresso salvo'}
              </button>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-[28px] border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300">Fase do clube</p>
              <h2 className="mb-4 mt-1 text-xl font-black">Quem manda no público</h2>
              <div className="space-y-3 text-sm">
                <Linha k="❤️ Moral da torcida" v={`${Math.round(fase.moralTorcida)}/100`} />
                <Linha
                  k="🏆 Posição na tabela"
                  v={fase.posicao ? `${fase.posicao}º de ${fase.totalClubes}` : 'Temporada não começou'}
                />
                <Linha k="📈 Forma recente" v={`${Math.round(fase.forma * 100)}% dos pontos`} />
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Torcida empolgada e time no topo enchem a casa. Em crise, nem ingresso barato lota —
                e preço alto espanta de vez.
              </p>
            </section>

            <section className="rounded-[28px] border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300">Upgrade</p>
              <h2 className="mb-4 mt-1 text-xl font-black">Evoluir estádio</h2>
              {nivel < NIVEL_MAXIMO_ESTADIO ? (
                <>
                  <div className="space-y-3 text-sm">
                    <Linha k="Nível" v={`${nivel} → ${nivel + 1}`} />
                    <Linha
                      k="Capacidade"
                      v={`${capacidade.toLocaleString('pt-BR')} → ${capacidadeDoNivel(nivel + 1).toLocaleString('pt-BR')}`}
                    />
                    <Linha k="Custo" v={descontoUpgradePct ? `${brl(custoUpgrade)} (material −${Math.round(descontoUpgradePct*100)}%, era ${brl(custoUpgradeCheio)})` : brl(custoUpgrade)} />
                    <Linha k="Seu saldo" v={brl(saldo)} />
                  </div>
                  {emprestimoAtivo && (
                    <div className="mt-4 rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm font-bold text-red-200">
                      Bloqueado: existe empréstimo ativo.
                    </div>
                  )}
                  <button
                    onClick={evoluirEstadio}
                    disabled={evoluindo || emprestimoAtivo || saldo < custoUpgrade}
                    className="mt-5 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-blue-600 px-5 py-4 text-sm font-black uppercase text-white shadow-xl shadow-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {evoluindo ? 'Evoluindo...' : `Melhorar por ${brl(custoUpgrade)}`}
                  </button>
                </>
              ) : (
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 font-black text-emerald-300">
                  Nível máximo alcançado. 🏟️
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}

function KPI({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
      <p className="text-xs font-bold uppercase text-slate-400">{label}</p>
      <p className={`mt-1 truncate text-lg font-black ${green ? 'text-emerald-300' : 'text-white'}`}>{value}</p>
    </div>
  )
}

function Linha({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
      <span className="text-slate-400">{k}</span>
      <span className="font-black">{v}</span>
    </div>
  )
}
