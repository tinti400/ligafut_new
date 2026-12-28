// Teste dos filtros do mercado (espelha src/app/mercado/page.tsx):
// busca sem acento, clube de origem, clube atual da liga, proposta.
const norm=(v)=>(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim()
function filtrar(lista,{termo='',origem='',clubeAtual=''}={}){
  const t=norm(termo)
  return lista.filter(j=>
    (!t||norm(j.nome).includes(t)||norm(j.time_origem).includes(t)||norm(j.clube_atual).includes(t))&&
    (!origem||(j.time_origem||'')===origem)&&
    (!clubeAtual||String(j.id_time||'')===clubeAtual))
}
const base=[
 {nome:'Jonathan Calleri',time_origem:'São Paulo F.C.',clube_atual:'Palmeiras',id_time:'t1'},
 {nome:'Memphis Depay',time_origem:'Corinthians',clube_atual:'Corinthians',id_time:'t2'},
 {nome:'José Ángel',time_origem:'Real Madrid',clube_atual:'Palmeiras',id_time:'t1'},
]
let ok=0,total=0;const t=(n,c)=>{total++;if(c){ok++;console.log('✅',n)}else console.log('❌',n)}
t('busca sem acento acha São Paulo',filtrar(base,{termo:'sao paulo'}).length===1)
t('busca sem acento acha José',filtrar(base,{termo:'jose angel'}).length===1)
t('busca por clube atual',filtrar(base,{termo:'palmeiras'}).length===2)
t('filtro clube de origem',filtrar(base,{origem:'Corinthians'}).length===1)
t('filtro clube atual da liga',filtrar(base,{clubeAtual:'t1'}).length===2)
t('origem + atual combinados',filtrar(base,{origem:'São Paulo F.C.',clubeAtual:'t2'}).length===0)
t('sem filtro lista todos',filtrar(base).length===3)
console.log(`\n${ok}/${total} testes passaram`);process.exit(ok===total?0:1)
