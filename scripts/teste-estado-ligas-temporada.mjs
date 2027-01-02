// Testes frente C: estado de liga, janela sem linha, rotas legadas
// escopadas e virada de temporada (regras puras + travas no código/SQL).
// Rodar: node scripts/teste-estado-ligas-temporada.mjs
import { readFileSync } from 'node:fs'
import { ligaIdValido } from '../src/utils/rotaLiga.ts'

let falhas = 0
const t = (nome, cond) => {
  console.log(`${cond ? '✅' : '❌'} ${nome}`)
  if (!cond) falhas++
}
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// Janela: sem linha de estado = fechada (antes aberta por omissão).
// multa.ts importa sem extensão e não roda direto no node; trava no código
// + espelho em scripts/teste-multa.mjs.
const multa = ler('src/utils/multa.ts')
t('janela sem estado é fechada', multa.includes('if (!config)') && multa.includes('aberta: false'))
t('bloqueio de renovado compara temporada', multa.includes('bloqueadoAteTemporada'))

// liga_id obrigatório e validado nas rotas legadas
t('liga_id UUID válido', ligaIdValido('b8baf933-01a1-4522-9b15-352e4c00e97d') !== null)
t('liga_id ausente/inválido rejeitado', ligaIdValido(null) === null && ligaIdValido('') === null && ligaIdValido('liga-1') === null)

for (const rota of ['gerar-jogos-temporada', 'iniciar-temporada', 'encerrar-temporada']) {
  const codigo = ler(`src/app/api/${rota}/route.ts`)
  t(`${rota}: exige liga_id validado`, codigo.includes('ligaIdValido') && codigo.includes('buscarLigaPlataforma'))
  t(`${rota}: escopa escrita por liga_id`, codigo.includes("eq('liga_id', ligaId)"))
}
for (const rota of ['premiar-times', 'liga-copa/gerar']) {
  const codigo = ler(`src/app/api/${rota}/route.ts`)
  t(`${rota}: desativada com 410`, codigo.includes('status: 410'))
}

// Encerrar: valida temporada jogada e abre a nova com fixtures
const encerrar = ler('src/app/api/encerrar-temporada/route.ts')
t('encerrar: sem temporada jogada retorna 409', encerrar.includes('temporadaJogada') && encerrar.includes('status: 409'))
t('encerrar: destrava bloqueio de renovado', encerrar.includes('bloqueado_mercado_ate_temporada: null'))
t('encerrar: gera fixtures da nova temporada', encerrar.includes('novaTemporada = temporada + 1') && encerrar.includes('roundRobin'))

// Toggle da janela e admin do roubo: upsert com confirmação de linhas
const mercado = ler('src/app/mercado/page.tsx')
t('toggle janela: upsert estado_mercado', mercado.includes("id: 'estado_mercado', liga_id: ligaId, aberto: novoStatus"))
const adminRoubo = ler('src/app/admin/evento_roubo_admin/page.tsx')
t('admin roubo: sem Palmeiras sempre primeiro', !adminRoubo.includes("=== 'palmeiras'"))
t('admin roubo: grava limite efetivo e legado iguais',
  adminRoubo.includes('limite_roubo: limiteRoubo') && adminRoubo.includes('limite_roubos_por_time: limiteRoubo'))
const acao = ler('src/app/evento_roubo/acao/page.tsx')
t('ação roubo: usa RPC do servidor', acao.includes("rpc('roubar_jogador_evento'"))
t('ação roubo: sortear preserva bloqueios na transição', acao.includes('transicaoDoBloqueio'))

// SQL idempotente com as travas de servidor
const sql = ler('scripts/migracao-correcoes-estado-ligas.sql')
for (const trecho of [
  'inicializar_estado_liga',
  "'estado_mercado'",
  '56f3af29-a4ac-4a76-aeb3-35400aa2a773',
  'roubar_jogador_evento',
  'creditar_premio_temporada',
  'validar_renovacao_contrato',
  'on conflict (id, liga_id) do nothing',
  'direitos_orfaos_removidos',
]) {
  t(`SQL contém ${trecho}`, sql.includes(trecho))
}
t('SQL: proteção checada na RPC', sql.includes('está protegido no bloqueio'))
t('SQL: fase de ação checada na RPC', sql.includes("coalesce(v_cfg.fase, '') <> 'acao'"))

console.log(falhas ? `\n❌ ${falhas} falha(s)` : '\n✅ Todos os testes de estado/temporada passaram')
process.exit(falhas ? 1 : 0)
