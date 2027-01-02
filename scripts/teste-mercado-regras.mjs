// Teste da lógica do mercado (espelha src/utils/mercadoRegras.ts)
const MERCADO={limiteElenco:25,jogosMinimosVenda:3,percentualRecebidoVenda:0.3,salarioFator:0.0075,desgasteCicloDias:3,desgastePorCiclo:0.05,desgasteFatorMinimo:0.6}
function precoEfetivo(valor,dataListagem,agora=Date.now()){const base=Number(valor||0);if(!dataListagem)return base;const l=new Date(dataListagem).getTime();if(!Number.isFinite(l))return base;const dias=Math.floor((agora-l)/86400000);const ciclos=Math.floor(Math.max(0,dias)/3);const fator=Math.min(1,Math.max(1-ciclos*0.05,0.6));return Math.round(base*fator)}
function salarioCompra(s,preco){return Math.round(preco*0.0075)}
function podeComprar(p){if(p.preco>p.saldo)return{ok:false};if(p.tamanhoElenco>=25)return{ok:false};if(p.jaNoElenco)return{ok:false};return{ok:true}}
function divisaoVendaMercado(v,pctDono){const pct=Math.min(100,Math.max(0,pctDono));const valorAnuncio=Math.round(v*pct/100);const totalRecebido=Math.round(valorAnuncio*0.3);const recebidoDono=Math.round(totalRecebido*pct/100);return{valorAnuncio,totalRecebido,recebidoDono,recebidoSocio:totalRecebido-recebidoDono}}
let ok=0,total=0;const t=(nome,cond)=>{total++;if(cond){ok++;console.log('✅',nome)}else console.log('❌',nome)}
const agora=Date.now(),dia=86400000
t('preço sem desgaste',precoEfetivo(100_000_000,new Date(agora).toISOString(),agora)===100_000_000)
t('desgaste 3 dias -5%',precoEfetivo(100_000_000,new Date(agora-3*dia).toISOString(),agora)===95_000_000)
t('desgaste piso 60%',precoEfetivo(100_000_000,new Date(agora-90*dia).toISOString(),agora)===60_000_000)
t('salário compra = 0,75% do preço (71mi -> 532,5 mil)',salarioCompra(5_000_000,71_000_000)===532_500)
t('salário calculado 0,75%',salarioCompra(0,100_000_000)===750_000)
t('saldo insuficiente bloqueia',!podeComprar({saldo:10,preco:11,tamanhoElenco:10,jaNoElenco:false}).ok)
t('elenco cheio 25 bloqueia',!podeComprar({saldo:999,preco:1,tamanhoElenco:25,jaNoElenco:false}).ok)
t('duplicado bloqueia',!podeComprar({saldo:999,preco:1,tamanhoElenco:10,jaNoElenco:true}).ok)
t('compra válida',podeComprar({saldo:999,preco:1,tamanhoElenco:24,jaNoElenco:false}).ok)
const d1=divisaoVendaMercado(100_000_000,100);t('venda 100%: anuncia 100mi recebe 30mi',d1.valorAnuncio===100_000_000&&d1.recebidoDono===30_000_000&&d1.recebidoSocio===0)
const d2=divisaoVendaMercado(100_000_000,80);t('venda fracionada 80/20: anuncia 80mi, dono 19,2mi sócio 4,8mi',d2.valorAnuncio===80_000_000&&d2.recebidoDono===19_200_000&&d2.recebidoSocio===4_800_000)
t('soma das partes = total recebido',d2.recebidoDono+d2.recebidoSocio===d2.totalRecebido)
console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
