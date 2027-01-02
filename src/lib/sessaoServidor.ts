// Sessão de servidor — isolamento total de ligas (frente API).
//
// Desenho (combinado com a frente de banco): existe a tabela `sessoes` e os
// helpers SQL `sessao_info()`, `pode_liga(uuid)` e `eh_criador()`, que leem o
// header `x-proliga-sessao` exposto pelo PostgREST (request.headers).
//
// Regra de ouro: validar SEMPRE com client anon + header da sessão. Client
// service_role bypassa RLS e NÃO serve pra provar quem chamou — ele só entra
// depois, pra executar a escrita já autorizada. Sem token, sem env, RPC fora
// do ar ou resposta estranha => fail closed (401/403), nunca libera.
import { NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const HEADER_SESSAO = 'x-proliga-sessao'

export type SessaoInfo = {
  /** 'master' | 'manager' | null (contrato do sessao_info) */
  tipo: string | null
  usuario_id: string | number | null
  usuario: string | null
  administrador: boolean
  eh_criador: boolean
  /** clubes do usuário como vieram do RPC (forma livre) */
  clubes: any[]
  /** liga_ids (plataforma) derivados de clubes/ligas da sessão */
  ligaIds: string[]
  bruto: any
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function extrairTokenSessao(req: Request): string | null {
  const direto = req.headers.get(HEADER_SESSAO)?.trim()
  if (direto) return direto
  const auth = req.headers.get('authorization')?.trim()
  if (auth && /^bearer\s+/i.test(auth)) {
    const token = auth.replace(/^bearer\s+/i, '').trim()
    if (token) return token
  }
  return null
}

/** Client anon carregando o header da sessão — é ele que valida no banco. */
export function clienteAnonComSessao(token: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon || !token) return null
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { [HEADER_SESSAO]: token } },
  })
}

function desempacotar(data: any): any {
  let atual = data
  if (Array.isArray(atual)) atual = atual[0] ?? null
  if (atual && typeof atual === 'object') {
    // formas possíveis: {info:{...}}, {sessao:{...}}, {usuario:{...}}
    for (const chave of ['info', 'sessao', 'usuario_info']) {
      if (atual[chave] && typeof atual[chave] === 'object' && !Array.isArray(atual[chave])) {
        atual = { ...atual, ...atual[chave] }
        break
      }
    }
  }
  return atual
}

function extrairLigaIds(info: any): string[] {
  const ids = new Set<string>()
  const coletar = (valor: any) => {
    if (!valor) return
    if (typeof valor === 'string') {
      if (UUID_RE.test(valor)) ids.add(valor)
      return
    }
    if (Array.isArray(valor)) {
      valor.forEach(coletar)
      return
    }
    if (typeof valor === 'object') {
      for (const chave of ['liga_id', 'ligaId', 'liga_plataforma_id']) {
        if (typeof valor[chave] === 'string' && UUID_RE.test(valor[chave])) ids.add(valor[chave])
      }
    }
  }
  coletar(info?.clubes)
  coletar(info?.ligas)
  coletar(info?.liga_ids)
  coletar(info?.liga_id)
  return Array.from(ids)
}

function normalizarSessao(data: any): SessaoInfo | null {
  const info = desempacotar(data)
  if (!info || typeof info !== 'object') return null
  if (info.ok === false || info.valida === false || info.autenticado === false) return null
  const usuario_id = info.usuario_id ?? info.id_usuario ?? info.id ?? null
  const usuario = typeof info.usuario === 'string' ? info.usuario : null
  if (usuario_id == null && !usuario) return null
  const tipo = typeof info.tipo === 'string' ? info.tipo : null
  // eh_criador do Manager (admin_manager) NÃO é criador do Master Liga.
  const eh_criador = tipo !== 'manager' && Boolean(info.eh_criador ?? info.criador ?? info.is_criador)
  return {
    tipo,
    usuario_id,
    usuario,
    administrador: Boolean(info.administrador ?? info.admin ?? info.is_admin) || eh_criador,
    eh_criador,
    clubes: Array.isArray(info.clubes) ? info.clubes : [],
    ligaIds: extrairLigaIds(info),
    bruto: info,
  }
}

/** Valida a sessão chamando rpc sessao_info() com anon+header. Null = inválida. */
export async function validarSessao(req: Request): Promise<SessaoInfo | null> {
  const token = extrairTokenSessao(req)
  if (!token) return null
  const supabase = clienteAnonComSessao(token)
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('sessao_info')
    if (error) return null
    return normalizarSessao(data)
  } catch {
    return null
  }
}

function erroJson(status: number, mensagem: string) {
  return NextResponse.json({ erro: mensagem, error: mensagem }, { status })
}

/** 401 se não houver sessão válida; senão null (e a sessão via validarSessao). */
export async function exigirSessao(
  req: Request
): Promise<{ sessao: SessaoInfo; erro: null } | { sessao: null; erro: NextResponse }> {
  const sessao = await validarSessao(req)
  // Rotas desta frente são do Master Liga: sessão do Manager não vale aqui.
  if (!sessao || sessao.tipo === 'manager') {
    return { sessao: null, erro: erroJson(401, 'Sessão inválida ou ausente. Faça login novamente.') }
  }
  return { sessao, erro: null }
}

