// Testes da lógica de isolamento por liga (funções puras de src/utils/ligaAtiva.ts
// replicadas aqui pra rodar sem build).
const TABELAS_ISOLADAS = new Set(['times', 'elenco', 'mercado_transferencias', 'bid'])
const tabelaDaUrl = (url) => url.match(/\/rest\/v1\/([a-zA-Z0-9_]+)/)?.[1] ?? null
const urlComLiga = (url, ligaId) =>
  /[?&]liga_id=/.test(url) ? url : `${url}${url.includes('?') ? '&' : '?'}liga_id=eq.${encodeURIComponent(ligaId)}`
const corpoComLiga = (body, ligaId) => {
  if (Array.isArray(body)) return body.map((b) => corpoComLiga(b, ligaId))
  if (body && typeof body === 'object' && (body.liga_id === undefined || body.liga_id === null))
    return { ...body, liga_id: ligaId }
  return body
}

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }

t('tabela extraida', tabelaDaUrl('https://x.supabase.co/rest/v1/times?select=*') === 'times')
t('rpc nao isolada', !TABELAS_ISOLADAS.has(tabelaDaUrl('https://x/rest/v1/rpc/gerar_mundo_liga')))
t('plataforma fora', !TABELAS_ISOLADAS.has('plataforma_ligas'))
t('usuarios fora (login)', !TABELAS_ISOLADAS.has('usuarios'))
t('filtro adicionado', urlComLiga('https://x/rest/v1/elenco?select=*', 'abc') === 'https://x/rest/v1/elenco?select=*&liga_id=eq.abc')
t('filtro sem query', urlComLiga('https://x/rest/v1/bid', 'abc') === 'https://x/rest/v1/bid?liga_id=eq.abc')
t('nao duplica filtro', urlComLiga('https://x/rest/v1/bid?liga_id=eq.xyz', 'abc') === 'https://x/rest/v1/bid?liga_id=eq.xyz')
t('corpo carimbado', corpoComLiga({ nome: 'X' }, 'abc').liga_id === 'abc')
t('corpo preserva liga', corpoComLiga({ nome: 'X', liga_id: 'xyz' }, 'abc').liga_id === 'xyz')
t('lista carimbada', corpoComLiga([{ nome: 'A' }, { nome: 'B' }], 'abc').every((b) => b.liga_id === 'abc'))

console.log(`isolamento: ${ok}/${total}`)
if (ok !== total) process.exit(1)
