'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { seloPlataforma, nomePlataforma } from '@/utils/plataforma'
import { COPA_PREMIOS_FINAIS } from '@/utils/copaRegras'
import { VALORIZACAO } from '@/utils/valorizacao'
import { ROUBO } from '@/utils/rouboRegras'

const mi = (v: number) => `R$ ${(v / 1_000_000).toLocaleString('pt-BR')} milhões`
const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`

const SECOES = [
  {
    titulo: '🚪 Plataforma: administrador × jogador',
    texto:
      'O ProLiga FC é uma plataforma de ligas. Na entrada (/inicio) você escolhe: Administrador cria e comanda ligas na base EA FC ou eFootball, define a região da liga, abre vagas na vitrine e aceita ou recusa quem solicita acesso. Jogador explora a vitrine de ligas filtrando por região (Sudeste, Sul, Nordeste, Centro-Oeste, Norte) e base — a região é a do criador da liga, pra você jogar contra gente do mesmo servidor, sem lag — e solicita acesso direto pelo site, sem depender de WhatsApp (o WhatsApp do dono é só contato opcional). Solicitação duplicada pendente na mesma liga é bloqueada. Nesta fase, liga nova entra na vitrine e recebe solicitações; o motor de jogo isolado de cada liga e a base de jogadores do eFootball são a próxima fase.',
  },
  {
    titulo: '🎮 Plataforma da liga: console x console, celular x celular',
    texto:
      'Cada liga tem uma plataforma definida pelo administrador na criação: Console/PC ou Mobile. Celular não joga contra console — no eFootball, Android e iPhone só jogam entre si, enquanto PlayStation, Xbox e PC jogam entre si. Por isso a plataforma aparece no selo do card na vitrine, dá pra filtrar a vitrine por plataforma, e ao solicitar acesso você é avisado se a liga é console ou mobile: só solicite se você joga naquela plataforma. As ligas atuais do ProLiga FC são Console/PC — só console x console.',
  },
  {
    titulo: '📜 Regulamento da liga: clubes, caixa e presets',
    texto:
      'Ao criar uma liga, o administrador escolhe quantos clubes ela terá (de 4 a 32, sempre par pra tabela fechar; atalhos de 8, 12, 16 e 20) e com quanto em caixa cada clube começa (atalhos de R$ 500 mi, R$ 1 bi, R$ 1,6 bi, R$ 2 bi e R$ 2,3 bi (este último monta elenco de overall 71 e ainda sobra liquidez pra mercado, multa e leilão), ou valor livre, igual pra todos). Vagas na vitrine são os clubes livres. E escolhe o regulamento: Clássica (mercado até overall 71, leilão de 90 segundos, direitos fracionados, sem roubo, premiação padrão, elenco até 25), Resenha (mercado até 75, leilão de 60 segundos, roubo ligado, premiação 50% maior, elenco até 28) ou Profissional (mercado até 70, leilão de 120 segundos, sem roubo, premiação enxuta, elenco até 23). O preset preenche e o administrador pode ajustar item a item antes de criar. O regulamento aparece no card da liga na vitrine, pra você saber onde está entrando.',
  },
  {
    titulo: '👑 Planos de administrador e base de cada liga',
    texto:
      'Ao entrar como administrador, você escolhe primeiro o jogo da liga: EA FC ou eFootball. A liga nasce vinculada à sua base de dados daquele jogo — na base EA FC são 7.151 jogadores (overall 68 a 91) pra consultar antes de criar; a base eFootball tem 13.853 jogadores (overall 68 a 89), com 950 brasileiros e clubes do Brasileirão como Santos, Flamengo, Palmeiras, Corinthians e São Paulo. Planos de administrador: Básico (R$ 19,90) permite 1 liga simultânea, Médio (R$ 49,90) permite 3 e Premium (R$ 99,90) permite 6 — período de cobrança ainda a definir, nesta fase nenhum plano é cobrado. Os 10 primeiros criadores de liga são fundadores e ganham acesso vitalício. Atingiu o limite do plano, só cria outra liga depois de fazer upgrade em Meu Plano (pedido, Pix e comprovante no WhatsApp do adm criador, que valida e ativa). Cada liga nasce com cópia isolada da base escolhida: clubes, mercado e leilão próprios, sem misturar com outra liga.',
  },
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
      'No mercado você compra jogadores livres, se tiver saldo e vaga no elenco (máximo 25). O preço exibido é o preço cobrado: jogador parado no mercado ganha desconto de 5% a cada 3 dias, até o piso de 60% do valor anunciado. Quem confirmar a compra primeiro leva — a trava impede dois clubes comprarem o mesmo jogador. Para vender ao mercado, o jogador precisa ter pelo menos 3 jogos pelo clube: ele é anunciado pelo valor cheio e os clubes donos dos direitos dividem 30% desse valor na proporção dos percentuais (ex.: dono 80% e sócio 20% dividem os 30% em 80/20). Nas negociações entre clubes, só proposta pendente pode ser aceita, uma única vez, e o comprador precisa ter saldo para o valor combinado. Proposta tem validade de 7 dias: sem resposta, expira sozinha. Não dá pra ter duas propostas pendentes do mesmo tipo pelo mesmo jogador, nem propor pelo próprio jogador, e o jogador precisa ter pelo menos 3 jogos. Quem recebe pode aceitar, recusar ou contrapropor um novo valor/percentual — a contraproposta encerra a proposta atual e volta pro outro clube decidir. Aceitar valida saldo, limite de 25 no elenco dos dois lados e se os jogadores oferecidos na troca ainda estão no clube; o salário do jogador é 0,75% do valor de mercado dele (ex.: jogador de R$ 70 milhões tem salário de R$ 525 mil).',
  },
  {
    titulo: '📄 Direitos federativos fracionados',
    texto:
      'Um jogador pode ter no máximo 2 clubes donos dos direitos, nunca 3. Exemplo: o clube A vende 80% pro B — o jogador joga no B, mas o A fica com 20% dos direitos. Se o B vender 100% pro C, cada um recebe sua parte do preço (A 20%, B 80%) e o C fica com 100%. Se o B vender só 80% pro C, esses 80% já incluem os 20% do A: o A sai da sociedade recebendo 25% do preço (20 de 80), o B recebe 75% e fica com os 20% restantes, e o C fica com 80% — só B e C donos. Por isso a fatia mínima de compra é a fatia do sócio: não dá pra fracionar em três clubes.',
  },
  {
    titulo: '📄 Multa rescisória, janela e renovação',
    texto:
      'Todo jogador de elenco tem multa rescisória escalonada pelo overall: até 70 vale 8x o valor dele, de 71 a 74 vale 6x, de 75 a 79 vale 5x e 80 ou mais vale 4x. Exemplos: jogador 70 de R$ 10 milhões tem multa de R$ 80 milhões; craque 72 de R$ 80 milhões tem multa de R$ 480 milhões; estrela 85 de R$ 515 milhões tem multa de R$ 2,06 bilhões. Na tela de Negociações, o botão Pagar multa leva o jogador sem precisar de aceite do clube dono — o valor cai no caixa do dono (e do sócio fracionado, na proporção dos direitos), fica no BID e no extrato dos dois clubes. Só sai via multa jogador com pelo menos 3 jogos pelo clube dono; ao trocar de clube os jogos dele zeram e o valor volta a ser pelo menos o valor base da tabela do overall, com salário recalculado. A janela de transferências é aberta e fechada pelo administrador, com horário de abertura e fechamento: fora da janela, compra no mercado, venda ao mercado, pagamento de multa e renovação ficam bloqueados; proposta entre clubes continua valendo. Renovação: só com a janela aberta, o técnico pode subir o VALOR do jogador em +5%, +10%, +15%, +20% ou +25% — a multa recalcula pelo escalonamento sobre o valor novo e o salário sobe junto (0,75% do valor novo). Exemplo: renovar +25% um jogador de R$ 80 milhões leva o valor a R$ 100 milhões, o salário a R$ 750 mil e a multa de R$ 480 milhões pra R$ 600 milhões. Limite de 3 renovações por clube por temporada, cada jogador renova uma vez por temporada, e jogador renovado só pode ser vendido ao mercado na temporada seguinte — nada de aumentar o valor e vender caro logo em seguida. Renovação aparece no BID.',
  },
  {
    titulo: '💼 Patrocínios',
    texto:
      'Cada clube assina 1 master, 1 material e 1 secundário — 3 opções por categoria, benefício diferente. MASTER: A GlobalBank fixo maior (R$ 55 milhões) + desempenho no campeonato (R$ 1,5 milhão por jogo no top 4, +R$ 1 milhão como líder); B Titan Energy fixo médio (R$ 30 milhões) + bônus grande (R$ 3,5 milhões por vitória, R$ 500 mil por gol); C PrimeTel fixo menor (R$ 20 milhões) + desempenho (R$ 1 milhão por jogo no top 4) e R$ 40 milhões por título. MATERIAL (benefício de jogo): SportMax protege +1 jogador no Evento Roubo (4 protegidos); VictoryWear dá moral do elenco +6 e R$ 500 mil por clean sheet; ProGear dá 25% de desconto no upgrade do estádio. SECUNDÁRIO: FastDelivery bilheteria +15% em casa; MediaPlus moral da torcida +8; EcoFoods folha salarial −10% por jogo. Na assinatura inicial o fixo total cai uma única vez; trocar só com a janela aberta e sem creditar de novo (anti-farm). Bônus caem a cada jogo lançado, no BID e no extrato.',
  },
  {
    titulo: '🏟️ Estádio',
    texto:
      'Cada clube tem um estádio com nível e capacidade (18 mil lugares no nível 1, +12% por nível, até ~50 mil no nível 10) e define UM preço de ingresso. O público de cada jogo em casa é atrelado à fase do clube: moral da torcida, posição na tabela e forma recente. Torcida empolgada e time no topo enchem a casa; em crise a arquibancada fica vazia — e ingresso caro esvazia ainda mais, rendendo menos no total. A página do estádio mostra a faixa de preço ideal pra fase atual e a conta: preço × público esperado = renda estimada. A bilheteria é creditada a cada jogo em casa (95% pro mandante, 5% pro visitante), com teto de R$ 8 milhões por jogo, e reverte se o resultado for apagado. Evoluir o estádio custa a partir de R$ 45 milhões, subindo 32% por nível, debita do caixa uma única vez com trava contra clique duplo e fica bloqueado enquanto houver empréstimo ativo.',
  },
  {
    titulo: '🏦 Banco e empréstimos',
    texto:
      'Cada clube pode ter 1 empréstimo ativo por vez. O limite é o menor entre o teto da divisão (Divisão 1: R$ 1,2 bilhão; 2: R$ 900 milhões; 3: R$ 600 milhões) e 25% do valor do elenco, e um jogador do elenco fica como garantia valendo pelo menos metade do valor emprestado. Juros por parcelamento: 1x = 8%, 2x = 16%, 3x = 25%, 4x = 35% sobre o valor liberado. O dinheiro cai no caixa na hora; as parcelas são pagas manualmente na página do Banco, a última ajusta o arredondamento para a soma bater exata com o total, e novo empréstimo só libera depois de quitar o atual. Contratação e parcelas ficam registradas no extrato financeiro.',
  },
  {
    titulo: '🔨 Leilão de Jogadores',
    texto:
      'Jogadores vão ao Leilão de Jogadores com duração padrão de 90 segundos. O lance mínimo é sempre R$ 2 milhões acima do valor atual, o clube precisa ter saldo para o lance e quem já está liderando não pode dar lance contra si mesmo. Anti-snipe: lance nos últimos 15 segundos estende o prazo para 15 segundos restantes, para ninguém ganhar no último clique sem chance de resposta. Quem der o maior lance até o fim fica com o jogador com 100% dos direitos federativos, e o valor final é debitado do caixa uma única vez — perdedores não pagam nada. Leilão sem nenhum lance é cancelado sem débito e o jogador volta para a fila/base, podendo o admin mandar para o mercado. A finalização tem trava anti-duplicidade: dois cliques não debitam duas vezes.',
  },
  {
    titulo: '⚔️ Evento Roubo',
    texto:
      'Evento especial aberto pelo administrador, com ordem de vez sorteada e ' + ROUBO.tempoPorVezSeg + ' segundos por clube. Antes do evento, cada clube protege até ' + ROUBO.bloqueiosPadrao + ' jogadores no bloqueio (material SportMax dá +1, total 4) — jogador bloqueado não pode ser roubado. Na sua vez, você escolhe um clube-alvo e rouba um jogador pagando 50% do valor dele, direto do seu caixa: quem recebe é a vítima e, se o jogador tiver direitos fracionados, o preço divide entre os dois donos na proporção dos percentuais. O jogador entra no seu elenco com 100% dos direitos e fica protegido no evento seguinte. Limites por evento: cada clube rouba no máximo ' + ROUBO.limiteRoubosPorTimePadrao + ' jogadores, no máximo ' + ROUBO.limitePorAlvoPorTime + ' do mesmo alvo, e cada clube perde no máximo ' + ROUBO.limitePerdaPadrao + ' jogadores. Precisa ter saldo para pagar e vaga no elenco (máximo 25) — sem saldo, sem roubo. Tudo fica registrado no BID, no extrato dos dois clubes, e a vítima recebe notificação.',
  },
  {
    titulo: '🏆 Liga',
    texto:
      'A liga é disputada em pontos corridos, ida e volta. Vitória vale 3 pontos, empate 1. A classificação ordena por pontos, vitórias, saldo de gols e gols marcados, já descontadas as punições.',
  },
  {
    titulo: '🥅 Copa — formato',
    texto:
      'Na liga com 8 clubes, a copa tem 2 grupos de 4, ida e volta (6 rodadas por grupo, 6 jogos por clube). Os 2 primeiros de cada grupo avançam à semifinal em jogo único, nos cruzamentos A1×B2 e B1×A2, e a final também é em jogo único. Na liga com 16 clubes são 4 grupos de 4, quartas e semifinal em ida e volta no agregado e final em jogo único. A classificação do grupo ordena por pontos, vitórias, saldo de gols e gols marcados.',
  },
  {
    titulo: '🎯 Copa — empate no mata-mata',
    texto:
      'Empate no agregado do mata-mata em ida e volta, ou empate em jogo único (semifinal e final da copa de 8 clubes, final da de 16), decide nos pênaltis simulados pelo sistema (5 cobranças e, se precisar, alternadas). O vencedor dos pênaltis avança — a copa nunca fica travada esperando ajuste de placar. O resultado da disputa aparece no card do jogo.',
  },
  {
    titulo: '💰 Copa — premiação por jogo e prêmios finais',
    texto:
      'A cada jogo finalizado da copa, os dois clubes recebem R$ 3 milhões de participação, mais a premiação por resultado: vitória R$ 8 milhões, empate R$ 4 milhões, derrota R$ 2,5 milhões, com bônus de R$ 400 mil por gol marcado e desconto de R$ 40 mil por gol sofrido. A folha salarial do elenco é descontada no mesmo fechamento, com piso de saldo em zero: os créditos do jogo entram primeiro, o salário cobra só até onde o caixa alcança e o restante fica registrado como dívida no extrato (nada é perdoado em silêncio). Tudo é pago uma única vez por jogo, com trava anti-duplicidade, e registrado no BID. Além disso, ao definir o campeão, caem os prêmios finais: campeão ' +
      mi(COPA_PREMIOS_FINAIS.campeao) +
      ', vice-campeão ' +
      mi(COPA_PREMIOS_FINAIS.vice) +
      ' e cada semifinalista eliminado ' +
      mi(COPA_PREMIOS_FINAIS.semifinalista) +
      ' — pagos uma única vez, com movimentação e registro no BID.',
  },
  {
    titulo: '📈 Valorização dos jogadores',
    texto:
      'O valor de mercado muda a cada jogo finalizado, na liga e na copa. Gol de jogador de linha: +' +
      pct(VALORIZACAO.gol) +
      ' por gol. Assistência de linha: +' +
      pct(VALORIZACAO.assistencia) +
      ' por assistência. Goleiro que faz gol valoriza +' +
      pct(VALORIZACAO.golGoleiro) +
      ' e goleiro que dá assistência +' +
      pct(VALORIZACAO.assistenciaGoleiro) +
      ' — mas gol de goleiro só pode acontecer nos acréscimos do 2º tempo, em jogo de empate ou vitória apertada (diferença de 1 gol); fora disso é impossível registrar. Assistência de goleiro entra normalmente no ranking de assistências. Goleiro e defensores ainda ganham +' +
      pct(VALORIZACAO.cleanSheet) +
      ' quando o time não sofre gol, +' +
      pct(VALORIZACAO.poucosGolsSofridos) +
      ' sofrendo 1 ou 2 gols, e perdem ' +
      pct(Math.abs(VALORIZACAO.goleadaSofrida)) +
      ' sofrendo 6 ou mais. Apagar um placar estorna a valorização daquele jogo. Na ficha técnica de cada jogador você vê o valor atual comparado ao valor base da tabela por overall (até 70: R$ 10 mi; 71: R$ 71 mi; 72: R$ 80 mi; 75: R$ 120 mi; 80: R$ 242 mi; 85: R$ 515 mi; 89+: R$ 960 mi).',
  },
  {
    titulo: '💭 Moral: jogador, torcida e diretoria',
    texto:
      'Cada jogador tem moral de 0 a 100 e um pensamento na carta do elenco. Gol e assistência na súmula sobem a moral; derrota seguida, salário baixo pro valor dele e rodadas sem aparecer em gol/assistência derrubam. Quem faz muito gol pede aumento ("Fiz 5 gols, quero aumento") — o pedido aparece no BID, e na ficha do jogador o dono do clube pode dar aumento de 25% no salário pra moral disparar. Ignorar o pedido por mais de 7 dias derruba a moral e o valor dele cai 3%. Moral muito baixa vira "Quero ser negociado". A barrinha da torcida sobe com vitórias e títulos e cai com derrotas; a da diretoria sobe com o time na metade de cima da tabela e com contratação recente rendendo na súmula (goleiro tomando muito gol derruba), e desce com o time na metade de baixo. Tudo recalcula a cada resultado lançado — apagar um placar reverte a moral junto.',
  },
  {
    titulo: '🏦 Banco e financeiro',
    texto:
      'No banco você pode simular e contratar empréstimo usando o limite de crédito do clube. No financeiro você acompanha créditos, débitos, folha salarial e o extrato dos últimos 30 dias.',
  },
  {
    titulo: '📰 BID',
    texto:
      'O BID é o feed oficial do jogo: transferências, compras, vendas, leilão de jogadores, roubo, premiações, empréstimos, patrocínios e bônus, em tempo real. Dá pra filtrar por clube e tipo de evento, buscar por jogador ou clube, reagir e comentar.',
  },
  {
    titulo: '🪙 Moedas',
    texto:
      'Moedas são compradas na página Moedas, em pacotes de R$ 5 a R$ 100 (R$ 1 = 5 milhões de moedas, com bônus nos pacotes maiores). O pagamento é manual, direto com o administrador da sua liga: você escolhe o pacote, o site gera um pedido com código e mostra o número de pagamento do ADM; aí é só chamar ele no WhatsApp pela mensagem pronta, fazer a transferência e mandar o comprovante. O ADM confere e valida o pedido — as moedas caem na sua carteira, uma única vez por compra, sem prazo de validade, e a compra aparece no BID e no histórico da página Moedas.',
  },
]

export default function RegrasPage() {
  const [ligaAtual, setLigaAtual] = useState<{ nome: string; plataforma?: string | null } | null>(null)
  useEffect(() => {
    const ligaId = localStorage.getItem('liga_id')
    if (!ligaId) return
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    supabase.from('plataforma_ligas').select('nome,plataforma').eq('id', ligaId).maybeSingle()
      .then(({ data }) => { if (data) setLigaAtual(data as any) })
  }, [])
  return (
    <main className="min-h-screen bg-[#05070b] text-white">
      <div className="relative mx-auto max-w-4xl px-4 py-8 md:px-8">
        <h1 className="text-3xl font-black tracking-tight md:text-5xl">📜 Regras do ProLiga FC</h1>
        <p className="mt-3 text-sm text-zinc-400 md:text-base">
          Como o jogo funciona, área por área.
        </p>

        {ligaAtual && (
          <div className="mt-6 rounded-3xl border border-sky-400/40 bg-sky-400/10 p-5">
            <p className="text-sm font-black text-sky-200">
              {seloPlataforma(ligaAtual.plataforma)} · Liga atual: {ligaAtual.nome} — plataforma {nomePlataforma(ligaAtual.plataforma)}
            </p>
            <p className="mt-1 text-sm text-zinc-300">Celular não joga contra console: todos os jogos desta liga são {ligaAtual.plataforma === 'mobile' ? 'celular x celular' : 'console x console (e PC)'}.</p>
          </div>
        )}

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
