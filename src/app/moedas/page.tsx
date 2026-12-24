// /src/app/moedas/page.tsx
// Compra de moedas com pagamento manual: pedido pendente + WhatsApp do ADM
// da liga. O ADM confere o comprovante e valida em Minhas Ligas
// (RPC validar_pedido_moedas credita uma única vez).
'use client';

import { useCallback, useEffect, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  Clock,
  CheckCircle2,
  Copy as CopyIcon,
  Loader2,
  LogIn,
  MessageCircle,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabaseLiga';
import { lerSessao, type Sessao } from '@/utils/sessao';
import {
  COINS_PER_BRL,
  PACOTES_MOEDAS,
  formatarTelefone,
  linkWhatsAppMoedas,
  mensagemCompraMoedas,
  whatsappValido,
} from '@/utils/moeda';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Pedido = {
  id: string;
  codigo: string;
  valor_brl: number;
  moedas_credito: number;
  status: 'pendente' | 'pago' | 'recusado';
  clube?: string | null;
  created_at: string;
};

function cn(...cls: Array<string | false | undefined>) {
  return cls.filter(Boolean).join(' ');
}

export default function ComprarMoedasPage() {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [liga, setLiga] = useState<{ nome: string; whatsapp_pagamento?: string | null } | null>(null);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [historico, setHistorico] = useState<Pedido[]>([]);
  const [extrato, setExtrato] = useState<any[]>([]);
  const [valorBRL, setValorBRL] = useState<number>(20);
  const [criando, setCriando] = useState(false);
  const [pedidoAtual, setPedidoAtual] = useState<Pedido | null>(null);

  const pacoteSel = PACOTES_MOEDAS.find((p) => p.valorBRL === valorBRL) || PACOTES_MOEDAS[2];
  const numeroAdm = liga?.whatsapp_pagamento || '';
  const temNumeroAdm = whatsappValido(numeroAdm);

  const carregar = useCallback(async (s: Sessao) => {
    const ligaId = s.liga_id || localStorage.getItem('liga_id');
    const [{ data: ligaData }, { data: carteira }, { data: pedidos }, { data: movs }] =
      await Promise.all([
        ligaId
          ? supabase.from('plataforma_ligas').select('nome,whatsapp_pagamento').eq('id', ligaId).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from('carteiras').select('saldo').eq('usuario', s.usuario).maybeSingle(),
        supabase.from('moedas_pedidos')
          .select('id,codigo,valor_brl,moedas_credito,status,clube,created_at')
          .eq('usuario', s.usuario).order('created_at', { ascending: false }).limit(10),
        supabase.from('carteira_mov')
          .select('id,tipo,origem,valor_moedas,saldo_apos,created_at')
          .eq('usuario', s.usuario).order('created_at', { ascending: false }).limit(10),
      ]);
    setLiga((ligaData as any) || null);
    setSaldo((carteira as any)?.saldo ?? 0);
    setHistorico((pedidos as Pedido[]) || []);
    setExtrato(movs || []);
  }, []);

  useEffect(() => {
    const s = lerSessao();
    setSessao(s);
    if (s) carregar(s);
    else setSaldo(0);
  }, [carregar]);

  // Quando o ADM valida, o pedido vira 'pago': atualiza saldo e histórico.
  useEffect(() => {
    if (!pedidoAtual?.id || pedidoAtual.status !== 'pendente' || !sessao) return;
    const ch = supabase
      .channel(`moedas_pedido_${pedidoAtual.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'moedas_pedidos', filter: `id=eq.${pedidoAtual.id}` },
        async (payload) => {
          const st = (payload.new as any)?.status as Pedido['status'];
          if (st === 'pago') {
            setPedidoAtual((p) => (p ? { ...p, status: 'pago' } : p));
            toast.success('ADM validou! Moedas creditadas 👏');
            await carregar(sessao);
          } else if (st === 'recusado') {
            setPedidoAtual((p) => (p ? { ...p, status: 'recusado' } : p));
            toast.error('Pedido recusado pelo ADM. Chama ele no WhatsApp.');
            await carregar(sessao);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [pedidoAtual?.id, pedidoAtual?.status, sessao, carregar]);

  async function gerarPedido() {
    if (!sessao) { toast.error('Faça login para continuar.'); return; }
    if (!temNumeroAdm) {
      toast.error('O ADM desta liga ainda não cadastrou o número de pagamento.');
      return;
    }
    setCriando(true);
    try {
      const ligaId = sessao.liga_id || localStorage.getItem('liga_id');
      const { data, error } = await supabase
        .from('moedas_pedidos')
        .insert({
          liga_id: ligaId,
          usuario: sessao.usuario,
          usuario_id: sessao.usuario_id ?? null,
          time_id: sessao.time_id,
          clube: sessao.nome_time,
          valor_brl: pacoteSel.valorBRL,
          moedas_credito: pacoteSel.moedas,
          status: 'pendente',
        })
        .select('id,codigo,valor_brl,moedas_credito,status,clube,created_at')
        .single();
      if (error || !data) throw new Error(error?.message || 'Falha ao gerar pedido.');
      setPedidoAtual(data as Pedido);
      toast.success('Pedido gerado! Agora chama o ADM no WhatsApp 👇');
      await carregar(sessao);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || 'Erro ao gerar pedido.');
    } finally {
      setCriando(false);
    }
  }

  const mensagem = pedidoAtual
    ? mensagemCompraMoedas({
        liga: liga?.nome,
        clube: pedidoAtual.clube || sessao?.nome_time,
        usuario: sessao?.usuario,
        valorBRL: Number(pedidoAtual.valor_brl),
        moedas: Number(pedidoAtual.moedas_credito),
        codigo: pedidoAtual.codigo,
      })
    : '';

  const fmtCoins = (n: number | null | undefined) => (n ?? 0).toLocaleString('pt-BR');

  return (
    <div className="relative mx-auto max-w-5xl space-y-6 overflow-hidden px-3 py-5 text-white sm:px-4 sm:py-7">
      <Toaster position="top-right" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_420px_at_50%_-10%,rgba(234,179,8,0.18),transparent),radial-gradient(700px_380px_at_90%_10%,rgba(16,185,129,0.14),transparent)]" />
      <header className="relative overflow-hidden rounded-[2rem] border border-yellow-400/20 bg-gradient-to-br from-[#0b1220]/95 via-[#07111f]/95 to-[#020617]/95 p-5 shadow-[0_24px_65px_rgba(0,0,0,0.42)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src="/escudo-proliga-fc.png" alt="ProLiga FC" className="size-16 rounded-3xl object-cover ring-2 ring-yellow-400/40 shadow-[0_0_35px_rgba(234,179,8,0.35)]" />
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.34em] text-yellow-300/80">Loja oficial ProLiga FC</p>
              <h1 className="bg-gradient-to-r from-yellow-300 via-amber-200 to-emerald-400 bg-clip-text text-3xl font-black tracking-tight text-transparent sm:text-5xl">Moedas</h1>
              <p className="mt-1 text-sm text-white/60">R$ 1,00 = {fmtCoins(COINS_PER_BRL)} moedas • pagamento direto com o ADM da liga{liga ? ` (${liga.nome})` : ''}</p>
            </div>
          </div>
          <div className="rounded-3xl border border-yellow-400/25 bg-yellow-400/10 px-5 py-4 text-right">
            <div className="text-[11px] font-black uppercase tracking-[0.22em] text-yellow-200/70">Seu saldo</div>
            <div className="text-3xl font-black tabular-nums text-yellow-300 sm:text-4xl">🪙 {fmtCoins(saldo)}</div>
          </div>
        </div>
      </header>

      <section className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {PACOTES_MOEDAS.map((pac) => {
          const ativo = pac.valorBRL === valorBRL;
          return (
            <button key={pac.valorBRL} type="button" onClick={() => setValorBRL(pac.valorBRL)}
              className={cn('relative rounded-3xl border p-4 text-left transition hover:-translate-y-0.5',
                ativo ? 'border-yellow-400/60 bg-yellow-400/15 ring-2 ring-yellow-400/40 shadow-[0_0_35px_rgba(234,179,8,0.25)]'
                      : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]')}>
              {pac.destaque && <span className="absolute -top-2 left-3 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-black text-black">MAIS VENDIDO</span>}
              <div className="text-2xl">🪙</div>
              <div className="mt-1 text-lg font-black tabular-nums">{fmtCoins(pac.moedas)}</div>
              <div className="text-xs text-white/50">moedas{pac.bonusPct > 0 ? ` • +${pac.bonusPct}% bônus` : ''}</div>
              <div className="mt-2 text-xl font-black text-emerald-300">R$ {pac.valorBRL},00</div>
            </button>
          );
        })}
      </section>

      <section className="relative rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
        <p className="text-sm text-white/70">
          Você recebe <b className="text-yellow-300">{fmtCoins(pacoteSel.moedas)} moedas</b> por{' '}
          <b className="text-emerald-300">R$ {valorBRL},00</b>. Como funciona: gere o pedido, chame o ADM
          da liga no WhatsApp pela mensagem pronta, faça a transferência pro número dele e mande o
          comprovante — ele valida e as moedas caem aqui.
        </p>
        {temNumeroAdm ? (
          <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm font-bold text-emerald-200">
            <MessageCircle className="size-4" /> Número de pagamento do ADM: {formatarTelefone(numeroAdm)}
            <button type="button" className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs font-black hover:bg-white/20"
              onClick={() => { navigator.clipboard.writeText(numeroAdm.replace(/\D/g, '')); toast('Número copiado 👍'); }}>
              <CopyIcon className="size-3.5" /> Copiar
            </button>
          </p>
        ) : (
          <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm font-bold text-amber-200">
            ⚠️ O ADM desta liga ainda não cadastrou o número de pagamento. Peça pra ele configurar em Minhas Ligas.
          </p>
        )}
        <button onClick={gerarPedido} disabled={criando || !sessao || !temNumeroAdm}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-yellow-400 to-emerald-500 py-3.5 font-black text-black transition hover:opacity-90 disabled:opacity-50">
          {criando ? <Loader2 className="size-4 animate-spin" /> : <span>🧾</span>}
          {criando ? 'Gerando pedido…' : `Gerar pedido de R$ ${valorBRL},00`}
        </button>
        {!sessao && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            <LogIn className="size-4" /> Você precisa estar logado para comprar moedas.
          </div>
        )}
      </section>

      {pedidoAtual && (
        <section className="relative rounded-[2rem] border border-emerald-400/25 bg-emerald-400/[0.06] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black">🧾 Pedido {pedidoAtual.codigo}</h2>
            {pedidoAtual.status === 'pago' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-black text-emerald-300"><CheckCircle2 className="size-4" /> Pago e creditado</span>
            ) : pedidoAtual.status === 'recusado' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-sm font-black text-rose-300"><XCircle className="size-4" /> Recusado</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-sm font-black text-amber-300"><Clock className="size-4" /> Aguardando validação do ADM</span>
            )}
          </div>
          <p className="mt-2 text-sm text-white/70">
            <b className="text-yellow-300">{fmtCoins(Number(pedidoAtual.moedas_credito))} moedas</b> por{' '}
            <b className="text-emerald-300">R$ {Number(pedidoAtual.valor_brl).toFixed(2).replace('.', ',')}</b>
            {pedidoAtual.clube ? <> para o <b>{pedidoAtual.clube}</b></> : null}. Transfira pro número do ADM
            (<b>{formatarTelefone(numeroAdm)}</b>) e mande o comprovante no WhatsApp:
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={linkWhatsAppMoedas(numeroAdm, mensagem)} target="_blank" rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 py-3.5 font-black text-black transition hover:brightness-110">
              <MessageCircle className="size-5" /> Chamar o ADM no WhatsApp
            </a>
            <button type="button"
              onClick={() => { navigator.clipboard.writeText(mensagem); toast('Mensagem copiada ✅'); }}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/15 px-4 py-3.5 font-black hover:bg-white/10">
              <CopyIcon className="size-4" /> Copiar mensagem
            </button>
          </div>
          <p className="mt-3 text-xs text-white/50">
            A mensagem já vai com pacote, valor, clube, usuário e o código do pedido. Assim que o ADM
            conferir o comprovante e validar, as moedas caem no seu saldo automaticamente aqui.
          </p>
        </section>
      )}

      {(historico.length > 0 || extrato.length > 0) && (
        <section className="relative grid gap-4 md:grid-cols-2">
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <h2 className="font-black">🧾 Seus pedidos</h2>
            <div className="mt-3 space-y-2">
              {historico.length === 0 && <p className="text-sm text-white/45">Nenhum pedido ainda.</p>}
              {historico.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
                  <span>{h.codigo} • R$ {Number(h.valor_brl).toFixed(2).replace('.', ',')} • 🪙 {fmtCoins(Number(h.moedas_credito))}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-black',
                    h.status === 'pago' ? 'bg-emerald-500/20 text-emerald-300' : h.status === 'pendente' ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300')}>
                    {h.status === 'pago' ? 'Pago' : h.status === 'pendente' ? 'Pendente' : 'Recusado'}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <h2 className="font-black">🪙 Extrato de moedas</h2>
            <div className="mt-3 space-y-2">
              {extrato.length === 0 && <p className="text-sm text-white/45">Sem movimentações ainda.</p>}
              {extrato.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
                  <span className="capitalize">{String(m.origem || m.tipo).replaceAll('_', ' ')}</span>
                  <span className={m.tipo === 'credito' ? 'font-black text-emerald-300' : 'font-black text-rose-300'}>
                    {m.tipo === 'credito' ? '+' : '−'}{fmtCoins(Math.abs(m.valor_moedas))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
