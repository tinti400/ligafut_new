// Espelha patrocinioRegras + custo/capacidade do estádio
const delta=(totalNovo,ja)=>ja?0:Math.max(0,Math.round(totalNovo))
const bonusPos=(p,t)=>t==='lider'&&p===1?10_000_000:t==='g4'&&p>=1&&p<=4?6_000_000:t==='z4'&&p>=17?3_000_000:0
const custo=n=>Math.round(45_000_000*Math.pow(1.32,n-1)/1_000_000)*1_000_000
const cap=(c)=>Math.round(c*1.12)
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('assinatura inicial credita fixo',delta(60_000_000,false)===60_000_000)
t('troca não credita de novo (anti-farm)',delta(90_000_000,true)===0)
t('bônus líder',bonusPos(1,'lider')===10_000_000)
t('bônus G4 fora do G4 zero',bonusPos(5,'g4')===0)
t('custo upgrade nível 1',custo(1)===45_000_000)
t('custo sobe por nível',custo(2)>custo(1)&&custo(3)>custo(2))
t('capacidade +12%',cap(18000)===20160)
console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
