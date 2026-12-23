// /src/utils/moeda.ts
// Fonte única da taxa e dos pacotes de moedas (cliente e servidor leem daqui,
// pra preço exibido nunca divergir do cobrado/creditado).
export const COINS_PER_BRL = 5_000_000; // R$1 => 5 milhões de moedas

export function brlToMoedas(valorBRL: number) {
  return Math.round(valorBRL * COINS_PER_BRL);
}

export type PacoteMoedas = {
  valorBRL: number;
  bonusPct: number;
  moedas: number;
  destaque?: boolean;
};

function pacote(valorBRL: number, bonusPct: number, destaque = false): PacoteMoedas {
  return {
    valorBRL,
    bonusPct,
    moedas: Math.round(brlToMoedas(valorBRL) * (1 + bonusPct / 100)),
    destaque,
  };
}

// Pacotes oficiais. O servidor só aceita estes valores.
export const PACOTES_MOEDAS: PacoteMoedas[] = [
  pacote(5, 0),
  pacote(10, 0),
  pacote(20, 10, true),
  pacote(50, 15),
  pacote(100, 25),
];

export function pacotePorValor(valorBRL: number): PacoteMoedas | null {
  return PACOTES_MOEDAS.find((p) => p.valorBRL === Number(valorBRL)) ?? null;
}

/**
 * Decisão pura do webhook Pix (testável sem pagamento real):
 * - assinatura inválida/sem segredo => rejeitar (falha fechado)
 * - não pago => ignorar
 * - já pago => idempotente, não credita de novo
 * - pago e pendente => reivindicar (claim) e creditar uma vez
 */
export function decidirWebhookPix(args: {
  assinaturaValida: boolean;
  paid: boolean;
  statusAtual: string | null | undefined;
}): 'rejeitar' | 'ignorar' | 'idempotente' | 'creditar' {
  if (!args.assinaturaValida) return 'rejeitar';
  if (!args.paid) return 'ignorar';
  if (args.statusAtual === 'paid') return 'idempotente';
  return 'creditar';
}

/** Gasto de moedas: só debita com saldo suficiente e valor positivo. */
export function podeGastarMoedas(saldo: number, custo: number): boolean {
  return Number.isFinite(saldo) && Number.isFinite(custo) && custo > 0 && saldo >= custo;
}
