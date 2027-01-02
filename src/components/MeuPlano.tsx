'use client'

// Meu plano do ADM: status, escolha de plano, pedido manual Pix/WhatsApp
// (mesmo padrão das moedas) e histórico. Sem a migração comercial aplicada
// ou sem cobrança configurada pelo adm criador, mostra o estado honesto e
// não gera pedido — ninguém é cobrado.
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { PLANOS, planoInfo } from '@/utils/plataforma'
import {
  cobrancaPronta,
  formatarBRL,
  linkWhatsAppPlano,
  mensagemPedidoPlano,
  rotuloPeriodo,
  statusPlano,
  type AssinaturaAdmin,
  type ComercialConfig,
  type PlanoPedido,
} from '@/utils/comercial'
import { formatarTelefone } from '@/utils/moeda'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const ERROS: Record<string, string> = {
  cobranca_nao_ativada: 'A cobrança ainda não foi ativada pelo adm criador (período/WhatsApp a definir). Nenhum pedido foi gerado.',
  ja_vitalicio: 'Você já tem acesso vitalício de fundador — não precisa assinar plano. 👑',
  pedido_pendente_existente: 'Você já tem um pedido pendente de outro plano. Cancele ele pra gerar outro.',
  sem_sessao: 'Entre na sua conta pra gerar o pedido.',
  plano_invalido: 'Plano inválido.',
}

