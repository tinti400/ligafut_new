// Sessão do jogador/administrador — login vinculado ao(s) clube(s).
// A sessão guarda o usuário e os clubes dele (usuario_clubes); o clube
// "ativo" define id_time/liga_id usados pelo resto do site.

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
  auth_version?: number
  papel_torneio?: string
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
    auth_version: auth.auth_version,
    papel_torneio: auth.papel_torneio || 'jogador',
  }
}

export function salvarSessao(sessao: Sessao) {
  localStorage.setItem('user', JSON.stringify(sessao))
  localStorage.setItem('userData', JSON.stringify(sessao))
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
    return {
      usuario_id: ud.usuario_id,
      usuario: (ud.usuario || ud.email || ud.nome || '').toLowerCase(),
      nome: ud.nome || ud.usuario || '',
      nome_exibicao: ud.nome_exibicao || (ud.nome || ud.usuario || '').split(' ')[0],
      email: (ud.email || ud.usuario || '').toLowerCase(),
      administrador: ud.administrador === true || ud.isAdmin === true,
      isAdmin: ud.administrador === true || ud.isAdmin === true,
      admin: ud.administrador === true || ud.isAdmin === true,
      clubes,
      time_id: ativo?.time_id || null,
      id_time: ativo?.time_id || null,
      nome_time: ativo?.clube || null,
      liga_id: ud.liga_id || localStorage.getItem('liga_id'),
      auth_version: typeof ud.auth_version === 'number' ? ud.auth_version : undefined,
      papel_torneio: ud.papel_torneio || 'jogador',
    }
  } catch {
    return null
  }
}

export function limparSessao() {
  ;[
    'user', 'userData', 'usuario', 'ligafut_user', 'email', 'Email',
    'id_time', 'time_id', 'idTime', 'timeId', 'timeLogadoId',
    'nome_time', 'time_nome', 'nomeTime',
    'admin', 'isAdmin', 'saldo', 'moedas', 'liga_id',
  ].forEach((k) => localStorage.removeItem(k))
}

/** Desloga: limpa a sessão inteira (usuário, clube e liga ativa) e volta pro pré-login. */
export function deslogar() {
  try {
    limparSessao()
  } catch {}
  window.location.href = '/inicio'
}
