'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Check,
  Clock3,
  Copy,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import { createClient } from '@/lib/supabaseLiga'
import { lerSessao } from '@/utils/sessao'
import { nomeBase } from '@/utils/plataforma'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type ClubeUsuario = {
  time_id: string
  clube: string
  liga_id: string
  liga?: string | null
  base?: string | null
}

type UsuarioReset = {
  usuario_id: number
  usuario: string
  nome: string
  senha_temporaria_pendente?: boolean
  senha_temporaria_expira_em?: string | null
  senha_resetada_em?: string | null
  senha_resetada_por?: string | null
  clubes: ClubeUsuario[]
}

type ResultadoReset = {
  usuario: string
  nome: string
  senha_temporaria: string
  expira_em: string
}

const ERROS: Record<string, string> = {
  admin_invalido: 'Senha do administrador incorreta.',
  admin_senha_temporaria:
    'Você está com senha temporária. Troque sua senha antes de resetar outro usuário.',
  sem_permissao: 'Este login não administra nenhuma liga.',
  usuario_nao_encontrado: 'Usuário não encontrado.',
  usuario_fora_da_liga: 'Este usuário não está em uma liga administrada por você.',
  reset_proprio_usuario: 'Para trocar a própria senha, use a tela de login.',
  alvo_administrador: 'Senha de administrador não pode ser resetada por aqui.',
}

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function formatarDataHora(iso?: string | null) {
  if (!iso) return null
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return null
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminUsuariosPage() {
  const [adminUsuario, setAdminUsuario] = useState('')
  const [adminSenha, setAdminSenha] = useState('')
  const [usuarios, setUsuarios] = useState<UsuarioReset[] | null>(null)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [resetando, setResetando] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoReset | null>(null)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    const sessao = lerSessao()
    if (sessao?.usuario) setAdminUsuario(sessao.usuario)
  }, [])

  const filtrados = useMemo(() => {
    if (!usuarios) return []
    const termo = normalizar(busca.trim())
    if (!termo) return usuarios
    return usuarios.filter((u) => {
      const clubes = (u.clubes || [])
        .map((c) => `${c.clube} ${c.liga || ''} ${c.base || ''}`)
        .join(' ')
      return normalizar(`${u.nome} ${u.usuario} ${clubes}`).includes(termo)
    })
  }, [busca, usuarios])

  const usuarioSelecionado = usuarios?.find((u) => u.usuario === selecionado) || null

  async function carregarUsuarios() {
    if (carregando) return
    const admin = adminUsuario.trim().toLowerCase()
    if (!admin || !adminSenha) {
      setErro('Informe seu usuário de administrador e confirme sua senha.')
      return
    }

    setCarregando(true)
    setErro(null)
    setMensagem(null)
    setResultado(null)
    try {
      const { data, error } = await supabase.rpc('listar_usuarios_para_reset_senha', {
        p_admin_usuario: admin,
        p_admin_senha: adminSenha,
      })
      if (error || !data?.ok) {
        setUsuarios(null)
        setSelecionado(null)
        setErro(ERROS[data?.erro] || 'Não foi possível carregar os usuários.')
        return
      }
      const lista = (data.usuarios || []) as UsuarioReset[]
      setUsuarios(lista)
      setSelecionado((atual) =>
        atual && lista.some((u) => u.usuario === atual) ? atual : null
      )
      setMensagem(
        lista.length
          ? `${lista.length} usuário${lista.length === 1 ? '' : 's'} disponível${lista.length === 1 ? '' : 'is'} para reset.`
          : 'Nenhum usuário disponível para reset nas suas ligas.'
      )
    } catch {
      setErro('Não foi possível carregar os usuários agora.')
    } finally {
      setCarregando(false)
    }
  }

  async function gerarTemporaria() {
    if (resetando || !usuarioSelecionado) return
    const admin = adminUsuario.trim().toLowerCase()
    if (!admin || !adminSenha) {
      setErro('Confirme novamente sua senha de administrador para gerar a temporária.')
      return
    }

    const confirmou = window.confirm(
      `Resetar a senha de ${usuarioSelecionado.nome} (@${usuarioSelecionado.usuario})?\n\n` +
        'A senha atual deixa de funcionar na hora e a sessão antiga é derrubada. ' +
        'Ele terá 72 horas para entrar com a temporária e criar uma nova senha.'
    )
    if (!confirmou) return

    setResetando(true)
    setErro(null)
    setMensagem(null)
    setResultado(null)
    setCopiado(false)
    try {
      const { data, error } = await supabase.rpc('resetar_senha_usuario_admin', {
        p_admin_usuario: admin,
        p_admin_senha: adminSenha,
        p_usuario_alvo: usuarioSelecionado.usuario,
      })
      if (error || !data?.ok) {
        setErro(ERROS[data?.erro] || 'Não foi possível resetar a senha.')
        return
      }

      setResultado({
        usuario: data.usuario,
        nome: data.nome,
        senha_temporaria: data.senha_temporaria,
        expira_em: data.expira_em,
      })
      setUsuarios((atual) =>
        (atual || []).map((u) =>
          u.usuario === data.usuario
            ? {
                ...u,
                senha_temporaria_pendente: true,
                senha_temporaria_expira_em: data.expira_em,
                senha_resetada_em: new Date().toISOString(),
                senha_resetada_por: admin,
              }
            : u
        )
      )
      // A senha do ADM não fica guardada depois da ação.
      setAdminSenha('')
    } catch {
      setErro('Não foi possível resetar a senha agora.')
    } finally {
      setResetando(false)
    }
  }

  async function copiarTemporaria() {
    if (!resultado) return
    try {
      await navigator.clipboard.writeText(resultado.senha_temporaria)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2500)
    } catch {
      setErro('Não consegui copiar automaticamente. Selecione a senha temporária e copie manualmente.')
    }
  }

  const input =
    'w-full rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20'

  return (
    <main className="min-h-screen bg-[#060d1a] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(16,185,129,0.18),transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-3 pb-14 pt-6 sm:px-5 sm:pt-8">
        <Link
          href="/admin"
          className="mb-4 inline-flex items-center gap-2 text-sm font-black text-white/55 transition hover:text-white"
        >
          <ArrowLeft size={17} /> Administração Geral
        </Link>

        <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-emerald-500/[0.14] via-white/[0.05] to-amber-400/[0.08] p-5 shadow-2xl backdrop-blur-md sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300" />
          <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">
            <KeyRound size={15} /> ProLiga FC · Administração
          </p>
          <h1 className="mt-2 text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">
            Usuários e <span className="text-emerald-300">senhas</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/60">
            Escolha o jogador e gere uma senha temporária. A senha atual nunca aparece:
            ela deixa de funcionar na hora, a sessão antiga cai e ele é obrigado a criar
            uma nova senha no primeiro acesso.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-black">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1.5 text-emerald-200 ring-1 ring-emerald-300/25">
              <ShieldCheck size={14} /> Confirmação do ADM obrigatória
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1.5 text-amber-200 ring-1 ring-amber-300/25">
              <Clock3 size={14} /> Temporária válida por 72 horas
            </span>
          </div>
        </header>

        <section className="mt-4 rounded-[28px] border border-white/10 bg-white/[0.055] p-5 shadow-xl backdrop-blur-md sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-black">
            <Lock size={18} className="text-emerald-300" /> Confirmar administrador
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/55">
            Sua senha é usada só para autorizar a lista e o reset. Ela não fica salva nesta tela.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={adminUsuario}
              onChange={(e) => setAdminUsuario(e.target.value)}
              placeholder="Usuário do administrador"
              autoCapitalize="none"
              autoComplete="username"
              className={input}
            />
            <input
              type="password"
              value={adminSenha}
              onChange={(e) => setAdminSenha(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') carregarUsuarios()
              }}
              placeholder="Sua senha de administrador"
              autoComplete="current-password"
              className={input}
            />
            <button
              type="button"
              onClick={carregarUsuarios}
              disabled={carregando}
              className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-black text-black shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/45"
            >
              {carregando ? 'Carregando...' : usuarios ? 'Atualizar usuários' : 'Carregar usuários'}
            </button>
          </div>
        </section>

        {erro && (
          <p className="mt-4 rounded-2xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-200">
            {erro}
          </p>
        )}
        {mensagem && !resultado && (
          <p className="mt-4 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-200">
            {mensagem}
          </p>
        )}

        {resultado && (
          <section className="mt-4 overflow-hidden rounded-[28px] border border-amber-300/30 bg-gradient-to-br from-amber-400/[0.14] via-white/[0.05] to-emerald-500/[0.10] p-5 shadow-2xl sm:p-6">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-amber-200">
              Senha temporária gerada
            </p>
            <h2 className="mt-2 text-xl font-black">
              {resultado.nome} <span className="text-white/50">@{resultado.usuario}</span>
            </h2>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <code className="flex flex-1 items-center justify-center rounded-2xl border border-white/15 bg-black/45 px-4 py-4 text-center text-xl font-black tracking-[0.12em] text-amber-100 sm:text-2xl">
                {resultado.senha_temporaria}
              </code>
              <button
                type="button"
                onClick={copiarTemporaria}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-300 px-5 py-3 text-sm font-black text-black transition hover:bg-amber-200"
              >
                {copiado ? <Check size={18} /> : <Copy size={18} />}
                {copiado ? 'Copiada' : 'Copiar'}
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Entregue só para ele, em conversa privada. Vale até{' '}
              <strong className="text-white">{formatarDataHora(resultado.expira_em)}</strong>.
              No primeiro acesso, ele terá que criar uma nova senha.
            </p>
            <button
              type="button"
              onClick={() => setResultado(null)}
              className="mt-4 text-sm font-black text-white/55 underline-offset-4 transition hover:text-white hover:underline"
            >
              Ocultar senha temporária
            </button>
          </section>
        )}

        {usuarios !== null && (
          <section className="mt-4 rounded-[28px] border border-white/10 bg-white/[0.055] p-5 shadow-xl backdrop-blur-md sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black">
                  <Users size={18} className="text-emerald-300" /> Escolher usuário
                </h2>
                <p className="mt-1 text-sm text-white/50">
                  Só aparecem jogadores das ligas que você administra.
                </p>
              </div>
              <label className="relative block w-full sm:max-w-xs">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35"
                />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar nome, login, clube ou liga"
                  className={`${input} pl-10`}
                />
              </label>
            </div>

            {filtrados.length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {filtrados.map((u) => {
                  const ativo = selecionado === u.usuario
                  const expira = formatarDataHora(u.senha_temporaria_expira_em)
                  return (
                    <button
                      key={u.usuario_id}
                      type="button"
                      onClick={() => setSelecionado(u.usuario)}
                      className={`rounded-3xl border p-4 text-left transition active:scale-[0.99] ${
                        ativo
                          ? 'border-emerald-300/60 bg-emerald-500/[0.13] ring-2 ring-emerald-400/20'
                          : 'border-white/10 bg-black/25 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-start gap-3">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                            ativo ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white/65'
                          }`}
                        >
                          <UserRound size={21} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-black">{u.nome}</span>
                          <span className="block truncate text-sm font-bold text-white/50">
                            @{u.usuario}
                          </span>
                          {(u.clubes || []).length ? (
                            <span className="mt-2 flex flex-wrap gap-1.5">
                              {u.clubes.map((c) => (
                                <span
                                  key={`${c.liga_id}-${c.time_id}`}
                                  className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-black text-white/65 ring-1 ring-white/10"
                                >
                                  {c.clube}
                                  {c.liga ? ` · ${c.liga}` : ''}
                                  {c.base ? ` · ${nomeBase(c.base)}` : ''}
                                </span>
                              ))}
                            </span>
                          ) : (
                            <span className="mt-2 block text-xs font-bold text-white/40">
                              Sem clube vinculado
                            </span>
                          )}
                          {u.senha_temporaria_pendente && (
                            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-2.5 py-1 text-[11px] font-black text-amber-200 ring-1 ring-amber-300/25">
                              <Clock3 size={12} /> Temporária pendente
                              {expira ? ` até ${expira}` : ''}
                            </span>
                          )}
                        </span>
                        <span
                          className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            ativo
                              ? 'border-emerald-300 bg-emerald-400 text-black'
                              : 'border-white/20 text-transparent'
                          }`}
                        >
                          <Check size={15} strokeWidth={3} />
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-white/15 bg-black/20 px-4 py-8 text-center text-sm font-bold text-white/45">
                Nenhum usuário encontrado nessa busca.
              </p>
            )}

            <div className="mt-5 rounded-3xl border border-white/10 bg-black/25 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
              <div>
                <p className="text-sm font-black">
                  {usuarioSelecionado
                    ? `Resetar ${usuarioSelecionado.nome} (@${usuarioSelecionado.usuario})`
                    : 'Selecione um usuário para continuar'}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/50">
                  {adminSenha
                    ? 'A temporária aparece uma única vez depois da confirmação.'
                    : 'Depois de gerar uma temporária, confirme sua senha novamente para outro reset.'}
                </p>
              </div>
              <button
                type="button"
                onClick={gerarTemporaria}
                disabled={!usuarioSelecionado || resetando}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-300 px-5 py-3.5 text-sm font-black text-black shadow-lg shadow-amber-400/15 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/40 sm:mt-0 sm:w-auto"
              >
                <KeyRound size={18} />
                {resetando ? 'Gerando...' : 'Gerar senha temporária'}
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
