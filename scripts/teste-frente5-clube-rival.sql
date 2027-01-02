-- ============================================================================
-- PROVA FRENTE 5 — rodar SÓ EM CLONE, depois de aplicar
-- scripts/migracao-frente5-clube-rival.sql no clone.
-- NÃO rodar em produção. Tudo dentro de transação com ROLLBACK no fim:
-- nada do que o teste escreve fica gravado.
--
-- Preparação no clone (pelo app, como gente):
--   1. Liga A com 3 clubes: A1 (técnico tecA), A2 (técnico tecRival),
--      A3 (técnico tecTerceiro). Dono da liga A = donoA (dono_usuario).
--   2. Liga B com 1 clube B1 (técnico tecB).
--   3. Um jogo liga_jogos A1 x A2 com placar salvo (gols não nulos).
--   4. Janela de transferências aberta; A1 com saldo alto; jogador de A2
--      com 3+ jogos; um anúncio no mercado da liga A.
--   5. Login de cada um e copie o token de sessão (header x-proliga-sessao)
--      + os UUIDs abaixo. Token é credencial: não commitar este arquivo
--      preenchido.
-- ============================================================================

begin;

-- >>> PREENCHER (clone) <<<
create temp table _f5_cfg as select
  'TOKEN_TEC_A'        as tok_a,
  'TOKEN_TEC_RIVAL'    as tok_rival,
  'TOKEN_DONO_A'       as tok_dono,
  'TOKEN_TEC_B'        as tok_b,
  '00000000-0000-0000-0000-000000000000'::uuid as liga_a,
  '00000000-0000-0000-0000-000000000000'::uuid as liga_b,
  '00000000-0000-0000-0000-000000000000'::uuid as clube_a1,
  '00000000-0000-0000-0000-000000000000'::uuid as clube_a2,
  '00000000-0000-0000-0000-000000000000'::uuid as clube_b1,
  '00000000-0000-0000-0000-000000000000'::uuid as jogo_a1_a2,
  '00000000-0000-0000-0000-000000000000'::uuid as jogador_a2,
  '00000000-0000-0000-0000-000000000000'::uuid as anuncio_mercado_a;

create temp table _f5_resultado (passo text, ok boolean, detalhe text);

-- Troca a "sessão" simulada (mesmo caminho do PostgREST: request.headers).
create or replace function pg_temp._f5_como(p_token text) returns void
language plpgsql as $fn$
begin
  perform set_config('request.headers',
    jsonb_build_object('x-proliga-sessao', coalesce(p_token,''))::text, true);
  execute 'set local role anon';
end $fn$;

create or replace function pg_temp._f5_registra(p_passo text, p_ok boolean, p_detalhe text default '')
returns void language sql as $fn$
  insert into _f5_resultado values (p_passo, p_ok, p_detalhe)
$fn$;

do $do$
declare
  c record; n int; r jsonb; saldo_antes bigint; saldo_depois bigint;
