// Teste estático da Frente 5 (sem banco): polling autenticado no lugar do
// realtime sem header, RPCs de clube ligadas no cliente e migração com
// policies/triggers/revokes. A prova de banco é teste-frente5-clube-rival.sql
// em clone.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

let ok = 0, total = 0
const t = (nome, cond) => { total++; if (cond) ok++; else console.log('FALHOU:', nome) }
const ler = (p) => readFileSync(p, 'utf8')

function arquivos(dir, exts) {
  const out = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...arquivos(p, exts))
    else if (exts.some((e) => nome.endsWith(e))) out.push(p)
  }
  return out
}

const src = arquivos('src', ['.ts', '.tsx'])
  .map((p) => [p, ler(p)])
  .filter(([p]) => !p.includes('src/hooks/usePollingLiga.ts'))

t('nenhum canal realtime sem header em src',
  src.every(([, s]) => !s.includes('postgres_changes') && !/\.channel\(/.test(s)))

const hook = ler('src/hooks/usePollingLiga.ts')
t('hook de polling existe e pausa em aba oculta',
  hook.includes('document.hidden') && hook.includes('setTimeout'))
t('hook documenta por que nao vaza entre ligas',
  hook.includes('x-proliga-sessao') && hook.includes('RLS'))

for (const tela of ['src/app/BID/page.tsx', 'src/app/Home/page.tsx', 'src/app/page.tsx',
                    'src/app/moedas/page.tsx', 'src/app/evento_roubo/acao/page.tsx',
                    'src/app/admin/leilao_escuro/page.tsx']) {
  t(`polling ligado em ${tela}`, ler(tela).includes('usePollingLiga'))
}

const rpcsCliente = {
  'src/app/negociacoes/page.tsx': ['pagar_multa_rescisoria', 'notificar_clube'],
  'src/app/propostas_recebidas/page.tsx': ['aceitar_proposta', 'notificar_clube'],
  'src/app/mercado/page.tsx': ['comprar_jogador_mercado', 'notificar_clube'],
  'src/app/elenco/page.tsx': ['vender_jogador_mercado', 'renovar_contrato_jogador'],
  'src/app/banco/page.tsx': ['contratar_emprestimo', 'cobrar_parcela_emprestimo'],
  'src/app/elenco/patrocinios/page.tsx': ['definir_patrocinios'],
  'src/app/estadio/page.tsx': ['evoluir_estadio'],
  'src/app/jogador/[id]/page.tsx': ['dar_aumento_jogador'],
  'src/app/admin/leilao_escuro/page.tsx': ['dar_lance_leilao_escuro', 'finalizar_leilao_escuro'],
  'src/app/liga/page.tsx': ['liquidar_saldo_jogo', 'ajustar_elenco_jogo', 'reabrir_liquidacao_jogo'],
  'src/app/copa/page.tsx': ['liquidar_saldo_jogo', 'ajustar_elenco_jogo', 'reabrir_liquidacao_jogo'],
}
for (const [tela, rpcs] of Object.entries(rpcsCliente)) {
  const s = ler(tela)
  for (const rpc of rpcs) t(`${tela} chama ${rpc}`, s.includes(`'${rpc}'`) || s.includes(`"${rpc}"`))
}

t('nenhuma notificacao direta cross-clube restante',
  src.every(([, s]) => !/from\(['"]notificacoes['"]\)\.insert/.test(s)))

const migracao = ler('scripts/migracao-frente5-clube-rival.sql')
for (const trecho of [
  'pode_escrever_time', 'liquidacao_jogo', 'liquidar_saldo_jogo',
  'ajustar_elenco_jogo', 'reabrir_liquidacao_jogo', 'pagar_multa_rescisoria',
  'aceitar_proposta', 'comprar_jogador_mercado', 'vender_jogador_mercado',
  'contratar_emprestimo', 'definir_patrocinios', 'evoluir_estadio',
  'renovar_contrato_jogador', 'dar_aumento_jogador', 'notificar_clube',
  'dar_lance_leilao_escuro', 'finalizar_leilao_escuro',
  'guard_times_saldo', 'guard_elenco_valor', 'guard_propostas_app',
  'clube_insert', 'clube_update', 'clube_delete',
  'revoke execute', 'trocar_patrocinios',
]) {
  t(`migracao contem ${trecho}`, migracao.includes(trecho))
}
t('migracao transacional e idempotente (begin/commit + drop if exists)',
  migracao.includes('begin;') && migracao.trimEnd().endsWith('commit;') &&
  migracao.includes('drop policy if exists') && migracao.includes('create or replace function'))

console.log(`frente5 estatico: ${ok}/${total}`)
if (ok !== total) process.exit(1)
