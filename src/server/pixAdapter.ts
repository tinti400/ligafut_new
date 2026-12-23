// /src/server/pixAdapter.ts
import { MercadoPagoConfig, Payment } from 'mercadopago';
import { verificarAssinaturaWebhookMP } from '@/utils/pixAssinatura';

export type PixCharge = {
  txid: string;
  copiaCola: string;     // BR Code (Pix copia e cola)
  qrImageDataUrl?: string;
  expiresAt?: string;    // ISO
  raw?: any;
};

type CreateArgs = {
  valorBRL: number;
  descricao: string;
  pedidoId: string; // nosso id em pix_pedidos
  notificationUrl: string;
  payer?: { email?: string; first_name?: string; last_name?: string };
  // opcional: override de expiração (ISO); se não enviar, usamos 10 min
  dateOfExpirationISO?: string;
};

const mpClient = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN! });

export async function createPixCharge(args: CreateArgs): Promise<PixCharge> {
  const payment = new Payment(mpClient);

  // expiração: 10 minutos por padrão (ajuste ao seu negócio)
  const expiresAt =
    args.dateOfExpirationISO ||
    new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const result = await payment.create({
    body: {
      transaction_amount: Number(args.valorBRL),
      description: args.descricao,
      payment_method_id: 'pix',
      payer: {
        email: args.payer?.email || 'comprador@example.com',
        first_name: args.payer?.first_name,
        last_name: args.payer?.last_name,
      },
      notification_url: args.notificationUrl,
      external_reference: args.pedidoId,       // volta no GET do pagamento
      date_of_expiration: expiresAt,           // default é 24h; aqui deixei 10min
    },
  });

  const txid = String(result.id);
  const tdata = (result as any).point_of_interaction?.transaction_data;

  return {
    txid,
    copiaCola: tdata?.qr_code || '',
    qrImageDataUrl: tdata?.qr_code_base64 ? `data:image/png;base64,${tdata.qr_code_base64}` : undefined,
    expiresAt: (result as any).date_of_expiration || expiresAt,
    raw: result,
  };
}

// -------- Webhook --------

export async function parseWebhookAndGetStatus(req: Request): Promise<{
  pedidoId?: string;
  txid?: string;
  paid: boolean;
  assinaturaValida: boolean;
  raw: any;
}> {
  const signature = req.headers.get('x-signature');
  const requestId = req.headers.get('x-request-id');
  const body = await req.json().catch(() => ({} as any));

  // notificação típica: { type: 'payment', data: { id: '...'} }
  if (body?.type === 'payment' && body?.data?.id) {
    // Falha fechado: sem MP_WEBHOOK_SECRET ou assinatura errada, rejeita.
    const ok = verificarAssinaturaWebhookMP({
      signature,
      requestId,
      dataId: body.data.id,
      secret: process.env.MP_WEBHOOK_SECRET,
    });
    if (!ok) {
      return { paid: false, assinaturaValida: false, raw: { error: 'invalid_signature' } };
    }

    const payment = new Payment(mpClient);
    const p = await payment.get({ id: String(body.data.id) });

    return {
      pedidoId: (p as any).external_reference || undefined,
      txid: String(p.id),
      paid: p.status === 'approved',
      assinaturaValida: true,
      raw: p,
    };
  }

  // fallback (outras notificações)
  return { paid: false, assinaturaValida: false, raw: body };
}
