'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'
import { useRouter } from 'next/navigation'
import {
  montarSessao,
  salvarSessao,
  limparSessao,
  clubeDaLiga,
  PAGINA_DO_TIME,
  type AuthUsuario,
  type ClubeDoUsuario,
} from '@/utils/sessao'
import { nomeBase } from '@/utils/plataforma'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Tela = 'login' | 'cadastro' | 'trocar' | 'trocar-obrigatoria' | 'escolher-clube'

const ERROS: Record<string, string> = {
  credenciais: '❌ Usuário ou senha inválidos!',
  usuario_existe: '❌ Esse usuário já existe. Escolha outro ou faça login.',
  usuario_curto: '⚠️ O usuário precisa ter pelo menos 3 caracteres.',
  usuario_invalido: '⚠️ Usuário só pode ter letras, números, ponto, hífen e underline.',
  nome_curto: '⚠️ Informe seu nome.',
  senha_curta: '⚠️ A senha precisa ter pelo menos 4 caracteres.',
  senha_igual: '⚠️ A nova senha precisa ser diferente da senha temporária.',
  senha_temporaria_expirada:
    '⌛ A senha temporária expirou. Peça uma nova ao administrador da liga.',
}

export default function LoginPage() {
  const router = useRouter()

  const [usuario, setUsuario] = useState('')
  const [nome, setNome] = useState('')
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [contato, setContato] = useState('')
  const [senha, setSenha] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('')
  const [loading, setLoading] = useState(false)
  const [tela, setTela] = useState<Tela>('login')
  const [showSenha, setShowSenha] = useState(false)
  const [showNovaSenha, setShowNovaSenha] = useState(false)
  const [authPendente, setAuthPendente] = useState<AuthUsuario | null>(null)

  useEffect(() => {
    limparSessao()
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('modo') === 'cadastro') setTela('cadastro')
    } catch {}
  }, [])

  const limparTexto = (valor: string) => valor.trim().toLowerCase()

  // Destino de retorno pós-login (?returnTo=/minhas-ligas): só rota interna,
  // sem open redirect. Sem returnTo válido, o destino depende do clube.
  const destinoRetorno = (): string | null => {
    try {
      const bruto = new URLSearchParams(window.location.search).get('returnTo') || ''
      if (
        bruto.startsWith('/') &&
        !bruto.startsWith('//') &&
        !bruto.includes('\\') &&
        !bruto.startsWith('/login')
      ) {
        return bruto
      }
    } catch {}
    return null
  }

  // Depois de autenticar: com clube cai direto no painel dele; sem clube
  // vai pra vitrine solicitar acesso; em mais de uma liga, escolhe o clube.
  // returnTo genérico de modo (/sou-jogador, /vitrine, /inicio) NÃO desvia
  // quem já tem clube — era isso que jogava o técnico do Flamengo na lista
  // de ligas em vez da página do clube dele. returnTo específico
  // (/torneios, /minhas-ligas...) continua valendo.
  const concluirLogin = (auth: AuthUsuario) => {
    const clubes = auth.clubes || []
    const retorno = destinoRetorno()
    // Link direto de liga (returnTo com ?liga=<id>): tendo clube nela,
    // cai direto na página do time daquela liga — mesmo com clubes em
    // mais de uma liga, sem passar pela escolha.
    const ligaParam = retorno?.match(/[?&]liga=([^&]+)/)?.[1]
    const clubeDaLigaEscolhida = clubeDaLiga(clubes, ligaParam ? decodeURIComponent(ligaParam) : null)
    if (clubeDaLigaEscolhida) {
      salvarSessao(montarSessao(auth, clubeDaLigaEscolhida))
      return router.push(PAGINA_DO_TIME)
    }
    const retornoGenerico =
      !retorno || ['/', '/inicio', '/sou-jogador', '/vitrine'].includes(retorno)
    if (clubes.length > 1 && retornoGenerico) {
      setAuthPendente(auth)
      setTela('escolher-clube')
      return
    }
    salvarSessao(montarSessao(auth))
    if (clubes.length && retornoGenerico) return router.push(PAGINA_DO_TIME)
    if (retorno) return router.push(retorno)
    router.push(clubes.length ? PAGINA_DO_TIME : '/vitrine')
  }

  const handleLogin = async () => {
    if (loading) return
    const usuarioLimpo = limparTexto(usuario)
    if (!usuarioLimpo || !senha.trim()) return alert('⚠️ Preencha usuário e senha!')
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('autenticar_usuario', {
        p_usuario: usuarioLimpo,
        p_senha: senha.trim(),
      })
      if (error || !data?.ok) return alert(ERROS[data?.erro] || ERROS.credenciais)
      if (data.precisa_trocar_senha) {
        setAuthPendente(data as AuthUsuario)
        setNovaSenha('')
        setConfirmarNovaSenha('')
        setTela('trocar-obrigatoria')
        return
      }
      concluirLogin(data as AuthUsuario)
    } catch (err) {
      console.error('Erro ao fazer login:', err)
      alert('❌ Ocorreu um erro ao tentar fazer login.')
    } finally {
      setLoading(false)
    }
  }

  const handleCadastro = async () => {
    if (loading) return
    const usuarioLimpo = limparTexto(usuario)
    if (!usuarioLimpo || !nome.trim() || !senha.trim())
      return alert('⚠️ Preencha usuário, nome e senha!')
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('cadastrar_jogador', {
        p_usuario: usuarioLimpo,
        p_nome: nome.trim(),
        p_senha: senha.trim(),
        p_contato: contato.trim() || null,
        p_nome_exibicao: nomeExibicao.trim() || null,
      })
      if (error || !data?.ok)
        return alert(ERROS[data?.erro] || '❌ Não foi possível criar sua conta agora.')
      // Token de sessão: se o cadastro não emitir, autentica na sequência
      // pra sessão já nascer com token (o servidor valida por ele).
      let authCadastro = data
      if (!data.sessao_token) {
        const { data: auth } = await supabase.rpc('autenticar_usuario', {
          p_usuario: usuarioLimpo,
          p_senha: senha.trim(),
        })
        if (auth?.ok && auth.sessao_token) {
          authCadastro = { ...data, sessao_token: auth.sessao_token, auth_version: auth.auth_version ?? data.auth_version }
        }
      }
      // Conta criada já entra logada, ainda sem clube: o próximo passo é
      // solicitar acesso numa liga da vitrine.
      concluirLogin({ ...authCadastro, administrador: false, clubes: [] } as AuthUsuario)
    } catch (err) {
      console.error('Erro ao cadastrar:', err)
      alert('❌ Ocorreu um erro ao criar sua conta.')
    } finally {
      setLoading(false)
    }
  }

  const handleTrocarSenha = async () => {
    const usuarioLimpo = limparTexto(usuario)
    if (!usuarioLimpo || !senha.trim() || !novaSenha.trim())
      return alert('⚠️ Preencha todos os campos!')
    if (novaSenha.trim().length < 4)
      return alert('⚠️ A nova senha precisa ter pelo menos 4 caracteres.')
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('trocar_senha_usuario', {
        p_usuario: usuarioLimpo,
        p_senha_atual: senha.trim(),
        p_nova_senha: novaSenha.trim(),
      })
      if (error || !data?.ok) return alert(ERROS[data?.erro] || ERROS.credenciais)
      alert('✅ Senha atualizada com sucesso!')
      setTela('login')
      setSenha('')
      setNovaSenha('')
    } catch (err) {
      console.error('Erro ao atualizar senha:', err)
      alert('❌ Erro ao tentar atualizar a senha.')
    } finally {
      setLoading(false)
    }
  }

  const handleTrocarSenhaObrigatoria = async () => {
    if (loading) return
    const usuarioLimpo = limparTexto(usuario)
    const nova = novaSenha.trim()
    if (!usuarioLimpo || !senha.trim() || !nova || !confirmarNovaSenha.trim())
      return alert('⚠️ Preencha a nova senha e a confirmação!')
    if (nova.length < 6)
      return alert('⚠️ A nova senha precisa ter pelo menos 6 caracteres.')
    if (nova === senha.trim())
      return alert('⚠️ A nova senha precisa ser diferente da senha temporária.')
    if (nova !== confirmarNovaSenha.trim())
      return alert('⚠️ A confirmação não bate com a nova senha.')

    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('trocar_senha_usuario', {
        p_usuario: usuarioLimpo,
        p_senha_atual: senha.trim(),
        p_nova_senha: nova,
      })
      if (error || !data?.ok) return alert(ERROS[data?.erro] || ERROS.credenciais)

      const { data: auth, error: authError } = await supabase.rpc('autenticar_usuario', {
        p_usuario: usuarioLimpo,
        p_senha: nova,
      })
      setSenha('')
      setNovaSenha('')
      setConfirmarNovaSenha('')
      if (authError || !auth?.ok) {
        alert('✅ Senha atualizada! Entre com a nova senha.')
        setAuthPendente(null)
        setTela('login')
        return
      }
      alert('✅ Senha atualizada com sucesso!')
      concluirLogin(auth as AuthUsuario)
    } catch (err) {
      console.error('Erro ao trocar senha temporária:', err)
      alert('❌ Erro ao tentar atualizar a senha.')
    } finally {
      setLoading(false)
    }
  }

  const escolherClube = (clube: ClubeDoUsuario) => {
    if (!authPendente) return
    salvarSessao(montarSessao(authPendente, clube))
    router.push(PAGINA_DO_TIME)
  }

  const executarEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    if (tela === 'login') handleLogin()
    else if (tela === 'cadastro') handleCadastro()
    else if (tela === 'trocar') handleTrocarSenha()
    else if (tela === 'trocar-obrigatoria') handleTrocarSenhaObrigatoria()
  }

  const input =
    'w-full rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20'

  const titulo =
    tela === 'login'
      ? 'Login ProLiga FC'
      : tela === 'cadastro'
        ? 'Criar conta de jogador'
        : tela === 'trocar'
          ? 'Trocar Senha'
          : tela === 'trocar-obrigatoria'
            ? 'Crie sua nova senha'
            : 'Qual clube você quer comandar?'
  const retornoBruto = (() => {
    try { return new URLSearchParams(window.location.search).get('returnTo') || '' } catch { return '' }
  })()
  const modoDestino = retornoBruto.startsWith('/torneios')
    ? 'Torneios Rápidos'
    : retornoBruto.startsWith('/sou-jogador')
      ? 'Master Liga'
      : null
  const subtitulo =
    tela === 'login'
      ? modoDestino
        ? `Entre para jogar na ${modoDestino}.`
        : 'Entre para gerenciar seu clube, elenco e mercado.'
      : tela === 'cadastro'
        ? 'Seu login fica vinculado ao clube quando o administrador aceitar você numa liga.'
        : tela === 'trocar'
          ? 'Atualize sua senha com segurança.'
          : tela === 'trocar-obrigatoria'
            ? 'O administrador resetou seu acesso. Troque a senha temporária para entrar.'
            : 'Você tem clube em mais de uma liga. Escolha pra entrar no painel.'

  return (
    <main className="min-h-screen bg-[#05070d] text-white flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#0f9f5f33,transparent_35%),radial-gradient(circle_at_bottom,#0ea5e933,transparent_30%)]" />
      <div className="absolute inset-0 opacity-[0.08] bg-[linear-gradient(45deg,#ffffff_1px,transparent_1px)] bg-[length:22px_22px]" />

      <section className="relative w-full max-w-[390px] rounded-[28px] border border-white/10 bg-white/10 backdrop-blur-xl shadow-[0_30px_90px_rgba(0,0,0,0.65)] overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-emerald-500 via-lime-400 to-cyan-400" />

        <div className="p-7">
          <div className="text-center mb-7">
            <img
              src="/escudo-proliga-fc.png"
              alt="ProLiga FC"
              className="mx-auto mb-4 h-16 w-16 rounded-2xl object-cover shadow-lg shadow-emerald-500/30"
            />
            <h1 className="text-2xl font-black tracking-tight">{titulo}</h1>
            <p className="mt-2 text-sm text-white/60">{subtitulo}</p>
          </div>

          {tela === 'escolher-clube' && authPendente ? (
            <div className="space-y-3">
              {(authPendente.clubes || []).map((c) => (
                <button
                  key={c.time_id}
                  type="button"
                  onClick={() => escolherClube(c)}
                  className="w-full rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-left transition hover:border-emerald-400/60 hover:bg-emerald-500/10"
                >
                  <span className="block text-sm font-black">⚽ {c.clube}</span>
                  <span className="mt-0.5 block text-xs font-bold text-white/55">
                    {c.liga || 'Liga'}{c.base ? ` · ${nomeBase(c.base)}` : ''}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Usuário"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                onKeyDown={executarEnter}
                autoCapitalize="none"
                disabled={tela === 'trocar-obrigatoria'}
                className={`${input} disabled:cursor-not-allowed disabled:opacity-60`}
              />

              {tela === 'cadastro' && (
                <>
                  <input
                    type="text"
                    placeholder="Seu nome (como o admin vai te ver)"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    onKeyDown={executarEnter}
                    className={input}
                  />
                  <input
                    type="text"
                    placeholder="Como quer ser chamado? (ex.: Brunão)"
                    value={nomeExibicao}
                    onChange={(e) => setNomeExibicao(e.target.value)}
                    onKeyDown={executarEnter}
                    className={input}
                  />
                  <input
                    type="text"
                    placeholder="WhatsApp ou e-mail (opcional)"
                    value={contato}
                    onChange={(e) => setContato(e.target.value)}
                    onKeyDown={executarEnter}
                    className={input}
                  />
                </>
              )}

              {tela !== 'trocar-obrigatoria' && (
                <div className="relative">
                  <input
                    type={showSenha ? 'text' : 'password'}
                    placeholder={tela === 'trocar' ? 'Senha atual' : 'Senha'}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    onKeyDown={executarEnter}
                    className={`${input} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSenha(!showSenha)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-white/60 hover:text-white"
                  >
                    {showSenha ? '🙈' : '👁️'}
                  </button>
                </div>
              )}

              {(tela === 'trocar' || tela === 'trocar-obrigatoria') && (
                <div className="relative">
                  <input
                    type={showNovaSenha ? 'text' : 'password'}
                    placeholder="Nova senha"
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    onKeyDown={executarEnter}
                    className={`${input} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNovaSenha(!showNovaSenha)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-white/60 hover:text-white"
                  >
                    {showNovaSenha ? '🙈' : '👁️'}
                  </button>
                </div>
              )}

              {tela === 'trocar-obrigatoria' && (
                <input
                  type={showNovaSenha ? 'text' : 'password'}
                  placeholder="Confirme a nova senha"
                  value={confirmarNovaSenha}
                  onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                  onKeyDown={executarEnter}
                  className={input}
                />
              )}

              <button
                type="button"
                onClick={
                  tela === 'login'
                    ? handleLogin
                    : tela === 'cadastro'
                      ? handleCadastro
                      : tela === 'trocar-obrigatoria'
                        ? handleTrocarSenhaObrigatoria
                        : handleTrocarSenha
                }
                disabled={loading}
                className={[
                  'w-full rounded-2xl py-3 text-sm font-black transition-all shadow-lg',
                  loading
                    ? 'bg-gray-600 text-white/70 cursor-not-allowed'
                    : 'bg-emerald-500 text-black hover:bg-emerald-400 hover:scale-[1.02] shadow-emerald-500/25',
                ].join(' ')}
              >
                {loading
                  ? 'Processando...'
                  : tela === 'login'
                    ? 'Entrar no ProLiga FC'
                    : tela === 'cadastro'
                      ? 'Criar conta e entrar'
                      : tela === 'trocar-obrigatoria'
                        ? 'Salvar nova senha e entrar'
                        : 'Atualizar senha'}
              </button>
            </div>
          )}

          <div className="mt-5 flex flex-col items-center gap-2 text-center">
            {tela === 'login' && (
              <>
                <button
                  type="button"
                  onClick={() => { setTela('cadastro'); setSenha('') }}
                  className="text-xs font-black text-emerald-300 hover:text-emerald-200 hover:underline"
                >
                  Sou jogador novo — criar minha conta
                </button>
                <button
                  type="button"
                  onClick={() => { setTela('trocar'); setSenha(''); setNovaSenha('') }}
                  className="text-xs text-white/55 hover:text-white hover:underline"
                >
                  Trocar minha senha
                </button>
              </>
            )}
            {tela !== 'login' && tela !== 'escolher-clube' && (
              <button
                type="button"
                onClick={() => {
                  setTela('login')
                  setSenha('')
                  setNovaSenha('')
                  setConfirmarNovaSenha('')
                  setAuthPendente(null)
                }}
                className="text-xs text-emerald-300 hover:text-emerald-200 hover:underline"
              >
                {tela === 'trocar-obrigatoria'
                  ? 'Cancelar e voltar ao login'
                  : 'Já tenho conta — voltar ao login'}
              </button>
            )}
            <Link href="/inicio" className="text-xs text-white/45 hover:text-white hover:underline">
              ← Voltar ao início
            </Link>
          </div>

          {tela === 'trocar-obrigatoria' && (
            <p className="mt-6 text-center text-[11px] leading-relaxed text-white/55">
              A senha temporária vale por 72 horas e deixa de funcionar assim que você salvar a nova senha.
            </p>
          )}
          <div className="mt-6 text-center">
            <Link href="/administrador"
              className="rounded-full bg-black/35 px-4 py-2 text-xs font-black text-yellow-200/90 ring-1 ring-yellow-300/40 transition hover:bg-yellow-300 hover:text-black">
              Quero virar ADM e criar minhas ligas
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
