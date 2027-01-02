// Contexto de liga ativa — isolamento multi-liga do ProLiga FC.
// A liga ativa fica no localStorage ('liga_id'): vem do clube do jogador no
// login, da liga selecionada pelo administrador, ou da primeira liga da
// plataforma como fallback enquanto só existe uma.

export const LIGA_ID_KEY = 'liga_id'

export function getLigaAtivaId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(LIGA_ID_KEY)
  } catch {
    return null
  }
}

export function setLigaAtivaId(ligaId: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (ligaId) localStorage.setItem(LIGA_ID_KEY, ligaId)
    else localStorage.removeItem(LIGA_ID_KEY)
  } catch {
    /* sem storage, segue sem contexto */
  }
}

// Tabelas do jogo carimbadas com liga_id (isolamento). Fora da lista, de
// propósito:
// - plataforma_ligas/admins/bases: vitrine/planos, escopo é o dono.
// - plataforma_solicitacoes: tem liga_id, mas é a liga ALVO da solicitação
//   (vitrine/sou-jogador pedem vaga em liga diferente da ativa, ou sem liga
//   ativa; minhas-ligas lista as das ligas do dono com in(liga_id)). Filtrar
//   pela ativa quebraria esses fluxos — escopo dela é servidor (RLS por
//   dono/usuário da solicitação).
// - usuario_clubes: idem, é consultada pela liga alvo na vitrine e contada
//   global no admin; vínculo quem valida é o servidor (pode_liga).
// - usuarios (login acha o usuário antes de saber a liga), jogadores_base_
//   efootball (catálogo global, liga_id nulo é o correto) e backup_*.
// - escalacoes/estadios_historico/lances_leilao/jogadores/jogos e a view
//   v_movimentacoes_com_saldos: sem coluna liga_id no banco (auditoria
//   2027-01-01) — carimbar/filtrar quebraria a requisição; escopo delas é
//   via id_time/id_leilao + RLS no servidor.
export const TABELAS_ISOLADAS = new Set([
  'admins', 'amistosos', 'artilharia_copa', 'auditoria_transacoes', 'bid',
  'bid_comentarios', 'bid_reacoes', 'bloqueios_anteriores', 'carteira_mov',
  'carteiras', 'chat', 'classificacao', 'classificacao_copa',
  'competicao_classificacao', 'competicao_jogos', 'competicao_players',
  'competicao_times', 'competicoes', 'configuracoes', 'copa',
  'copa_classificacao', 'copa_jogos', 'copa_participantes',
  'direitos_federativos', 'elenco', 'emprestimos', 'estadios',
  'estatisticas', 'evento_roubo_ordem', 'extrato_financeiro', 'fila_leilao',
  'fundos', 'grupos_copa', 'historico_copa', 'historico_temporadas',
  'jogadores_base', 'jogadores_base_liga', 'jogadores_bloqueados_roubo',
  'leilao_evento_feed', 'leilao_evento_presenca', 'leilao_eventos',
  'leiloes', 'leiloes_escuros', 'leiloes_escuros_lances',
  'leiloes_finalizados', 'leiloes_sistema', 'liga', 'liga_jogos',
  'liga_participantes', 'match_goals', 'match_photos',
  'mercado_transferencias', 'moedas_pedidos', 'movimentacoes', 'movimentacoes_financeiras',
  'naming_rights', 'negociacoes', 'notificacoes', 'pagamentos_realizados',
  'patrocinios', 'patrocinios_escolhidos', 'pix_pedidos', 'profiles',
  'propostas', 'propostas_app', 'punicoes', 'renovacoes_contrato', 'resultados_copa', 'rodadas',
  'taticos', 'times',
])

/** Extrai a tabela de uma URL REST do Supabase (/rest/v1/<tabela>). */
export function tabelaDaUrl(url: string): string | null {
  const m = url.match(/\/rest\/v1\/([a-zA-Z0-9_]+)/)
  return m ? m[1] : null
}

/** Adiciona filtro liga_id=eq.<id> numa URL de leitura/remoção. */
export function urlComLiga(url: string, ligaId: string): string {
  if (/[?&]liga_id=/.test(url)) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}liga_id=eq.${encodeURIComponent(ligaId)}`
}

/** Injeta liga_id num corpo JSON de insert/update (objeto ou lista). */
export function corpoComLiga(body: unknown, ligaId: string): unknown {
  if (Array.isArray(body)) return body.map((b) => corpoComLiga(b, ligaId))
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>
    if (obj.liga_id === undefined || obj.liga_id === null) {
      return { ...obj, liga_id: ligaId }
    }
  }
  return body
}
