// /src/app/moedas/page.tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  QrCode,
  Clock,
  CheckCircle2,
  Link2,
  Copy as CopyIcon,
  Loader2,
  LogIn,
  MessageCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase-browser';

import { COINS_PER_BRL, PACOTES_MOEDAS } from '@/utils/moeda';
const WHATSAPP_NUMBER_RAW = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ''; // ex.: 5511999999999
const WHATSAPP_NUMBER = WHATSAPP_NUMBER_RAW.replace(/\D/g, '');
const HAS_WHATSAPP = WHATSAPP_NUMBER.length >= 10;

/** ========= Tipos ========= */
type LocalUser = {
  usuario_id: string | number;
  id_time: string;
  usuario: string;
  nome_time?: string;
  nome?: string;
  email?: string;
  isAdmin?: boolean;
};

type PixCreateResponse = {
  pedidoId: string;
  txid: string;
  copiaCola?: string;
  qrImageUrl?: string;
  expiresAt?: string; // ISO
  moedas?: number;
  raw?: any; // contém ticket_url em raw.point_of_interaction.transaction_data.ticket_url
};

type PixStatus = 'idle' | 'waiting' | 'paid' | 'expired' | 'error';

function cn(...cls: Array<string | false | undefined>) {
  return cls.filter(Boolean).join(' ');
}

