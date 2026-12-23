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
      'Seus jogadores têm overall, valor de mercado e salário. A folha salarial é a soma dos salários do elenco e é descontada do caixa a cada jogo finalizado do clube.',
  },
  {
    titulo: '💸 Mercado e negociações',
    texto:
      'No mercado você compra jogadores livres, se tiver saldo. Nas negociações, envia propostas em dinheiro ou troca para jogadores de outros clubes. Só proposta pendente pode ser aceita, uma única vez, e o comprador precisa ter saldo para o valor combinado. Jogador recém-chegado só pode ser revendido ao mercado depois de disputar 3 jogos pelo clube.',
  },
  {
    titulo: '📄 Direitos federativos fracionados',
    texto:
      'Um jogador pode ter no máximo 2 clubes donos dos direitos, nunca 3. Exemplo: o clube A vende 80% pro B — o jogador joga no B, mas o A fica com 20% dos direitos. Se o B vender 100% pro C, cada um recebe sua parte do preço (A 20%, B 80%) e o C fica com 100%. Se o B vender só 80% pro C, esses 80% já incluem os 20% do A: o A sai da sociedade recebendo 25% do preço (20 de 80), o B recebe 75% e fica com os 20% restantes, e o C fica com 80% — só B e C donos. Por isso a fatia mínima de compra é a fatia do sócio: não dá pra fracionar em três clubes.',
  },
  {
    titulo: '🎯 Leilões',
    texto:
      'Jogadores vão a leilão com prazo para lances. Quem der o maior lance até o fim do prazo fica com o jogador, e o valor é debitado do caixa.',
  },
  {
    titulo: '🏆 Liga',
    texto:
      'A liga é disputada em pontos corridos, ida e volta. Vitória vale 3 pontos, empate 1. A classificação ordena por pontos, vitórias, saldo de gols e gols marcados, já descontadas as punições.',
  },
  {
    titulo: '🥅 Copa — formato',
    texto:
      'A copa tem 16 clubes em 4 grupos de 4, ida e volta (6 jogos por clube). Os 2 primeiros de cada grupo avançam às quartas de final nos cruzamentos A1×B2, B1×A2, C1×D2 e D1×C2. Quartas e semifinal são em ida e volta, decididas no placar agregado. A final é em jogo único. A classificação do grupo ordena por pontos, vitórias, saldo de gols e gols marcados.',
  },
  {
    titulo: '🎯 Copa — empate no mata-mata',
    texto:
      'Empate no agregado das quartas ou da semifinal, ou empate na final, decide nos pênaltis simulados pelo sistema (5 cobranças e, se precisar, alternadas). O vencedor dos pênaltis avança — a copa nunca fica travada esperando ajuste de placar. O resultado da disputa aparece no card do jogo.',
  },
  {
    titulo: '💰 Copa — premiação por jogo',
    texto:
      'A cada jogo finalizado da copa, os dois clubes recebem R$ 3 milhões de participação, mais a premiação por resultado: vitória R$ 8 milhões, empate R$ 4 milhões, derrota R$ 2,5 milhões, com bônus de R$ 400 mil por gol marcado e desconto de R$ 40 mil por gol sofrido. A folha salarial do elenco é descontada no mesmo fechamento. Tudo é pago uma única vez por jogo, com trava anti-duplicidade, e registrado no BID. Não há prêmio extra separado para campeão, vice ou semifinalistas: o dinheiro da copa vem jogo a jogo.',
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
      'Moedas podem ser compradas via Pix na página de moedas e ficam como saldo de moedas da sua conta.',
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
