// Teste multa/janela/renovação (espelha src/utils/multa.ts)
const mult=(o)=>{o=Math.floor(Number(o||0));return o<=70?8:o<=74?6:o<=79?5:4}
const multa=(v,o)=>Math.round(Math.max(0,Number(v||0))*mult(o))
const salario=(v)=>Math.round(Math.max(0,Number(v||0))*0.0075)
const divisao=(m,pct)=>{pct=Math.min(100,Math.max(0,Number(pct??100)));const d=Math.round(m*pct/100);return{recebidoDono:d,recebidoSocio:m-d}}
const renovar=(v,o,pct)=>{const novoValor=Math.round(v*(1+pct/100));return{novoValor,novoSalario:salario(novoValor),novaMulta:multa(novoValor,o)}}
const janela=(c,agora=new Date())=>{if(!c)return false;const aberto=!!c.aberto;if(!aberto)return false;if(c?.abre_em&&agora<new Date(c.abre_em))return false;if(c?.fecha_em&&agora>new Date(c.fecha_em))return false;return true}
const bloqueado=(ate,temp)=>Number(ate||0)>0&&Number(ate||0)>=temp
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('≤70 = 8x (10mi → 80mi)',multa(10_000_000,70)===80_000_000)
t('72 = 6x (80mi → 480mi)',multa(80_000_000,72)===480_000_000)
t('74 = 6x, 75 = 5x',mult(74)===6&&mult(75)===5)
t('79 = 5x, 80 = 4x',mult(79)===5&&mult(80)===4)
t('85 = 4x (515mi → 2,06bi)',multa(515_000_000,85)===2_060_000_000)
const d=divisao(480_000_000,80);t('multa fracionada 80/20',d.recebidoDono===384_000_000&&d.recebidoSocio===96_000_000)
const r=renovar(80_000_000,72,25);t('renovação +25%: valor 80→100mi',r.novoValor===100_000_000)
t('renovação: salário 0,75% do novo (750mil)',r.novoSalario===750_000)
t('renovação: multa recalcula 6x100=600mi',r.novaMulta===600_000_000)
t('renovação +5%: 80→84mi',renovar(80_000_000,72,5).novoValor===84_000_000)
t('janela aberta manual',janela({aberto:true})===true)
t('janela fechada manual',janela({aberto:false})===false)
t('janela antes de abrir',janela({aberto:true,abre_em:new Date(Date.now()+86400000).toISOString()})===false)
t('janela depois de fechar',janela({aberto:true,fecha_em:new Date(Date.now()-86400000).toISOString()})===false)
t('sem config janela fechada (estado semeado na criação)',janela(null)===false)
t('renovado bloqueado na temporada',bloqueado(1,1)===true)
t('libera na próxima temporada',bloqueado(1,2)===false)
console.log(`\n${ok}/${total}`);process.exit(ok===total?0:1)
