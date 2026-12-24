// Espelha OPCOES_PATROCINIO + bonusPatrocinioJogo + beneficiosPatrocinio
const bonus=(r,a)=>{let t=0;const v=a.gp>a.gc
 if(v&&r.por_vitoria)t+=r.por_vitoria
 if(a.gp&&r.por_gol)t+=r.por_gol*a.gp
 if(a.gc===0&&r.por_clean_sheet)t+=r.por_clean_sheet
 if(r.por_posicao_top4&&a.pos&&a.pos<=4)t+=r.por_posicao_top4
 if(r.por_lider&&a.pos===1)t+=r.por_lider
 if(r.por_moral_torcida&&(a.moral??0)>=r.por_moral_torcida.min)t+=r.por_moral_torcida.valor
 return t}
const beneficios=(regras)=>{const soma=c=>regras.reduce((a,r)=>a+(Number(r?.[c])||0),0)
 return{protecaoRouboExtra:soma('protecao_roubo_extra'),moralTorcidaBonus:soma('moral_torcida_bonus'),moralElencoBonus:soma('moral_elenco_bonus'),bilheteriaPct:soma('bilheteria_pct'),descontoSalarioPct:Math.min(.5,soma('desconto_salario_pct')),descontoUpgradeEstadioPct:Math.min(.5,soma('desconto_upgrade_estadio_pct')),bonusTitulo:soma('bonus_titulo')}}
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('Master A líder top4 = 2,5mi',bonus({por_posicao_top4:1_500_000,por_lider:1_000_000},{gp:0,gc:1,pos:1})===2_500_000)
t('Master A 3º = 1,5mi',bonus({por_posicao_top4:1_500_000,por_lider:1_000_000},{gp:0,gc:1,pos:3})===1_500_000)
t('Master B vitória 2x1 bônus grande = 4,5mi',bonus({por_vitoria:3_500_000,por_gol:500_000},{gp:2,gc:1})===4_500_000)
t('Master C top4 = 1mi',bonus({por_posicao_top4:1_000_000,bonus_titulo:40_000_000},{gp:1,gc:1,pos:4})===1_000_000)
t('Material B clean sheet',bonus({moral_elenco_bonus:6,por_clean_sheet:500_000},{gp:1,gc:0})===500_000)
const b=beneficios([{protecao_roubo_extra:1},{bilheteria_pct:.15},{desconto_salario_pct:.10}])
t('proteção roubo +1 (4 total)',b.protecaoRouboExtra===1)
t('bilheteria +15%',b.bilheteriaPct===.15)
t('folha -10%',b.descontoSalarioPct===.10)
t('moral torcida +8 / elenco +6',beneficios([{moral_torcida_bonus:8},{moral_elenco_bonus:6}]).moralTorcidaBonus===8)
t('upgrade estádio -25%',beneficios([{desconto_upgrade_estadio_pct:.25}]).descontoUpgradeEstadioPct===.25)
t('bônus título 40mi',beneficios([{bonus_titulo:40_000_000}]).bonusTitulo===40_000_000)
console.log(`\n${ok}/${total}`);process.exit(ok===total?0:1)
