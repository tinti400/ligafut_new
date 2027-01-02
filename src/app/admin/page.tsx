// Administração Geral — hub premium do administrador.
// Só visual/organização: todas as ações continuam nas telas de sempre,
// aqui ficam o status ao vivo e os atalhos grandes, organizados por seção.
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Banknote,
  BookOpen,
  Coins,
  Crown,
  Database,
  Gavel,
  History,
  Inbox,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  Scale,
  ShieldAlert,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
  VenetianMask,
  Wallet,
} from 'lucide-react'
import { createClient } from '@/lib/supabaseLiga'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import { useAdmin } from '@/hooks/useAdmin'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Status = {
  ligaNome: string | null
  janelaAberta: boolean | null
  janelaFechaEm: string | null
  solicitacoesPendentes: number | null
  pedidosMoedasPendentes: number | null
  clubesComUsuario: number | null
}

function formatarDataHora(iso: string | null) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type Acao = {
  href: string
  titulo: string
  descricao: string
  Icone: typeof Gavel
  cor: string
  selo?: string | null
}

function CardAcao({ acao }: { acao: Acao }) {
  const { Icone } = acao
  return (
    <Link
      href={acao.href}
      className="group relative flex min-h-[104px] items-start gap-3.5 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.055] p-4 shadow-xl backdrop-blur-md transition active:scale-[0.98] hover:border-white/20 hover:bg-white/[0.08] sm:p-5"
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${acao.cor} text-white shadow-lg`}
      >
        <Icone size={22} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-black leading-tight text-white sm:text-base">
            {acao.titulo}
          </span>
          {acao.selo ? (
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-black text-amber-300 ring-1 ring-amber-300/30">
              {acao.selo}
            </span>
          ) : null}
        </span>
        <span className="mt-1 block text-[13px] leading-snug text-white/55">
          {acao.descricao}
        </span>
      </span>
      <ArrowRight
        size={18}
        className="mt-1 shrink-0 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-white/70"
      />
    </Link>
  )
}

function Secao({
  titulo,
  subtitulo,
  acoes,
}: {
  titulo: string
  subtitulo: string
  acoes: Acao[]
}) {
  return (
    <section className="mt-8">
      <div className="mb-3 px-1">
        <h2 className="text-xs font-black uppercase tracking-[0.22em] text-emerald-300/90">
          {titulo}
        </h2>
        <p className="mt-1 text-sm text-white/50">{subtitulo}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {acoes.map((a) => (
          <CardAcao key={a.href + a.titulo} acao={a} />
        ))}
      </div>
    </section>
  )
}

function CardStatus({
  rotulo,
  valor,
  detalhe,
  tom,
}: {
  rotulo: string
  valor: string
  detalhe: string
  tom: 'verde' | 'vermelho' | 'ambar' | 'neutro'
}) {
  const cores = {
    verde: 'text-emerald-300',
    vermelho: 'text-red-300',
    ambar: 'text-amber-300',
    neutro: 'text-white',
  } as const
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.055] p-4 shadow-xl backdrop-blur-md sm:p-5">
      <p className="text-[11px] font-black uppercase tracking-[0.18em] text-white/45">
        {rotulo}
      </p>
      <p className={`mt-1.5 truncate text-2xl font-black tabular-nums ${cores[tom]}`}>
        {valor}
      </p>
      <p className="mt-1 truncate text-[13px] text-white/50">{detalhe}</p>
    </div>
  )
}

export default function AdminHome() {
  const { isAdmin, loading } = useAdmin()
  const [status, setStatus] = useState<Status>({
    ligaNome: null,
    janelaAberta: null,
    janelaFechaEm: null,
    solicitacoesPendentes: null,
    pedidosMoedasPendentes: null,
    clubesComUsuario: null,
  })

  useEffect(() => {
    let vivo = true
    async function carregar() {
      const ligaId = getLigaAtivaId()
      try {
        const [liga, janela, sols, pedidos, vinculos] = await Promise.all([
          ligaId
            ? supabase.from('plataforma_ligas').select('nome').eq('id', ligaId).maybeSingle()
            : Promise.resolve({ data: null }),
          supabase
            .from('configuracoes')
            .select('aberto, abre_em, fecha_em')
            .eq('id', 'estado_mercado')
            .maybeSingle(),
          supabase
            .from('plataforma_solicitacoes')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pendente'),
          supabase
            .from('moedas_pedidos')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pendente'),
          supabase.from('usuario_clubes').select('id', { count: 'exact', head: true }),
        ])
        if (!vivo) return
        const cfg: any = (janela as any)?.data
        let janelaAberta: boolean | null = null
        if (cfg) {
          const agora = Date.now()
          const abre = cfg.abre_em ? new Date(cfg.abre_em).getTime() : null
          const fecha = cfg.fecha_em ? new Date(cfg.fecha_em).getTime() : null
          janelaAberta =
            cfg.aberto !== false &&
            (abre === null || agora >= abre) &&
            (fecha === null || agora <= fecha)
        }
        setStatus({
          ligaNome: (liga as any)?.data?.nome ?? null,
          janelaAberta,
          janelaFechaEm: cfg?.fecha_em ?? null,
          solicitacoesPendentes: (sols as any)?.count ?? null,
          pedidosMoedasPendentes: (pedidos as any)?.count ?? null,
          clubesComUsuario: (vinculos as any)?.count ?? null,
        })
      } catch {
        /* status é enfeite: se falhar, os atalhos continuam funcionando */
      }
    }
    carregar()
    return () => {
      vivo = false
    }
  }, [])

  const seloPendentes = (n: number | null, singular: string, plural: string) =>
    n && n > 0 ? `${n} ${n === 1 ? singular : plural}` : null

  return (
    <main className="min-h-screen bg-[#060d1a] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(16,185,129,0.18),transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-7xl px-3 pb-14 pt-6 sm:px-5 sm:pt-8">
        {/* Hero */}
        <header className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-emerald-500/[0.14] via-white/[0.05] to-amber-400/[0.08] p-5 shadow-2xl backdrop-blur-md sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300" />
          <p className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">
            ProLiga FC · Administração
          </p>
          <h1 className="mt-2 text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">
            Administração <span className="text-emerald-300">Geral</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/60">
            O controle da liga num lugar só: janela, eventos, solicitações, moedas e
            configurações — sem caçar botão em tela escondida.
          </p>
          {!loading && !isAdmin ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-400/30">
              <Lock size={13} /> Você não está como administrador — as ações podem não abrir.
            </p>
          ) : null}
        </header>

        {/* Status ao vivo */}
        <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <CardStatus
            rotulo="Liga ativa"
            valor={status.ligaNome || '—'}
            detalhe={
              status.clubesComUsuario !== null
                ? `${status.clubesComUsuario} clubes com dono`
                : 'Selecione em Minhas Ligas'
            }
            tom="neutro"
          />
          <CardStatus
            rotulo="Janela de transferências"
            valor={
              status.janelaAberta === null ? '—' : status.janelaAberta ? 'Aberta' : 'Fechada'
            }
            detalhe={
              status.janelaAberta && status.janelaFechaEm
                ? `Fecha ${formatarDataHora(status.janelaFechaEm)}`
                : 'Mercado, multa e renovação'
            }
            tom={status.janelaAberta ? 'verde' : 'vermelho'}
          />
          <CardStatus
            rotulo="Solicitações"
            valor={
              status.solicitacoesPendentes === null
                ? '—'
                : String(status.solicitacoesPendentes)
            }
            detalhe="Jogadores esperando clube"
            tom={status.solicitacoesPendentes ? 'ambar' : 'neutro'}
          />
          <CardStatus
            rotulo="Pedidos de moedas"
            valor={
              status.pedidosMoedasPendentes === null
                ? '—'
                : String(status.pedidosMoedasPendentes)
            }
            detalhe="Aguardando validação"
            tom={status.pedidosMoedasPendentes ? 'ambar' : 'neutro'}
          />
        </div>

        <Secao
          titulo="Liga"
          subtitulo="Suas ligas, clubes e a base de jogadores."
          acoes={[
            {
              href: '/minhas-ligas',
              titulo: 'Minhas Ligas',
              descricao: 'Criar liga, plano, solicitações e validação de moedas.',
              Icone: Trophy,
              cor: 'from-amber-400 to-orange-500',
              selo:
                seloPendentes(status.solicitacoesPendentes, 'solicitação', 'solicitações') ||
                seloPendentes(status.pedidosMoedasPendentes, 'pedido', 'pedidos'),
            },
            {
              href: '/admin/times',
              titulo: 'Times',
              descricao: 'Saldos, técnicos e ajustes dos clubes da liga.',
              Icone: Users,
              cor: 'from-emerald-400 to-teal-600',
            },
            {
              href: '/admin/painel_times',
              titulo: 'Painel de Times',
              descricao: 'Visão geral dos clubes, janela e entrada de times novos.',
              Icone: LayoutDashboard,
              cor: 'from-sky-400 to-blue-600',
            },
            {
              href: '/admin/base-jogadores',
              titulo: 'Jogadores Base',
              descricao: 'A base de atletas que alimenta o mercado.',
              Icone: Database,
              cor: 'from-violet-400 to-purple-600',
            },
          ]}
        />

        <Secao
          titulo="Janela e eventos"
          subtitulo="Transferências, leilões e a sacanagem da liga."
          acoes={[
            {
              href: '/mercado',
              titulo: 'Janela de Transferências',
              descricao:
                status.janelaAberta === null
                  ? 'Abrir, fechar e agendar a janela no Mercado.'
                  : status.janelaAberta
                    ? `Aberta agora${status.janelaFechaEm ? ` · fecha ${formatarDataHora(status.janelaFechaEm)}` : ''}.`
                    : 'Fechada agora — abrir ou agendar no Mercado.',
              Icone: Timer,
              cor: 'from-lime-400 to-emerald-600',
              selo: status.janelaAberta ? 'Aberta' : null,
            },
            {
              href: '/admin/evento_roubo_admin',
              titulo: 'Evento Roubo',
              descricao: 'Abrir o evento, sortear a ordem e acompanhar os roubos.',
              Icone: VenetianMask,
              cor: 'from-red-400 to-rose-600',
            },
            {
              href: '/admin/leilao_sistema',
              titulo: 'Leilão de Jogadores',
              descricao: 'Leilão do sistema, 90 segundos por disputa.',
              Icone: Gavel,
              cor: 'from-amber-400 to-yellow-600',
            },
            {
              href: '/admin/leilao',
              titulo: 'Leilão Manual',
              descricao: 'Montar e conduzir leilão na mão, jogador a jogador.',
              Icone: Swords,
              cor: 'from-orange-400 to-red-500',
            },
            {
              href: '/admin/leilao_escuro',
              titulo: 'Leilão no Escuro',
              descricao: 'Lances fechados, ninguém vê o lance do outro.',
              Icone: ShieldAlert,
              cor: 'from-slate-400 to-slate-600',
            },
            {
              href: '/admin/leiloes_finalizados',
              titulo: 'Leilões Finalizados',
              descricao: 'Histórico de quem levou quem e por quanto.',
              Icone: History,
              cor: 'from-cyan-400 to-sky-600',
            },
          ]}
        />

        <Secao
          titulo="Solicitações e moedas"
          subtitulo="Gente querendo entrar e gente querendo comprar."
          acoes={[
            {
              href: '/minhas-ligas',
              titulo: 'Solicitações de Acesso',
              descricao: 'Aceitar jogador e linkar no clube livre.',
              Icone: UserPlus,
              cor: 'from-emerald-400 to-green-600',
              selo: seloPendentes(
                status.solicitacoesPendentes,
                'pendente',
                'pendentes'
              ),
            },
            {
              href: '/minhas-ligas',
              titulo: 'Validar Pedidos de Moedas',
              descricao: 'Conferir o comprovante e creditar as moedas.',
              Icone: Coins,
              cor: 'from-yellow-400 to-amber-600',
              selo: seloPendentes(
                status.pedidosMoedasPendentes,
                'pendente',
                'pendentes'
              ),
            },
            {
              href: '/moedas',
              titulo: 'Moedas',
              descricao: 'Pacotes, saldo e como o jogador compra.',
              Icone: Wallet,
              cor: 'from-amber-300 to-orange-500',
            },
            {
              href: '/admin/comercial',
              titulo: 'Comercial · Planos e Fundadores',
              descricao: 'Período, WhatsApp de cobrança, validar pedidos de plano e conceder vitalício aos fundadores.',
              Icone: Crown,
              cor: 'from-yellow-300 to-amber-600',
            },
            {
              href: '/meu-plano',
              titulo: 'Meu Plano',
              descricao: 'Seu plano de administrador, status e pedidos.',
              Icone: Wallet,
              cor: 'from-emerald-300 to-teal-600',
            },
            {
              href: '/vitrine',
              titulo: 'Vitrine de Ligas',
              descricao: 'Como sua liga aparece pra quem quer jogar.',
              Icone: Inbox,
              cor: 'from-fuchsia-400 to-pink-600',
            },
          ]}
        />

        <Secao
          titulo="Configurações"
          subtitulo="Dinheiro, disciplina e o regulamento."
          acoes={[
            {
              href: '/admin/usuarios',
              titulo: 'Usuários e Senhas',
              descricao: 'Resetar acesso com senha temporária e troca obrigatória.',
              Icone: KeyRound,
              cor: 'from-amber-300 to-orange-500',
            },
            {
              href: '/admin/emprestimos',
              titulo: 'Empréstimos',
              descricao: 'Limites, juros e empréstimos ativos dos clubes.',
              Icone: Landmark,
              cor: 'from-teal-400 to-emerald-600',
            },
            {
              href: '/admin/punicoes',
              titulo: 'Punições',
              descricao: 'Multas e sanções aplicadas na liga.',
              Icone: Scale,
              cor: 'from-rose-400 to-red-600',
            },
            {
              href: '/financeiro',
              titulo: 'Finanças',
              descricao: 'Caixa, folha e extrato dos clubes.',
              Icone: Banknote,
              cor: 'from-green-400 to-emerald-600',
            },
            {
              href: '/regras',
              titulo: 'Regras da Liga',
              descricao: 'O regulamento que os jogadores veem.',
              Icone: BookOpen,
              cor: 'from-indigo-400 to-blue-600',
            },
          ]}
        />

        <p className="mt-10 px-1 text-center text-xs text-white/35">
          Gestão no site, resenha no grupo de WhatsApp.
        </p>
      </div>
    </main>
  )
}
