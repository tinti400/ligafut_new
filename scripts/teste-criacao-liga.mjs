// Lógica espelhada de src/utils/plataforma.ts (clubes/caixa/presets)
const CLUBES_MIN=4, CLUBES_MAX=32, CAIXA_MIN_ELENCO=22*71_000_000+700_000_000
const PRESETS={classica:{mercadoOverallMax:71,leilaoSegundos:90,roubo:false,premiacaoMultiplicador:1,limiteElenco:25},
resenha:{mercadoOverallMax:75,leilaoSegundos:60,roubo:true,premiacaoMultiplicador:1.5,limiteElenco:28},
profissional:{mercadoOverallMax:70,leilaoSegundos:120,roubo:false,premiacaoMultiplicador:0.8,limiteElenco:23}}
const validar=(c,x)=>!Number.isInteger(c)||c<CLUBES_MIN||c>CLUBES_MAX?'range':c%2?'impar':!(x>0)?'caixa':null
let ok=0,total=0;const t=(n,c)=>{total++;if(c)ok++;else console.log('FALHOU',n)}
t('8 clubes ok',validar(8,500e6)===null);t('32 ok',validar(32,2e9)===null)
t('impar bloqueia',validar(15,1e9)==='impar');t('2 bloqueia',validar(2,1e9)==='range')
t('34 bloqueia',validar(34,1e9)==='range');t('caixa zero bloqueia',validar(16,0)==='caixa')
t('aviso caixa curto',500e6<CAIXA_MIN_ELENCO);t('1,6bi avisa (draft ov71 sem liquidez)',1.6e9<CAIXA_MIN_ELENCO);t('2,3bi sem aviso',2.3e9>=CAIXA_MIN_ELENCO)
t('resenha roubo+75',PRESETS.resenha.roubo&&PRESETS.resenha.mercadoOverallMax===75)
t('classica 71/90',PRESETS.classica.mercadoOverallMax===71&&PRESETS.classica.leilaoSegundos===90)
t('profissional enxuta',PRESETS.profissional.premiacaoMultiplicador<1&&!PRESETS.profissional.roubo)
console.log(`${ok}/${total} testes`);process.exit(ok===total?0:1)
