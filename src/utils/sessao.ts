// Sessão do jogador/administrador — login vinculado ao(s) clube(s).
// A sessão guarda o usuário e os clubes dele (usuario_clubes); o clube
// "ativo" define id_time/liga_id usados pelo resto do site.
// O sessao_token (emitido por autenticar_usuario/cadastrar_jogador) é a
// prova de identidade pro servidor: o wrapper supabaseLiga manda ele no
// header x-proliga-sessao e a RLS/RPC valida o vínculo com a liga.

export type ClubeDoUsuario = {
  time_id: string
  clube: string
  liga_id: string
  liga?: string | null
  base?: string | null
}

export type AuthUsuario = {
  ok: boolean
  usuario_id?: number
  usuario?: string
  nome?: string
  nome_exibicao?: string
  administrador?: boolean
  clubes?: ClubeDoUsuario[]
  precisa_trocar_senha?: boolean
  papel_torneio?: string
  senha_temporaria_expira_em?: string | null
  auth_version?: number
  sessao_token?: string | null
  erro?: string
}

export type Sessao = {
  usuario_id?: number
  usuario: string
  nome: string
  nome_exibicao: string
  email: string
  administrador: boolean
  isAdmin: boolean
  admin: boolean
  clubes: ClubeDoUsuario[]
  time_id: string | null
  id_time: string | null
  nome_time: string | null
  liga_id: string | null
  // Liga da qual o usuário é dono e entrou sem clube (modo admin/dono em
  // minhas-ligas). Só vale pra manter essa liga ativa na leitura da sessão;
  // quem autoriza de verdade é o servidor (pode_liga via token).
  liga_dono_id?: string | null
  auth_version?: number
  sessao_token?: string | null
  papel_torneio?: string
}

/** Chave própria do token: o wrapper lê daqui sem parsear a sessão inteira. */
export const SESSAO_TOKEN_KEY = 'proliga_sessao_token'

export function lerTokenSessao(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(SESSAO_TOKEN_KEY) || null
  } catch {
    return null
  }
}

export function montarSessao(auth: AuthUsuario, clubeAtivo?: ClubeDoUsuario | null): Sessao {
  const clubes = auth.clubes || []
  const ativo = clubeAtivo === undefined ? clubes[0] || null : clubeAtivo
  const admin = auth.administrador === true
  return {
    usuario_id: auth.usuario_id,
    usuario: (auth.usuario || '').toLowerCase(),
    nome: auth.nome || auth.usuario || '',
    nome_exibicao: auth.nome_exibicao || (auth.nome || auth.usuario || '').split(' ')[0],
    email: (auth.usuario || '').toLowerCase(),
    administrador: admin,
    isAdmin: admin,
    admin,
    clubes,
    time_id: ativo?.time_id || null,
    id_time: ativo?.time_id || null,
    nome_time: ativo?.clube || null,
    liga_id: ativo?.liga_id || null,
    liga_dono_id: null,
    auth_version: auth.auth_version,
    sessao_token: auth.sessao_token || null,
    papel_torneio: auth.papel_torneio || 'jogador',
  }
}

export function salvarSessao(sessao: Sessao) {
  localStorage.setItem('user', JSON.stringify(sessao))
  localStorage.setItem('userData', JSON.stringify(sessao))
  if (sessao.sessao_token) localStorage.setItem(SESSAO_TOKEN_KEY, String(sessao.sessao_token))
  else localStorage.removeItem(SESSAO_TOKEN_KEY)
  if (sessao.time_id) {
    localStorage.setItem('id_time', String(sessao.time_id))
    localStorage.setItem('time_id', String(sessao.time_id))
    localStorage.setItem('nome_time', String(sessao.nome_time || ''))
  } else {
    ;['id_time', 'time_id', 'nome_time'].forEach((k) => localStorage.removeItem(k))
  }
  if (sessao.liga_id) localStorage.setItem('liga_id', String(sessao.liga_id))
  else localStorage.removeItem('liga_id')
  localStorage.setItem('admin', sessao.administrador ? 'true' : 'false')
  localStorage.setItem('isAdmin', sessao.administrador ? 'true' : 'false')
}

/** Troca o clube/liga ativo da sessão atual (jogador em mais de uma liga). */
export function ativarClube(clube: ClubeDoUsuario): Sessao | null {
  const atual = lerSessao()
  if (!atual) return null
  const nova: Sessao = {
    ...atual,
    clubes: atual.clubes?.length ? atual.clubes : [clube],
    time_id: clube.time_id,
    id_time: clube.time_id,
    nome_time: clube.clube,
    liga_id: clube.liga_id,
    liga_dono_id: null,
  }
  salvarSessao(nova)
  return nova
}

/**
 * Entra numa liga como dono/admin sem clube nela: mantém a liga ativa,
 * limpa o clube (nunca opera como clube de outro técnico) e marca
 * liga_dono_id pra lerSessao aceitar essa liga mesmo sem vínculo de clube.
 */
