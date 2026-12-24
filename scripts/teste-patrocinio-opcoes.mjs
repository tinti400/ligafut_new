// Espelha OPCOES_PATROCINIO + bonusPatrocinioJogo
const bonus=(r,a)=>{let t=0;const v=a.gp>a.gc
 if(v&&r.por_vitoria)t+=r.por_vitoria
 if(a.gp&&r.por_gol)t+=r.por_gol*a.gp
 if(a.gc===0&&r.por_clean_sheet)t+=r.por_clean_sheet
 if(r.por_posicao_top4&&a.pos&&a.pos<=4)t+=r.por_posicao_top4
 if(r.por_moral_torcida&&(a.moral??0)>=r.por_moral_torcida.min)t+=r.por_moral_torcida.valor
 return t}
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('A sem bônus',bonus({perfil:'A'},{gp:3,gc:0,pos:1,moral:90})===0)
t('B master vitória 2x1 = 2,6mi',bonus({por_vitoria:2_000_000,por_gol:300_000},{gp:2,gc:1})===2_600_000)
t('B derrota com gol paga gol',bonus({por_vitoria:2_000_000,por_gol:300_000},{gp:1,gc:2})===300_000)
t('C top4+moral',bonus({por_posicao_top4:1_500_000,por_moral_torcida:{min:70,valor:1_000_000}},{gp:0,gc:0,pos:3,moral:75})===2_500_000)
t('C fora top4 moral baixa zero',bonus({por_posicao_top4:1_500_000,por_moral_torcida:{min:70,valor:1_000_000}},{gp:0,gc:1,pos:6,moral:50})===0)
t('clean sheet fornecedor B',bonus({por_vitoria:1_000_000,por_clean_sheet:500_000},{gp:1,gc:0})===1_500_000)
console.log(`\n${ok}/${total}`);process.exit(ok===total?0:1)
