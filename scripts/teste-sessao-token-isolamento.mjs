// Testes do token de sessão no cliente (isolamento total de ligas):
// header x-proliga-sessao por destino (Master × Manager), moedas_pedidos
// isolada e tabelas fora da lista de propósito. Espelha a regex de
// src/lib/supabaseLiga.ts e confere as fontes (padrão dos outros testes,
// roda sem build/banco).
import { readFileSync } from 'node:fs'

const DESTINO_MANAGER =
  /\/rest\/v1\/(manager_[a-z0-9_]+|rpc\/(manager_[a-z0-9_]+|[a-z0-9_]+_manager))(?=[?/]|$)/

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }

t('tabela manager é destino manager', DESTINO_MANAGER.test('https://x/rest/v1/manager_clubes?select=*'))
t('rpc manager_* é destino manager', DESTINO_MANAGER.test('https://x/rest/v1/rpc/manager_pacote_universo'))
t('rpc *_manager é destino manager', DESTINO_MANAGER.test('https://x/rest/v1/rpc/autenticar_manager'))
t('tabela master não é manager', !DESTINO_MANAGER.test('https://x/rest/v1/times?select=*'))
t('rpc master não é manager', !DESTINO_MANAGER.test('https://x/rest/v1/rpc/atualizar_saldo'))
t('torneios usa token master', !DESTINO_MANAGER.test('https://x/rest/v1/torneios?select=*'))
t('moedas_pedidos não é manager', !DESTINO_MANAGER.test('https://x/rest/v1/moedas_pedidos?select=*'))

const ligaAtiva = readFileSync(new URL('../src/utils/ligaAtiva.ts', import.meta.url), 'utf8')
const isoladas = ligaAtiva.split('TABELAS_ISOLADAS')[1].split('])')[0]
t('moedas_pedidos isolada', isoladas.includes("'moedas_pedidos'"))
t('plataforma_solicitacoes fora (liga alvo)', !isoladas.includes("'plataforma_solicitacoes'"))
t('usuario_clubes fora (liga alvo)', !isoladas.includes("'usuario_clubes'"))
t('escalacoes fora (sem coluna liga_id)', !isoladas.includes("'escalacoes'"))

const sessao = readFileSync(new URL('../src/utils/sessao.ts', import.meta.url), 'utf8')
t('sessao guarda token em chave própria', sessao.includes("'proliga_sessao_token'"))
t('logout revoga no servidor', sessao.includes('rpc/encerrar_sessao'))
t('lerSessao valida liga contra clubes/admin/dono', sessao.includes('liga_dono_id'))

const wrapper = readFileSync(new URL('../src/lib/supabaseLiga.ts', import.meta.url), 'utf8')
t('wrapper manda header de sessão', wrapper.includes("'x-proliga-sessao'"))
t('wrapper lê token master e manager', wrapper.includes('lerTokenSessao') && wrapper.includes('lerTokenManager'))

console.log(`sessao-token-isolamento: ${ok}/${total}`)
if (ok !== total) process.exit(1)