export function ativarLigaComoDono(ligaId: string): Sessao | null {
  const atual = lerSessao()
  if (!atual) return null
  const nova: Sessao = {
    ...atual,
    time_id: null,
    id_time: null,
    nome_time: null,
    liga_id: ligaId,
    liga_dono_id: ligaId,
  }
  salvarSessao(nova)
  return nova
}

/** Clube do usuário numa liga específica (null se ele não joga nela). */
export function clubeDaLiga(
  clubes: ClubeDoUsuario[] | null | undefined,
  ligaId: string | null | undefined
): ClubeDoUsuario | null {
  if (!ligaId) return null
  return (clubes || []).find((c) => String(c.liga_id) === String(ligaId)) || null
}

/** Página do time do usuário: o elenco dele na liga escolhida. */
export const PAGINA_DO_TIME = '/elenco'

/**
 * Entrar numa liga escolhida: se o usuário logado tem clube nela, ativa
 * esse clube e redireciona pra página do elenco do time dele. Sem clube
 * na liga, retorna false e quem chamou mostra a liga normalmente.
 */
export function entrarNaLiga(ligaId: string | null | undefined): boolean {
  const sessao = lerSessao()
  const clube = clubeDaLiga(sessao?.clubes, ligaId)
  if (!clube) return false
  ativarClube(clube)
  window.location.href = PAGINA_DO_TIME
  return true
}

export function lerSessao(): Sessao | null {
  try {
    const bruto = localStorage.getItem('userData') || localStorage.getItem('user')
    if (!bruto) return null
    const ud = JSON.parse(bruto)
    if (!ud?.usuario && !ud?.nome && !ud?.email) return null
    const clubes: ClubeDoUsuario[] = Array.isArray(ud.clubes) ? ud.clubes : []
    // Clube ativo só vale se estiver vinculado ao login (usuario_clubes).
    // Administrador sem vínculo não ganha clube forçado de sessão antiga.
    const ativo = clubes.find((c) => String(c.time_id) === String(ud.time_id || ud.id_time || '')) || null
    const admin = ud.administrador === true || ud.isAdmin === true
    // Liga ativa só vale se o usuário joga nela (clubes[].liga_id), é
    // administrador (criador/dono sem clube) ou entrou como dono dela
    // (liga_dono_id, minhas-ligas). Fora isso, cai pra liga do clube
    // ativo — ou null. Trocar liga_id na mão não muda a liga da sessão;
    // e no servidor a RLS barra de qualquer forma via token.
    const ligaCandidata = ud.liga_id || localStorage.getItem('liga_id')
    const ligaValida =
      ligaCandidata &&
      (admin ||
        clubes.some((c) => String(c.liga_id) === String(ligaCandidata)) ||
        (ud.liga_dono_id && String(ud.liga_dono_id) === String(ligaCandidata)))
        ? String(ligaCandidata)
        : ativo?.liga_id || null
    return {
      usuario_id: ud.usuario_id,
      usuario: (ud.usuario || ud.email || ud.nome || '').toLowerCase(),
      nome: ud.nome || ud.usuario || '',
      nome_exibicao: ud.nome_exibicao || (ud.nome || ud.usuario || '').split(' ')[0],
      email: (ud.email || ud.usuario || '').toLowerCase(),
      administrador: admin,
      isAdmin: admin,
      admin,
      clubes,
      time_id: ativo?.time_id || null,
      id_time: ativo?.time_id || null,
      nome_time: ativo?.clube || null,
      liga_id: ligaValida,
      liga_dono_id:
        ligaValida && ud.liga_dono_id && String(ud.liga_dono_id) === String(ligaValida)
          ? String(ud.liga_dono_id)
          : null,
      auth_version: typeof ud.auth_version === 'number' ? ud.auth_version : undefined,
      sessao_token: ud.sessao_token || lerTokenSessao(),
      papel_torneio: ud.papel_torneio || 'jogador',
    }
  } catch {
    return null
  }
}

/**
 * Revoga o token no servidor (RPC encerrar_sessao), best-effort: dispara
 * com keepalive e nunca espera nem trava o logout. Se a RPC ainda não
 * existir/falhar, a sessão local sai do mesmo jeito e o token expira
 * sozinho no servidor.
 */
export function encerrarSessaoRemota(token: string | null) {
  if (!token || typeof window === 'undefined') return
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !key) return
    void fetch(`${url}/rest/v1/rpc/encerrar_sessao`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'x-proliga-sessao': token,
      },
      body: '{}',
    }).catch(() => {})
  } catch {
    /* best-effort */
  }
}

export function limparSessao() {
  encerrarSessaoRemota(lerTokenSessao())
  ;[
    'user', 'userData', 'usuario', 'ligafut_user', 'email', 'Email',
    'id_time', 'time_id', 'idTime', 'timeId', 'timeLogadoId',
    'nome_time', 'time_nome', 'nomeTime',
    'admin', 'isAdmin', 'saldo', 'moedas', 'liga_id', SESSAO_TOKEN_KEY,
  ].forEach((k) => localStorage.removeItem(k))
}

/** Desloga: limpa a sessão inteira (usuário, clube e liga ativa) e volta pro pré-login. */
export function deslogar() {
  try {
    limparSessao()
  } catch {}
  window.location.href = '/inicio'
}
