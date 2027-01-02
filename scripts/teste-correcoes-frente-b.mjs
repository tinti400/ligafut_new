// Correções frente B (leilão 90s, Liga bilheteria/bônus, reversão,
// classificacao-liga, extrato). Rodar: node scripts/teste-correcoes-frente-b.mjs
import { readFileSync } from 'node:fs'
import { LEILAO_INCREMENTO_MINIMO, validarLance } from '../src/utils/leilaoRegras.ts'
import { calcularSalario } from '../src/utils/salario.ts'
import {
  dividirRendaBilheteria,
  resumoDinheiroJogo,
  estornoDinheiroJogo,
} from '../src/utils/rodadaLigaRegras.ts'
import { ehSaida, valorComSinal } from '../src/utils/extratoRegras.ts'

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) { ok++; console.log('✅', nome) } else console.log('❌', nome) }
const ler = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')

// --- Leilão: incremento único e salário ---
t('incremento único +2mi (tela = RPC)', LEILAO_INCREMENTO_MINIMO === 2_000_000)
t('lance +2mi aceito na tela', validarLance({ valorAtual: 10_000_000, novoValor: 12_000_000, saldo: 50_000_000, idTime: 'A', idTimeVencedorAtual: 'B', restanteSeg: 60, status: 'ativo' }).ok)
t('salário leilão 10mi = 75 mil (0,75%, não 750 mil)', calcularSalario(10_000_000) === 75_000)

// --- Bilheteria: divisão 95/5 soma exata (caso do teste: renda 993.600) ---
const div = dividirRendaBilheteria(993_600)
t('bilheteria mandante 95%', div.receitaMandante === 943_920)
t('bilheteria visitante 5%', div.receitaVisitante === 49_680)
t('divisão soma a renda exata', div.receitaMandante + div.receitaVisitante === 993_600)
t('renda ímpar não perde centavo', (() => { const d = dividirRendaBilheteria(999_999); return d.receitaMandante + d.receitaVisitante === 999_999 })())
t('renda zero/zera', dividirRendaBilheteria(0).receitaMandante === 0)

// --- Resumo/estorno do jogo da Liga (pagar e apagar são espelhos) ---
const dinheiro = { participacao: 1_000_000, premiacao: 9_270_000, receita: 943_920, bonusPatrocinio: 5_000_000, salarios: 11_317_500 }
t('resumo líquido do jogo', resumoDinheiroJogo(dinheiro) === 4_896_420)
t('estorno desfaz o resumo exato', estornoDinheiroJogo(dinheiro) === -4_896_420)
t('jogo antigo sem renda/bônus: resumo igual ao de antes',
  resumoDinheiroJogo({ participacao: 1_000_000, premiacao: 9_270_000, receita: 0, bonusPatrocinio: 0, salarios: 11_317_500 }) === -1_047_500)

// --- Extrato: salário é saída ---
t('salario_liga é saída', ehSaida('salario_liga') && valorComSinal('salario_liga', 11_317_500) === -11_317_500)
t('salario e salario_copa são saída', valorComSinal('salario', 100) === -100 && valorComSinal('salario_copa', 100) === -100)
t('saida continua saída', valorComSinal('saida', 100) === -100)
t('premiacao/bilheteria/bônus são entrada',
  valorComSinal('premiacao_liga', 100) === 100 &&
  valorComSinal('bilheteria', 100) === 100 &&
  valorComSinal('bonus_patrocinio', 100) === 100)

// --- Regressões de código/SQL (o que o teste ponta a ponta pegou) ---
const sql = ler('./migracao-correcoes-leilao-rodadas.sql')
t('SQL: salário 0,75% no fechamento', sql.includes('round(v_valor_final * 0.0075)') && !sql.includes('* 0.075)'))
t('SQL: incremento RPC = 2mi', sql.includes('v_minimo              constant numeric := 2000000'))
t('SQL: lance rejeita clube de outra liga', sql.includes("raise exception 'Este leilão é exclusivo de outra liga'"))
t('SQL: lance rejeita sem saldo e contra si mesmo',
  sql.includes("raise exception 'Saldo insuficiente'") &&
  sql.includes("raise exception 'Você já está liderando este leilão'"))
t('SQL: jogador entra com liga_id do leilão', /insert into public\.elenco \([\s\S]*?liga_id, created_at/.test(sql))
t('SQL: movimentação com uuid + liga + saldos', sql.includes('saldo_antes, saldo_depois') && !sql.includes('exception\n    when others'))
t('SQL: falha de saldo cancela sem spam (sai de ativo)',
  sql.includes("'leilao_falha_saldo'") && /leilao_falha_saldo[\s\S]{0,0}/.test(sql) && sql.includes("update public.leiloes_sistema set status = 'cancelado'"))
t('SQL: cancelamento admin via RPC + trigger com trava de sessão',
  sql.includes('cancelar_leilao_sistema') && sql.includes("app.leilao_cancelamento_admin"))
t('SQL: colunas premiacao_patrocinios_* idempotentes',
  sql.includes('add column if not exists premiacao_patrocinios_time1'))

const ligaPage = ler('../src/app/liga/page.tsx')
t('Liga: salvarPlacar paga bilheteria e bônus (sem renda=0 no pagamento)',
  ligaPage.includes('calcularPublicoERendaLiga') &&
  ligaPage.includes('pagarBonusPatrociniosLiga') &&
  ligaPage.includes('premiacao_patrocinios_time1: bonusPatrocinioTime1'))
t('Liga: apagar apaga premiacao_liga, bilheteria e bônus do extrato/BID',
  ligaPage.includes('"premiacao_liga", premiacaoTime1') &&
  ligaPage.includes('"bilheteria", receitaTime1') &&
  ligaPage.includes('"bonus_patrocinio", bonusPatrocinioTime1'))
t('Liga: updates em liga_jogos com liga_id da linha liga',
  ligaPage.includes('.eq("liga_id", jogo.liga_id)'))
t('Liga: salário acompanha valorização', ligaPage.includes('salario: calcularSalario(novoValor)'))

const rota = ler('../src/app/api/classificacao-liga/route.ts')
t('classificacao-liga filtra liga_jogos pelo id da linha liga',
  rota.includes(".eq('liga_id', liga.id)") && !rota.includes('ligaId || liga.id'))

for (const tela of ['../src/app/leilao/page.tsx', '../src/app/admin/leilao_sistema/page.tsx', '../src/app/admin/leilao/page.tsx']) {
  const src = ler(tela)
  t(`${tela.split('/').slice(-2).join('/')}: cancelar só via RPC`,
    src.includes("rpc('cancelar_leilao_sistema'") &&
    !src.includes("from('leiloes_sistema').update({ status: 'cancelado' })") &&
    !/from\('leiloes_sistema'\)\s*\n\s*\.update\(\{ status: 'cancelado' \}\)/.test(src))
}
const adminLeilao = ler('../src/app/admin/leilao/page.tsx')
t('abertura do leilão carimba liga ativa e barra sem liga',
  adminLeilao.includes('liga_id: ligaId') && adminLeilao.includes('leilão é exclusivo por liga'))

console.log(`\n${ok}/${total} testes passaram`)
process.exit(ok === total ? 0 : 1)
