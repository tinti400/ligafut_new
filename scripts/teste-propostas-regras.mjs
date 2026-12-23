// Teste da lógica de propostas (espelha src/utils/propostasRegras.ts)
const PROPOSTAS={validadeDias:7,limiteElenco:25,jogosMinimos:3,salarioFator:0.075}
function propostaExpirada(c,agora=Date.now()){if(!c)return false;const t=new Date(c).getTime();return Number.isFinite(t)&&agora-t>7*86400000}
function ehDuplicada(ex,jog,tipo){return ex.some(p=>p.jogador_id===jog&&p.status==='pendente'&&String(p.tipo_proposta||'')===tipo)}
function validarEnvio(p){if(p.idOrigem===p.idAlvo)return{ok:false};if(p.jogosJogador<3)return{ok:false};if(p.duplicada)return{ok:false};if(p.valor>0&&p.saldoOrigem<p.valor)return{ok:false};return{ok:true}}
function validarAceite(p){if(p.status!=='pendente')return{ok:false};if(p.expirada)return{ok:false};if(!p.jogadorNoAlvo)return{ok:false};if(!p.oferecidosOk)return{ok:false};if(p.valor>0&&p.saldoComprador<p.valor)return{ok:false};if(p.elencoComprador+(p.jogadorMudaDeClube?1:0)-p.qtdOferecidos>25)return{ok:false};if(p.elencoVendedor-(p.jogadorMudaDeClube?1:0)+p.qtdOferecidos>25)return{ok:false};return{ok:true}}
function validarContra(p){if(!(p.novoValor>0))return{ok:false};if(p.novoPercentual!=null&&(p.novoPercentual<=0||p.novoPercentual>100))return{ok:false};if(Math.round(p.novoValor)===Math.round(p.valorAtual||0)&&!(p.novoPercentual!=null&&p.novoPercentual!==(p.percentualAtual||0)))return{ok:false};return{ok:true}}
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
const agora=Date.now(),dia=86400000
t('proposta de 6 dias não expira',!propostaExpirada(new Date(agora-6*dia).toISOString(),agora))
t('proposta de 8 dias expira',propostaExpirada(new Date(agora-8*dia).toISOString(),agora))
t('duplicada pendente mesmo tipo bloqueia',ehDuplicada([{jogador_id:'j1',tipo_proposta:'dinheiro',status:'pendente'}],'j1','dinheiro'))
t('tipo diferente não é duplicada',!ehDuplicada([{jogador_id:'j1',tipo_proposta:'dinheiro',status:'pendente'}],'j1','troca_simples'))
t('propor pra si mesmo bloqueia',!validarEnvio({idOrigem:'a',idAlvo:'a',jogosJogador:10,valor:1,saldoOrigem:99,duplicada:false}).ok)
t('jogador sem 3 jogos bloqueia envio',!validarEnvio({idOrigem:'a',idAlvo:'b',jogosJogador:2,valor:1,saldoOrigem:99,duplicada:false}).ok)
t('saldo insuficiente bloqueia envio',!validarEnvio({idOrigem:'a',idAlvo:'b',jogosJogador:10,valor:100,saldoOrigem:50,duplicada:false}).ok)
t('envio válido',validarEnvio({idOrigem:'a',idAlvo:'b',jogosJogador:10,valor:100,saldoOrigem:500,duplicada:false}).ok)
const base={status:'pendente',expirada:false,jogadorNoAlvo:true,oferecidosOk:true,saldoComprador:500,valor:100,elencoComprador:22,elencoVendedor:22,qtdOferecidos:0,jogadorMudaDeClube:true}
t('aceite válido',validarAceite(base).ok)
t('aceite já respondida bloqueia',!validarAceite({...base,status:'aceita'}).ok)
t('aceite expirada bloqueia',!validarAceite({...base,expirada:true}).ok)
t('jogador saiu do alvo bloqueia',!validarAceite({...base,jogadorNoAlvo:false}).ok)
t('oferecido inválido bloqueia',!validarAceite({...base,oferecidosOk:false,qtdOferecidos:1}).ok)
t('saldo insuficiente bloqueia aceite',!validarAceite({...base,saldoComprador:50}).ok)
t('elenco comprador 25 bloqueia',!validarAceite({...base,elencoComprador:25}).ok)
t('troca 1x1 com elenco 25 ok',validarAceite({...base,elencoComprador:25,elencoVendedor:25,qtdOferecidos:1}).ok)
t('troca estoura vendedor bloqueia',!validarAceite({...base,elencoVendedor:25,qtdOferecidos:2}).ok)
t('contraproposta mesmo valor bloqueia',!validarContra({valorAtual:100,novoValor:100}).ok)
t('contraproposta valor novo ok',validarContra({valorAtual:100,novoValor:120}).ok)
t('contraproposta percentual novo ok',validarContra({valorAtual:100,novoValor:100,percentualAtual:80,novoPercentual:100}).ok)
t('contraproposta percentual inválido bloqueia',!validarContra({valorAtual:100,novoValor:120,novoPercentual:101}).ok)
t('salário pós-transferência 7,5%',Math.round(100_000_000*PROPOSTAS.salarioFator)===7_500_000)
console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
