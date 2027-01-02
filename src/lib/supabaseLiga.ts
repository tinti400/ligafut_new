// Cliente Supabase com isolamento por liga + token de sessão.
// Toda leitura/escrita nas tabelas do jogo ganha automaticamente o filtro /
// carimbo liga_id da liga ativa (localStorage), sem cada página precisar
// lembrar. Sem liga ativa (ex.: pré-login/vitrine), a requisição vai sem
// filtro de liga — quem barra é o servidor (RLS pode_liga), não o cliente.
// Toda requisição REST/RPC leva o header x-proliga-sessao com o token da
// sessão (Master ou Manager, conforme o destino), quando houver um: é ele
// que prova pro servidor quem está chamando. Pré-login vai sem header.
import { createClient as createClientBase } from '@supabase/supabase-js'
import {
  TABELAS_ISOLADAS,
  corpoComLiga,
  getLigaAtivaId,
  tabelaDaUrl,
  urlComLiga,
} from '@/utils/ligaAtiva'
import { lerTokenSessao } from '@/utils/sessao'
import { lerTokenManager } from '@/utils/managerSessao'

// Destinos do Manager (tabelas manager_* e RPCs manager_*/*_manager) usam
// o token do Manager; o resto (Master/Torneios) usa o da Master. Se só um
// dos logins existir, manda o que houver — o servidor decide o que vale.
const DESTINO_MANAGER =
  /\/rest\/v1\/(manager_[a-z0-9_]+|rpc\/(manager_[a-z0-9_]+|[a-z0-9_]+_manager))(?=[?/]|$)/

function tokenParaUrl(url: string): string | null {
  if (!url.includes('/rest/v1/')) return null
  const master = lerTokenSessao()
  const manager = lerTokenManager()
  return DESTINO_MANAGER.test(url) ? manager || master : master || manager
}

function initComToken(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  token: string | null
): RequestInit | undefined {
  if (!token) return init
  const headers = new Headers(
    init?.headers || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined)
  )
  if (!headers.has('x-proliga-sessao')) headers.set('x-proliga-sessao', token)
  return { ...(init || {}), headers }
}

async function fetchComLiga(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const initToken = initComToken(input, init, tokenParaUrl(url))

  const ligaId = getLigaAtivaId()
  if (!ligaId) return fetch(input, initToken)

  const tabela = tabelaDaUrl(url)
  if (!tabela || !TABELAS_ISOLADAS.has(tabela)) return fetch(input, initToken)

  const method = (init?.method || 'GET').toUpperCase()

  if (method === 'GET' || method === 'DELETE' || method === 'HEAD') {
    return fetch(urlComLiga(url, ligaId), initToken)
  }

  if ((method === 'POST' || method === 'PATCH' || method === 'PUT') && typeof init?.body === 'string') {
    try {
      const parsed = JSON.parse(init.body)
      const novoBody = JSON.stringify(corpoComLiga(parsed, ligaId))
      // update/delete por filtro também precisa do escopo da liga na URL
      const novaUrl = method === 'PATCH' || method === 'PUT' ? urlComLiga(url, ligaId) : url
      return fetch(novaUrl, { ...initToken, body: novoBody })
    } catch {
      return fetch(input, initToken)
    }
  }

  return fetch(input, initToken)
}

export function createClient(url: string, key: string, options?: Record<string, unknown>) {
  return createClientBase(url, key, {
    ...(options || {}),
    global: {
      ...(((options || {}) as any).global || {}),
      fetch: fetchComLiga,
    },
  } as any)
}