begin
  select * into c from _f5_cfg;
  if c.tok_a like 'TOKEN%' then
    raise exception 'Preencha _f5_cfg com tokens/UUIDs do clone antes de rodar.';
  end if;

  -- 1. Sem token: não lê nada da liga A.
  perform pg_temp._f5_como('');
  select count(*) into n from public.times where liga_id = c.liga_a;
  perform pg_temp._f5_registra('sem token nao le liga A', n = 0, 'linhas=' || n);

  -- 2. A x B: técnico da liga B não lê nem escreve na liga A.
  perform pg_temp._f5_como(c.tok_b);
  select count(*) into n from public.times where liga_id = c.liga_a;
  perform pg_temp._f5_registra('B nao le times de A', n = 0, 'linhas=' || n);
  select count(*) into n from public.bid where liga_id = c.liga_a;
  perform pg_temp._f5_registra('B nao le BID de A (polling nao vaza)', n = 0, 'linhas=' || n);
  begin
    update public.times set nome = nome where id = c.clube_a1;
    get diagnostics n = row_count;
    perform pg_temp._f5_registra('B nao escreve em A', n = 0, 'linhas=' || n);
  exception when others then
    perform pg_temp._f5_registra('B nao escreve em A', true, sqlerrm);
  end;

  -- 3. Rival x proprio (mesma liga): leitura continua, escrita nao.
  perform pg_temp._f5_como(c.tok_a);
  select count(*) into n from public.times where liga_id = c.liga_a;
  perform pg_temp._f5_registra('A le a propria liga inteira', n >= 3, 'linhas=' || n);

  begin
    update public.times set saldo = saldo + 1000000 where id = c.clube_a2;
    get diagnostics n = row_count;
    perform pg_temp._f5_registra('nao credita saldo do rival (direto)', n = 0, 'linhas=' || n);
  exception when others then
    perform pg_temp._f5_registra('nao credita saldo do rival (direto)', true, sqlerrm);
  end;

  begin
    update public.times set saldo = saldo + 1000000 where id = c.clube_a1;
    get diagnostics n = row_count;
    perform pg_temp._f5_registra('nao credita o proprio saldo (direto)', n = 0, 'linhas=' || n);
  exception when others then
    perform pg_temp._f5_registra('nao credita o proprio saldo (direto)', true, sqlerrm);
  end;

  begin
    perform public.atualizar_saldo(c.clube_a1, 1000000);
    perform pg_temp._f5_registra('atualizar_saldo proprio bloqueado', false, 'RPC passou');
  exception when others then
    perform pg_temp._f5_registra('atualizar_saldo proprio bloqueado', true, sqlerrm);
  end;

  begin
    update public.elenco set valor = 1 where id = c.jogador_a2;
    get diagnostics n = row_count;
    perform pg_temp._f5_registra('nao altera valor de jogador rival', n = 0, 'linhas=' || n);
  exception when others then
    perform pg_temp._f5_registra('nao altera valor de jogador rival', true, sqlerrm);
  end;

  begin
    insert into public.elenco (id_time, nome, posicao, overall, valor, liga_id)
    values (c.clube_a1, 'Inventado 99', 'ATA', 99, 1, c.liga_a);
    perform pg_temp._f5_registra('nao inventa jogador no proprio elenco', false, 'insert passou');
  exception when others then
    perform pg_temp._f5_registra('nao inventa jogador no proprio elenco', true, sqlerrm);
  end;

  begin
    insert into public.propostas_app
      (id_time_origem, id_time_alvo, jogador_id, tipo_proposta, valor_oferecido, status, liga_id)
    values (c.clube_a2, c.clube_a1, c.jogador_a2, 'dinheiro', 1, 'pendente', c.liga_a);
    perform pg_temp._f5_registra('nao propoe em nome do rival', false, 'insert passou');
  exception when others then
    perform pg_temp._f5_registra('nao propoe em nome do rival', true, sqlerrm);
  end;

  begin
    insert into public.bid (tipo_evento, descricao, id_time1, liga_id)
    values ('teste', 'forjado em nome do rival', c.clube_a2, c.liga_a);
    perform pg_temp._f5_registra('nao posta BID em nome do rival', false, 'insert passou');
  exception when others then
    perform pg_temp._f5_registra('nao posta BID em nome do rival', true, sqlerrm);
  end;

  begin
    insert into public.movimentacoes (id_time, tipo, valor, descricao, liga_id)
    values (c.clube_a2, 'entrada', 1000000, 'forjada', c.liga_a);
    perform pg_temp._f5_registra('nao lanca movimentacao do rival', false, 'insert passou');
  exception when others then
    perform pg_temp._f5_registra('nao lanca movimentacao do rival', true, sqlerrm);
  end;

  -- 4. Escrita legitima no proprio clube continua.
  begin
    insert into public.bid (tipo_evento, descricao, id_time1, liga_id)
    values ('teste', 'BID do proprio clube (prova frente 5)', c.clube_a1, c.liga_a);
    perform pg_temp._f5_registra('posta BID do proprio clube', true);
  exception when others then
    perform pg_temp._f5_registra('posta BID do proprio clube', false, sqlerrm);
  end;

  -- 5. RPCs legitimas x forjadas.
  r := public.comprar_jogador_mercado(c.anuncio_mercado_a, c.clube_a2);
  perform pg_temp._f5_registra('compra de mercado em nome do rival recusada',
    coalesce((r ->> 'ok')::boolean, false) = false, r::text);

  r := public.pagar_multa_rescisoria(c.jogador_a2, c.clube_a2);
  perform pg_temp._f5_registra('multa em nome do rival recusada',
    coalesce((r ->> 'ok')::boolean, false) = false, r::text);

  r := public.contratar_emprestimo(c.clube_a2, 1000000, 1, c.jogador_a2);
  perform pg_temp._f5_registra('emprestimo em nome do rival recusado',
    coalesce((r ->> 'ok')::boolean, false) = false, r::text);

  -- 6. Liquidacao do consenso: participante liquida os dois, uma vez so.
  select saldo into saldo_antes from public.times where id = c.clube_a2;
  r := public.liquidar_saldo_jogo(p_fonte => 'liga', p_jogo_id => c.jogo_a1_a2,
         p_id_time => c.clube_a2, p_chave => 'participacao', p_valor => 5000000);
  select saldo into saldo_depois from public.times where id = c.clube_a2;
  perform pg_temp._f5_registra('participante liquida clube rival do jogo',
    coalesce((r ->> 'ok')::boolean, false)
      and saldo_depois = saldo_antes + 5000000, r::text);

  r := public.liquidar_saldo_jogo(p_fonte => 'liga', p_jogo_id => c.jogo_a1_a2,
         p_id_time => c.clube_a2, p_chave => 'participacao', p_valor => 5000000);
  select saldo into saldo_depois from public.times where id = c.clube_a2;
  perform pg_temp._f5_registra('repetir liquidacao nao paga de novo',
    coalesce((r ->> 'ja_liquidado')::boolean, false)
      and saldo_depois = saldo_antes + 5000000, r::text);

  r := public.liquidar_saldo_jogo(p_fonte => 'liga', p_jogo_id => c.jogo_a1_a2,
         p_id_time => c.clube_a1, p_chave => 'chave_inventada', p_valor => 999000000);
  perform pg_temp._f5_registra('chave de liquidacao inventada recusada',
    coalesce((r ->> 'ok')::boolean, false) = false, r::text);

  -- Terceiro clube da liga (fora do jogo) nao liquida: simular com token B
  -- ja cobre fora-da-liga; repetir com tecTerceiro se tiver o token.
  perform pg_temp._f5_como(c.tok_b);
  r := public.liquidar_saldo_jogo(p_fonte => 'liga', p_jogo_id => c.jogo_a1_a2,
         p_id_time => c.clube_a1, p_chave => 'premiacao', p_valor => 5000000);
  perform pg_temp._f5_registra('fora do jogo nao liquida',
    coalesce((r ->> 'ok')::boolean, false) = false, r::text);

  -- 7. Dono da liga mantem poder de ADM.
  perform pg_temp._f5_como(c.tok_dono);
  begin
    perform public.atualizar_saldo(c.clube_a2, 1000);
    perform pg_temp._f5_registra('dono da liga usa atualizar_saldo', true);
  exception when others then
    perform pg_temp._f5_registra('dono da liga usa atualizar_saldo', false, sqlerrm);
  end;
  begin
    update public.times set nome = nome where id = c.clube_a2;
    get diagnostics n = row_count;
    perform pg_temp._f5_registra('dono da liga escreve em clube da liga', n = 1, 'linhas=' || n);
  exception when others then
    perform pg_temp._f5_registra('dono da liga escreve em clube da liga', false, sqlerrm);
  end;

  -- 8. Polling BID (manual, no app): com a tela do BID aberta como tecA,
  --    inserir evento como dono e conferir que aparece em ~6s sem F5;
  --    como tecB, o evento da liga A nunca aparece. (Sem SQL aqui.)
end $do$;

select passo, case when ok then 'OK' else 'FALHOU' end as resultado, detalhe
from _f5_resultado;

-- Nada fica gravado.
rollback;
