// Sessão do ProLiga Manager — SEPARADA da sessão da Master Liga.
// Regra do Bruno: login de time é diferente do login da liga; Brasfoot é
// universo separado. Esta sessão usa chave própria no localStorage e não
// lê nem escreve as chaves da Master Liga (user/userData/id_time/liga_id).
// O sessao_token (emitido por autenticar_manager/cadastrar_manager) vai
// no header x-proliga-sessao das requisições Manager (wrapper supabaseLiga).
import { encerrarSessaoRemota } from '@/utils/sessao'

export type SessaoManager = {
  manager_usuario_id: string
  usuario: string
  nome: string
  nome_exibicao?: string
  papel_manager: 'tecnico' | 'admin_manager'
  precisa_trocar_senha?: boolean
  quer_adm_liga?: boolean
  sessao_token?: string | null
}

export const CHAVE_SESSAO_MANAGER = 'proliga_manager_sessao'
const CHAVE = CHAVE_SESSAO_MANAGER

export function salvarSessaoManager(sessao: SessaoManager) {
  localStorage.setItem(CHAVE, JSON.stringify(sessao))
}

export function lerSessaoManager(): SessaoManager | null {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return null
    const s = JSON.parse(bruto)
    if (!s?.manager_usuario_id || !s?.usuario) return null
    return {
      manager_usuario_id: String(s.manager_usuario_id),
      usuario: String(s.usuario).toLowerCase(),
      nome: s.nome || s.usuario,
      nome_exibicao: s.nome_exibicao || (s.nome || s.usuario || '').split(' ')[0],
      papel_manager: s.papel_manager === 'admin_manager' ? 'admin_manager' : 'tecnico',
      precisa_trocar_senha: s.precisa_trocar_senha === true,
      quer_adm_liga: s.quer_adm_liga === true,
      sessao_token: typeof s.sessao_token === 'string' && s.sessao_token ? s.sessao_token : null,
    }
  } catch {
    return null
  }
}

export function lerTokenManager(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return null
    const s = JSON.parse(bruto)
    return typeof s?.sessao_token === 'string' && s.sessao_token ? s.sessao_token : null
  } catch {
    return null
  }
}

/** Sai só do Manager; a sessão da Master Liga fica intacta. */
export function limparSessaoManager() {
  encerrarSessaoRemota(lerTokenManager())
  localStorage.removeItem(CHAVE)
}

export function ehAdminManager(sessao: SessaoManager | null): boolean {
  return sessao?.papel_manager === 'admin_manager'
}
