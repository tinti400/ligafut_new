// Cliente Supabase com isolamento por liga.
// Toda leitura/escrita nas tabelas do jogo ganha automaticamente o filtro /
// carimbo liga_id da liga ativa (localStorage), sem cada página precisar
// lembrar. Sem liga ativa (ex.: pré-login), a requisição vai como antes —
// fallback pra liga única atual.
import { createClient as createClientBase } from '@supabase/supabase-js'
import {
  TABELAS_ISOLADAS,
  corpoComLiga,
  getLigaAtivaId,
  tabelaDaUrl,
  urlComLiga,
} from '@/utils/ligaAtiva'

async function fetchComLiga(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const ligaId = getLigaAtivaId()
  if (!ligaId) return fetch(input, init)

  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const tabela = tabelaDaUrl(url)
  if (!tabela || !TABELAS_ISOLADAS.has(tabela)) return fetch(input, init)

  const method = (init?.method || 'GET').toUpperCase()

  if (method === 'GET' || method === 'DELETE' || method === 'HEAD') {
    return fetch(urlComLiga(url, ligaId), init)
  }

  if ((method === 'POST' || method === 'PATCH' || method === 'PUT') && typeof init?.body === 'string') {
    try {
      const parsed = JSON.parse(init.body)
      const novoBody = JSON.stringify(corpoComLiga(parsed, ligaId))
      // update/delete por filtro também precisa do escopo da liga na URL
      const novaUrl = method === 'PATCH' || method === 'PUT' ? urlComLiga(url, ligaId) : url
      return fetch(novaUrl, { ...init, body: novoBody })
    } catch {
      return fetch(input, init)
    }
  }

  return fetch(input, init)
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
