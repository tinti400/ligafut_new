// Comercial ProLiga FC — planos de ADM, pedido manual Pix/WhatsApp e
// fundadores (lógica pura; o servidor espelha preços/regras nas RPCs de
// scripts/migracao-comercial-planos-fundadores.sql — preço nunca vem do
// cliente, igual ao fluxo de moedas).
//
// Regras de Bruno (2027-01-02):
// - Básico R$ 19,90/1 liga · Médio R$ 49,90/3 · Premium R$ 99,90/6.
// - Período NÃO definido: configurável pelo adm criador (periodo_dias).
//   Sem período + WhatsApp de cobrança + cobrança ativa, não gera pedido
//   e ninguém é cobrado.
// - 10 primeiros criadores de liga = fundadores, acesso vitalício.
import { PLANOS, PLANO_VITALICIO, planoInfo } from './plataforma'
import { linkWhatsAppMoedas } from './moeda'

export const FUNDADOR_VAGAS_PADRAO = 10

export type ComercialConfig = {
  periodo_dias: number | null
  cobranca_ativa: boolean
  /** Só vem preenchido quando a cobrança está ativa (não vaza antes). */
  whatsapp_cobranca: string | null
  fundador_ativo: boolean
  fundador_vagas: number
  fundador_preenchidas: number
  fundador_restantes: number
}

export type PlanoPedido = {
  id: string
  codigo: string
  usuario: string
  plano: string
  valor_brl: number
  periodo_dias: number | null
  status: 'pendente' | 'pago' | 'recusado' | 'cancelado'
  vencimento_resultante?: string | null
  created_at: string
  validado_em?: string | null
}

export type AssinaturaAdmin = {
  plano?: string | null
  plano_vencimento?: string | null
  plano_ativado_em?: string | null
  fundador?: boolean | null
  fundador_numero?: number | null
  fundador_em?: string | null
}

export const formatarBRL = (v: number) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "período a definir" enquanto Bruno não fechar; depois, os dias reais. */
export function rotuloPeriodo(periodoDias: number | null | undefined): string {
  if (!periodoDias || periodoDias <= 0) return 'período a definir'
  return periodoDias === 1 ? 'válido por 1 dia após a validação' : `válido por ${periodoDias} dias após a validação`
}

/** Cobrança só existe com os três: ativa + período + WhatsApp válido. */
export function cobrancaPronta(config: Partial<ComercialConfig> | null | undefined): boolean {
  if (!config?.cobranca_ativa) return false
  if (!config.periodo_dias || config.periodo_dias <= 0) return false
  const digitos = String(config.whatsapp_cobranca || '').replace(/\D/g, '')
  return digitos.length >= 12 && digitos.length <= 13
}

export type StatusPlano =
  | { tipo: 'vitalicio'; rotulo: string }
  | { tipo: 'ativo_sem_vencimento'; rotulo: string }
  | { tipo: 'ativo'; rotulo: string; vencimento: Date }
  | { tipo: 'vencido'; rotulo: string; vencimento: Date }

/**
 * Status honesto do plano:
 * - fundador/vitalício: sem vencimento, pra sempre.
 * - vencimento nulo (plano liberado manualmente/legado): ativo sem
 *   vencimento — NÃO inventa data nem derruba quem já estava liberado.
 * - vencimento futuro: ativo até a data.
 * - vencimento passado: vencido (novas ligas caem no limite do Básico;
 *   liga existente nenhuma é apagada).
 */
export function statusPlano(assinatura: AssinaturaAdmin | null | undefined, agora = new Date()): StatusPlano {
  if (assinatura?.fundador || assinatura?.plano === PLANO_VITALICIO.id) {
    const numero = assinatura?.fundador_numero
    return { tipo: 'vitalicio', rotulo: numero ? `Fundador nº ${numero} · acesso vitalício` : 'Acesso vitalício' }
  }
  const venc = assinatura?.plano_vencimento ? new Date(assinatura.plano_vencimento) : null
  if (!venc || Number.isNaN(venc.getTime())) {
    return { tipo: 'ativo_sem_vencimento', rotulo: 'Ativo · sem vencimento definido' }
  }
  const data = venc.toLocaleDateString('pt-BR')
  if (venc.getTime() >= agora.getTime()) {
    return { tipo: 'ativo', rotulo: `Ativo até ${data}`, vencimento: venc }
  }
  return { tipo: 'vencido', rotulo: `Venceu em ${data} — renove pra voltar ao limite do plano`, vencimento: venc }
}

/** Plano que vale pro limite de ligas: vencido cai pro Básico. */
export function planoEfetivo(assinatura: AssinaturaAdmin | null | undefined, agora = new Date()): string {
  const plano = assinatura?.plano || 'basico'
  return statusPlano(assinatura, agora).tipo === 'vencido' ? 'basico' : plano
}

/** Vencimento ao validar: estende do vencimento atual se ele for futuro. */
export function calcularVencimento(
  vencimentoAtual: string | null | undefined,
  periodoDias: number,
  agora = new Date()
): Date {
  const atual = vencimentoAtual ? new Date(vencimentoAtual) : null
  const base = atual && !Number.isNaN(atual.getTime()) && atual.getTime() > agora.getTime() ? atual : agora
  return new Date(base.getTime() + periodoDias * 24 * 60 * 60 * 1000)
}

/** Vagas restantes honestas: nunca negativa, nunca inventa preenchida. */
export function vagasFundadorRestantes(vagas: number, preenchidas: number): number {
  return Math.max(0, Math.floor(vagas || 0) - Math.max(0, Math.floor(preenchidas || 0)))
}

/** Mensagem pronta pro WhatsApp do adm criador (mesmo padrão das moedas). */
export function mensagemPedidoPlano(args: {
  usuario?: string | null
  plano: string
  valorBRL: number
  periodoDias: number | null
  codigo: string
}): string {
  const info = planoInfo(args.plano)
  return [
    '👑 *Quero assinar um plano de ADM — ProLiga FC*',
    args.usuario ? `👤 Usuário: @${args.usuario}` : '',
    `📦 Plano: ${info.nome} (${info.limiteLigas} liga(s) simultânea(s))`,
    `💰 Valor: ${formatarBRL(args.valorBRL)} · ${rotuloPeriodo(args.periodoDias)}`,
    `🧾 Código do pedido: ${args.codigo}`,
    '',
    'Vou fazer o Pix e te mando o comprovante aqui. Valida pra mim, por favor! 🙏',
  ].filter(Boolean).join('\n')
}

export const linkWhatsAppPlano = linkWhatsAppMoedas

/** Só o adm criador valida; pedido resolvido não ativa de novo. */
export function decidirValidacaoPlano(args: {
  statusAtual: string | null | undefined
  ehCriador: boolean
}): 'validar' | 'idempotente' | 'sem-permissao' {
  if (!args.ehCriador) return 'sem-permissao'
  if (args.statusAtual !== 'pendente') return 'idempotente'
  return 'validar'
}

export const precoPlano = (plano: string): number | null =>
  PLANOS.find((p) => p.id === plano)?.precoBRL ?? null
