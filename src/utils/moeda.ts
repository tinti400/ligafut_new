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

/** WhatsApp do ADM: só dígitos, com DDI 55 quando vier número brasileiro sem DDI. */
export function normalizarWhatsApp(numero: string | null | undefined): string {
  const digitos = String(numero || '').replace(/\D/g, '')
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`
  return digitos
}

export function whatsappValido(numero: string | null | undefined): boolean {
  const n = normalizarWhatsApp(numero)
  return n.length >= 12 && n.length <= 13
}

/** Exibição amigável: (11) 95117-8128 */
export function formatarTelefone(numero: string | null | undefined): string {
  let d = String(numero || '').replace(/\D/g, '')
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return String(numero || '')
}

/** Mensagem pronta que o cliente manda pro WhatsApp do ADM da liga. */
export function mensagemCompraMoedas(args: {
  liga?: string | null
  clube?: string | null
  usuario?: string | null
  valorBRL: number
  moedas: number
  codigo: string
}): string {
  return [
    '🪙 *Quero comprar moedas — ProLiga FC*',
    args.liga ? `🏆 Liga: ${args.liga}` : '',
    args.clube ? `⚽ Clube: ${args.clube}` : '',
    args.usuario ? `👤 Usuário: @${args.usuario}` : '',
    `📦 Pacote: R$ ${Number(args.valorBRL).toFixed(2).replace('.', ',')} = ${args.moedas.toLocaleString('pt-BR')} moedas`,
    `🧾 Código do pedido: ${args.codigo}`,
    '',
    'Vou fazer a transferência e te mando o comprovante aqui. Valida pra mim, por favor! 🙏',
  ].filter(Boolean).join('\n')
}

export function linkWhatsAppMoedas(numeroAdm: string, mensagem: string): string {
  return `https://wa.me/${normalizarWhatsApp(numeroAdm)}?text=${encodeURIComponent(mensagem)}`
}

/** Só dono da liga (ou master 'adm') valida; pedido já resolvido não credita de novo. */
export function decidirValidacaoPedido(args: {
  statusAtual: string | null | undefined
  validador: string | null | undefined
  donoLiga: string | null | undefined
}): 'validar' | 'idempotente' | 'sem-permissao' {
  const v = String(args.validador || '').trim().toLowerCase()
  const dono = String(args.donoLiga || '').trim().toLowerCase()
  if (!v || (v !== dono && v !== 'adm')) return 'sem-permissao'
  if (args.statusAtual !== 'pendente') return 'idempotente'
  return 'validar'
}
