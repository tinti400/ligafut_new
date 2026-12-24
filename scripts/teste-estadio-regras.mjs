// Teste estádio enxuto (espelha src/utils/estadioRegras.ts)
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const cap=n=>Math.round(18000*Math.pow(1.12,clamp(Math.round(n||1),1,10)-1))
const custo=n=>Math.round(45_000_000*Math.pow(1.32,clamp(Math.round(n||1),1,10)-1)/1_000_000)*1_000_000
const ref=n=>80+(clamp(Math.round(n||1),1,10)-1)*10
function fase({moral=50,pos=null,total=8,recentes=[]}={}){
  const forma=recentes.length?recentes.reduce((a,r)=>a+(r==='V'?3:r==='E'?1:0),0)/(recentes.length*3):0.5
  const notaPos=pos==null?0.5:1-(clamp(pos,1,total)-1)/(total-1)
  return clamp(0.45*(clamp(moral,0,100)/100)+0.3*notaPos+0.25*forma,0,1)
}
function sim(nivel,preco,f){
  const c=cap(nivel),r=ref(nivel),d=0.25+0.7*f,om=0.45+0.53*f
  const p=clamp(Math.round(preco),20,300)
  const occ=x=>clamp(d*Math.pow(r/x,1.6),0.03,om)
  const renda=x=>Math.min(8_000_000,Math.round(c*occ(x)*x))
  const ideal=clamp(Math.round(r*Math.pow(d/om,1/1.6)/5)*5,20,300)
  return {cap:c,occ:occ(p),pub:Math.round(c*occ(p)),renda:renda(p),ideal,rendaIdeal:renda(ideal)}
}
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}

// capacidade e upgrade
t('capacidade nível 1 = 18.000',cap(1)===18000)
t('capacidade nível 10 ≈ 49,9 mil',cap(10)>49000&&cap(10)<50500)
t('upgrade nível 1 = R$ 45 mi',custo(1)===45_000_000)
t('upgrade sobe 32%/nível',custo(2)===59_000_000&&custo(3)>custo(2))

// fase do clube
const topo=fase({moral:90,pos:1,recentes:['V','V','V','V','E']})
const crise=fase({moral:20,pos:8,recentes:['D','D','D','E','D']})
const neutro=fase({})
t('fase topo > 0,85',topo>0.85)
t('fase crise < 0,25',crise<0.25)
t('fase neutra ≈ 0,5',Math.abs(neutro-0.5)<0.01)
t('sem tabela não quebra',fase({moral:50})>0.4)

// público atrelado à fase (mesmo preço, mesmo estádio)
const sTopo=sim(1,80,topo),sCrise=sim(1,80,crise)
t('topo enche (>85% da casa)',sTopo.occ>0.85)
t('crise esvazia (<40% da casa)',sCrise.occ<0.4)
t('público topo > 2x crise',sTopo.pub>2*sCrise.pub)

// elasticidade: caro derruba público E renda total
const caro=sim(1,200,topo),carissimo=sim(1,300,topo),barato=sim(1,30,topo)
t('ingresso R$ 200 esvazia (<25%)',caro.occ<0.25)
t('ingresso caro rende menos que o ideal',caro.renda<caro.rendaIdeal&&carissimo.renda<caro.renda)
t('ingresso barato lota mas rende menos',barato.occ>0.9&&barato.renda<barato.rendaIdeal)
t('preço ideal perto da referência no topo',sTopo.ideal>=65&&sTopo.ideal<=95)
t('em crise o ideal cai',sim(1,80,crise).ideal<sTopo.ideal)

// teto de renda coerente com a economia (vitória = 9 mi)
t('renda máxima nível 10 topo ≤ R$ 8 mi',sim(10,165,0.95).renda<=8_000_000)
t('renda nível 10 topo entre 7 e 8 mi',sim(10,165,0.95).renda>7_000_000)
t('renda nível 1 topo ~1,3 mi',sim(1,80,0.95).renda>1_100_000&&sim(1,80,0.95).renda<1_600_000)
t('renda crise nível 1 < R$ 0,6 mi',sim(1,60,0.1).renda<600_000)
t('nenhum cenário passa do teto',sim(10,300,1).renda<=8_000_000&&sim(10,20,1).renda<=8_000_000)

console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
