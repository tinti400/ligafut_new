'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabaseLiga'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Convite = {
  ok: boolean
  clube?: string
  tecnico?: string | null
  liga?: string
  usado?: boolean
  erro?: string
}

export default function ConvitePage() {
  const params = useParams()
  const token = String(params?.token ?? '')
  const [convite, setConvite] = useState<Convite | null>(null)
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [aceitando, setAceitando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aceito, setAceito] = useState(false)

  useEffect(() => {
    if (!token) return
    supabase
      .rpc('consultar_convite_migracao', { p_token: token })
      .then(({ data, error }) => {
        if (error || !data?.ok) setConvite({ ok: false, erro: 'convite_invalido' })
        else setConvite(data as Convite)
      })
  }, [token])

  async function aceitar() {
    setAceitando(true)
    setErro(null)
    const { data, error } = await supabase.rpc('aceitar_convite_migracao', {
      p_token: token,
      p_usuario: usuario.trim(),
      p_senha: senha,
    })
    setAceitando(false)
    if (error || !data?.ok) {
      setErro(
        data?.erro === 'credenciais'
          ? 'Login ou senha não conferem. Se ainda não tem conta, crie uma na tela de login e volte aqui.'
          : data?.erro === 'convite_usado'
            ? 'Este convite já foi aceito por outro técnico. Fale com o ADM da liga.'
            : 'Não consegui aceitar o convite agora. Tente de novo.'
      )
    } else {
      setAceito(true)
      setSenha('')
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#14532d_0%,#020617_45%,#000_100%)] px-4 py-8 text-white">
      <div className="mx-auto w-full max-w-xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
          ProLiga FC · Convite
        </p>
        {!convite && <p className="mt-4 text-sm text-zinc-300">Conferindo seu convite…</p>}
        {convite && !convite.ok && (
          <div className="mt-4 rounded-3xl border border-red-500/40 bg-red-950/40 p-5">
            <h1 className="text-2xl font-black">Convite não encontrado</h1>
            <p className="mt-2 text-sm text-red-100">
              Confira se o link veio inteiro do WhatsApp, ou peça um novo ao ADM da liga.
            </p>
          </div>
        )}
        {convite?.ok && (
          <section className="mt-4 rounded-3xl border border-green-500/30 bg-zinc-950/70 p-5">
            <h1 className="text-3xl font-black leading-tight">
              Você foi convidado para comandar o {convite.clube}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Liga <strong className="text-white">{convite.liga}</strong>, migrando para a
              ProLiga FC: gestão no site, resenha no WhatsApp. Aceite com seu login para
              garantir o clube — o elenco entra na importação assistida com o ADM.
            </p>
            {aceito ? (
              <div className="mt-4 rounded-2xl border border-green-500/40 bg-green-950/40 p-4">
                <p className="font-black">✅ Clube garantido, técnico!</p>
                <p className="mt-1 text-sm text-zinc-200">
                  O {convite.clube} está reservado para você. Entre na ProLiga e acompanhe a
                  montagem da liga com o ADM.
                </p>
                <Link
                  href="/login"
                  className="mt-3 block rounded-2xl bg-gradient-to-r from-green-600 to-green-500 px-4 py-3 text-center text-base font-black text-white"
                >
                  Entrar na ProLiga
                </Link>
              </div>
            ) : (
              <>
                <div className="mt-4 grid gap-2">
                  <input
                    type="text"
                    autoComplete="username"
                    placeholder="Seu usuário ProLiga"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    className="w-full rounded-2xl border border-zinc-700 bg-black/60 px-4 py-3 text-base text-white placeholder:text-zinc-500 focus:border-green-500 focus:outline-none"
                  />
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Sua senha"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    className="w-full rounded-2xl border border-zinc-700 bg-black/60 px-4 py-3 text-base text-white placeholder:text-zinc-500 focus:border-green-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={aceitar}
                  disabled={!usuario.trim() || !senha || aceitando}
                  className="mt-3 w-full rounded-2xl bg-gradient-to-r from-green-600 to-green-500 px-4 py-3.5 text-base font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {aceitando ? 'Aceitando…' : `Assumir o ${convite.clube}`}
                </button>
                <p className="mt-2 text-center text-xs text-zinc-500">
                  Ainda não tem conta?{' '}
                  <Link href="/login" className="font-bold text-green-300 underline">
                    Crie na tela de login
                  </Link>{' '}
                  e volte neste link.
                </p>
                <div aria-live="polite">
                  {erro && (
                    <p className="mt-3 rounded-2xl border border-red-500/40 bg-red-950/40 p-3 text-sm text-red-100">
                      {erro}
                    </p>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
