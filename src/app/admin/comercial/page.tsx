'use client'

// Tela do adm criador — comercial: configurar período/WhatsApp/cobrança,
// validar pedidos de plano (Pix/WhatsApp, idempotente no servidor) e
// conceder os fundadores vitalícios na ordem da 1ª liga criada.
// Quem autoriza de verdade é o servidor (eh_criador nas RPCs); aqui só
// escondemos a tela de quem não é o criador.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { planoInfo } from '@/utils/plataforma'
import { formatarBRL, rotuloPeriodo, type PlanoPedido } from '@/utils/comercial'
import { formatarTelefone, whatsappValido } from '@/utils/moeda'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Candidato = {
  usuario: string
  primeira_liga_em: string
  primeira_liga: string
  total_ligas: number
  fundador: boolean
  fundador_numero: number | null
}

const ERROS: Record<string, string> = {
  sem_permissao: 'Só o adm criador acessa o comercial.',
  periodo_invalido: 'Período precisa ser maior que zero (ou vazio = a definir).',
  whatsapp_invalido: 'WhatsApp inválido: informe DDD + número.',
  cobranca_exige_periodo_e_whatsapp: 'Pra ligar a cobrança, defina o período (dias) e o WhatsApp de cobrança.',
  vagas_invalidas: 'Vagas de fundador inválidas.',
}