async function rpcPodeLiga(supabase: SupabaseClient, ligaId: string): Promise<boolean> {
  // Nome do parâmetro ainda é contrato com a frente de banco: tenta o padrão
  // p_* da casa e, só se o PostgREST disser que a função/assinatura não
  // existe (PGRST202), os nomes alternativos. Qualquer outro erro = negado.
  for (const param of ['p_liga_id', 'liga_id', 'p_liga']) {
    const { data, error } = await supabase.rpc('pode_liga', { [param]: ligaId })
    if (!error) return data === true
    if (error.code !== 'PGRST202') return false
  }
  return false
}

/**
 * Exige sessão válida + pode_liga(ligaId). Devolve a resposta de erro
 * (401 sem sessão, 403 sem vínculo) ou null quando pode seguir.
 */
export async function exigirPodeLiga(req: Request, ligaId: string | null | undefined): Promise<NextResponse | null> {
  if (!ligaId || !UUID_RE.test(String(ligaId))) {
    return erroJson(400, 'Informe uma liga válida.')
  }
  const token = extrairTokenSessao(req)
  if (!token) return erroJson(401, 'Sessão inválida ou ausente. Faça login novamente.')
  const supabase = clienteAnonComSessao(token)
  if (!supabase) return erroJson(401, 'Sessão inválida ou ausente. Faça login novamente.')
  try {
    const { data, error } = await supabase.rpc('sessao_info')
    const info = error ? null : normalizarSessao(data)
    if (!info || info.tipo === 'manager') {
      return erroJson(401, 'Sessão inválida ou ausente. Faça login novamente.')
    }
    if (!(await rpcPodeLiga(supabase, String(ligaId)))) {
      return erroJson(403, 'Você não tem acesso a esta liga.')
    }
    return null
  } catch {
    return erroJson(401, 'Sessão inválida ou ausente. Faça login novamente.')
  }
}

/** Criador (master) segundo o banco: rpc eh_criador(), com fallback nas flags da sessão. */
export async function ehCriador(req: Request, sessao?: SessaoInfo | null): Promise<boolean> {
  const info = sessao ?? (await validarSessao(req))
  if (!info) return false
  if (info.eh_criador) return true
  const token = extrairTokenSessao(req)
  const supabase = token ? clienteAnonComSessao(token) : null
  if (!supabase) return false
  try {
    const { data, error } = await supabase.rpc('eh_criador')
    return !error && data === true
  } catch {
    return false
  }
}

/**
 * Vínculo com uma competição legada (ligafut/*): resolve a liga da competição
 * (competicoes.liga_id, com fallback no liga_id da própria linha quando
 * informado) e exige pode_liga. Competição legada sem liga => só criador.
 * `supabaseServico` é usado SÓ pra resolver o id (leitura), nunca pra validar.
 */
export async function exigirVinculoCompeticao(
  req: Request,
  supabaseServico: SupabaseClient,
  competicaoId: string | null | undefined,
  ligaIdConhecido?: string | null
): Promise<NextResponse | null> {
  const { sessao, erro } = await exigirSessao(req)
  if (erro) return erro

  let ligaId = ligaIdConhecido && UUID_RE.test(ligaIdConhecido) ? ligaIdConhecido : null
  if (!ligaId && competicaoId) {
    try {
      const { data } = await supabaseServico
        .from('competicoes')
        .select('liga_id')
        .eq('id', competicaoId)
        .maybeSingle()
      if (data?.liga_id && UUID_RE.test(String(data.liga_id))) ligaId = String(data.liga_id)
    } catch {
      ligaId = null
    }
  }

  if (ligaId) return exigirPodeLiga(req, ligaId)
  // Legada sem liga: só criador/admin da sessão.
  if (sessao.administrador || (await ehCriador(req, sessao))) return null
  return erroJson(403, 'Você não tem acesso a esta competição.')
}

// ---------------------------------------------------------------------------
// Rate-limit simples em memória (best effort: por instância, zera no deploy).
// Não é trava de segurança forte — é freio contra abuso/força bruta óbvia.
// ---------------------------------------------------------------------------
const janelas = new Map<string, number[]>()

export function ipDoRequest(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return fwd || req.headers.get('x-real-ip')?.trim() || 'sem-ip'
}

/** true = dentro do limite (e registra); false = estourou. */
export function rateLimitMemoria(chave: string, maximo: number, janelaMs: number): boolean {
  const agora = Date.now()
  const recentes = (janelas.get(chave) || []).filter((t) => agora - t < janelaMs)
  if (recentes.length >= maximo) {
    janelas.set(chave, recentes)
    return false
  }
  recentes.push(agora)
  janelas.set(chave, recentes)
  if (janelas.size > 5000) {
    for (const [k, v] of janelas) {
      if (!v.length || agora - v[v.length - 1] >= janelaMs) janelas.delete(k)
    }
  }
  return true
}
