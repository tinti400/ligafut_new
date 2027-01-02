// /src/app/api/pix/create/route.ts
// Cria pedido + cobrança Pix. Só aceita pacotes oficiais (utils/moeda),
// schema real de pix_pedidos: id_usuario, valor_brl, moedas_credito, status,
// txid, qr_code, qr_image_url, payload, expiracao.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseLiga';
import { pacotePorValor, PACOTES_MOEDAS } from '@/utils/moeda';
import { createPixCharge } from '@/server/pixAdapter';
import { exigirSessao, exigirPodeLiga } from '@/lib/sessaoServidor';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const pacote = pacotePorValor(Number(body?.valorBRL));

    // Isolamento: pedido só pra quem está logado; id_usuario vem da sessão,
    // nunca do corpo (divergente = rejeita, não cria pra outro).
    const { sessao, erro: erroSessao } = await exigirSessao(req);
    if (erroSessao) return erroSessao;
    const id_usuario = String(sessao.usuario_id ?? sessao.usuario ?? '').trim();
    if (!id_usuario) {
      return NextResponse.json({ error: 'Sessão sem usuário.' }, { status: 401 });
    }
    const idInformado = String(body?.id_usuario ?? '').trim();
    if (
      idInformado &&
      idInformado !== id_usuario &&
      idInformado !== String(sessao.usuario ?? '')
    ) {
      return NextResponse.json(
        { error: 'id_usuario divergente da sessão.' },
        { status: 403 }
      );
    }
    const liga_id = body?.liga_id ?? body?.ligaId ?? null;
    if (liga_id) {
      const erroAuth = await exigirPodeLiga(req, String(liga_id));
      if (erroAuth) return erroAuth;
    }
    if (!pacote) {
      return NextResponse.json(
        {
          error: `Valor inválido. Pacotes disponíveis: ${PACOTES_MOEDAS.map((p) => `R$ ${p.valorBRL}`).join(', ')}.`,
        },
        { status: 400 }
      );
    }

    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;
    const MP_TOKEN = process.env.MP_ACCESS_TOKEN || process.env.MERCADOPAGO_ACCESS_TOKEN;

    if (!SUPABASE_URL || !SERVICE_ROLE || !SITE_URL || !MP_TOKEN) {
      console.error('[pix/create] env faltando', {
        supabase: !!SUPABASE_URL,
        serviceRole: !!SERVICE_ROLE,
        siteUrl: !!SITE_URL,
        mpToken: !!MP_TOKEN,
      });
      return NextResponse.json(
        { error: 'Pagamento Pix ainda não configurado no servidor.' },
        { status: 500 }
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: pedido, error: errInsert } = await supabase
      .from('pix_pedidos')
      .insert({
        id_usuario,
        valor_brl: pacote.valorBRL,
        moedas_credito: pacote.moedas,
        status: 'waiting',
        ...(liga_id ? { liga_id: String(liga_id) } : {}),
      })
      .select('id')
      .single();

    if (errInsert || !pedido?.id) {
      console.error('[pix/create] insert', errInsert?.message);
      return NextResponse.json({ error: 'Falha ao criar pedido.' }, { status: 500 });
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    let charge: Awaited<ReturnType<typeof createPixCharge>>;
    try {
      charge = await createPixCharge({
        valorBRL: pacote.valorBRL,
        descricao: `ProLiga FC — pacote de ${pacote.moedas.toLocaleString('pt-BR')} moedas`,
        pedidoId: pedido.id,
        notificationUrl: `${SITE_URL}/api/pix/webhook`,
        dateOfExpirationISO: expiresAt,
      });
    } catch (e: any) {
      console.error('[pix/create] PSP', e?.message);
      await supabase.from('pix_pedidos').update({ status: 'error' }).eq('id', pedido.id);
      return NextResponse.json({ error: 'Erro ao criar cobrança Pix.' }, { status: 500 });
    }

    const { error: errUpdate } = await supabase
      .from('pix_pedidos')
      .update({
        txid: String(charge.txid ?? ''),
        qr_code: charge.copiaCola || null,
        qr_image_url: charge.qrImageDataUrl || null,
        expiracao: charge.expiresAt || expiresAt,
      })
      .eq('id', pedido.id);

    if (errUpdate) {
      console.error('[pix/create] update', errUpdate.message);
      return NextResponse.json({ error: 'Falha ao salvar dados do Pix.' }, { status: 500 });
    }

    return NextResponse.json({
      pedidoId: pedido.id,
      txid: String(charge.txid ?? ''),
      copiaCola: charge.copiaCola || null,
      qrImageUrl: charge.qrImageDataUrl || null,
      ticketUrl:
        charge.raw?.point_of_interaction?.transaction_data?.ticket_url ?? null,
      expiresAt: charge.expiresAt || expiresAt,
      moedas: pacote.moedas,
      valorBRL: pacote.valorBRL,
    });
  } catch (err: any) {
    console.error('[pix/create] inesperado', err?.message);
    return NextResponse.json({ error: 'Erro inesperado ao criar Pix.' }, { status: 500 });
  }
}
