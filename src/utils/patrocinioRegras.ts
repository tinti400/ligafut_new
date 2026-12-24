// Regras puras de patrocínios (testáveis).
// Assinatura inicial credita o valor fixo total uma vez.
// Troca de patrocinador NÃO credita de novo (fecha o farm de delta):
// trocar só muda os bônus futuros; downgrade não devolve nem cobra.
export function deltaAssinatura(args: { totalNovo: number; jaTinhaPatrocinio: boolean }): number {
  if (args.jaTinhaPatrocinio) return 0
  return Math.max(0, Math.round(args.totalNovo))
}
export function bonusPorPosicao(posicao: number, tipo?: string | null): number {
  if (tipo === 'lider' && posicao === 1) return 10_000_000
  if (tipo === 'g4' && posicao >= 1 && posicao <= 4) return 6_000_000
  if (tipo === 'z4' && posicao >= 17) return 3_000_000
  return 0
}
export function bonusDesempenho(args: {
  beneficio?: string | null
  valorFixo: number
  golsPro: number
  golsContra: number
  posicao: number
  bonusPosicao?: string | null
}): number {
  const tipo = args.golsPro > args.golsContra ? 'vitoria' : args.golsPro === args.golsContra ? 'empate' : 'derrota'
  let valor = 0
  if (args.beneficio === tipo) valor += Number(args.valorFixo || 0)
  valor += bonusPorPosicao(args.posicao, args.bonusPosicao)
  return valor
}

/** 3 opções por categoria (desenho do Bruno, 2026-12-24):
 *  Master: A fixo maior + desempenho no campeonato; B fixo médio + bônus
 *  grande; C fixo menor + desempenho + título.
 *  Secundário e Material: benefícios de jogo, não só dinheiro. */
export type OpcaoPatrocinio = {
  nome: string; categoria: 'master' | 'fornecedor' | 'secundario'; perfil: 'A' | 'B' | 'C'
  valor_fixo: number; beneficio: string; regra: Record<string, any>
}
export const OPCOES_PATROCINIO: OpcaoPatrocinio[] = [
  { nome: 'GlobalBank', categoria: 'master', perfil: 'A', valor_fixo: 55_000_000, beneficio: 'Fixo maior + bônus por desempenho no campeonato', regra: { perfil: 'A', por_posicao_top4: 1_500_000, por_lider: 1_000_000 } },
  { nome: 'Titan Energy', categoria: 'master', perfil: 'B', valor_fixo: 30_000_000, beneficio: 'Fixo médio + bônus grande por vitória e gol', regra: { perfil: 'B', por_vitoria: 3_500_000, por_gol: 500_000 } },
  { nome: 'PrimeTel', categoria: 'master', perfil: 'C', valor_fixo: 20_000_000, beneficio: 'Fixo menor + desempenho e bônus forte por título', regra: { perfil: 'C', por_posicao_top4: 1_000_000, bonus_titulo: 40_000_000 } },
  { nome: 'SportMax', categoria: 'fornecedor', perfil: 'A', valor_fixo: 18_000_000, beneficio: 'Protege +1 jogador no Evento Roubo (4 protegidos)', regra: { perfil: 'A', protecao_roubo_extra: 1 } },
  { nome: 'VictoryWear', categoria: 'fornecedor', perfil: 'B', valor_fixo: 15_000_000, beneficio: 'Moral do elenco +6 e bônus por clean sheet', regra: { perfil: 'B', moral_elenco_bonus: 6, por_clean_sheet: 500_000 } },
  { nome: 'ProGear', categoria: 'fornecedor', perfil: 'C', valor_fixo: 12_000_000, beneficio: 'Desconto de 25% no upgrade do estádio', regra: { perfil: 'C', desconto_upgrade_estadio_pct: 0.25 } },
  { nome: 'FastDelivery', categoria: 'secundario', perfil: 'A', valor_fixo: 14_000_000, beneficio: 'Bilheteria +15% nos jogos em casa', regra: { perfil: 'A', bilheteria_pct: 0.15 } },
  { nome: 'MediaPlus', categoria: 'secundario', perfil: 'B', valor_fixo: 10_000_000, beneficio: 'Moral da torcida +8 permanente', regra: { perfil: 'B', moral_torcida_bonus: 8 } },
  { nome: 'EcoFoods', categoria: 'secundario', perfil: 'C', valor_fixo: 8_000_000, beneficio: 'Desconto de 10% na folha salarial por jogo', regra: { perfil: 'C', desconto_salario_pct: 0.10 } },
]

/** Benefícios não-monetários somados das regras dos contratos do clube. */
export function beneficiosPatrocinio(regras: any[]) {
  const soma = (campo: string) => (regras || []).reduce((a, r) => a + (Number(r?.[campo]) || 0), 0)
  return {
    protecaoRouboExtra: soma('protecao_roubo_extra'),
    moralTorcidaBonus: soma('moral_torcida_bonus'),
    moralElencoBonus: soma('moral_elenco_bonus'),
    bilheteriaPct: soma('bilheteria_pct'),
    descontoSalarioPct: Math.min(0.5, soma('desconto_salario_pct')),
    descontoUpgradeEstadioPct: Math.min(0.5, soma('desconto_upgrade_estadio_pct')),
    bonusTitulo: soma('bonus_titulo'),
  }
}

/** Bônus de patrocínio de um jogo, pela regra do contrato. */
export function bonusPatrocinioJogo(regra: any, args: { golsPro: number; golsContra: number; posicao?: number | null; moralTorcida?: number | null }) {
  const r = regra || {}
  let total = 0; const partes: string[] = []
  const vitoria = args.golsPro > args.golsContra
  if (vitoria && r.por_vitoria) { total += Number(r.por_vitoria); partes.push('vitória') }
  if (args.golsPro && r.por_gol) { total += Number(r.por_gol) * args.golsPro; partes.push(`${args.golsPro} gol(s)`) }
  if (args.golsContra === 0 && r.por_clean_sheet) { total += Number(r.por_clean_sheet); partes.push('clean sheet') }
  if (r.por_posicao_top4 && args.posicao && args.posicao <= 4) { total += Number(r.por_posicao_top4); partes.push('top 4') }
  if (r.por_lider && args.posicao === 1) { total += Number(r.por_lider); partes.push('líder') }
  if (r.por_moral_torcida && (args.moralTorcida ?? 0) >= Number(r.por_moral_torcida.min ?? 70)) { total += Number(r.por_moral_torcida.valor); partes.push('moral da torcida') }
  return { total, partes }
}
