'use client'

// Polling autenticado curto — substitui o Supabase Realtime (postgres_changes)
// nas telas do Master Liga (BID/chat, moedas, evento roubo, leilão escuro).
//
// Por que não websocket: a autorização da ProLiga é o token opaco de sessão no
// header `x-proliga-sessao`, lido pelas policies RLS (`pode_liga`) via
// request.headers do PostgREST. O websocket do Realtime não carrega esse
// header (só o JWT anon), então `sessao_info()` volta null dentro da policy e
// nenhum evento é entregue — o canal "conecta" mas nunca atualiza, em
// silêncio. As alternativas eram piores:
//   * token realtime de curta duração: exigiria emitir/validar JWT próprio e
//     reescrever as policies pra lê-lo — mais superfície, mesmo resultado;
//   * canal escopado por liga com autorização: o Realtime só autoriza por
//     RLS/JWT, que é exatamente o que não temos no websocket.
// O polling REST reusa o caminho já provado (header de sessão + filtro
// liga_id do wrapper supabaseLiga + RLS pode_liga): uma liga nunca enxerga a
// outra porque quem barra é o servidor, igual a qualquer leitura da tela.
//
// Custo: intervalo curto só com a aba visível, sem sobrepor requisições, com
// jitter pra não sincronizar todos os clientes no mesmo segundo, backoff em
// erro e pausa total com a aba oculta (volta e busca na hora ao reaparecer).

import { useEffect, useRef } from 'react'

export type OpcoesPolling = {
  /** Intervalo base entre buscas com a aba visível (ms). */
  intervaloMs?: number
  /** Liga/desliga sem desmontar (ex.: só enquanto o pedido está pendente). */
  ativo?: boolean
}

/**
 * Chama `buscar` a cada `intervaloMs` (padrão 6s) enquanto montado e visível.
 * A primeira chamada NÃO é imediata (a tela já carrega no mount); ao voltar
 * pra aba, busca na hora. Erros só atrasam a próxima tentativa (backoff até
 * 4x), nunca quebram a tela.
 */
export function usePollingLiga(
  buscar: () => Promise<void> | void,
  { intervaloMs = 6000, ativo = true }: OpcoesPolling = {}
) {
  const buscarRef = useRef(buscar)
  buscarRef.current = buscar

  useEffect(() => {
    if (!ativo) return
    let cancelado = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let emVoo = false
    let falhasSeguidas = 0

    const agendar = () => {
      if (cancelado) return
      const backoff = Math.min(4, 1 + falhasSeguidas)
      const jitter = Math.random() * 800
      timer = setTimeout(tick, intervaloMs * backoff + jitter)
    }

    const tick = async () => {
      if (cancelado) return
      if (typeof document !== 'undefined' && document.hidden) {
        agendar()
        return
      }
      if (emVoo) {
        agendar()
        return
      }
      emVoo = true
      try {
        await buscarRef.current()
        falhasSeguidas = 0
      } catch {
        falhasSeguidas += 1
      } finally {
        emVoo = false
        agendar()
      }
    }

    const aoVoltar = () => {
      if (typeof document !== 'undefined' && !document.hidden && !emVoo) {
        if (timer) clearTimeout(timer)
        void tick()
      }
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)

    agendar()
    return () => {
      cancelado = true
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [ativo, intervaloMs])
}
