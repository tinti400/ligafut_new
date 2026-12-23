// Webhook Pix (Mercado Pago). Fluxo seguro:
// 1) assinatura HMAC obrigatória (falha fechado sem MP_WEBHOOK_SECRET)
// 2) claim atômico: PATCH status != 'paid' -> 'paid' (só um webhook ganha)
// 3) RPC creditar_moedas_por_pix (exige status='paid', por isso o claim vem antes)
// 4) se a RPC falhar, reverte o claim pra 'waiting' e responde 500 (MP reenvia)
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { parseWebhookAndGetStatus } from '@/server/pixAdapter';
import { decidirWebhookPix } from '@/utils/moeda';

function reqHeaders(srKey: string) {
  return {
    'Content-Type': 'application/json',
    apikey: srKey,
    Authorization: `Bearer ${srKey}`,
    Prefer: 'return=representation',
  };
}

export async function POST(req: NextRequest) {
  try {
    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!SUPABASE_URL || !SERVICE_ROLE) {
      return NextResponse.json(
        { error: 'Env faltando: NEXT_PUBLIC_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY' },
        { status: 500 }
      );
    }
    if (!process.env.MP_WEBHOOK_SECRET) {
      console.error('[pix/webhook] MP_WEBHOOK_SECRET não configurado — rejeitando (falha fechado)');
      return NextResponse.json({ error: 'Webhook não configurado' }, { status: 500 });
    }

    const { pedidoId, paid, txid, raw, assinaturaValida } = await parseWebhookAndGetStatus(req);

    if (!assinaturaValida) {
      return NextResponse.json({ error: 'Assinatura inválida' }, { status: 401 });
    }
    if (!pedidoId) return NextResponse.json({ ok: true, info: 'Sem pedidoId' });
    if (!paid) return NextResponse.json({ ok: true, info: 'Não pago' });

    // Claim atômico + idempotência: só quem muda o status credita.
    const claimRes = await fetch(
      `${SUPABASE_URL}/rest/v1/pix_pedidos?id=eq.${pedidoId}&status=neq.paid`,
      {
        method: 'PATCH',
        headers: reqHeaders(SERVICE_ROLE),
        body: JSON.stringify({ status: 'paid', payload: raw, txid }),
        cache: 'no-store',
      }
    );
    if (!claimRes.ok) {
      return NextResponse.json({ ok: false, step: 'claim', status: claimRes.status }, { status: 500 });
    }
    const claimed = await claimRes.json();
    if (!Array.isArray(claimed) || claimed.length === 0) {
      // Já estava paid (webhook repetido) ou pedido inexistente: não credita de novo.
      return NextResponse.json({ ok: true, idempotent: true });
    }

    const decisao = decidirWebhookPix({ assinaturaValida, paid, statusAtual: 'waiting' });
    if (decisao !== 'creditar') return NextResponse.json({ ok: true });

    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/creditar_moedas_por_pix`, {
      method: 'POST',
      headers: reqHeaders(SERVICE_ROLE),
      body: JSON.stringify({ p_pedido: pedidoId }),
      cache: 'no-store',
    });
    if (!rpcRes.ok) {
      // Reverte o claim pra o reenvio do MP conseguir creditar depois.
      await fetch(`${SUPABASE_URL}/rest/v1/pix_pedidos?id=eq.${pedidoId}&status=eq.paid`, {
        method: 'PATCH',
        headers: reqHeaders(SERVICE_ROLE),
        body: JSON.stringify({ status: 'waiting' }),
        cache: 'no-store',
      }).catch(() => {});
      const text = await rpcRes.text().catch(() => '');
      console.error('[pix/webhook] RPC falhou', rpcRes.status, text.slice(0, 200));
      return NextResponse.json({ ok: false, step: 'rpc', status: rpcRes.status }, { status: 500 });
    }

    return NextResponse.json({ ok: true, credited: true });
  } catch (err) {
    console.error('pix/webhook error', err);
    return NextResponse.json({ error: 'Webhook error' }, { status: 500 });
  }
}
