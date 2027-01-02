// Plataforma ProLiga FC — ligas, regiões e solicitações (lógica pura + tipos)

export const REGIOES = ['Sudeste', 'Sul', 'Nordeste', 'Centro-Oeste', 'Norte'] as const
export type Regiao = (typeof REGIOES)[number]

export const BASES = [
  { id: 'ea_fc', nome: 'EA FC' },
  { id: 'efootball', nome: 'eFootball' },
] as const
export type BaseLiga = (typeof BASES)[number]['id']

export const PLATAFORMAS = [
  { id: 'console_pc', nome: 'Console/PC', emoji: '🎮', descricao: 'Só console x console (e PC): PlayStation, Xbox e PC jogam entre si.' },
  { id: 'mobile', nome: 'Mobile', emoji: '📱', descricao: 'Só celular x celular: Android e iPhone jogam entre si.' },
] as const
export type PlataformaJogo = (typeof PLATAFORMAS)[number]['id']
export const nomePlataforma = (p?: string | null) =>
  PLATAFORMAS.find((x) => x.id === p)?.nome || 'Console/PC'
export const seloPlataforma = (p?: string | null) => {
  const x = PLATAFORMAS.find((y) => y.id === p) || PLATAFORMAS[0]
  return `${x.emoji} ${x.nome}`
}

export type PlataformaLiga = {
  id: string
  nome: string
  base: BaseLiga
  plataforma?: PlataformaJogo | string | null
  regiao: Regiao
  dono_usuario: string
  vagas: number
  total_clubes: number
  preco: number
  descricao?: string | null
  whatsapp_opcional?: string | null
  whatsapp_pagamento?: string | null
  ativa: boolean
  base_id?: string | null
  caixa_inicial?: number | null
  regras?: RegrasLiga | null
  created_at?: string
}

export type PlataformaSolicitacao = {
  id: string
  liga_id: string
  usuario?: string | null
  nome: string
  contato?: string | null
  status: 'pendente' | 'aceita' | 'recusada'
  /** 'acesso' = pede vaga aberta; 'interesse' = liga lotada, quer ser avisado. */
  tipo?: 'acesso' | 'interesse' | string | null
  mensagem?: string | null
  created_at?: string
}

/** Ligas abertas pro carrossel: ativas e com vaga, mais vagas primeiro. */
export function ligasComVagas(ligas: PlataformaLiga[], base?: string): PlataformaLiga[] {
  return ligas
    .filter((l) => l.ativa && Number(l.vagas || 0) > 0 && (!base || l.base === base))
    .sort((a, b) => Number(b.vagas || 0) - Number(a.vagas || 0))
}

/** Link de WhatsApp do ADM da liga (só o número de contato que ele
 * deixou público na liga — nunca o de pagamento). Null sem número válido. */
