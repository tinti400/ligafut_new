const BANCO={jurosPorParcelas:{1:0.08,2:0.16,3:0.25,4:0.35},tetoDivisao:{'1':1200000000,'2':900000000,'3':600000000},fracaoValorElenco:0.25,multiploGarantia:2}
function limiteEfetivo(div,elenco){return Math.min(BANCO.tetoDivisao[String(div)]??600000000,Math.round(elenco*0.25))}
function simular(v,p){const juros=BANCO.jurosPorParcelas[p]??0.16;const total=Math.round(v*(1+juros));const parcela=Math.round(total/p);return{juros,total,parcela,ultimaParcela:total-parcela*(p-1)}}
function proxima(total,parcela,totais,restantes){if(restantes<=0)return 0;if(restantes===1)return total-parcela*(totais-1);return parcela}
function pode(p){if(p.tem)return false;if(p.valor<=0)return false;if(p.valor>p.limite)return false;if(p.valor>p.garantia*2)return false;return true}
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('limite 25% elenco 1,56bi = 390mi',limiteEfetivo('1',1560000000)===390000000)
t('limite teto divisao',limiteEfetivo('3',10000000000)===600000000)
const s2=simular(100000000,2);t('2x juros 16% total 116mi',s2.total===116000000&&s2.parcela===58000000)
const s3=simular(100000001,3);t('soma parcelas = total exato',s3.parcela*2+s3.ultimaParcela===s3.total)
t('ultima parcela ajustada',proxima(s3.total,s3.parcela,3,1)===s3.ultimaParcela)
t('parcela comum',proxima(s3.total,s3.parcela,3,2)===s3.parcela)
t('emprestimo ativo bloqueia',!pode({valor:10,limite:100,garantia:100,tem:true}))
t('acima do limite bloqueia',!pode({valor:101,limite:100,garantia:100,tem:false}))
t('garantia insuficiente bloqueia',!pode({valor:100,limite:200,garantia:40,tem:false}))
t('contratacao valida',pode({valor:100,limite:200,garantia:50,tem:false}))
console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