export default function MeuPlano({ usuario }: { usuario: string }) {
  const [assinatura, setAssinatura] = useState<AssinaturaAdmin | null>(null)
  const [config, setConfig] = useState<ComercialConfig | null>(null)
  const [pedidos, setPedidos] = useState<PlanoPedido[]>([])
  const [selecionado, setSelecionado] = useState<string>('medio')
  const [gerando, setGerando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [carregado, setCarregado] = useState(false)

  const carregar = useCallback(async () => {
    const [{ data: ass }, { data: cfg }, { data: peds }] = await Promise.all([
      supabase.from('plataforma_admins').select('*').eq('usuario', usuario).maybeSingle(),
      supabase.rpc('comercial_config_publica'),
      supabase.from('plano_pedidos')
        .select('id,codigo,usuario,plano,valor_brl,periodo_dias,status,vencimento_resultante,created_at,validado_em')
        .eq('usuario', usuario).order('created_at', { ascending: false }).limit(10),
    ])
    setAssinatura((ass as AssinaturaAdmin) || null)
    setConfig((cfg as ComercialConfig) || null)
    setPedidos((peds as PlanoPedido[]) || [])
    setCarregado(true)
  }, [usuario])

  useEffect(() => { carregar() }, [carregar])

  const status = statusPlano(assinatura)
  const info = planoInfo(assinatura?.plano)
  const pronta = cobrancaPronta(config)
  const pendente = pedidos.find((p) => p.status === 'pendente') || null

  async function gerarPedido() {
    setGerando(true)
    setMensagem('')
    try {
      const { data, error } = await supabase.rpc('criar_pedido_plano', { p_plano: selecionado })
      if (error || !data?.ok) {
        setMensagem(ERROS[data?.erro] || 'A cobrança ainda não foi ativada. Nenhum pedido foi gerado.')
        return
      }
      setMensagem(data.idempotente
        ? `Pedido ${data.pedido.codigo} já estava pendente — é ele que vale.`
        : `Pedido ${data.pedido.codigo} gerado! Chama o adm criador no WhatsApp 👇`)
      await carregar()
    } finally {
      setGerando(false)
    }
  }

  async function cancelar(pedido: PlanoPedido) {
    const { data } = await supabase.rpc('cancelar_pedido_plano', { p_pedido: pedido.id })
    setMensagem(data?.ok ? `Pedido ${pedido.codigo} cancelado.` : 'Não foi possível cancelar agora.')
    await carregar()
  }

  const mensagemWhats = pendente
    ? mensagemPedidoPlano({
        usuario, plano: pendente.plano, valorBRL: Number(pendente.valor_brl),
        periodoDias: pendente.periodo_dias, codigo: pendente.codigo,
      })
    : ''

  return (
    <section className="rounded-[2rem] bg-white/5 p-5 ring-1 ring-yellow-300/25 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-yellow-300">👑 Meu plano</p>
          <h2 className="mt-1 text-2xl font-black italic">
            {carregado ? `${info.nome} · ${info.limiteLigas} liga(s) simultânea(s)` : 'Carregando…'}
          </h2>
          <p className={`mt-1 text-sm font-bold ${status.tipo === 'vencido' ? 'text-red-300' : 'text-emerald-300'}`}>
            {status.rotulo}
          </p>
        </div>
        {config && (
          <span className="rounded-full bg-yellow-300/15 px-3 py-1.5 text-xs font-black text-yellow-200 ring-1 ring-yellow-300/35">
            Fundadores: {config.fundador_restantes} de {config.fundador_vagas} vaga(s) restantes
          </span>
        )}
      </div>

      {status.tipo === 'vitalicio' ? (
        <p className="mt-4 rounded-2xl bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">
          Você é um dos primeiros criadores de liga da ProLiga FC: acesso vitalício, sem mensalidade e sem vencimento. 🏆
        </p>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {PLANOS.map((plano) => (
              <button
                key={plano.id}
                type="button"
                onClick={() => setSelecionado(plano.id)}
                className={`rounded-3xl p-4 text-left ring-1 transition hover:-translate-y-0.5 ${
                  selecionado === plano.id
                    ? 'bg-yellow-300/15 ring-2 ring-yellow-300/70'
                    : 'bg-black/30 ring-white/10 hover:bg-white/5'
                }`}
              >
                <span className="block text-lg font-black italic">{plano.nome}</span>
                <span className="mt-1 block text-3xl font-black tabular-nums">{formatarBRL(plano.precoBRL)}</span>
                <span className="mt-1 block text-xs font-bold text-white/55">
                  {plano.limiteLigas} liga(s) simultânea(s) · {rotuloPeriodo(config?.periodo_dias)}
                </span>
                {assinatura?.plano === plano.id && (
                  <span className="mt-2 inline-block rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-black text-emerald-300">plano atual</span>
                )}
              </button>
            ))}
          </div>

          {pronta ? (
            <p className="mt-4 text-sm font-bold text-white/65">
              Como funciona: gere o pedido, chame o adm criador no WhatsApp
              ({formatarTelefone(config?.whatsapp_cobranca)}) pela mensagem pronta, faça o Pix
              e mande o comprovante — ele valida e o plano ativa aqui, {rotuloPeriodo(config?.periodo_dias)}.
            </p>
          ) : (
            <p className="mt-4 rounded-2xl bg-yellow-400/10 px-4 py-3 text-sm font-bold text-yellow-200 ring-1 ring-yellow-400/30">
              Valores de referência — período e cobrança ainda serão definidos pelo adm criador.
              Nesta fase nenhum plano é cobrado por aqui e nenhum pedido é gerado.
            </p>
          )}

          <button
            type="button"
            disabled={gerando || !pronta}
            onClick={gerarPedido}
            className="mt-4 w-full rounded-2xl bg-gradient-to-r from-yellow-300 to-emerald-400 px-4 py-3.5 text-sm font-black text-black transition hover:brightness-110 disabled:opacity-50"
          >
            {gerando ? 'Gerando pedido…' : pronta
              ? `🧾 Gerar pedido do plano ${planoInfo(selecionado).nome} · ${formatarBRL(planoInfo(selecionado).precoBRL)}`
              : 'Cobrança em breve'}
          </button>
        </>
      )}

      {mensagem && (
        <p className="mt-4 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/30">{mensagem}</p>
      )}

      {pendente && pronta && config?.whatsapp_cobranca && (
        <div className="mt-4 rounded-3xl bg-emerald-400/[0.06] p-4 ring-1 ring-emerald-400/25">
          <p className="text-sm font-bold text-white/75">
            🧾 Pedido <b>{pendente.codigo}</b> · {planoInfo(pendente.plano).nome} ·{' '}
            <b className="text-emerald-300">{formatarBRL(Number(pendente.valor_brl))}</b> · aguardando validação.
            Faça o Pix pro número do adm criador e mande o comprovante:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={linkWhatsAppPlano(config.whatsapp_cobranca, mensagemWhats)}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center rounded-2xl bg-[#25D366] px-4 py-3 text-sm font-black text-black transition hover:brightness-110"
            >
              💬 Chamar o adm criador no WhatsApp
            </a>
            <button type="button" onClick={() => cancelar(pendente)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-white/75 ring-1 ring-white/15 hover:bg-white/10">
              Cancelar pedido
            </button>
          </div>
        </div>
      )}

      {pedidos.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-black text-white/80">🧾 Seus pedidos de plano</h3>
          <div className="mt-2 grid gap-2">
            {pedidos.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
                <span>{p.codigo} · {planoInfo(p.plano).nome} · {formatarBRL(Number(p.valor_brl))}
                  {p.vencimento_resultante ? ` · válido até ${new Date(p.vencimento_resultante).toLocaleDateString('pt-BR')}` : ''}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-black ${
                  p.status === 'pago' ? 'bg-emerald-500/20 text-emerald-300'
                  : p.status === 'pendente' ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-rose-500/20 text-rose-300'}`}>
                  {p.status === 'pago' ? 'Pago e ativo' : p.status === 'pendente' ? 'Pendente' : p.status === 'cancelado' ? 'Cancelado' : 'Recusado'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
