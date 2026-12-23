'use client'

import Link from 'next/link'

const SECOES = [
  {
    titulo: '🏟️ Seu clube',
    texto:
      'Você comanda um clube: elenco, caixa, folha salarial e estádio. O saldo do clube aparece no topo das páginas e muda com compras, vendas, premiações e receitas de jogo.',
  },
  {
    titulo: '👥 Elenco',
    texto:
      'Seus jogadores têm overall, valor de mercado e salário. A folha salarial é a soma dos salários do elenco e pesa no caixa a cada rodada.',
  },
  {
    titulo: '💸 Mercado e negociações',
    texto:
      'No mercado você compra jogadores livres. Nas negociações, envia propostas para jogadores de outros clubes e responde às propostas que recebe.',
  },
  {
    titulo: '🎯 Leilões',
    texto:
      'Jogadores vão a leilão com prazo para lances. Quem der o maior lance até o fim do prazo fica com o jogador, e o valor é debitado do caixa.',
  },
  {
    titulo: '🏆 Liga e copa',
    texto:
      'A liga é disputada em pontos corridos, ida e volta. Vitória vale 3 pontos, empate 1. A classificação ordena por pontos e saldo de gols. A copa é disputada em grupos e mata-mata.',
  },
  {
    titulo: '🏦 Banco e financeiro',
    texto:
      'No banco você pode simular e contratar empréstimo usando o limite de crédito do clube. No financeiro você acompanha créditos, débitos, folha salarial e o extrato dos últimos 30 dias.',
  },
  {
    titulo: '📰 BID',
    texto:
      'O BID registra as movimentações do jogo: transferências, bônus e premiações, para todo mundo acompanhar o que aconteceu.',
  },
  {
    titulo: '🪙 Moedas',
    texto:
      'Moedas podem ser compradas via Pix e convertidas em caixa do clube na página de moedas.',
  },
]

export default function RegrasPage() {
  return (
    <main className="min-h-screen bg-[#05070b] text-white">
      <div className="relative mx-auto max-w-4xl px-4 py-8 md:px-8">
        <h1 className="text-3xl font-black tracking-tight md:text-5xl">📜 Regras do ProLiga FC</h1>
        <p className="mt-3 text-sm text-zinc-400 md:text-base">
          Como o jogo funciona, área por área.
        </p>

        <div className="mt-8 space-y-4">
          {SECOES.map((s) => (
            <section
              key={s.titulo}
              className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-6"
            >
              <h2 className="text-lg font-black">{s.titulo}</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">{s.texto}</p>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 px-5 py-3 text-sm font-black shadow-lg shadow-green-500/20 hover:brightness-110"
          >
            🔑 Entrar
          </Link>
          <Link
            href="/"
            className="rounded-2xl border border-white/10 bg-white/10 px-5 py-3 text-sm font-black hover:bg-white/15"
          >
            🏠 Voltar para a Home
          </Link>
        </div>
      </div>
    </main>
  )
}
