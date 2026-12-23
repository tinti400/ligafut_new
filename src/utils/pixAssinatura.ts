// Verificação da assinatura do webhook do Mercado Pago (HMAC SHA-256).
// Falha FECHADO: sem segredo, sem header ou assinatura errada => inválida.
import crypto from 'crypto';

function parseSignatureHeader(sigHeader: string | null) {
  if (!sigHeader) return {} as Record<string, string>;
  const out: Record<string, string> = {};
  for (const part of sigHeader.split(',').map((s) => s.trim())) {
    const [k, v] = part.split('=');
    if (k && v) out[k] = v;
  }
  return out;
}

export function assinarWebhookMP(args: {
  secret: string;
  dataId: string | number;
  requestId: string;
  ts: string;
}): string {
  const manifest = `id:${args.dataId};request-id:${args.requestId};ts:${args.ts};`;
  return crypto.createHmac('sha256', args.secret).update(manifest).digest('hex');
}

export function verificarAssinaturaWebhookMP(args: {
  signature: string | null;
  requestId: string | null;
  dataId: string | number | undefined;
  secret?: string;
}): boolean {
  const { signature, requestId, dataId, secret } = args;
  if (!secret || !signature || !requestId || dataId === undefined || dataId === null || dataId === '') {
    return false;
  }
  const { ts, v1 } = parseSignatureHeader(signature);
  if (!ts || !v1) return false;
  const esperado = assinarWebhookMP({ secret, dataId, requestId, ts });
  const a = Buffer.from(v1);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
