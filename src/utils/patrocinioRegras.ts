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

/** 3 opções por categoria (Bruno, 2026-12-24): A fixo alto sem bônus;
 *  B fixo menor + bônus vitória/gol; C fixo menor + bônus posição/moral. */
export type OpcaoPatrocinio = {
  nome: string; categoria: 'master' | 'fornecedor' | 'secundario'; perfil: 'A' | 'B' | 'C'
  valor_fixo: number; beneficio: string; regra: Record<string, any>
}
export const OPCOES_PATROCINIO: OpcaoPatrocinio[] = [
  { nome: 'GlobalBank', categoria: 'master', perfil: 'A', valor_fixo: 60_000_000, beneficio: 'Fixo alto, sem bônus', regra: { perfil: 'A' } },
  { nome: 'Titan Energy', categoria: 'master', perfil: 'B', valor_fixo: 35_000_000, beneficio: 'Fixo + bônus por vitória e gol', regra: { perfil: 'B', por_vitoria: 2_000_000, por_gol: 300_000 } },
  { nome: 'PrimeTel', categoria: 'master', perfil: 'C', valor_fixo: 30_000_000, beneficio: 'Fixo + bônus por posição e moral da torcida', regra: { perfil: 'C', por_posicao_top4: 1_500_000, por_moral_torcida: { min: 70, valor: 1_000_000 }, bonus_titulo: 20_000_000 } },
  { nome: 'SportMax', categoria: 'fornecedor', perfil: 'A', valor_fixo: 30_000_000, beneficio: 'Fixo alto, sem bônus', regra: { perfil: 'A' } },
  { nome: 'VictoryWear', categoria: 'fornecedor', perfil: 'B', valor_fixo: 18_000_000, beneficio: 'Fixo + bônus por vitória e clean sheet', regra: { perfil: 'B', por_vitoria: 1_000_000, por_clean_sheet: 500_000 } },
  { nome: 'ProGear', categoria: 'fornecedor', perfil: 'C', valor_fixo: 15_000_000, beneficio: 'Fixo + bônus por posição e moral da torcida', regra: { perfil: 'C', por_posicao_top4: 800_000, por_moral_torcida: { min: 70, valor: 500_000 }, bonus_titulo: 10_000_000 } },
  { nome: 'FastDelivery', categoria: 'secundario', perfil: 'A', valor_fixo: 20_000_000, beneficio: 'Fixo alto, sem bônus', regra: { perfil: 'A' } },
  { nome: 'MediaPlus', categoria: 'secundario', perfil: 'B', valor_fixo: 12_000_000, beneficio: 'Fixo + bônus por gol e vitória', regra: { perfil: 'B', por_gol: 200_000, por_vitoria: 600_000 } },
  { nome: 'EcoFoods', categoria: 'secundario', perfil: 'C', valor_fixo: 10_000_000, beneficio: 'Fixo + bônus por posição e moral da torcida', regra: { perfil: 'C', por_posicao_top4: 500_000, por_moral_torcida: { min: 70, valor: 400_000 }, bonus_titulo: 6_000_000 } },
]

/** Bônus de patrocínio de um jogo, pela regra do contrato. */
export function bonusPatrocinioJogo(regra: any, args: { golsPro: number; golsContra: number; posicao?: number | null; moralTorcida?: number | null }) {
  const r = regra || {}
  let total = 0; const partes: string[] = []
  const vitoria = args.golsPro > args.golsContra
  if (vitoria && r.por_vitoria) { total += Number(r.por_vitoria); partes.push('vitória') }
  if (args.golsPro && r.por_gol) { total += Number(r.por_gol) * args.golsPro; partes.push(`${args.golsPro} gol(s)`) }
  if (args.golsContra === 0 && r.por_clean_sheet) { total += Number(r.por_clean_sheet); partes.push('clean sheet') }
  if (r.por_posicao_top4 && args.posicao && args.posicao <= 4) { total += Number(r.por_posicao_top4); partes.push('top 4') }
  if (r.por_moral_torcida && (args.moralTorcida ?? 0) >= Number(r.por_moral_torcida.min ?? 70)) { total += Number(r.por_moral_torcida.valor); partes.push('moral da torcida') }
  return { total, partes }
}