export default function AdminComercialPage() {
  const [usuario, setUsuario] = useState<string | null>(null)
  const [carregado, setCarregado] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [periodo, setPeriodo] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [cobrancaAtiva, setCobrancaAtiva] = useState(false)
  const [fundadorAtivo, setFundadorAtivo] = useState(false)
  const [vagas, setVagas] = useState('10')
  const [restantes, setRestantes] = useState<number | null>(null)
  const [pedidos, setPedidos] = useState<PlanoPedido[]>([])
  const [candidatos, setCandidatos] = useState<Candidato[]>([])
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    const [{ data: cfg }, { data: publica }, { data: peds }, { data: cands }] = await Promise.all([
      supabase.rpc('comercial_config_criador'),
      supabase.rpc('comercial_config_publica'),
      supabase.from('plano_pedidos')
        .select('id,codigo,usuario,plano,valor_brl,periodo_dias,status,vencimento_resultante,created_at,validado_em')
        .eq('status', 'pendente').order('created_at', { ascending: true }),
      supabase.rpc('fundadores_candidatos'),
    ])
    if (cfg?.ok) {
      setPeriodo(cfg.periodo_dias ? String(cfg.periodo_dias) : '')
      setWhatsapp(cfg.whatsapp_cobranca || '')
      setCobrancaAtiva(!!cfg.cobranca_ativa)
      setFundadorAtivo(!!cfg.fundador_ativo)
      setVagas(String(cfg.fundador_vagas ?? 10))
    }
    if (publica) setRestantes(publica.fundador_restantes)
    setPedidos((peds as PlanoPedido[]) || [])
    setCandidatos(cands?.ok ? cands.candidatos : [])
    setCarregado(true)
  }, [])

  useEffect(() => {
    try {
      const ud = JSON.parse(localStorage.getItem('userData') || localStorage.getItem('user') || 'null')
      setUsuario(ud?.usuario || null)
    } catch {}
    carregar()
  }, [carregar])

  async function salvarConfig() {
    if (whatsapp && !whatsappValido(whatsapp)) return setMensagem(ERROS.whatsapp_invalido)
    setSalvando(true)
    try {
      const { data, error } = await supabase.rpc('comercial_config_salvar', {
        p_periodo_dias: periodo ? Number(periodo) : null,
        p_cobranca_ativa: cobrancaAtiva,
        p_whatsapp: whatsapp || null,
        p_fundador_ativo: fundadorAtivo,
        p_fundador_vagas: Number(vagas) || 0,
      })
      setMensagem(error || !data?.ok
        ? ERROS[data?.erro] || 'Não foi possível salvar (a migração comercial já foi aplicada?).'
        : cobrancaAtiva
          ? `Configuração salva: cobrança ATIVA, ${rotuloPeriodo(periodo ? Number(periodo) : null)}, WhatsApp ${formatarTelefone(whatsapp)}.`
          : 'Configuração salva: cobrança desligada — nenhum pedido novo é gerado.')
      await carregar()
    } finally {
      setSalvando(false)
    }
  }

  async function decidirPedido(pedido: PlanoPedido, acao: 'pagar' | 'recusar') {
    const { data, error } = await supabase.rpc('validar_pedido_plano', { p_pedido: pedido.id, p_acao: acao })
    if (error || !data?.ok) return setMensagem(`Não foi possível ${acao === 'pagar' ? 'validar' : 'recusar'} o pedido ${pedido.codigo}.`)
    setMensagem(acao === 'recusar'
      ? `Pedido ${pedido.codigo} recusado.`
      : data.vitalicio
        ? `Pedido ${pedido.codigo} registrado — @${pedido.usuario} já é fundador vitalício, plano mantido.`
        : `Pedido ${pedido.codigo} validado: plano ${planoInfo(pedido.plano).nome} de @${pedido.usuario} ativo até ${new Date(data.vencimento_resultante).toLocaleDateString('pt-BR')}.`)
    await carregar()
  }

  async function registrarFundadores() {
    const { data, error } = await supabase.rpc('registrar_fundadores')
    if (error || !data?.ok) return setMensagem('Não foi possível registrar fundadores agora.')
    const novos = data.concedidos_agora || []
    setMensagem(novos.length
      ? `Fundadores concedidos agora: ${novos.map((f: any) => `nº ${f.fundador_numero} @${f.usuario}`).join(' · ')}. Acesso vitalício ativo.`
      : 'Nenhum fundador novo: vagas já preenchidas ou candidatos já concedidos (idempotente).')
    await carregar()
  }

  const input = 'w-full rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white ring-1 ring-white/15 outline-none placeholder:text-white/40 focus:ring-emerald-400/60'
  const label = 'text-xs font-black uppercase tracking-widest text-white/50'
  const ehCriador = (usuario || '').toLowerCase() === 'adm'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="relative mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <header className="flex items-center gap-3">
          <Link href="/admin" className="flex items-center gap-3">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="h-12 w-12 rounded-2xl object-cover ring-2 ring-yellow-300/50" />
            <span className="leading-none">
              <span className="block text-xl font-black italic tracking-tight">ProLiga <span className="text-yellow-300">FC</span></span>
              <span className="mt-1 block text-[11px] font-black uppercase tracking-[0.28em] text-white/60">Comercial · adm criador</span>
            </span>
          </Link>
          <Link href="/admin" className="ml-auto rounded-full bg-white/5 px-4 py-2 text-sm font-black ring-1 ring-white/15 hover:bg-white/10">← Administração</Link>
        </header>

        {!carregado ? (
          <p className="mt-14 text-center text-sm font-bold text-white/55">Carregando…</p>
        ) : !ehCriador ? (
          <div className="mt-14 rounded-[2rem] bg-white/5 px-6 py-10 text-center ring-1 ring-white/10">
            <h1 className="text-3xl font-black italic tracking-tight">Comercial</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm font-bold text-white/60">
              Só o adm criador configura cobrança e valida pedidos de plano.
            </p>
            <Link href="/meu-plano" className="mt-5 inline-block rounded-full bg-gradient-to-r from-yellow-300 to-emerald-400 px-6 py-3 text-sm font-black text-black hover:brightness-110">Ver meu plano →</Link>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-3xl font-black italic tracking-tight sm:text-4xl">Comercial</h1>
            <p className="mt-1 text-sm font-bold text-white/55">
              Planos Básico R$ 19,90/1 · Médio R$ 49,90/3 · Premium R$ 99,90/6
              {restantes !== null && <> · Fundadores: <span className="text-yellow-300">{restantes} vaga(s) restantes</span></>}
              {pedidos.length > 0 && <> · <span className="text-yellow-300">{pedidos.length} pedido(s) pendente(s)</span></>}
            </p>

            {mensagem && (
              <div className="mt-5 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">{mensagem}</div>
            )}

            <section className="mt-6 rounded-[2rem] bg-white/5 p-5 ring-1 ring-yellow-300/25 sm:p-6">
              <h2 className="text-lg font-black">⚙️ Configuração da cobrança</h2>
              <p className="mt-1 text-sm font-bold text-white/55">
                Período em branco = a definir (ninguém é cobrado). Ligar a cobrança exige período + WhatsApp:
                é pra esse número que o ADM manda o Pix e o comprovante.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={label}>Período do plano (dias)</label>
                  <input value={periodo} onChange={(e) => setPeriodo(e.target.value.replace(/\D/g, ''))}
                    placeholder="Ex.: 30 — vazio = a definir" inputMode="numeric" className={input} />
                </div>
                <div>
                  <label className={label}>WhatsApp de cobrança</label>
                  <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Ex.: 11951178128" inputMode="tel" className={input} />
                </div>
                <div>
                  <label className={label}>Vagas de fundador</label>
                  <input value={vagas} onChange={(e) => setVagas(e.target.value.replace(/\D/g, ''))}
                    inputMode="numeric" className={input} />
                </div>
                <div className="grid gap-2 pt-5 text-sm font-bold">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cobrancaAtiva} onChange={(e) => setCobrancaAtiva(e.target.checked)} />
                    Cobrança ativa (ADMs podem gerar pedido)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={fundadorAtivo} onChange={(e) => setFundadorAtivo(e.target.checked)} />
                    Oferta fundador aberta (quem criar a 1ª liga reivindica a vaga)
                  </label>
                </div>
              </div>
              <button type="button" disabled={salvando} onClick={salvarConfig}
                className="mt-4 rounded-xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-5 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-60">
                {salvando ? 'Salvando…' : 'Salvar configuração'}
              </button>
            </section>

            <section className="mt-6">
              <h2 className="text-lg font-black">🧾 Pedidos de plano pendentes {pedidos.length > 0 && <span className="text-yellow-300">({pedidos.length})</span>}</h2>
              {pedidos.length === 0 ? (
                <p className="mt-2 text-sm font-bold text-white/50">Nenhum pedido aguardando validação. Confira o comprovante no WhatsApp antes de validar.</p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {pedidos.map((pedido) => (
                    <div key={pedido.id} className="rounded-3xl bg-white/5 p-4 ring-1 ring-yellow-300/25">
                      <div className="flex items-center justify-between gap-2">
                        <strong>🧾 {pedido.codigo}</strong>
                        <span className="text-sm font-black text-yellow-300">{formatarBRL(Number(pedido.valor_brl))}</span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-white/55">
                        Plano {planoInfo(pedido.plano).nome} · {rotuloPeriodo(pedido.periodo_dias)} · @{pedido.usuario} ·{' '}
                        {new Date(pedido.created_at).toLocaleString('pt-BR')}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button type="button" onClick={() => decidirPedido(pedido, 'pagar')}
                          className="flex-1 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-black text-black hover:bg-emerald-300">✅ Validar e ativar</button>
                        <button type="button" onClick={() => decidirPedido(pedido, 'recusar')}
                          className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm font-black text-white/80 ring-1 ring-white/15 hover:bg-white/10">Recusar</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="mt-8 rounded-[2rem] bg-white/5 p-5 ring-1 ring-white/10 sm:p-6">
              <h2 className="text-lg font-black">👑 Fundadores — primeiros criadores de liga</h2>
              <p className="mt-1 text-sm font-bold text-white/55">
                Ordem auditável: data da primeira liga criada por cada ADM (o adm criador não consome vaga).
                Confira a lista antes de conceder — donos de ligas antigas aparecem no topo.
                Conceder de novo não duplica ninguém.
              </p>
              {candidatos.length === 0 ? (
                <p className="mt-3 text-sm font-bold text-white/50">Nenhum criador de liga encontrado (ou migração ainda não aplicada).</p>
              ) : (
                <div className="mt-3 grid gap-2">
                  {candidatos.slice(0, 15).map((c, i) => (
                    <div key={c.usuario} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
                      <span>
                        <b className="text-white/50">{i + 1}º</b> @{c.usuario} · {c.primeira_liga} ·{' '}
                        {new Date(c.primeira_liga_em).toLocaleDateString('pt-BR')} · {c.total_ligas} liga(s)
                      </span>
                      {c.fundador
                        ? <span className="rounded-full bg-yellow-300/20 px-2 py-0.5 text-xs font-black text-yellow-200">👑 Fundador nº {c.fundador_numero}</span>
                        : <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-black text-white/55">sem vaga concedida</span>}
                    </div>
                  ))}
                </div>
              )}
              <button type="button" onClick={registrarFundadores}
                className="mt-4 rounded-xl bg-yellow-300 px-5 py-3 text-sm font-black text-black transition hover:bg-yellow-200">
                Conceder vitalício aos primeiros da lista (até preencher as vagas)
              </button>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