export default function ComprarMoedasPage() {
  /** ======== "Sessão" baseada no LOGIN da sua app (localStorage.user) ======== */
  const [localUser, setLocalUser] = useState<LocalUser | null>(null);

  useEffect(() => {
    // carrega no primeiro render
    try {
      const raw = localStorage.getItem('user');
      if (raw) setLocalUser(JSON.parse(raw));
    } catch (e) {
      console.warn('Não foi possível ler localStorage.user', e);
    }

    // se o user mudar em outra aba, sincroniza aqui
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'user') {
        try {
          setLocalUser(ev.newValue ? JSON.parse(ev.newValue) : null);
        } catch {
          setLocalUser(null);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isLogged = !!localUser?.usuario_id;

  /** ======== Saldo ======== */
  const [saldo, setSaldo] = useState<number | null>(null);
  const carregandoSaldo = useRef(false);

  async function carregarSaldo(idUsuario: string | number) {
    if (carregandoSaldo.current) return;
    try {
      carregandoSaldo.current = true;
      const { data, error } = await supabase
        .from('carteiras')
        .select('saldo')
        .eq('id_usuario', String(idUsuario))
        .maybeSingle();
      if (error) console.error('Erro ao carregar saldo', error);
      setSaldo(data?.saldo ?? 0);
    } finally {
      carregandoSaldo.current = false;
    }
  }

  useEffect(() => {
    if (isLogged && localUser?.usuario_id) {
      carregarSaldo(localUser.usuario_id);
      carregarHistorico(localUser.usuario_id);
    } else {
      setSaldo(0);
    }
  }, [isLogged, localUser?.usuario_id]);

  async function carregarHistorico(idUsuario: string | number) {
    const [{ data: pedidos }, { data: movs }] = await Promise.all([
      supabase.from('pix_pedidos').select('id,valor_brl,moedas_credito,status,created_at')
        .eq('id_usuario', String(idUsuario)).order('created_at', { ascending: false }).limit(10),
      supabase.from('carteira_mov').select('id,tipo,origem,valor_moedas,saldo_apos,created_at')
        .eq('id_usuario', String(idUsuario)).order('created_at', { ascending: false }).limit(10),
    ]);
    setHistorico(pedidos || []);
    setExtrato(movs || []);
  }

  /** ======== Compra ======== */
  const [valorBRL, setValorBRL] = useState<number>(20);
  const pacoteSel = PACOTES_MOEDAS.find((p) => p.valorBRL === valorBRL) || PACOTES_MOEDAS[2];
  const moedas = pacoteSel.moedas;

  /** ======== Pix atual ======== */
  const [pedidoId, setPedidoId] = useState<string | null>(null);
  const [txid, setTxid] = useState<string | null>(null);
  const [qrImg, setQrImg] = useState<string | null>(null);
  const [copiaCola, setCopiaCola] = useState<string | null>(null);
  const [ticketUrl, setTicketUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<PixStatus>('idle');
  const [historico, setHistorico] = useState<any[]>([]);
  const [extrato, setExtrato] = useState<any[]>([]);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  /** ======== Realtime: status do pedido ======== */
  useEffect(() => {
    if (!pedidoId) return;
    const ch = supabase
      .channel(`pix_pedido_${pedidoId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'pix_pedidos', filter: `id=eq.${pedidoId}` },
        async (payload) => {
          const st = (payload.new as any)?.status as string;
          if (st === 'paid') {
            setStatus('paid');
            setSecondsLeft(null);
            toast.success('Pagamento confirmado! Moedas creditadas 👏');
            if (localUser?.usuario_id) { await carregarSaldo(localUser.usuario_id); await carregarHistorico(localUser.usuario_id); }
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [pedidoId, localUser?.usuario_id]);

  /** ======== Countdown ======== */
  useEffect(() => {
    if (!expiresAt || status !== 'waiting') return;
    const target = new Date(expiresAt).getTime();
    const t = setInterval(() => {
      const left = Math.max(0, Math.floor((target - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(t);
        setStatus('expired');
        toast('Pix expirou. Gere outro.', { icon: '⏱️' });
      }
    }, 1000);
    return () => clearInterval(t);
  }, [expiresAt, status]);

  /** ======== Ações ======== */
  const criarPix = async () => {
    try {
      if (!isLogged || !localUser?.usuario_id) {
        toast.error('Faça login para continuar.');
        return;
      }
      const valor = Number(valorBRL);
      if (!Number.isFinite(valor) || valor < 1) {
        toast.error('Informe um valor (mínimo R$1).');
        return;
      }

      setStatus('waiting');
      setPedidoId(null);
      setTxid(null);
      setQrImg(null);
      setCopiaCola(null);
      setTicketUrl(null);
      setExpiresAt(null);
      setSecondsLeft(null);

      const res = await fetch('/api/pix/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_usuario: String(localUser.usuario_id), // <-- usa o mesmo ID do login
          valorBRL: valor,
        }),
      });

      const j: PixCreateResponse | { error?: string } = await res.json();
      if (!res.ok || !('pedidoId' in j)) throw new Error((j as any)?.error || 'Falha ao criar Pix.');

      setPedidoId((j as PixCreateResponse).pedidoId);
      setTxid((j as PixCreateResponse).txid ?? null);
      setQrImg((j as PixCreateResponse).qrImageUrl || null);
      setCopiaCola((j as PixCreateResponse).copiaCola || null);
      setExpiresAt((j as PixCreateResponse).expiresAt || null);

      const tk = ((j as any).ticketUrl as string) || null;
      setTicketUrl(tk);

      toast('Pix gerado. Pague e aguarde a confirmação.');
    } catch (e: any) {
      console.error(e);
      setStatus('error');
      toast.error(e?.message || 'Erro ao criar Pix.');
    }
  };

  const limparPix = () => {
    setPedidoId(null);
    setTxid(null);
    setQrImg(null);
    setCopiaCola(null);
    setTicketUrl(null);
    setExpiresAt(null);
    setSecondsLeft(null);
    setStatus('idle');
  };

  /** ======== WhatsApp (fallback/manual) ======== */
  function buildWhatsAppText() {
    const linhas = [
      '🧾 *Comprovante de Compra de Moedas*',
      '—',
      `👤 Usuário: ${localUser?.usuario ?? 'N/D'}`,
      pedidoId ? `🆔 Pedido: ${pedidoId}` : '',
      txid ? `🔗 TXID: ${txid}` : '',
      `💰 Valor: R$ ${Number(valorBRL).toFixed(2)}`,
      `🪙 Moedas: ${moedas.toLocaleString('pt-BR')}`,
      '',
      'Anexei o *comprovante Pix*.',
    ].filter(Boolean);
    return linhas.join('\n');
  }

  function abrirWhatsApp() {
    if (!HAS_WHATSAPP) return;
    const msg = buildWhatsAppText();
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /** ======== UI helpers ======== */
  const fmtCoins = (n: number | null | undefined) => (n ?? 0).toLocaleString('pt-BR');
  const fmtCountdown = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /** ======== Render ======== */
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
              <p className="mt-1 text-sm text-white/60">R$ 1,00 = {fmtCoins(COINS_PER_BRL)} moedas • pagamento via Pix, crédito automático</p>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-white/70">Você recebe <b className="text-yellow-300">{fmtCoins(moedas)} moedas</b> por <b className="text-emerald-300">R$ {valorBRL},00</b> no Pix. O QR vale 10 minutos.</p>
        </div>
        <button onClick={criarPix} disabled={status === 'waiting' || !isLogged}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-yellow-400 to-emerald-500 py-3.5 font-black text-black transition hover:opacity-90 disabled:opacity-50">
          {status === 'waiting' ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />}
          {status === 'waiting' ? 'Gerando Pix…' : `Gerar Pix de R$ ${valorBRL},00`}
        </button>
        {!isLogged && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            <LogIn className="size-4" /> Você precisa estar logado para comprar moedas.
          </div>
        )}
      </section>

      {/* Card Pagamento */}
      {pedidoId && (
        <div className="rounded-2xl border border-white/10 p-5 space-y-4 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))]">
          <div className="flex items-center justify-between">
            <div className="font-semibold">Pague com Pix</div>
            <div className="text-sm">
              {status === 'paid' && (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-200/15 text-emerald-300">
                  <CheckCircle2 className="size-4" /> Pago
                </span>
              )}
              {status === 'waiting' && (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-200/15 text-amber-300">
                  <Clock className="size-4" /> Aguardando
                  {secondsLeft != null && expiresAt ? ` • expira em ${fmtCountdown(secondsLeft)}` : ''}
                </span>
              )}
              {status === 'expired' && (
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-rose-200/15 text-rose-300">
                  <Clock className="size-4" /> Expirado
                </span>
              )}
            </div>
          </div>

          {qrImg ? (
            <img src={qrImg} alt="QR Code Pix" className="w-full rounded-xl border border-white/10" />
          ) : (
            <div className="rounded-xl border border-white/10 p-4 text-sm text-neutral-300 bg-black/30">
              Sem imagem do QR. Use o código “copia e cola” abaixo.
            </div>
          )}

          {ticketUrl && (
            <a
              className="inline-flex items-center gap-2 text-sm underline"
              href={ticketUrl}
              target="_blank"
              rel="noreferrer"
            >
              <Link2 className="size-4" /> Abrir no Mercado Pago
            </a>
          )}

          {copiaCola && (
            <div className="space-y-2">
              <div className="text-xs text-neutral-400">Copia e cola</div>
              <textarea
                className="w-full h-28 rounded-xl border border-white/10 p-3 text-sm bg-black/30"
                readOnly
                value={copiaCola}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(copiaCola);
                    toast('Código copiado 👍');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 hover:bg-white/10"
                >
                  <CopyIcon className="size-4" /> Copiar
                </button>
                {(status === 'expired' || status === 'paid') && (
                  <button
                    onClick={limparPix}
                    className="rounded-xl border border-white/10 px-3 py-2 hover:bg-white/10"
                  >
                    Gerar outro Pix
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Suporte / Fallback via WhatsApp */}
          {HAS_WHATSAPP && (
            <div className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
              <div className="flex items-center gap-2 text-emerald-200 font-medium">
                <MessageCircle className="size-4" />
                Precisa de ajuda? Envie o comprovante via WhatsApp
              </div>
              <p className="mt-1 text-sm text-neutral-300">
                Após pagar, abra o WhatsApp abaixo e <b>anexe o print do comprovante</b>.
                O texto já vai com seu <b>ID do pedido</b> e <b>TXID</b>.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  onClick={abrirWhatsApp}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 hover:bg-white/10"
                >
                  <MessageCircle className="size-4" /> Abrir conversa no WhatsApp
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(buildWhatsAppText());
                    toast('Mensagem copiada ✅');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 hover:bg-white/10"
                >
                  <CopyIcon className="size-4" /> Copiar mensagem
                </button>
              </div>
              <div className="mt-2 text-xs text-neutral-400">Número configurado: +{WHATSAPP_NUMBER}</div>
            </div>
          )}
        </div>
      )}

      {(historico.length > 0 || extrato.length > 0) && (
        <section className="relative grid gap-4 md:grid-cols-2">
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <h2 className="font-black">🧾 Suas compras Pix</h2>
            <div className="mt-3 space-y-2">
              {historico.length === 0 && <p className="text-sm text-white/45">Nenhuma compra ainda.</p>}
              {historico.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm">
                  <span>R$ {Number(h.valor_brl).toFixed(2)} • 🪙 {fmtCoins(h.moedas_credito)}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-black',
                    h.status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : h.status === 'waiting' ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300')}>
                    {h.status === 'paid' ? 'Pago' : h.status === 'waiting' ? 'Pendente' : h.status}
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
                  <span className="capitalize">{m.origem || m.tipo}</span>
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
