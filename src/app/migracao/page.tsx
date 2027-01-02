'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
import type { CompeticaoMigracao, FonteMigracao, ResultadoMigracao } from '@/utils/migracaoLink'

// Migração em 1 clique: o ADM cola o link público da liga (Arena Virtual /
// Arena17), autoriza a leitura e vê o rascunho do que veio. Esta tela NÃO
// grava o rascunho no banco (RPC criar_rascunho_migracao, com login do ADM)
// e gera um convite por clube. Elenco e caixa são importação
// assistida (print/planilha), nunca lidos do link público.

interface RespostaLeitura {
  ok: boolean
  fonte: FonteMigracao | null
  nome?: string | null
  competicoes?: CompeticaoMigracao[]
  clubes?: string[]
  resultados?: ResultadoMigracao[]
  avisos?: string[]
  erro?: string
}

const NOME_FONTE: Record<FonteMigracao, string> = {
  arenavirtual: 'Arena Virtual',
  arena17: 'Arena17',
}

export default function MigracaoPage() {
  const [url, setUrl] = useState('')
  const [autorizou, setAutorizou] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState<RespostaLeitura | null>(null)
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [gravando, setGravando] = useState(false)
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [convites, setConvites] = useState<
    { clube: string; tecnico: string | null; token: string }[] | null
  >(null)

  async function lerLink() {
    setLendo(true)
    setErro(null)
    setRascunho(null)
    try {
      const res = await fetch('/api/migracao/ler-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      })
      const dados = (await res.json().catch(() => null)) as RespostaLeitura | null
      if (!dados) {
        setErro('A leitura não respondeu. Tente de novo em instantes.')
      } else if (!dados.ok) {
        setErro(dados.erro ?? 'Não consegui ler esse link público.')
      } else {
        setRascunho(dados)
      }
    } catch {
      setErro('Sem conexão para ler o link. Confira sua internet e tente de novo.')
    } finally {
      setLendo(false)
    }
  }

  async function confirmarMigracao() {
    if (!rascunho?.fonte) return
    setGravando(true)
    setErroGravar(null)
    try {
      const { data, error } = await supabase.rpc('criar_rascunho_migracao', {
        p_usuario: usuario.trim(),
        p_senha: senha,
        p_fonte: rascunho.fonte === 'arenavirtual' ? 'arena_virtual' : 'arena17',
        p_url: url.trim(),
        p_nome: rascunho.nome ?? 'Liga migrada',
        p_dados: {
          competicoes: rascunho.competicoes ?? [],
          resultados: rascunho.resultados ?? [],
          avisos: rascunho.avisos ?? [],
        },
        p_clubes: (rascunho.clubes ?? []).map((clube) => ({ clube })),
      })
      if (error || !data?.ok) {
        setErroGravar(
          data?.erro === 'credenciais'
            ? 'Login ou senha do ADM não conferem. Confira e tente de novo.'
            : 'Não consegui gravar o rascunho agora. Tente de novo em instantes.'
        )
      } else {
        setConvites(data.convites ?? [])
        setSenha('')
      }
    } catch {
      setErroGravar('Sem conexão para gravar o rascunho. Confira sua internet.')
    } finally {
      setGravando(false)
    }
  }

  const competicoes = rascunho?.competicoes ?? []
  const clubes = rascunho?.clubes ?? []
  const resultados = rascunho?.resultados ?? []
  const avisos = rascunho?.avisos ?? []
  const clubesConvite = clubes.length > 0 ? clubes.slice(0, 8) : ['Seu clube']

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#14532d_0%,#020617_45%,#000_100%)] px-4 py-8 text-white">
      <div className="mx-auto w-full max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
          ProLiga FC · Migração
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight">
          Traga sua liga em 1 clique
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">
          Cole o link <strong className="text-white">público</strong> da sua liga na Arena
          Virtual ou na Arena17. A gente lê só o que está aberto na página — competições,
          clubes e placares recentes — e monta um rascunho pra você conferir. Sem sua senha,
          sem login, sem mexer na liga antiga.
        </p>

        <section className="mt-6 rounded-3xl border border-yellow-500/25 bg-zinc-950/70 p-4 shadow-2xl sm:p-5">
          <label htmlFor="link-liga" className="text-sm font-bold">
            1. Link público da liga
          </label>
          <input
            id="link-liga"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://sualiga.arenavirtual.net/campeonatos"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-zinc-700 bg-black/60 px-4 py-3 text-base text-white placeholder:text-zinc-500 focus:border-green-500 focus:outline-none"
          />
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Vale o endereço que abre sem login: <span className="text-zinc-200">sualiga.arenavirtual.net</span> ou{' '}
            <span className="text-zinc-200">arena17.com/campeonato/...</span>
          </p>

          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-800 bg-black/40 p-3">
            <input
              type="checkbox"
              checked={autorizou}
              onChange={(e) => setAutorizou(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-green-500"
            />
            <span className="text-sm leading-relaxed text-zinc-200">
              Sou ADM/dono desta liga e autorizo o ProLiga FC a ler a página pública deste
              link para montar o rascunho da migração.
            </span>
          </label>

          <button
            type="button"
            onClick={lerLink}
            disabled={!url.trim() || !autorizou || lendo}
            className="mt-4 w-full rounded-2xl bg-gradient-to-r from-green-600 to-green-500 px-4 py-3.5 text-base font-black text-white shadow-lg shadow-green-950/50 transition enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {lendo ? 'Lendo a página pública…' : '2. Ler link e montar rascunho'}
          </button>
          {!autorizou && (
            <p className="mt-2 text-center text-xs text-zinc-500">
              Marque a autorização acima para liberar a leitura.
            </p>
          )}

          <div aria-live="polite">
            {erro && (
              <div className="mt-4 rounded-2xl border border-red-500/40 bg-red-950/40 p-4 text-sm leading-relaxed text-red-100">
                <p className="font-bold">Não deu para ler esse link.</p>
                <p className="mt-1">{erro}</p>
              </div>
            )}
          </div>
        </section>

        {rascunho && (
          <section aria-live="polite" className="mt-6 space-y-4">
            <div className="rounded-3xl border border-green-500/30 bg-zinc-950/70 p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-green-400">
                Rascunho lido{rascunho.fonte ? ` · ${NOME_FONTE[rascunho.fonte]}` : ''}
              </p>
              <h2 className="mt-1 text-2xl font-black leading-tight">
                {rascunho.nome ?? 'Liga sem nome no título público'}
              </h2>
              <p className="mt-2 text-sm text-zinc-300">
                {competicoes.length} competiç{competicoes.length === 1 ? 'ão' : 'ões'} ·{' '}
                {clubes.length} clube{clubes.length === 1 ? '' : 's'} · {resultados.length}{' '}
                placar{resultados.length === 1 ? '' : 'es'} recente{resultados.length === 1 ? '' : 's'}
              </p>

              {avisos.length > 0 && (
                <ul className="mt-3 space-y-1.5 rounded-2xl border border-yellow-500/30 bg-yellow-950/30 p-3 text-xs leading-relaxed text-yellow-100">
                  {avisos.map((aviso) => (
                    <li key={aviso}>⚠️ {aviso}</li>
                  ))}
                </ul>
              )}
            </div>

            {competicoes.length > 0 && (
              <div className="rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
                <h3 className="text-base font-black text-yellow-400">Competições encontradas</h3>
                <ul className="mt-3 space-y-2">
                  {competicoes.map((c) => (
                    <li
                      key={`${c.caminho ?? ''}-${c.nome}`}
                      className="rounded-xl border border-zinc-800 bg-black/40 px-3 py-2 text-sm font-semibold"
                    >
                      {c.nome}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {clubes.length > 0 && (
              <div className="rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
                <h3 className="text-base font-black text-yellow-400">Clubes encontrados</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {clubes.map((clube) => (
                    <li
                      key={clube}
                      className="rounded-full border border-green-500/30 bg-green-950/40 px-3 py-1.5 text-sm font-semibold"
                    >
                      {clube}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {resultados.length > 0 && (
              <div className="rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
                <h3 className="text-base font-black text-yellow-400">Placares recentes</h3>
                <ul className="mt-3 space-y-2">
                  {resultados.map((r, i) => (
                    <li
                      key={`${r.mandante}-${r.golsMandante}-${r.golsVisitante}-${r.visitante}-${i}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-black/40 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">{r.mandante}</span>
                      <span className="shrink-0 rounded-lg bg-zinc-900 px-2 py-0.5 font-black text-yellow-300">
                        {r.golsMandante} × {r.golsVisitante}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-right font-semibold">{r.visitante}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section className="mt-6 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
          <h2 className="text-base font-black text-yellow-400">
            Elenco e caixa: importação assistida
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">
            Elenco de cada clube e saldo em caixa não ficam na página pública, então não
            inventamos esses números. Eles entram com você: envie print ou planilha do elenco
            e do caixa de cada clube e a gente monta junto, clube a clube, antes de valer.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-yellow-500/40 bg-yellow-950/40 px-3 py-1.5 text-xs font-bold text-yellow-200">
              Elenco · assistida (print/planilha)
            </span>
            <span className="rounded-full border border-yellow-500/40 bg-yellow-950/40 px-3 py-1.5 text-xs font-bold text-yellow-200">
              Caixa · assistida (print/planilha)
            </span>
          </div>
        </section>

        <section className="mt-4 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
          <h2 className="text-base font-black text-yellow-400">Convite por técnico</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">
            {convites
              ? 'Rascunho gravado! Cada clube ganhou um link de convite próprio — mande o link de cada técnico no WhatsApp para ele assumir o time:'
              : 'Quando o rascunho for gravado, cada clube ganha um link de convite próprio para o técnico assumir o time. É assim que vai ficar:'}
          </p>
          <ul className="mt-3 space-y-2">
            {(convites
              ? convites.map((c) => c.clube)
              : clubesConvite
            ).map((clube, i) => (
              <li
                key={`${clube}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-black/40 px-3 py-2 text-sm"
              >
                <span className="font-semibold">{clube}</span>
                {convites ? (
                  <code className="break-all rounded-lg bg-zinc-900 px-2 py-0.5 text-xs text-green-300">
                    /convite/{convites[i].token}
                  </code>
                ) : (
                  <code className="rounded-lg bg-zinc-900 px-2 py-0.5 text-xs text-green-300">
                    /convite/&lt;token&gt;
                  </code>
                )}
              </li>
            ))}
          </ul>
          {!convites && (
            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              Prévia apenas: os links de verdade nascem na gravação do rascunho, um por clube.
            </p>
          )}
        </section>

        <section className="mt-4 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
          <h2 className="text-base font-black text-yellow-400">3. Confirmar e gravar o rascunho</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">
            Entre com seu login de ADM da ProLiga para gravar o rascunho e gerar os convites.
            A liga antiga não é mexida, e elenco/caixa entram depois, na importação assistida.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              autoComplete="username"
              placeholder="Seu usuário ADM"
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
            onClick={confirmarMigracao}
            disabled={!rascunho || !usuario.trim() || !senha || gravando || !!convites}
            className="mt-3 w-full rounded-2xl bg-gradient-to-r from-green-600 to-green-500 px-4 py-3.5 text-base font-black text-white shadow-lg shadow-green-950/50 transition enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {convites
              ? '✅ Rascunho gravado — convites gerados acima'
              : gravando
                ? 'Gravando rascunho…'
                : 'Confirmar migração e gerar convites'}
          </button>
          {!rascunho && (
            <p className="mt-2 text-center text-xs text-zinc-500">
              Leia o link da liga primeiro (passo 2) para liberar a confirmação.
            </p>
          )}
          <div aria-live="polite">
            {erroGravar && (
              <p className="mt-3 rounded-2xl border border-red-500/40 bg-red-950/40 p-3 text-sm text-red-100">
                {erroGravar}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