export function linkWhatsAppAdm(liga: PlataformaLiga, nomeJogador?: string): string | null {
  const digitos = (liga.whatsapp_opcional || '').replace(/\D/g, '')
  if (digitos.length < 10 || digitos.length > 13) return null
  const numero = digitos.startsWith('55') ? digitos : `55${digitos}`
  const texto = `Oi! Sou ${nomeJogador || 'jogador do ProLiga FC'} e tenho interesse na liga ${liga.nome} (${nomeBase(liga.base)}). Vi que ela está sem vagas — se abrir uma, me avisa?`
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

export const nomeBase = (base: string) =>
  BASES.find((b) => b.id === base)?.nome || base

export function filtrarLigas(
  ligas: PlataformaLiga[],
  filtro: { regiao?: string; base?: string; plataforma?: string; busca?: string }
): PlataformaLiga[] {
  const busca = (filtro.busca || '').trim().toLowerCase()
  return ligas.filter((l) => {
    if (!l.ativa) return false
    if (filtro.regiao && filtro.regiao !== 'Todas' && l.regiao !== filtro.regiao) return false
    if (filtro.base && filtro.base !== 'Todas' && l.base !== filtro.base) return false
    if (filtro.plataforma && filtro.plataforma !== 'Todas' && (l.plataforma || 'console_pc') !== filtro.plataforma) return false
    if (busca && !l.nome.toLowerCase().includes(busca)) return false
    return true
  })
}

/** Solicitação duplicada: mesmo login já pendente ou aceito na mesma liga
 * (contato repetido só bloqueia enquanto pendente). Recusada pode pedir de novo. */
export function solicitacaoDuplicada(
  existentes: PlataformaSolicitacao[],
  nova: { liga_id: string; usuario?: string | null; contato?: string | null }
): boolean {
  const usuario = (nova.usuario || '').trim().toLowerCase()
  const contato = (nova.contato || '').replace(/\D/g, '')
  return existentes.some((s) => {
    if (s.liga_id !== nova.liga_id) return false
    if (usuario && s.status !== 'recusada' && (s.usuario || '').trim().toLowerCase() === usuario) return true
    if (contato && s.status === 'pendente' && (s.contato || '').replace(/\D/g, '') === contato) return true
    return false
  })
}

export function validarNovaLiga(dados: {
  nome: string
  base: string
  regiao: string
  vagas: number
  preco: number
  plataforma?: string
}): string | null {
  if (!dados.nome.trim()) return 'Dê um nome pra liga.'
  if (!BASES.some((b) => b.id === dados.base)) return 'Escolha a base: EA FC ou eFootball.'
  if (!REGIOES.includes(dados.regiao as Regiao)) return 'Escolha a região da liga.'
  if (dados.plataforma && !PLATAFORMAS.some((p) => p.id === dados.plataforma)) return 'Escolha a plataforma: Mobile ou Console/PC.'
  if (!Number.isFinite(dados.vagas) || dados.vagas < 0 || dados.vagas > 64)
    return 'Vagas entre 0 e 64.'
  if (!Number.isFinite(dados.preco) || dados.preco < 0) return 'Preço inválido.'
  return null
}

// ── Planos de administrador ──────────────────────────────────────────────
// Preços definidos por Bruno (2027-01-02). O PERÍODO de cobrança ainda não
// foi definido: ele vive na config comercial (plataforma_comercial_config,
// editável pelo adm criador) e, enquanto não houver período + WhatsApp de
// cobrança + cobrança ativa, nenhum pedido é gerado e ninguém é cobrado.
export const PLANOS = [
  { id: 'basico', nome: 'Básico', limiteLigas: 1, precoBRL: 19.9, destaque: 'Pra começar sua primeira liga' },
  { id: 'medio', nome: 'Médio', limiteLigas: 3, precoBRL: 49.9, destaque: 'Pra quem comanda mais de uma resenha' },
  { id: 'premium', nome: 'Premium', limiteLigas: 6, precoBRL: 99.9, destaque: 'Operação completa, até 6 ligas ao mesmo tempo' },
] as const
export type PlanoAdmin = (typeof PLANOS)[number]['id']

/** Plano dos fundadores: acesso vitalício, sem vencimento, teto do Premium. */
export const PLANO_VITALICIO = {
  id: 'vitalicio',
  nome: 'Vitalício (Fundador)',
  limiteLigas: 6,
  precoBRL: 0,
  destaque: 'Acesso vitalício dos 10 primeiros criadores de liga',
} as const

export const planoInfo = (plano?: string | null) =>
  plano === PLANO_VITALICIO.id
    ? PLANO_VITALICIO
    : PLANOS.find((p) => p.id === plano) || PLANOS[0]

export const limiteDoPlano = (plano?: string | null) => planoInfo(plano).limiteLigas

/** Pode criar mais uma liga? Retorna null se pode, ou a mensagem de bloqueio. */
export function bloqueioPlano(plano: string | null | undefined, ligasAtuais: number): string | null {
  const info = planoInfo(plano)
  if (ligasAtuais < info.limiteLigas) return null
  return `Você já tem ${ligasAtuais} de ${info.limiteLigas} liga(s) do plano ${info.nome}. Faça upgrade do plano pra criar outra liga simultânea.`
}

export type PlataformaBase = {
  id: string
  dono_usuario: string
  base: BaseLiga
  nome: string
  total_jogadores: number
  created_at?: string
}

// ── Criação de liga: clubes, caixa e presets de regulamento ─────────────
export const CLUBES_MIN = 4
export const CLUBES_MAX = 32
export const CLUBES_PRESETS = [8, 12, 16, 20] as const
export const CAIXA_PRESETS = [500_000_000, 1_000_000_000, 1_600_000_000, 2_000_000_000, 2_300_000_000] as const
export const CAIXA_PADRAO = 1_600_000_000
/**
 * Caixa pra montar elenco de 22 atletas overall 71 (22 × R$ 71 mi da tabela
 * precoOverall.ts = R$ 1,562 bi) E ainda sobrar liquidez pra mercado/multa/
 * leilão (~R$ 700 mi, o patamar dos clubes eFootball). Abaixo disso o clube
 * nasce sem fôlego: foi o que inviabilizou a economia EA FC no teste
 * ponta a ponta de 2027-01-01 (caixa 1,6 bi, sobra de ~38 mi).
 */
export const CAIXA_MIN_ELENCO = 22 * 71_000_000 + 700_000_000

export type RegrasLiga = {
  preset: string
  mercadoOverallMax: number
  leilaoSegundos: number
  roubo: boolean
  direitosFracionados: boolean
  premiacaoMultiplicador: number
  jurosBancoMultiplicador: number
  limiteElenco: number
}

export const PRESETS_REGULAMENTO: { id: string; nome: string; emoji: string; descricao: string; regras: Omit<RegrasLiga, 'preset'> }[] = [
  {
    id: 'classica', nome: 'Clássica', emoji: '🏆',
    descricao: 'O equilíbrio da casa: mercado até 71, leilão de 90s, direitos fracionados e premiação padrão.',
    regras: { mercadoOverallMax: 71, leilaoSegundos: 90, roubo: false, direitosFracionados: true, premiacaoMultiplicador: 1, jurosBancoMultiplicador: 1, limiteElenco: 25 },
  },
  {
    id: 'resenha', nome: 'Resenha', emoji: '🥷',
    descricao: 'Bagunça organizada: roubo ligado, leilão rápido de 60s, mercado aberto até 75 e premiação 50% maior.',
    regras: { mercadoOverallMax: 75, leilaoSegundos: 60, roubo: true, direitosFracionados: true, premiacaoMultiplicador: 1.5, jurosBancoMultiplicador: 0.8, limiteElenco: 28 },
  },
  {
    id: 'profissional', nome: 'Profissional', emoji: '📋',
    descricao: 'Realista e enxuta: sem roubo, mercado até 70, leilão de 120s, premiação menor e juros padrão.',
    regras: { mercadoOverallMax: 70, leilaoSegundos: 120, roubo: false, direitosFracionados: true, premiacaoMultiplicador: 0.8, jurosBancoMultiplicador: 1, limiteElenco: 23 },
  },
]

export const regrasDoPreset = (id: string): RegrasLiga => {
  const p = PRESETS_REGULAMENTO.find((x) => x.id === id) || PRESETS_REGULAMENTO[0]
  return { preset: p.id, ...p.regras }
}

export const nomePreset = (id?: string | null) =>
  PRESETS_REGULAMENTO.find((p) => p.id === id)?.nome || 'Clássica'

export function resumoRegras(r?: Partial<RegrasLiga> | null): string {
  const regras = { ...regrasDoPreset(r?.preset || 'classica'), ...(r || {}) }
  return `${nomePreset(regras.preset)} · mercado até ${regras.mercadoOverallMax} · leilão ${regras.leilaoSegundos}s · roubo ${regras.roubo ? 'ligado' : 'desligado'} · direitos ${regras.direitosFracionados ? 'fracionados' : '100%'} · premiação ×${regras.premiacaoMultiplicador} · elenco até ${regras.limiteElenco}`
}

export function validarClubesCaixa(clubes: number, caixa: number): string | null {
  if (!Number.isInteger(clubes) || clubes < CLUBES_MIN || clubes > CLUBES_MAX)
    return `Quantidade de clubes entre ${CLUBES_MIN} e ${CLUBES_MAX}.`
  if (clubes % 2 !== 0)
    return 'Use quantidade par de clubes pra tabela fechar rodada completa sem time de folga toda semana.'
  if (!Number.isFinite(caixa) || caixa <= 0) return 'Caixa inicial precisa ser maior que zero.'
  return null
}

export const avisoCaixa = (caixa: number): string | null =>
  caixa < CAIXA_MIN_ELENCO
    ? `Atenção: montar 22 atletas overall 71 consome R$ 1,56 bi; com esse caixa sobra pouco pra mercado, multa e leilão (recomendado ≈ R$ ${(CAIXA_MIN_ELENCO / 1e9).toFixed(2).replace('.', ',')} bi). Dá pra criar assim mesmo, mas o clube nasce sem liquidez.`
    : null
