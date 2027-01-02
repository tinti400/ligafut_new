-- ============================================================================
-- ProLiga FC — FRENTE 5: trava de escrita em clube rival (fase 2) + RPCs
-- PREPARADO, NÃO APLICADO. Coordenador aplica em clone primeiro, com backup,
-- junto do deploy do cliente desta frente (ordem abaixo).
--
-- Estado anterior (isolamento 2027-01-01): membro da liga lia E ESCREVIA em
-- qualquer linha da liga (policies pode_liga) e RPCs de saldo aceitavam
-- qualquer clube da liga. Técnico podia, via REST/RPC direto: mudar saldo,
-- elenco, finanças e propostas do rival — e creditar o próprio caixa.
--
-- Desenho:
--   * SELECT não muda (leitura dentro da liga continua pode_liga).
--   * Escrita direta (REST) só no próprio clube (meu_time) ou ADM da liga /
--     criador (dono_liga). Tabelas de competição/catálogo: só dono_liga.
--     Compartilhadas legítimas: liga_jogos/copa_jogos (participante do jogo),
--     propostas_app (origem/alvo), configuracoes do Evento Roubo (estado
--     compartilhado; estado_mercado é só do ADM), chat (membro posta).
--   * Fluxos legítimos que escrevem nos dois clubes viram RPC SECURITY
--     DEFINER atômica com regra no servidor: multa rescisória, aceite de
--     proposta (com divisão de direitos), compra/venda no mercado, banco,
--     patrocínios, estádio, renovação, aumento, liquidação de jogo
--     (consenso/admin, idempotente por jogo+clube+chave), lance/finalização
--     do leilão escuro e notificação a outro clube.
--   * atualizar_saldo/descontar_dinheiro viram só ADM/criador/servidor.
--     registrar_movimentacao/finalizar_leilao/rodadas_patch_jogo/
--     recalcular_classificacao_copa/ajustar_jogos_jogadores: sem uso no
--     cliente (grep 2027-01-02) e moviam saldo/elenco — EXECUTE revogado
--     de anon/authenticated, mantido p/ service_role.
--   * Triggers de coluna: saldo de times e valor/salário/overall/percentual/
--     clube/jogos de elenco não mudam por REST direto (só ADM, servidor,
--     função definer ou RPC desta frente via GUC). Proposta: campos e valor
--     imutáveis pro alvo; status 'aceita' só pela RPC de aceite.
--
-- ORDEM (coordenador): backup -> aplicar ESTE arquivo em clone -> rodar
-- scripts/teste-frente5-clube-rival.sql no clone -> deploy do cliente ->
-- aplicar em produção na mesma janela -> reteste A x B + rival x próprio +
-- celular do Bruno (login/elenco/proposta/multa/mercado/BID ao vivo).
-- Cliente antigo + este SQL = fluxos de multa/aceite/mercado/banco quebram
-- (escreviam direto no rival). SQL sem deploy do cliente novo: idem.
-- Rollback: restaurar policies iso_* de migracao-isolamento-policies.sql e
-- guards de migracao-isolamento-rpcs.sql; dropar triggers/RPCs novas abaixo.
-- Idempotente: pode rodar 2x (create or replace / drop policy if exists).
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------
-- elenco.id_time e estatisticas.id_time sao text (uuid como texto ou
-- 'mercado'); overload seguro: texto que nao e uuid nao e clube de ninguem.
create or replace function public.meu_time(p_time_id text)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
begin
  if p_time_id is null or p_time_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;
  return public.meu_time(p_time_id::uuid);
end $fn$;
grant execute on function public.meu_time(text) to anon, authenticated;

-- Técnico do clube ou ADM da liga/criador: quem pode escrever naquele clube.
create or replace function public.pode_escrever_time(p_time_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v_liga uuid;
begin
  if p_time_id is null then return false; end if;
  if public.meu_time(p_time_id) then return true; end if;
  select liga_id into v_liga from public.times where id = p_time_id;
  if not found then return false; end if;
  return public.dono_liga(v_liga);
end $fn$;
grant execute on function public.pode_escrever_time(uuid) to anon, authenticated;

-- Janela de transferências da liga (mesma regra de statusJanela em multa.ts:
-- sem linha de estado = fechada).
create or replace function public._janela_aberta(p_liga_id uuid)
returns boolean
language sql stable security definer set search_path to 'public'
as $fn$
  select coalesce((
    select c.aberto
       and (c.abre_em is null or c.abre_em <= now())
       and (c.fecha_em is null or c.fecha_em >= now())
      from public.configuracoes c
     where c.id = 'estado_mercado' and c.liga_id = p_liga_id
  ), false)
$fn$;
revoke all on function public._janela_aberta(uuid) from public, anon, authenticated;

-- Tabela de preço por overall (precoOverall.ts) e salário 0,75% (salario.ts).
create or replace function public._preco_overall(p_overall numeric)
returns bigint
language sql immutable
as $fn$
  select case
    when floor(coalesce(p_overall,0)) <= 70 then 10000000::bigint
    when floor(coalesce(p_overall,0)) >= 89 then 960000000::bigint
    else (case floor(p_overall)::int
      when 71 then 71 when 72 then 80 when 73 then 92 when 74 then 105
      when 75 then 120 when 76 then 138 when 77 then 158 when 78 then 182
      when 79 then 210 when 80 then 242 when 81 then 280 when 82 then 325
      when 83 then 378 when 84 then 440 when 85 then 515 when 86 then 600
      when 87 then 700 when 88 then 820
      else floor(p_overall)::int end)::bigint * 1000000
  end
$fn$;
revoke all on function public._preco_overall(numeric) from public, anon, authenticated;

create or replace function public._salario_valor(p_valor numeric)
returns bigint
language sql immutable
as $fn$ select round(greatest(0, coalesce(p_valor,0)) * 0.0075)::bigint $fn$;
revoke all on function public._salario_valor(numeric) from public, anon, authenticated;

-- Limite de elenco da liga (plataforma_ligas.regras.limiteElenco, padrão 25).
create or replace function public._limite_elenco(p_liga_id uuid)
returns int
language sql stable security definer set search_path to 'public'
as $fn$
  select coalesce(nullif((select (pl.regras ->> 'limiteElenco')::int
                            from public.plataforma_ligas pl
                           where pl.id = p_liga_id), 0), 25)
$fn$;
revoke all on function public._limite_elenco(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Ledger de liquidação de jogo (idempotência do consenso/admin)
-- ---------------------------------------------------------------------------
create table if not exists public.liquidacao_jogo (
  id         uuid primary key default gen_random_uuid(),
  fonte      text not null check (fonte in ('liga','copa')),
  jogo_id    uuid not null,
  id_time    uuid not null,
  chave      text not null,
  valor      numeric not null default 0,
  criado_em  timestamptz not null default now(),
  unique (fonte, jogo_id, id_time, chave)
);
alter table public.liquidacao_jogo enable row level security;
revoke all on public.liquidacao_jogo from public, anon, authenticated;
-- sem policy: só as RPCs definer abaixo acessam.

-- Resolve o jogo (liga_jogos.liga_id é o campeonato; plataforma vem do join).
create or replace function public._jogo_contexto(p_fonte text, p_jogo_id uuid)
returns table (liga_id uuid, id_time1 uuid, id_time2 uuid, tem_placar boolean)
language plpgsql stable security definer set search_path to 'public'
as $fn$
begin
  if p_fonte = 'liga' then
    return query
      select l.liga_id, j.id_time1, j.id_time2,
             (j.gols_time1 is not null and j.gols_time2 is not null)
        from public.liga_jogos j
        join public.liga l on l.id = j.liga_id
       where j.id = p_jogo_id;
  elsif p_fonte = 'copa' then
    return query
      select j.liga_id, j.id_time1, j.id_time2,
             (j.gols_time1 is not null and j.gols_time2 is not null)
        from public.copa_jogos j
       where j.id = p_jogo_id;
  end if;
end $fn$;
revoke all on function public._jogo_contexto(text,uuid) from public, anon, authenticated;

-- Liquida um crédito/débito de jogo nos dois clubes (participação, prêmio,
-- bilheteria, bônus, salários / delta da copa). Quem chama: ADM da liga,
-- criador, servidor ou técnico de um dos dois clubes do jogo (consenso:
-- os dois deram play e um simula). Idempotente por (jogo, clube, chave):
-- relançar/repetir não paga de novo. Movimentações e BID anexados entram
-- na mesma transação, validados contra os clubes do jogo.
create or replace function public.liquidar_saldo_jogo(
  p_fonte text, p_jogo_id uuid, p_id_time uuid, p_valor numeric, p_chave text,
  p_movs jsonb default '[]'::jsonb, p_bids jsonb default '[]'::jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_ctx record; v_inseriu boolean; m jsonb; b jsonb;
begin
  if p_chave not in ('participacao','premiacao','bilheteria','bonus_patrocinio','salarios','delta') then
    return jsonb_build_object('ok',false,'erro','chave_invalida');
  end if;
  if p_valor is null or abs(p_valor) > 2000000000 then
    return jsonb_build_object('ok',false,'erro','valor_invalido');
  end if;
  select * into v_ctx from public._jogo_contexto(p_fonte, p_jogo_id);
  if not found then return jsonb_build_object('ok',false,'erro','jogo_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_ctx.liga_id)
          or public.meu_time(v_ctx.id_time1) or public.meu_time(v_ctx.id_time2)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if p_id_time not in (v_ctx.id_time1, v_ctx.id_time2) then
    return jsonb_build_object('ok',false,'erro','clube_fora_do_jogo');
  end if;
  if not v_ctx.tem_placar then
    return jsonb_build_object('ok',false,'erro','sem_placar');
  end if;

  insert into public.liquidacao_jogo (fonte, jogo_id, id_time, chave, valor)
  values (p_fonte, p_jogo_id, p_id_time, p_chave, p_valor)
  on conflict (fonte, jogo_id, id_time, chave) do nothing
  returning true into v_inseriu;
  if not coalesce(v_inseriu,false) then
    return jsonb_build_object('ok',true,'ja_liquidado',true);
  end if;

  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) + p_valor where id = p_id_time;

  for m in select * from jsonb_array_elements(coalesce(p_movs,'[]'::jsonb)) loop
    if coalesce(nullif(m ->> 'id_time','')::uuid, p_id_time)
         not in (v_ctx.id_time1, v_ctx.id_time2) then
      raise exception 'movimentacao fora do jogo';
    end if;
    insert into public.movimentacoes (id_time, tipo, valor, descricao, data, liga_id)
    values (coalesce(nullif(m ->> 'id_time','')::uuid, p_id_time),
            coalesce(m ->> 'tipo','jogo'),
            coalesce((m ->> 'valor')::numeric,0), coalesce(m ->> 'descricao',''),
            now(), v_ctx.liga_id);
  end loop;
  for b in select * from jsonb_array_elements(coalesce(p_bids,'[]'::jsonb)) loop
    if coalesce(nullif(b ->> 'id_time1','')::uuid, p_id_time)
         not in (v_ctx.id_time1, v_ctx.id_time2) then
      raise exception 'bid fora do jogo';
    end if;
    insert into public.bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
    values (coalesce(b ->> 'tipo_evento','bonus'), coalesce(b ->> 'descricao',''),
            coalesce(nullif(b ->> 'id_time1','')::uuid, p_id_time),
            nullif(b ->> 'id_time2','')::uuid,
            (b ->> 'valor')::numeric, now(), v_ctx.liga_id);
  end loop;

  return jsonb_build_object('ok',true,'ja_liquidado',false);
end $fn$;
grant execute on function public.liquidar_saldo_jogo(text,uuid,uuid,numeric,text,jsonb,jsonb)
  to anon, authenticated;

-- Ajustes de elenco do jogo (jogos +1, valorização por gols/defesa) nos dois
-- clubes, idempotente por (jogo, chave). p_ajustes: [{id, jogos_delta,
-- valor, salario}] — só jogadores dos clubes do jogo.
create or replace function public.ajustar_elenco_jogo(
  p_fonte text, p_jogo_id uuid, p_chave text, p_ajustes jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_ctx record; v_inseriu boolean; a jsonb; v_id_time uuid;
begin
  if p_chave not in ('jogos','valorizacao','valorizacao_defensiva_1','valorizacao_defensiva_2') then
    return jsonb_build_object('ok',false,'erro','chave_invalida');
  end if;
  select * into v_ctx from public._jogo_contexto(p_fonte, p_jogo_id);
  if not found then return jsonb_build_object('ok',false,'erro','jogo_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_ctx.liga_id)
          or public.meu_time(v_ctx.id_time1) or public.meu_time(v_ctx.id_time2)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if not v_ctx.tem_placar then
    return jsonb_build_object('ok',false,'erro','sem_placar');
  end if;

  -- chave de elenco usa id_time nulo conceitual: grava nos dois clubes só
  -- pra ocupar a unicidade uma vez por jogo+chave.
  insert into public.liquidacao_jogo (fonte, jogo_id, id_time, chave, valor)
  values (p_fonte, p_jogo_id, v_ctx.id_time1, 'elenco:' || p_chave, 0)
  on conflict (fonte, jogo_id, id_time, chave) do nothing
  returning true into v_inseriu;
  if not coalesce(v_inseriu,false) then
    return jsonb_build_object('ok',true,'ja_liquidado',true);
  end if;

  perform set_config('proliga.elenco_rpc','1',true);
  for a in select * from jsonb_array_elements(coalesce(p_ajustes,'[]'::jsonb)) loop
    select id_time into v_id_time from public.elenco where id = (a ->> 'id')::uuid;
    if not found or v_id_time not in (v_ctx.id_time1, v_ctx.id_time2) then
      raise exception 'jogador fora do jogo';
    end if;
    if coalesce((a ->> 'jogos_delta')::int,0) not between -1 and 1 then
      raise exception 'jogos_delta invalido';
    end if;
    if (a ->> 'valor') is not null
       and ((a ->> 'valor')::numeric <= 0 or (a ->> 'valor')::numeric > 5000000000) then
      raise exception 'valor invalido';
    end if;
    update public.elenco set
      jogos = greatest(0, coalesce(jogos,0) + coalesce((a ->> 'jogos_delta')::int,0)),
      valor = coalesce((a ->> 'valor')::numeric, valor),
      salario = coalesce((a ->> 'salario')::numeric, salario)
     where id = (a ->> 'id')::uuid;
  end loop;
  return jsonb_build_object('ok',true,'ja_liquidado',false);
end $fn$;
grant execute on function public.ajustar_elenco_jogo(text,uuid,text,jsonb)
  to anon, authenticated;

-- Excluir resultado (ADM) reabre a liquidação: relançar paga de novo, uma vez.
create or replace function public.reabrir_liquidacao_jogo(p_fonte text, p_jogo_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_ctx record; v_n int;
begin
  select * into v_ctx from public._jogo_contexto(p_fonte, p_jogo_id);
  if not found then return jsonb_build_object('ok',false,'erro','jogo_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_ctx.liga_id)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  delete from public.liquidacao_jogo where fonte = p_fonte and jogo_id = p_jogo_id;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok',true,'removidas',v_n);
end $fn$;
grant execute on function public.reabrir_liquidacao_jogo(text,uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Multa rescisória (antes: cliente debitava/creditava rival direto)
-- Regras = utils/multa.ts: janela aberta, 3+ jogos, elenco com vaga, multa
-- = multiplicador(overall) x valor, divisão dono/sócio, normalização.
-- ---------------------------------------------------------------------------
create or replace function public.pagar_multa_rescisoria(
  p_elenco_id uuid, p_id_time_comprador uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_jog record; v_comprador record; v_dono record; v_socio record;
  v_mult bigint; v_multa bigint; v_pct numeric; v_rec_dono bigint;
  v_rec_socio bigint; v_novo_valor bigint; v_novo_salario bigint;
  v_tamanho int;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time_comprador)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  select * into v_jog from public.elenco where id = p_elenco_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_nao_encontrado'); end if;
  if v_jog.id_time = p_id_time_comprador then
    return jsonb_build_object('ok',false,'erro','jogador_ja_e_do_clube');
  end if;
  select * into v_comprador from public.times where id = p_id_time_comprador for update;
  if not found or v_comprador.liga_id is distinct from v_jog.liga_id then
    return jsonb_build_object('ok',false,'erro','clube_fora_da_liga');
  end if;
  if not public._janela_aberta(v_jog.liga_id) then
    return jsonb_build_object('ok',false,'erro','janela_fechada');
  end if;
  if coalesce(v_jog.jogos,0) < 3 then
    return jsonb_build_object('ok',false,'erro','jogos_insuficientes');
  end if;
  select count(*) into v_tamanho from public.elenco where id_time = p_id_time_comprador;
  if v_tamanho >= public._limite_elenco(v_jog.liga_id) then
    return jsonb_build_object('ok',false,'erro','elenco_cheio');
  end if;

  v_mult := case when floor(coalesce(v_jog.overall,0)) <= 70 then 8
                 when floor(coalesce(v_jog.overall,0)) <= 74 then 6
                 when floor(coalesce(v_jog.overall,0)) <= 79 then 5 else 4 end;
  v_multa := round(greatest(0, coalesce(v_jog.valor,0)) * v_mult)::bigint;
  if coalesce(v_comprador.saldo,0) < v_multa then
    return jsonb_build_object('ok',false,'erro','saldo_insuficiente','multa',v_multa);
  end if;

  select * into v_dono from public.times where id = v_jog.id_time for update;
  select d.id_time, d.percentual into v_socio
    from public.direitos_federativos d
   where d.elenco_id = p_elenco_id and d.id_time <> v_jog.id_time
   limit 1;
  v_pct := least(100, greatest(0, coalesce(v_jog.percentual,100)));
  v_rec_dono := round(v_multa * v_pct / 100)::bigint;
  v_rec_socio := v_multa - v_rec_dono;
  if v_socio.id_time is null then
    v_rec_dono := v_multa; v_rec_socio := 0;
  end if;

  v_novo_valor := greatest(greatest(0, coalesce(v_jog.valor,0)),
                           public._preco_overall(v_jog.overall));
  v_novo_salario := public._salario_valor(v_novo_valor);

  perform set_config('proliga.saldo_rpc','1',true);
  perform set_config('proliga.elenco_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) - v_multa
   where id = p_id_time_comprador;
  update public.times set saldo = coalesce(saldo,0) + v_rec_dono
   where id = v_jog.id_time;
  if v_socio.id_time is not null and v_rec_socio > 0 then
    update public.times set saldo = coalesce(saldo,0) + v_rec_socio
     where id = v_socio.id_time;
  end if;
  update public.elenco
     set id_time = p_id_time_comprador, nome_time = v_comprador.nome,
         percentual = 100, jogos = 0, valor = v_novo_valor,
         salario = v_novo_salario
   where id = p_elenco_id;
  delete from public.direitos_federativos where elenco_id = p_elenco_id;

  insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, saldo_antes, saldo_depois, data, liga_id)
  values (p_id_time_comprador, 'saida', v_multa,
          'Multa rescisória de ' || coalesce(v_jog.nome,'jogador'), 'multa_rescisoria',
          v_comprador.saldo, coalesce(v_comprador.saldo,0) - v_multa, now(), v_jog.liga_id);
  insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, data, liga_id)
  values (v_jog.id_time, 'entrada', v_rec_dono,
          'Multa rescisória recebida por ' || coalesce(v_jog.nome,'jogador'),
          'multa_rescisoria', now(), v_jog.liga_id);
  if v_socio.id_time is not null and v_rec_socio > 0 then
    insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, data, liga_id)
    values (v_socio.id_time, 'entrada', v_rec_socio,
            'Parte da multa rescisória de ' || coalesce(v_jog.nome,'jogador'),
            'multa_rescisoria', now(), v_jog.liga_id);
  end if;
  insert into public.bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
  values ('multa_rescisoria',
          '💸 ' || coalesce(v_comprador.nome,'Clube') || ' pagou a multa de R$ '
            || to_char(v_multa,'FM999G999G999G990') || ' e levou '
            || coalesce(v_jog.nome,'jogador') || ' do '
            || coalesce(v_dono.nome,'clube dono') || ' sem negociação!',
          p_id_time_comprador, v_jog.id_time, v_multa, now(), v_jog.liga_id);
  insert into public.notificacoes (id_time, titulo, mensagem, liga_id)
  values (v_jog.id_time, '💸 Multa paga!',
          coalesce(v_comprador.nome,'Clube') || ' pagou a multa por '
            || coalesce(v_jog.nome,'jogador') || '. Ele saiu do seu elenco.',
          v_jog.liga_id);

  return jsonb_build_object('ok',true,'multa',v_multa,
    'recebido_dono',v_rec_dono,'recebido_socio',v_rec_socio,
    'novo_valor',v_novo_valor,'novo_salario',v_novo_salario);
end $fn$;
grant execute on function public.pagar_multa_rescisoria(uuid,uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Aceite de proposta (substitui o aceitar_proposta incompleto, que não
-- debitava saldo nem tratava percentual). Regras = propostasRegras.ts +
-- direitosFederativos.ts (máx. 2 donos, sócio absorvido, majoritário fica
-- com o jogador, empate mantém no vendedor).
-- ---------------------------------------------------------------------------
drop function if exists public.aceitar_proposta(uuid);
create or replace function public.aceitar_proposta(p_proposta_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_prop record; v_jog record; v_tipo text; v_contra boolean;
  v_comprador uuid; v_vendedor uuid; v_valor bigint; v_perc numeric;
  v_donos jsonb; v_vend_pct numeric; v_socio_id uuid; v_socio_pct numeric;
  v_pagamentos jsonb := '[]'::jsonb; v_novos_donos jsonb := '[]'::jsonb;
  v_clube_final uuid; v_pct_elenco numeric; v_saldo_comprador numeric;
  v_qtd_comprador int; v_qtd_vendedor int; v_oferecidos uuid[] := '{}';
  v_item jsonb; v_id_txt text; v_muda boolean; v_nome_comprador text;
  v_nome_vendedor text; v_pag jsonb; v_antes numeric;
begin
  select * into v_prop from public.propostas_app where id = p_proposta_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','proposta_nao_encontrada'); end if;
  if not (public._chamada_servidor() or public.meu_time(v_prop.id_time_alvo)
          or public.dono_liga(v_prop.liga_id)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if v_prop.status is distinct from 'pendente' then
    return jsonb_build_object('ok',false,'erro','proposta_ja_respondida');
  end if;
  if v_prop.created_at is not null
     and v_prop.created_at < now() - interval '7 days' then
    return jsonb_build_object('ok',false,'erro','proposta_expirada');
  end if;

  select * into v_jog from public.elenco where id = v_prop.jogador_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_nao_encontrado'); end if;
  if coalesce(v_jog.jogos,0) < 3 then
    return jsonb_build_object('ok',false,'erro','jogos_insuficientes');
  end if;

  v_tipo := lower(trim(coalesce(v_prop.tipo_proposta,'')));
  -- Contraproposta: jogador está no clube de origem; comprador é o alvo.
  v_contra := v_jog.id_time = v_prop.id_time_origem;
  v_comprador := case when v_contra then v_prop.id_time_alvo else v_prop.id_time_origem end;
  v_vendedor  := case when v_contra then v_prop.id_time_origem else v_prop.id_time_alvo end;
  if v_jog.id_time is distinct from v_vendedor then
    return jsonb_build_object('ok',false,'erro','jogador_fora_do_vendedor');
  end if;

  v_valor := case
    when v_tipo = 'dinheiro' then greatest(0, coalesce(v_prop.valor_oferecido,0))
    when v_tipo = 'troca_composta' then greatest(0, coalesce(v_prop.valor_oferecido,0))
    when v_tipo in ('comprar_percentual','percentual') then
      case when coalesce(v_prop.valor_oferecido,0) > 0 then v_prop.valor_oferecido
           else round(coalesce(v_jog.valor,0)
                      * coalesce(nullif(v_prop.percentual_desejado,0), v_prop.percentual, 0) / 100)
      end
    else 0 end;
  v_perc := case when v_tipo in ('comprar_percentual','percentual')
                 then coalesce(nullif(v_prop.percentual_desejado,0), v_prop.percentual, 0)
                 else 100 end;

  -- Oferecidos (troca): precisam estar no comprador, com 3+ jogos.
  for v_item in select * from jsonb_array_elements(
                  case when jsonb_typeof(coalesce(v_prop.jogadores_oferecidos,'[]'::jsonb)) = 'array'
                       then v_prop.jogadores_oferecidos else '[]'::jsonb end) loop
    v_id_txt := case when jsonb_typeof(v_item) = 'string' then v_item #>> '{}'
                     else coalesce(v_item ->> 'id', v_item ->> 'jogador_id',
                                   v_item ->> 'player_id', v_item ->> 'elenco_id',
                                   v_item ->> 'jogadorId', v_item ->> 'playerId') end;
    if v_id_txt ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       and not (v_id_txt::uuid = any(v_oferecidos)) then
      v_oferecidos := v_oferecidos || v_id_txt::uuid;
    end if;
  end loop;
  if v_tipo in ('troca_simples','troca_composta') and array_length(v_oferecidos,1) is not null then
    if exists (select 1 from unnest(v_oferecidos) oid
                where not exists (select 1 from public.elenco e
                                   where e.id = oid and e.id_time = v_comprador
                                     and coalesce(e.jogos,0) >= 3)) then
      return jsonb_build_object('ok',false,'erro','oferecidos_invalidos');
    end if;
  end if;

  -- Donos atuais dos direitos (tabela ou fallback elenco.percentual).
  select coalesce(jsonb_agg(jsonb_build_object('id_time', d.id_time, 'percentual', d.percentual)
                            order by d.percentual desc), '[]'::jsonb)
    into v_donos
    from public.direitos_federativos d where d.elenco_id = v_jog.id;
  if jsonb_array_length(v_donos) = 0 then
    v_donos := jsonb_build_array(jsonb_build_object(
      'id_time', v_vendedor, 'percentual', coalesce(nullif(v_jog.percentual,0),100)));
  end if;
  select (d ->> 'percentual')::numeric into v_vend_pct
    from jsonb_array_elements(v_donos) d where (d ->> 'id_time')::uuid = v_vendedor;
  if v_vend_pct is null then
    return jsonb_build_object('ok',false,'erro','vendedor_sem_direitos');
  end if;
  select (d ->> 'id_time')::uuid, (d ->> 'percentual')::numeric
    into v_socio_id, v_socio_pct
    from jsonb_array_elements(v_donos) d where (d ->> 'id_time')::uuid <> v_vendedor
   limit 1;

  if v_tipo in ('troca_simples','troca_composta') and v_socio_id is not null then
    return jsonb_build_object('ok',false,'erro','fracionado_nao_entra_em_troca');
  end if;

  -- Divisão (calcularDivisaoDireitos) quando há dinheiro/percentual.
  if v_tipo in ('dinheiro','comprar_percentual','percentual')
     or (v_tipo = 'troca_composta' and v_valor > 0) then
    if v_perc < 1 or v_perc > 100 then
      return jsonb_build_object('ok',false,'erro','percentual_invalido');
    end if;
    if v_socio_id = v_comprador then
      if v_perc > v_vend_pct then
        return jsonb_build_object('ok',false,'erro','percentual_maior_que_do_vendedor');
      end if;
      v_novos_donos := jsonb_build_array(jsonb_build_object(
        'id_time', v_comprador, 'percentual', round((v_socio_pct + v_perc)::numeric,2)));
      if v_vend_pct - v_perc > 0 then
        v_novos_donos := v_novos_donos || jsonb_build_object(
          'id_time', v_vendedor, 'percentual', round((v_vend_pct - v_perc)::numeric,2));
      end if;
      v_pagamentos := jsonb_build_array(jsonb_build_object(
        'id_time', v_vendedor, 'valor', v_valor, 'motivo', 'venda de direitos ao sócio'));
    elsif v_socio_id is null then
      if v_perc > v_vend_pct then
        return jsonb_build_object('ok',false,'erro','percentual_maior_que_do_vendedor');
      end if;
      v_novos_donos := jsonb_build_array(jsonb_build_object(
        'id_time', v_comprador, 'percentual', round(v_perc::numeric,2)));
      if v_vend_pct - v_perc > 0 then
        v_novos_donos := v_novos_donos || jsonb_build_object(
          'id_time', v_vendedor, 'percentual', round((v_vend_pct - v_perc)::numeric,2));
      end if;
      v_pagamentos := jsonb_build_array(jsonb_build_object(
        'id_time', v_vendedor, 'valor', v_valor,
        'motivo', case when v_perc >= 100 then 'venda de 100% dos direitos'
                       else 'venda de ' || v_perc || '% dos direitos' end));
    else
      if v_perc < v_socio_pct then
        return jsonb_build_object('ok',false,'erro','fracionaria_em_3_clubes',
          'percentual_minimo', v_socio_pct);
      end if;
      v_novos_donos := jsonb_build_array(jsonb_build_object(
        'id_time', v_comprador, 'percentual', round(v_perc::numeric,2)));
      if 100 - v_perc > 0 then
        v_novos_donos := v_novos_donos || jsonb_build_object(
          'id_time', v_vendedor, 'percentual', round((100 - v_perc)::numeric,2));
      end if;
      v_pagamentos := jsonb_build_array(
        jsonb_build_object('id_time', v_socio_id,
          'valor', round(v_valor * v_socio_pct / v_perc)::bigint,
          'motivo', 'saída da sociedade (' || v_socio_pct || '% absorvidos na venda de ' || v_perc || '%)'),
        jsonb_build_object('id_time', v_vendedor,
          'valor', v_valor - round(v_valor * v_socio_pct / v_perc)::bigint,
          'motivo', 'venda de ' || v_perc || '% dos direitos'));
    end if;
    -- Clube do jogador: majoritário; empate mantém no vendedor.
    select (d ->> 'id_time')::uuid, (d ->> 'percentual')::numeric
      into v_clube_final, v_pct_elenco
      from jsonb_array_elements(v_novos_donos) d
     order by (d ->> 'percentual')::numeric desc limit 1;
    if v_pct_elenco <= 50 then
      v_clube_final := v_vendedor;
      select coalesce((d ->> 'percentual')::numeric, 100) into v_pct_elenco
        from jsonb_array_elements(v_novos_donos) d
       where (d ->> 'id_time')::uuid = v_vendedor;
      v_pct_elenco := coalesce(v_pct_elenco, 100);
    end if;
  else
    v_clube_final := v_comprador;
    v_pct_elenco := coalesce(v_jog.percentual, 100);
  end if;

  v_muda := v_clube_final is distinct from v_jog.id_time;
  select saldo, nome into v_saldo_comprador, v_nome_comprador
    from public.times where id = v_comprador for update;
  select nome into v_nome_vendedor from public.times where id = v_vendedor;
  if v_valor > 0 and coalesce(v_saldo_comprador,0) < v_valor then
    return jsonb_build_object('ok',false,'erro','saldo_insuficiente_comprador');
  end if;
  select count(*) into v_qtd_comprador from public.elenco where id_time = v_comprador;
  select count(*) into v_qtd_vendedor from public.elenco where id_time = v_vendedor;
  if v_qtd_comprador + (case when v_muda then 1 else 0 end)
       - coalesce(array_length(v_oferecidos,1),0) > 25 then
    return jsonb_build_object('ok',false,'erro','elenco_comprador_cheio');
  end if;
  if v_qtd_vendedor - (case when v_muda then 1 else 0 end)
       + coalesce(array_length(v_oferecidos,1),0) > 25 then
    return jsonb_build_object('ok',false,'erro','elenco_vendedor_cheio');
  end if;

  perform set_config('proliga.saldo_rpc','1',true);
  perform set_config('proliga.elenco_rpc','1',true);
  perform set_config('proliga.proposta_rpc','1',true);

  update public.propostas_app set status = 'aceita', aceita_em = now()
   where id = p_proposta_id;

  if v_valor > 0 then
    update public.times set saldo = coalesce(saldo,0) - v_valor where id = v_comprador;
    insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, id_referencia, saldo_antes, saldo_depois, data, liga_id)
    values (v_comprador, 'saida', v_valor,
            'Compra de ' || v_perc || '% dos direitos de ' || coalesce(v_jog.nome,'jogador') || ' via proposta',
            'propostas_recebidas', p_proposta_id::text,
            v_saldo_comprador, coalesce(v_saldo_comprador,0) - v_valor, now(), v_prop.liga_id);
    for v_pag in select * from jsonb_array_elements(v_pagamentos) loop
      if coalesce((v_pag ->> 'valor')::bigint,0) <= 0 then continue; end if;
      select saldo into v_antes from public.times
       where id = (v_pag ->> 'id_time')::uuid for update;
      update public.times set saldo = coalesce(saldo,0) + (v_pag ->> 'valor')::bigint
       where id = (v_pag ->> 'id_time')::uuid;
      insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, id_referencia, saldo_antes, saldo_depois, data, liga_id)
      values ((v_pag ->> 'id_time')::uuid, 'entrada', (v_pag ->> 'valor')::bigint,
              coalesce(v_jog.nome,'Jogador') || ': ' || coalesce(v_pag ->> 'motivo',''),
              'propostas_recebidas', p_proposta_id::text,
              v_antes, coalesce(v_antes,0) + (v_pag ->> 'valor')::bigint,
              now(), v_prop.liga_id);
    end loop;
    insert into public.bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
    values ('transferencia',
            'O ' || coalesce(v_nome_vendedor,'clube') || ' vendeu ' || v_perc
              || '% dos direitos de ' || coalesce(v_jog.nome,'jogador') || ' ao '
              || coalesce(v_nome_comprador,'clube') || ' por R$ '
              || to_char(v_valor,'FM999G999G999G990') || '.',
            v_vendedor, v_comprador, v_valor, now(), v_prop.liga_id);
  else
    insert into public.bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
    values ('transferencia',
            'Troca: ' || coalesce(v_nome_vendedor,'time A') || ' ↔ '
              || coalesce(v_nome_comprador,'time B') || ' envolvendo '
              || coalesce(v_jog.nome,'jogador') || '.',
            v_vendedor, v_comprador, 0, now(), v_prop.liga_id);
  end if;

  update public.elenco set
    id_time = v_clube_final,
    nome_time = case when v_clube_final = v_comprador then v_nome_comprador
                     else v_nome_vendedor end,
    jogos = case when v_muda then 0 else coalesce(jogos,0) end,
    percentual = v_pct_elenco,
    valor = case when v_tipo = 'dinheiro' and v_valor > 0 then v_valor else valor end,
    salario = case when v_tipo = 'dinheiro' and v_valor > 0
                   then public._salario_valor(v_valor) else salario end
   where id = v_jog.id;

  if jsonb_array_length(v_novos_donos) > 0 then
    delete from public.direitos_federativos where elenco_id = v_jog.id;
    insert into public.direitos_federativos
      (elenco_id, jogador_uid, id_time, nome_time, percentual, updated_at, liga_id)
    select v_jog.id, v_jog.id, (d ->> 'id_time')::uuid,
           (select t.nome from public.times t where t.id = (d ->> 'id_time')::uuid),
           (d ->> 'percentual')::numeric, now(), v_prop.liga_id
      from jsonb_array_elements(v_novos_donos) d;
  end if;

  if v_tipo in ('troca_simples','troca_composta')
     and array_length(v_oferecidos,1) is not null then
    update public.elenco set id_time = v_vendedor, nome_time = v_nome_vendedor, jogos = 0
     where id = any(v_oferecidos);
  end if;

  insert into public.notificacoes (id_time, titulo, mensagem, liga_id)
  values (case when v_contra then v_vendedor else v_comprador end,
          '✅ Proposta aceita!',
          'Sua proposta pelo jogador ' || coalesce(v_jog.nome,'') || ' foi aceita.',
          v_prop.liga_id);

  return jsonb_build_object('ok',true,'valor',v_valor,'percentual',v_perc,
    'clube_final',v_clube_final,'pagamentos',v_pagamentos);
end $fn$;
grant execute on function public.aceitar_proposta(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Mercado: compra de jogador livre e venda ao mercado (atômicas).
-- Regras = mercadoRegras.ts (desgaste 5%/3 dias piso 60%, salário 0,75%,
-- venda anuncia proporcional e recebe 30% dividido dono/sócio, 3+ jogos,
-- janela aberta, renovado bloqueado na temporada).
-- ---------------------------------------------------------------------------
create or replace function public.comprar_jogador_mercado(
  p_mercado_id uuid, p_id_time_comprador uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_m record; v_comprador record; v_preco bigint; v_dias int; v_ciclos int;
  v_fator numeric; v_tamanho int; v_elenco_id uuid;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time_comprador)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  select * into v_m from public.mercado_transferencias where id = p_mercado_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_ja_comprado'); end if;
  select * into v_comprador from public.times where id = p_id_time_comprador for update;
  if not found or v_comprador.liga_id is distinct from v_m.liga_id then
    return jsonb_build_object('ok',false,'erro','clube_fora_da_liga');
  end if;
  if not public._janela_aberta(v_m.liga_id) then
    return jsonb_build_object('ok',false,'erro','janela_fechada');
  end if;
  v_dias := greatest(0, floor(extract(epoch from (now() - coalesce(v_m.data_listagem, now()))) / 86400)::int);
  v_ciclos := floor(v_dias / 3)::int;
  v_fator := least(1, greatest(1 - v_ciclos * 0.05, 0.6));
  v_preco := round(coalesce(v_m.valor,0) * v_fator)::bigint;
  if coalesce(v_comprador.saldo,0) < v_preco then
    return jsonb_build_object('ok',false,'erro','saldo_insuficiente','preco',v_preco);
  end if;
  select count(*) into v_tamanho from public.elenco where id_time = p_id_time_comprador;
  if v_tamanho >= public._limite_elenco(v_m.liga_id) then
    return jsonb_build_object('ok',false,'erro','elenco_cheio');
  end if;
  if exists (select 1 from public.elenco
              where id_time = p_id_time_comprador and nome = v_m.nome) then
    return jsonb_build_object('ok',false,'erro','ja_no_elenco');
  end if;

  perform set_config('proliga.saldo_rpc','1',true);
  perform set_config('proliga.elenco_rpc','1',true);
  delete from public.mercado_transferencias where id = p_mercado_id;
  insert into public.elenco
    (id_time, nome, posicao, overall, valor, imagem_url, salario, jogos,
     nacionalidade, link_sofifa, percentual, pace, shooting, passing,
     dribbling, defending, physical, nome_time, liga_id)
  values
    (p_id_time_comprador, v_m.nome, v_m.posicao, v_m.overall, v_preco,
     coalesce(v_m.imagem_url, v_m.foto, ''), public._salario_valor(v_preco), 0,
     v_m.nacionalidade, coalesce(v_m.link_sofifa,''), 100,
     coalesce(v_m.pace,0), coalesce(v_m.shooting,0), coalesce(v_m.passing,0),
     coalesce(v_m.dribbling,0), coalesce(v_m.defending,0),
     coalesce(v_m.physical,0), v_comprador.nome, v_m.liga_id)
  returning id into v_elenco_id;
  update public.times set saldo = coalesce(saldo,0) - v_preco
   where id = p_id_time_comprador;
  insert into public.movimentacoes
    (id_time, tipo, valor, descricao, origem, id_referencia, saldo_antes, saldo_depois, data, liga_id)
  values (p_id_time_comprador, 'saida', v_preco,
          'Compra no mercado: ' || coalesce(v_m.nome,'jogador'),
          'mercado_transferencias', p_mercado_id::text,
          v_comprador.saldo, coalesce(v_comprador.saldo,0) - v_preco, now(), v_m.liga_id);
  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  values ('compra_mercado',
          coalesce(v_comprador.nome,'Clube') || ' comprou ' || coalesce(v_m.nome,'jogador')
            || ' no Mercado de Transferências por R$ ' || to_char(v_preco,'FM999G999G999G990') || '.',
          p_id_time_comprador, v_preco, now(), v_m.liga_id);
  return jsonb_build_object('ok',true,'preco',v_preco,'elenco_id',v_elenco_id,
    'saldo', coalesce(v_comprador.saldo,0) - v_preco);
end $fn$;
grant execute on function public.comprar_jogador_mercado(uuid,uuid) to anon, authenticated;

create or replace function public.vender_jogador_mercado(p_elenco_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_jog record; v_temporada int; v_pct numeric; v_anuncio bigint;
  v_total bigint; v_rec_dono bigint; v_rec_socio bigint; v_socio record;
begin
  select * into v_jog from public.elenco where id = p_elenco_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.pode_escrever_time(v_jog.id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if not public._janela_aberta(v_jog.liga_id) then
    return jsonb_build_object('ok',false,'erro','janela_fechada');
  end if;
  if coalesce(v_jog.jogos,0) < 3 then
    return jsonb_build_object('ok',false,'erro','jogos_insuficientes');
  end if;
  select coalesce(max(temporada),1) into v_temporada
    from public.rodadas where liga_id = v_jog.liga_id;
  if coalesce(v_jog.bloqueado_mercado_ate_temporada,0) >= v_temporada
     and coalesce(v_jog.bloqueado_mercado_ate_temporada,0) > 0 then
    return jsonb_build_object('ok',false,'erro','renovado_bloqueado');
  end if;
  if exists (select 1 from public.mercado_transferencias
              where jogador_id = p_elenco_id and status = 'disponivel') then
    return jsonb_build_object('ok',false,'erro','ja_anunciado');
  end if;

  v_pct := least(100, greatest(0, coalesce(v_jog.percentual,100)));
  if v_pct <= 0 then return jsonb_build_object('ok',false,'erro','percentual_invalido'); end if;
  v_anuncio := round(coalesce(v_jog.valor,0) * v_pct / 100)::bigint;
  v_total := round(v_anuncio * 0.3)::bigint;
  v_rec_dono := round(v_total * v_pct / 100)::bigint;
  v_rec_socio := v_total - v_rec_dono;
  select d.id_time into v_socio from public.direitos_federativos d
   where d.elenco_id = p_elenco_id and d.id_time <> v_jog.id_time limit 1;
  if v_socio.id_time is null then v_rec_dono := v_total; v_rec_socio := 0; end if;

  perform set_config('proliga.saldo_rpc','1',true);
  perform set_config('proliga.elenco_rpc','1',true);
  insert into public.mercado_transferencias
    (jogador_id, nome, posicao, overall, valor, imagem_url, salario,
     link_sofifa, id_time_origem, time_origem, status, percentual,
     data_listagem, liga_id)
  values
    (p_elenco_id, v_jog.nome, v_jog.posicao, v_jog.overall, v_anuncio,
     coalesce(v_jog.imagem_url,''), public._salario_valor(v_anuncio),
     coalesce(v_jog.link_sofifa,''), v_jog.id_time,
     coalesce(v_jog.nome_time,''), 'disponivel', v_pct, now(), v_jog.liga_id);
  delete from public.elenco where id = p_elenco_id;
  update public.times set saldo = coalesce(saldo,0) + v_rec_dono
   where id = v_jog.id_time;
  if v_socio.id_time is not null and v_rec_socio > 0 then
    update public.times set saldo = coalesce(saldo,0) + v_rec_socio
     where id = v_socio.id_time;
    insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, data, liga_id)
    values (v_socio.id_time, 'entrada', v_rec_socio,
            'Parte da venda de ' || coalesce(v_jog.nome,'jogador') || ' ao mercado',
            'venda_mercado', now(), v_jog.liga_id);
  end if;
  delete from public.direitos_federativos where elenco_id = p_elenco_id;
  insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, data, liga_id)
  values (v_jog.id_time, 'entrada', v_rec_dono,
          'Venda de ' || coalesce(v_jog.nome,'jogador') || ' ao mercado',
          'venda_mercado', now(), v_jog.liga_id);
  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  values ('venda_mercado',
          coalesce(v_jog.nome_time,'Clube') || ' colocou ' || coalesce(v_jog.nome,'jogador')
            || ' no mercado por R$ ' || to_char(v_anuncio,'FM999G999G999G990')
            || ' e recebeu R$ ' || to_char(v_rec_dono,'FM999G999G999G990') || '.',
          v_jog.id_time, v_rec_dono, now(), v_jog.liga_id);
  return jsonb_build_object('ok',true,'valor_anuncio',v_anuncio,
    'recebido_dono',v_rec_dono,'recebido_socio',v_rec_socio);
end $fn$;
grant execute on function public.vender_jogador_mercado(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Banco (contratar/pagar), patrocínios, estádio, renovação, aumento.
-- Regras = bancoRegras.ts / patrocinioRegras.ts / estadioRegras.ts / multa.ts.
-- ---------------------------------------------------------------------------
create or replace function public.contratar_emprestimo(
  p_id_time uuid, p_valor bigint, p_parcelas int, p_jogador_garantia_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_time record; v_garantia record; v_valor_elenco numeric; v_limite bigint;
  v_teto bigint; v_juros numeric; v_total bigint; v_parcela bigint;
  v_id bigint;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if p_parcelas not in (1,2,3,4) or coalesce(p_valor,0) <= 0 then
    return jsonb_build_object('ok',false,'erro','valor_invalido');
  end if;
  select * into v_time from public.times where id = p_id_time for update;
  if not found then return jsonb_build_object('ok',false,'erro','clube_nao_encontrado'); end if;
  if exists (select 1 from public.emprestimos
              where id_time = p_id_time and status = 'ativo') then
    return jsonb_build_object('ok',false,'erro','ja_tem_emprestimo_ativo');
  end if;
  select * into v_garantia from public.elenco
   where id = p_jogador_garantia_id and id_time = p_id_time;
  if not found then return jsonb_build_object('ok',false,'erro','garantia_invalida'); end if;
  select coalesce(sum(valor),0) into v_valor_elenco
    from public.elenco where id_time = p_id_time;
  v_teto := case coalesce(v_time.divisao::text,'1')
              when '1' then 1200000000 when '2' then 900000000 else 600000000 end;
  v_limite := least(v_teto, round(v_valor_elenco * 0.25)::bigint);
  if p_valor > v_limite then
    return jsonb_build_object('ok',false,'erro','acima_do_limite','limite',v_limite);
  end if;
  if p_valor > coalesce(v_garantia.valor,0) * 2 then
    return jsonb_build_object('ok',false,'erro','garantia_insuficiente');
  end if;
  v_juros := case p_parcelas when 1 then 0.08 when 2 then 0.16
                             when 3 then 0.25 else 0.35 end;
  v_total := round(p_valor * (1 + v_juros))::bigint;
  v_parcela := round(v_total::numeric / p_parcelas)::bigint;

  perform set_config('proliga.saldo_rpc','1',true);
  insert into public.emprestimos
    (id_time, nome_time, valor_total, parcelas_totais, parcelas_restantes,
     valor_parcela, juros, status, data_inicio, jogador_garantia, liga_id)
  values
    (p_id_time, v_time.nome, v_total, p_parcelas, p_parcelas, v_parcela,
     v_juros, 'ativo', now(),
     jsonb_build_object('id', v_garantia.id, 'nome', v_garantia.nome,
       'posicao', v_garantia.posicao, 'valor', coalesce(v_garantia.valor,0),
       'overall', v_garantia.overall, 'imagem_url', v_garantia.imagem_url),
     v_time.liga_id)
  returning id into v_id;
  update public.times set saldo = coalesce(saldo,0) + p_valor where id = p_id_time;
  insert into public.movimentacoes
    (id_time, tipo, valor, descricao, origem, saldo_antes, saldo_depois, data, liga_id)
  values (p_id_time, 'entrada', p_valor,
          'Empréstimo Banco ProLiga FC (' || p_parcelas || 'x)', 'banco_emprestimo',
          v_time.saldo, coalesce(v_time.saldo,0) + p_valor, now(), v_time.liga_id);
  return jsonb_build_object('ok',true,'emprestimo_id',v_id,'valor_total',v_total,
    'valor_parcela',v_parcela,'juros',v_juros,
    'saldo', coalesce(v_time.saldo,0) + p_valor);
end $fn$;
grant execute on function public.contratar_emprestimo(uuid,bigint,int,uuid)
  to anon, authenticated;

-- Cobrar/pagar parcela: ADM da liga ou o próprio clube (última parcela
-- ajusta o arredondamento, igual valorProximaParcela).
create or replace function public.cobrar_parcela_emprestimo(p_emprestimo_id bigint)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_e public.emprestimos%rowtype; v_saldo bigint; v_devido bigint;
begin
  select * into v_e from public.emprestimos where id = p_emprestimo_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','emprestimo_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_e.liga_id)
          or public.meu_time(v_e.id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if coalesce(v_e.parcelas_restantes,0) <= 0 then
    return jsonb_build_object('ok',false,'erro','sem_parcelas');
  end if;
  v_devido := case when v_e.parcelas_restantes = 1
                   then v_e.valor_total - v_e.valor_parcela * (v_e.parcelas_totais - 1)
                   else v_e.valor_parcela end;
  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) - v_devido
   where id = v_e.id_time and coalesce(saldo,0) >= v_devido
  returning saldo into v_saldo;
  if not found then return jsonb_build_object('ok',false,'erro','saldo_insuficiente'); end if;
  update public.emprestimos
     set parcelas_restantes = parcelas_restantes - 1,
         status = case when parcelas_restantes - 1 <= 0 then 'quitado' else 'ativo' end
   where id = v_e.id;
  insert into public.movimentacoes (id_time, tipo, valor, descricao, origem, data, liga_id)
  values (v_e.id_time, 'saida', v_devido, 'Parcela de empréstimo Banco ProLiga FC',
          'banco_emprestimo', now(), v_e.liga_id);
  return jsonb_build_object('ok',true,'saldo',v_saldo,'valor_cobrado',v_devido,
    'parcelas_restantes', v_e.parcelas_restantes - 1);
end $fn$;
grant execute on function public.cobrar_parcela_emprestimo(bigint) to anon, authenticated;

create or replace function public.definir_patrocinios(
  p_id_time uuid, p_master uuid, p_fornecedor uuid, p_secundario uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_time record; v_ja_tinha boolean; v_total_novo bigint; v_delta bigint := 0;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  select * into v_time from public.times where id = p_id_time for update;
  if not found then return jsonb_build_object('ok',false,'erro','clube_nao_encontrado'); end if;
  v_ja_tinha := v_time.patrocinio_master_id is not null
             or v_time.patrocinio_fornecedor_id is not null
             or v_time.patrocinio_secundario_id is not null;
  if v_ja_tinha and not public._janela_aberta(v_time.liga_id) then
    return jsonb_build_object('ok',false,'erro','janela_fechada');
  end if;
  select coalesce(sum(valor_fixo),0) into v_total_novo
    from public.patrocinios where id in (p_master, p_fornecedor, p_secundario);
  -- Crédito só na primeira assinatura (deltaAssinatura).
  if not v_ja_tinha then v_delta := greatest(0, v_total_novo); end if;

  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set
    patrocinio_master_id = p_master,
    patrocinio_fornecedor_id = p_fornecedor,
    patrocinio_secundario_id = p_secundario,
    saldo = coalesce(saldo,0) + v_delta
   where id = p_id_time;
  insert into public.patrocinios_escolhidos
    (id_time, id_patrocinio_master, id_patrocinio_fornecedor,
     id_patrocinio_secundario, liga_id)
  values (p_id_time, p_master, p_fornecedor, p_secundario, v_time.liga_id)
  on conflict (id_time) do update set
    id_patrocinio_master = excluded.id_patrocinio_master,
    id_patrocinio_fornecedor = excluded.id_patrocinio_fornecedor,
    id_patrocinio_secundario = excluded.id_patrocinio_secundario,
    liga_id = excluded.liga_id;
  if v_delta <> 0 then
    insert into public.movimentacoes (id_time, tipo, valor, descricao, data, liga_id)
    values (p_id_time, 'troca_patrocinio', v_delta,
            'Troca/definição de patrocinadores. Delta: R$ '
              || to_char(v_delta,'FM999G999G999G990'), now(), v_time.liga_id);
    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    values ('patrocinio_troca', 'Troca/definição de patrocinadores.',
            p_id_time, v_delta, now(), v_time.liga_id);
  end if;
  return jsonb_build_object('ok',true,'delta',v_delta);
end $fn$;
grant execute on function public.definir_patrocinios(uuid,uuid,uuid,uuid)
  to anon, authenticated;

create or replace function public.evoluir_estadio(p_id_time uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_time record; v_est record; v_nivel int; v_custo bigint; v_desconto numeric;
  v_nova_capacidade int;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  select * into v_time from public.times where id = p_id_time for update;
  if not found then return jsonb_build_object('ok',false,'erro','clube_nao_encontrado'); end if;
  select * into v_est from public.estadios where id_time = p_id_time for update;
  if not found then return jsonb_build_object('ok',false,'erro','estadio_nao_encontrado'); end if;
  v_nivel := least(10, greatest(1, coalesce(v_est.nivel,1)));
  if v_nivel >= 10 then return jsonb_build_object('ok',false,'erro','nivel_maximo'); end if;
  if exists (select 1 from public.emprestimos
              where id_time = p_id_time and status = 'ativo') then
    return jsonb_build_object('ok',false,'erro','emprestimo_ativo');
  end if;
  select least(0.5, coalesce(sum((p.regra ->> 'desconto_upgrade_estadio_pct')::numeric),0))
    into v_desconto
    from public.patrocinios_escolhidos e
    join public.patrocinios p
      on p.id in (e.id_patrocinio_master, e.id_patrocinio_fornecedor, e.id_patrocinio_secundario)
   where e.id_time = p_id_time;
  v_custo := round(round(45000000 * power(1.32, v_nivel - 1) / 1000000) * 1000000
                   * (1 - coalesce(v_desconto,0)))::bigint;
  if coalesce(v_time.saldo,0) < v_custo then
    return jsonb_build_object('ok',false,'erro','saldo_insuficiente','custo',v_custo);
  end if;
  v_nova_capacidade := round(18000 * power(1.12, v_nivel))::int;

  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) - v_custo where id = p_id_time;
  update public.estadios set nivel = v_nivel + 1, capacidade = v_nova_capacidade
   where id_time = p_id_time;
  insert into public.estadios_historico
    (id_time, nome_time, nivel_antigo, nivel_novo, capacidade_antiga,
     capacidade_nova, custo, saldo_apos, criado_em)
  values (p_id_time, v_time.nome, v_nivel, v_nivel + 1, v_est.capacidade,
          v_nova_capacidade, v_custo, coalesce(v_time.saldo,0) - v_custo, now());
  insert into public.movimentacoes (id_time, tipo, valor, descricao, data, liga_id)
  values (p_id_time, 'saida', v_custo,
          'Evolução do estádio: nível ' || v_nivel || ' para ' || (v_nivel + 1),
          now(), v_time.liga_id);
  return jsonb_build_object('ok',true,'nivel',v_nivel + 1,
    'capacidade',v_nova_capacidade,'custo',v_custo,
    'saldo', coalesce(v_time.saldo,0) - v_custo);
end $fn$;
grant execute on function public.evoluir_estadio(uuid) to anon, authenticated;

create or replace function public.renovar_contrato_jogador(
  p_elenco_id uuid, p_pct int, p_temporada int)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_jog record; v_novo_valor bigint; v_usadas int;
begin
  select * into v_jog from public.elenco where id = p_elenco_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.pode_escrever_time(v_jog.id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if not public._janela_aberta(v_jog.liga_id) then
    return jsonb_build_object('ok',false,'erro','janela_fechada');
  end if;
  if p_pct not in (5,10,15,20,25) then
    return jsonb_build_object('ok',false,'erro','percentual_invalido');
  end if;
  if coalesce(v_jog.renovado_temporada,0) = p_temporada then
    return jsonb_build_object('ok',false,'erro','ja_renovou_na_temporada');
  end if;
  select count(*) into v_usadas from public.renovacoes_contrato
   where id_time = v_jog.id_time and temporada = p_temporada;
  if v_usadas >= 3 then
    return jsonb_build_object('ok',false,'erro','limite_renovacoes');
  end if;
  v_novo_valor := round(greatest(0, coalesce(v_jog.valor,0)) * (1 + p_pct / 100.0))::bigint;

  perform set_config('proliga.elenco_rpc','1',true);
  insert into public.renovacoes_contrato
    (id_time, elenco_id, nome_jogador, temporada, percentual,
     valor_antes, valor_depois, liga_id)
  values (v_jog.id_time, p_elenco_id, v_jog.nome, p_temporada, p_pct,
          v_jog.valor, v_novo_valor, v_jog.liga_id);
  update public.elenco set valor = v_novo_valor,
    salario = public._salario_valor(v_novo_valor),
    renovado_temporada = p_temporada,
    bloqueado_mercado_ate_temporada = p_temporada
   where id = p_elenco_id;
  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  values ('renovacao_contrato',
          '📄 ' || coalesce(v_jog.nome_time,'Clube') || ' renovou com '
            || coalesce(v_jog.nome,'jogador') || ': valor +' || p_pct || '% (R$ '
            || to_char(v_novo_valor,'FM999G999G999G990') || ').',
          v_jog.id_time, v_novo_valor, now(), v_jog.liga_id);
  return jsonb_build_object('ok',true,'novo_valor',v_novo_valor,
    'novo_salario', public._salario_valor(v_novo_valor));
end $fn$;
grant execute on function public.renovar_contrato_jogador(uuid,int,int)
  to anon, authenticated;

create or replace function public.dar_aumento_jogador(p_elenco_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_jog record; v_novo_salario bigint;
begin
  select * into v_jog from public.elenco where id = p_elenco_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','jogador_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.pode_escrever_time(v_jog.id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  v_novo_salario := round(coalesce(v_jog.salario,0) * 1.25)::bigint;
  perform set_config('proliga.elenco_rpc','1',true);
  update public.elenco set salario = v_novo_salario,
    moral_bonus = least(30, coalesce(moral_bonus,0) + 15),
    pensamento = '😍 Tô feliz aqui', pensamento_tipo = 'feliz',
    pedido_desde = null, pedido_penalizado = false
   where id = p_elenco_id;
  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  values ('moral_jogador',
          '💰 ' || coalesce(v_jog.nome_time,'Clube') || ' deu aumento pra '
            || coalesce(v_jog.nome,'jogador') || ': salário agora R$ '
            || to_char(v_novo_salario,'FM999G999G999G990'),
          v_jog.id_time, v_novo_salario, now(), v_jog.liga_id);
  return jsonb_build_object('ok',true,'novo_salario',v_novo_salario);
end $fn$;
grant execute on function public.dar_aumento_jogador(uuid) to anon, authenticated;

-- Notificar outro clube da mesma liga (proposta enviada/recusada/contra).
create or replace function public.notificar_clube(
  p_id_time uuid, p_titulo text, p_mensagem text)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid;
begin
  select liga_id into v_liga from public.times where id = p_id_time;
  if not found then return jsonb_build_object('ok',false,'erro','clube_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.pode_liga(v_liga)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  insert into public.notificacoes (id_time, titulo, mensagem, liga_id)
  values (p_id_time, left(coalesce(p_titulo,''),200),
          left(coalesce(p_mensagem,''),1000), v_liga);
  return jsonb_build_object('ok',true);
end $fn$;
grant execute on function public.notificar_clube(uuid,text,text) to anon, authenticated;

-- Leilão escuro: lance só em nome do próprio clube, valor crescente;
-- finalização por membro só depois do fim (ADM a qualquer hora).
create or replace function public.dar_lance_leilao_escuro(
  p_leilao_id uuid, p_id_time uuid, p_valor bigint)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_leilao record; v_nome text;
begin
  if not (public._chamada_servidor() or public.pode_escrever_time(p_id_time)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  select * into v_leilao from public.leiloes_escuros where id = p_leilao_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','leilao_nao_encontrado'); end if;
  if v_leilao.status is distinct from 'ativo' then
    return jsonb_build_object('ok',false,'erro','leilao_nao_ativo');
  end if;
  if not public.pode_liga(v_leilao.liga_id) and not public._chamada_servidor() then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if coalesce(p_valor,0) <= coalesce(v_leilao.valor_atual,0) then
    return jsonb_build_object('ok',false,'erro','lance_baixo');
  end if;
  select nome into v_nome from public.times where id = p_id_time;
  update public.leiloes_escuros
     set valor_atual = p_valor, id_time_vencedor = p_id_time,
         nome_time_vencedor = v_nome
   where id = p_leilao_id;
  insert into public.leiloes_escuros_lances
    (leilao_id, id_time, nome_time, valor, criado_em, liga_id)
  values (p_leilao_id, p_id_time, coalesce(v_nome,'—'), p_valor, now(), v_leilao.liga_id);
  return jsonb_build_object('ok',true,'valor_atual',p_valor);
end $fn$;
grant execute on function public.dar_lance_leilao_escuro(uuid,uuid,bigint)
  to anon, authenticated;

create or replace function public.finalizar_leilao_escuro(p_leilao_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_leilao record;
begin
  select * into v_leilao from public.leiloes_escuros where id = p_leilao_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','leilao_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_leilao.liga_id)
          or (public.pode_liga(v_leilao.liga_id) and v_leilao.fim <= now())) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if v_leilao.status is distinct from 'ativo' then
    return jsonb_build_object('ok',true,'ja_finalizado',true);
  end if;
  insert into public.leiloes_finalizados
    (tipo, id_leilao_origem, criado_em, fim_original, finalizado_em,
     valor_final, id_time_vencedor, nome_time_vencedor, nacionalidade,
     posicao, overall, velocidade, finalizacao, cabeceio, silhueta_url,
     imagem_path_privada, liga_id)
  values
    ('escuro', v_leilao.id, v_leilao.criado_em, v_leilao.fim, now(),
     v_leilao.valor_atual, v_leilao.id_time_vencedor, v_leilao.nome_time_vencedor,
     v_leilao.nacionalidade, v_leilao.posicao, v_leilao.overall,
     v_leilao.velocidade, v_leilao.finalizacao, v_leilao.cabeceio,
     v_leilao.silhueta_url, v_leilao.imagem_path_privada, v_leilao.liga_id)
  on conflict (id_leilao_origem) do nothing;
  update public.leiloes_escuros set status = 'leiloado' where id = p_leilao_id;
  return jsonb_build_object('ok',true,'ja_finalizado',false);
end $fn$;
grant execute on function public.finalizar_leilao_escuro(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Guards apertados: saldo só ADM/criador/servidor; mortas revogadas.
-- ---------------------------------------------------------------------------
create or replace function public.atualizar_saldo(id_time uuid, valor numeric)
returns void
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if not (public._chamada_servidor()
          or exists (select 1 from public.times t
                      where t.id = id_time and public.dono_liga(t.liga_id))) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) + coalesce(valor,0)
   where id = id_time;
end $fn$;

create or replace function public.descontar_dinheiro(id_time_param uuid, valor_multa numeric)
returns void
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if not (public._chamada_servidor()
          or exists (select 1 from public.times t
                      where t.id = id_time_param and public.dono_liga(t.liga_id))) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if valor_multa is null or valor_multa <= 0 then
    raise exception 'valor_multa deve ser > 0';
  end if;
  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = coalesce(saldo,0) - valor_multa
   where id = id_time_param;
  if not found then raise exception 'Time % não encontrado', id_time_param; end if;
end $fn$;

create or replace function public.descontar_dinheiro(id_time_param uuid, valor_multa integer)
returns void
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if not (public._chamada_servidor()
          or exists (select 1 from public.times t
                      where t.id = id_time_param and public.dono_liga(t.liga_id))) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  perform set_config('proliga.saldo_rpc','1',true);
  update public.times set saldo = greatest(0, coalesce(saldo,0) - valor_multa)
   where id = id_time_param;
end $fn$;

-- Prorrogar leilão é ação de ADM (página admin/leiloes_finalizados).
create or replace function public.prorrogar_leilao(p_leilao_id uuid, p_segundos integer default 30)
returns void
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_fim timestamptz;
begin
  if not (public._chamada_servidor()
          or exists (select 1 from public.leiloes_sistema l
                      where l.id = p_leilao_id and public.dono_liga(l.liga_id))) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  select fim into v_fim from public.leiloes_sistema where id = p_leilao_id for update;
  if not found then raise exception 'Leilão não encontrado.'; end if;
  update public.leiloes_sistema
     set status = 'ativo',
         fim = greatest(v_fim, now()) + make_interval(secs => greatest(1, p_segundos))
   where id = p_leilao_id;
end $fn$;

-- Sem uso no cliente e moviam saldo/elenco/classificação de qualquer clube
-- da liga: EXECUTE só service_role (scripts do ADM).
revoke execute on function
  public.registrar_movimentacao(uuid, numeric, text, text),
  public.registrar_movimentacao(uuid, numeric, text, text, text),
  public.finalizar_leilao(uuid),
  public.rodadas_patch_jogo(uuid, integer, jsonb),
  public.recalcular_classificacao_copa(uuid),
  public.ajustar_jogos_jogadores(uuid[], integer)
from public, anon, authenticated;
grant execute on function
  public.registrar_movimentacao(uuid, numeric, text, text),
  public.registrar_movimentacao(uuid, numeric, text, text, text),
  public.finalizar_leilao(uuid),
  public.rodadas_patch_jogo(uuid, integer, jsonb),
  public.recalcular_classificacao_copa(uuid),
  public.ajustar_jogos_jogadores(uuid[], integer)
to service_role;

-- trocar_patrocinios (antiga) creditava delta a cada troca (farm trocando
-- barato->caro) e gravava BID/movimentação sem liga_id; substituída por
-- definir_patrocinios (crédito só na primeira assinatura).
revoke execute on function
  public.trocar_patrocinios(uuid, uuid, uuid, uuid, text)
from public, anon, authenticated;
grant execute on function
  public.trocar_patrocinios(uuid, uuid, uuid, uuid, text)
to service_role;

-- ---------------------------------------------------------------------------
-- 8. Triggers de coluna (REST direto não forja saldo/valor/proposta/jogo)
-- Liberam: servidor, ADM da liga/criador, função SECURITY DEFINER do dono
-- do banco (current_user = postgres/service_role) e RPCs desta frente (GUC).
-- ---------------------------------------------------------------------------
create or replace function public._escrita_liberada(p_liga_id uuid, p_guc text)
returns boolean
language sql stable security definer set search_path to 'public'
as $fn$
  -- current_user aqui e sempre o dono (SECURITY DEFINER); quem distingue
  -- servidor de REST anon e _chamada_servidor (role/JWT), nao current_user.
  select public._chamada_servidor()
      or coalesce(current_setting(p_guc, true),'') = '1'
      or public.dono_liga(p_liga_id)
$fn$;
revoke all on function public._escrita_liberada(uuid,text) from public, anon, authenticated;

create or replace function public._guard_times_saldo()
returns trigger
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if (new.saldo is distinct from old.saldo
      or new.liga_id is distinct from old.liga_id)
     and not public._escrita_liberada(old.liga_id, 'proliga.saldo_rpc') then
    raise exception 'sem_permissao: saldo só via RPC/ADM' using errcode = '42501';
  end if;
  return new;
end $fn$;
drop trigger if exists guard_times_saldo on public.times;
create trigger guard_times_saldo before update on public.times
  for each row execute function public._guard_times_saldo();

create or replace function public._guard_elenco_valor()
returns trigger
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if (new.valor is distinct from old.valor
      or new.salario is distinct from old.salario
      or new.overall is distinct from old.overall
      or new.percentual is distinct from old.percentual
      or new.id_time is distinct from old.id_time
      or new.jogos is distinct from old.jogos
      or new.liga_id is distinct from old.liga_id)
     and not public._escrita_liberada(old.liga_id, 'proliga.elenco_rpc') then
    raise exception 'sem_permissao: elenco só via RPC/ADM' using errcode = '42501';
  end if;
  return new;
end $fn$;
drop trigger if exists guard_elenco_valor on public.elenco;
create trigger guard_elenco_valor before update on public.elenco
  for each row execute function public._guard_elenco_valor();

create or replace function public._guard_propostas_app()
returns trigger
language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if public._escrita_liberada(old.liga_id, 'proliga.proposta_rpc') then
    return new;
  end if;
  if new.id_time_origem is distinct from old.id_time_origem
     or new.id_time_alvo is distinct from old.id_time_alvo
     or new.jogador_id is distinct from old.jogador_id
     or new.liga_id is distinct from old.liga_id then
    raise exception 'sem_permissao: proposta imutável' using errcode = '42501';
  end if;
  -- Valor/percentual/oferecidos: só quem propôs (origem) edita.
  if (new.valor_oferecido is distinct from old.valor_oferecido
      or new.percentual is distinct from old.percentual
      or new.percentual_desejado is distinct from old.percentual_desejado
      or new.jogadores_oferecidos is distinct from old.jogadores_oferecidos)
     and not public.meu_time(old.id_time_origem) then
    raise exception 'sem_permissao: valor da proposta é do clube de origem'
      using errcode = '42501';
  end if;
  if new.status = 'aceita' and old.status is distinct from 'aceita' then
    raise exception 'sem_permissao: aceite só via RPC aceitar_proposta'
      using errcode = '42501';
  end if;
  return new;
end $fn$;
drop trigger if exists guard_propostas_app on public.propostas_app;
create trigger guard_propostas_app before update on public.propostas_app
  for each row execute function public._guard_propostas_app();

-- Participante do jogo lança placar/play, mas não troca os clubes do jogo.
create or replace function public._guard_jogo_clubes()
returns trigger
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid;
begin
  if tg_table_name = 'liga_jogos' then
    select l.liga_id into v_liga from public.liga l where l.id = old.liga_id;
  else
    v_liga := old.liga_id;
  end if;
  if (new.id_time1 is distinct from old.id_time1
      or new.id_time2 is distinct from old.id_time2
      or new.liga_id is distinct from old.liga_id)
     and not public._escrita_liberada(v_liga, 'proliga.jogo_rpc') then
    raise exception 'sem_permissao: clubes do jogo são do ADM' using errcode = '42501';
  end if;
  return new;
end $fn$;
drop trigger if exists guard_liga_jogos_clubes on public.liga_jogos;
create trigger guard_liga_jogos_clubes before update on public.liga_jogos
  for each row execute function public._guard_jogo_clubes();
drop trigger if exists guard_copa_jogos_clubes on public.copa_jogos;
create trigger guard_copa_jogos_clubes before update on public.copa_jogos
  for each row execute function public._guard_jogo_clubes();

-- ---------------------------------------------------------------------------
-- 9. Policies de escrita por clube (SELECT iso_select fica como está)
-- ---------------------------------------------------------------------------
do $do$
declare
  t text;
  dono text := 'public.dono_liga(liga_id)';
  -- Tabelas de competição/catálogo/estado: escrita só ADM da liga/criador.
  tabelas_dono text[] := array[
    'admins','amistosos','artilharia_copa','auditoria_transacoes',
    'bloqueios_anteriores','classificacao','classificacao_copa',
    'competicao_classificacao','competicao_jogos','competicao_players',
    'competicao_times','competicoes','copa','copa_classificacao',
    'copa_participantes','emprestimos','estatisticas','evento_roubo_ordem',
    'extrato_financeiro','fila_leilao','fundos','grupos_copa',
    'historico_copa','historico_temporadas','jogadores_base',
    'jogadores_base_liga','jogadores_bloqueados_roubo','leiloes',
    'leiloes_escuros','leiloes_finalizados','leiloes_sistema','liga',
    'match_goals','match_photos','movimentacoes_financeiras','naming_rights',
    'negociacoes','pagamentos_realizados','patrocinios','profiles',
    'propostas','punicoes','resultados_copa','rodadas'];
begin
  foreach t in array tabelas_dono loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists iso_insert on public.%I', t);
    execute format('drop policy if exists iso_update on public.%I', t);
    execute format('drop policy if exists iso_delete on public.%I', t);
    execute format('drop policy if exists clube_insert on public.%I', t);
    execute format('drop policy if exists clube_update on public.%I', t);
    execute format('drop policy if exists clube_delete on public.%I', t);
    execute format('create policy clube_insert on public.%I for insert to anon, authenticated with check (%s)', t, dono);
    execute format('create policy clube_update on public.%I for update to anon, authenticated using (%s) with check (%s)', t, dono, dono);
    execute format('create policy clube_delete on public.%I for delete to anon, authenticated using (%s)', t, dono);
  end loop;
end $do$;

-- Tabelas do clube: escrita só técnico do clube (coluna) ou ADM/criador.
do $do$
declare
  r record;
  expr text;
begin
  for r in select * from (values
    ('taticos','id_time'), ('patrocinios_escolhidos','id_time'),
    ('bid_comentarios','id_time'), ('bid_reacoes','id_time'),
    ('mercado_transferencias','id_time_origem')
  ) as v(tabela, coluna) loop
    if to_regclass('public.' || r.tabela) is null then continue; end if;
    expr := format('(public.meu_time(%I) or public.dono_liga(liga_id))', r.coluna);
    execute format('drop policy if exists iso_insert on public.%I', r.tabela);
    execute format('drop policy if exists iso_update on public.%I', r.tabela);
    execute format('drop policy if exists iso_delete on public.%I', r.tabela);
    execute format('drop policy if exists clube_insert on public.%I', r.tabela);
    execute format('drop policy if exists clube_update on public.%I', r.tabela);
    execute format('drop policy if exists clube_delete on public.%I', r.tabela);
    execute format('create policy clube_insert on public.%I for insert to anon, authenticated with check (%s)', r.tabela, expr);
    execute format('create policy clube_update on public.%I for update to anon, authenticated using (%s) with check (%s)', r.tabela, expr, expr);
    execute format('create policy clube_delete on public.%I for delete to anon, authenticated using (%s)', r.tabela, expr);
  end loop;
end $do$;

-- Especiais, uma a uma (insert/update/delete com donos diferentes).
-- times: cria/apaga só ADM; atualiza o próprio clube (saldo tem trigger).
drop policy if exists iso_insert on public.times;
drop policy if exists iso_update on public.times;
drop policy if exists iso_delete on public.times;
drop policy if exists clube_insert on public.times;
drop policy if exists clube_update on public.times;
drop policy if exists clube_delete on public.times;
create policy clube_insert on public.times for insert to anon, authenticated
  with check (public.dono_liga(liga_id));
create policy clube_update on public.times for update to anon, authenticated
  using (public.meu_time(id) or public.dono_liga(liga_id))
  with check (public.meu_time(id) or public.dono_liga(liga_id));
create policy clube_delete on public.times for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- elenco: jogador novo só via RPC/ADM (compra, leilão, draft); técnico
-- atualiza/apaga do próprio clube (valor/salário/clube têm trigger).
drop policy if exists iso_insert on public.elenco;
drop policy if exists iso_update on public.elenco;
drop policy if exists iso_delete on public.elenco;
drop policy if exists clube_insert on public.elenco;
drop policy if exists clube_update on public.elenco;
drop policy if exists clube_delete on public.elenco;
create policy clube_insert on public.elenco for insert to anon, authenticated
  with check (public.dono_liga(liga_id));
create policy clube_update on public.elenco for update to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id))
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_delete on public.elenco for delete to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id));

-- estadios: cria/atualiza o próprio; apaga só ADM.
drop policy if exists iso_insert on public.estadios;
drop policy if exists iso_update on public.estadios;
drop policy if exists iso_delete on public.estadios;
drop policy if exists clube_insert on public.estadios;
drop policy if exists clube_update on public.estadios;
drop policy if exists clube_delete on public.estadios;
create policy clube_insert on public.estadios for insert to anon, authenticated
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_update on public.estadios for update to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id))
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_delete on public.estadios for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- movimentacoes/bid: técnico registra do próprio clube; editar/apagar é ADM
-- (ledger e jornal não se reescrevem). Cross-clube entra via RPC.
drop policy if exists iso_insert on public.movimentacoes;
drop policy if exists iso_update on public.movimentacoes;
drop policy if exists iso_delete on public.movimentacoes;
drop policy if exists clube_insert on public.movimentacoes;
drop policy if exists clube_update on public.movimentacoes;
drop policy if exists clube_delete on public.movimentacoes;
create policy clube_insert on public.movimentacoes for insert to anon, authenticated
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_update on public.movimentacoes for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.movimentacoes for delete to anon, authenticated
  using (public.dono_liga(liga_id));

drop policy if exists iso_insert on public.bid;
drop policy if exists iso_update on public.bid;
drop policy if exists iso_delete on public.bid;
drop policy if exists clube_insert on public.bid;
drop policy if exists clube_update on public.bid;
drop policy if exists clube_delete on public.bid;
create policy clube_insert on public.bid for insert to anon, authenticated
  with check (public.meu_time(id_time1) or public.dono_liga(liga_id));
create policy clube_update on public.bid for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.bid for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- notificacoes: técnico lê/marca as do próprio clube; notificar rival é
-- via RPC notificar_clube (insert direto só próprio/ADM).
drop policy if exists iso_insert on public.notificacoes;
drop policy if exists iso_update on public.notificacoes;
drop policy if exists iso_delete on public.notificacoes;
drop policy if exists clube_insert on public.notificacoes;
drop policy if exists clube_update on public.notificacoes;
drop policy if exists clube_delete on public.notificacoes;
create policy clube_insert on public.notificacoes for insert to anon, authenticated
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_update on public.notificacoes for update to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id))
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_delete on public.notificacoes for delete to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id));

-- renovacoes_contrato/direitos_federativos: registro é via RPC/ADM;
-- apagar direito do próprio clube continua possível (venda limpa via RPC).
drop policy if exists iso_insert on public.renovacoes_contrato;
drop policy if exists iso_update on public.renovacoes_contrato;
drop policy if exists iso_delete on public.renovacoes_contrato;
drop policy if exists clube_insert on public.renovacoes_contrato;
drop policy if exists clube_update on public.renovacoes_contrato;
drop policy if exists clube_delete on public.renovacoes_contrato;
create policy clube_insert on public.renovacoes_contrato for insert to anon, authenticated
  with check (public.dono_liga(liga_id));
create policy clube_update on public.renovacoes_contrato for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.renovacoes_contrato for delete to anon, authenticated
  using (public.dono_liga(liga_id));

drop policy if exists iso_insert on public.direitos_federativos;
drop policy if exists iso_update on public.direitos_federativos;
drop policy if exists iso_delete on public.direitos_federativos;
drop policy if exists clube_insert on public.direitos_federativos;
drop policy if exists clube_update on public.direitos_federativos;
drop policy if exists clube_delete on public.direitos_federativos;
create policy clube_insert on public.direitos_federativos for insert to anon, authenticated
  with check (public.dono_liga(liga_id));
create policy clube_update on public.direitos_federativos for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.direitos_federativos for delete to anon, authenticated
  using (public.meu_time(id_time) or public.dono_liga(liga_id));

-- leiloes_escuros_lances: lance registrado via RPC; direto só próprio/ADM.
drop policy if exists iso_insert on public.leiloes_escuros_lances;
drop policy if exists iso_update on public.leiloes_escuros_lances;
drop policy if exists iso_delete on public.leiloes_escuros_lances;
drop policy if exists clube_insert on public.leiloes_escuros_lances;
drop policy if exists clube_update on public.leiloes_escuros_lances;
drop policy if exists clube_delete on public.leiloes_escuros_lances;
create policy clube_insert on public.leiloes_escuros_lances for insert to anon, authenticated
  with check (public.meu_time(id_time) or public.dono_liga(liga_id));
create policy clube_update on public.leiloes_escuros_lances for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.leiloes_escuros_lances for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- propostas_app: propõe em nome do próprio clube; responde quem é origem
-- ou alvo (valor/status têm trigger); apaga origem/alvo/ADM.
drop policy if exists iso_insert on public.propostas_app;
drop policy if exists iso_update on public.propostas_app;
drop policy if exists iso_delete on public.propostas_app;
drop policy if exists clube_insert on public.propostas_app;
drop policy if exists clube_update on public.propostas_app;
drop policy if exists clube_delete on public.propostas_app;
create policy clube_insert on public.propostas_app for insert to anon, authenticated
  with check (public.meu_time(id_time_origem) or public.dono_liga(liga_id));
create policy clube_update on public.propostas_app for update to anon, authenticated
  using (public.meu_time(id_time_origem) or public.meu_time(id_time_alvo)
         or public.dono_liga(liga_id))
  with check (public.meu_time(id_time_origem) or public.meu_time(id_time_alvo)
              or public.dono_liga(liga_id));
create policy clube_delete on public.propostas_app for delete to anon, authenticated
  using (public.meu_time(id_time_origem) or public.meu_time(id_time_alvo)
         or public.dono_liga(liga_id));

-- liga_jogos/copa_jogos: cria/apaga ADM; atualiza ADM ou técnico de um dos
-- clubes do jogo (play do consenso + placar; clubes têm trigger).
drop policy if exists iso_insert on public.liga_jogos;
drop policy if exists iso_update on public.liga_jogos;
drop policy if exists iso_delete on public.liga_jogos;
drop policy if exists clube_insert on public.liga_jogos;
drop policy if exists clube_update on public.liga_jogos;
drop policy if exists clube_delete on public.liga_jogos;
create policy clube_insert on public.liga_jogos for insert to anon, authenticated
  with check (exists (select 1 from public.liga l
                       where l.id = liga_id and public.dono_liga(l.liga_id)));
create policy clube_update on public.liga_jogos for update to anon, authenticated
  using (public.meu_time(id_time1) or public.meu_time(id_time2)
         or exists (select 1 from public.liga l
                     where l.id = liga_id and public.dono_liga(l.liga_id)))
  with check (public.meu_time(id_time1) or public.meu_time(id_time2)
              or exists (select 1 from public.liga l
                          where l.id = liga_id and public.dono_liga(l.liga_id)));
create policy clube_delete on public.liga_jogos for delete to anon, authenticated
  using (exists (select 1 from public.liga l
                  where l.id = liga_id and public.dono_liga(l.liga_id)));

drop policy if exists iso_insert on public.copa_jogos;
drop policy if exists iso_update on public.copa_jogos;
drop policy if exists iso_delete on public.copa_jogos;
drop policy if exists clube_insert on public.copa_jogos;
drop policy if exists clube_update on public.copa_jogos;
drop policy if exists clube_delete on public.copa_jogos;
create policy clube_insert on public.copa_jogos for insert to anon, authenticated
  with check (public.dono_liga(liga_id));
create policy clube_update on public.copa_jogos for update to anon, authenticated
  using (public.meu_time(id_time1) or public.meu_time(id_time2)
         or public.dono_liga(liga_id))
  with check (public.meu_time(id_time1) or public.meu_time(id_time2)
              or public.dono_liga(liga_id));
create policy clube_delete on public.copa_jogos for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- liga_participantes: só ADM escreve (via campeonato).
drop policy if exists iso_insert on public.liga_participantes;
drop policy if exists iso_update on public.liga_participantes;
drop policy if exists iso_delete on public.liga_participantes;
drop policy if exists clube_insert on public.liga_participantes;
drop policy if exists clube_update on public.liga_participantes;
drop policy if exists clube_delete on public.liga_participantes;
create policy clube_insert on public.liga_participantes for insert to anon, authenticated
  with check (exists (select 1 from public.liga l
                       where l.id = liga_id and public.dono_liga(l.liga_id)));
create policy clube_update on public.liga_participantes for update to anon, authenticated
  using (exists (select 1 from public.liga l
                  where l.id = liga_id and public.dono_liga(l.liga_id)))
  with check (exists (select 1 from public.liga l
                       where l.id = liga_id and public.dono_liga(l.liga_id)));
create policy clube_delete on public.liga_participantes for delete to anon, authenticated
  using (exists (select 1 from public.liga l
                  where l.id = liga_id and public.dono_liga(l.liga_id)));

-- configuracoes: estado_mercado é do ADM; estado do Evento Roubo é
-- compartilhado entre os técnicos da liga (vez/bloqueio/pausa).
drop policy if exists iso_insert on public.configuracoes;
drop policy if exists iso_update on public.configuracoes;
drop policy if exists iso_delete on public.configuracoes;
drop policy if exists clube_insert on public.configuracoes;
drop policy if exists clube_update on public.configuracoes;
drop policy if exists clube_delete on public.configuracoes;
create policy clube_insert on public.configuracoes for insert to anon, authenticated
  with check (public.dono_liga(liga_id)
              or (id <> 'estado_mercado' and public.pode_liga(liga_id)));
create policy clube_update on public.configuracoes for update to anon, authenticated
  using (public.dono_liga(liga_id)
         or (id <> 'estado_mercado' and public.pode_liga(liga_id)))
  with check (public.dono_liga(liga_id)
              or (id <> 'estado_mercado' and public.pode_liga(liga_id)));
create policy clube_delete on public.configuracoes for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- chat: membro posta na própria liga; editar/apagar é ADM (sem UI de chat
-- hoje; comentários do BID têm policy própria por clube acima).
drop policy if exists iso_insert on public.chat;
drop policy if exists iso_update on public.chat;
drop policy if exists iso_delete on public.chat;
drop policy if exists clube_insert on public.chat;
drop policy if exists clube_update on public.chat;
drop policy if exists clube_delete on public.chat;
create policy clube_insert on public.chat for insert to anon, authenticated
  with check (public.pode_liga(liga_id));
create policy clube_update on public.chat for update to anon, authenticated
  using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy clube_delete on public.chat for delete to anon, authenticated
  using (public.dono_liga(liga_id));

-- Tabelas sem liga_id fora do inventário de policies (escalação, histórico
-- de estádio, lances do leilão sistema): escopo pelo clube, se existirem.
do $do$
declare t text;
begin
  foreach t in array array['escalacoes','estadios_historico','lances_leilao'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    if not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = t
                      and column_name = 'id_time') then
      raise notice 'frente5: % sem id_time, pulando', t;
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists iso_select on public.%I', t);
    execute format('drop policy if exists clube_select on public.%I', t);
    execute format('drop policy if exists clube_insert on public.%I', t);
    execute format('drop policy if exists clube_update on public.%I', t);
    execute format('drop policy if exists clube_delete on public.%I', t);
    execute format('create policy clube_select on public.%I for select to anon, authenticated using (public.pode_time(id_time))', t);
    execute format('create policy clube_insert on public.%I for insert to anon, authenticated with check (public.pode_escrever_time(id_time))', t);
    execute format('create policy clube_update on public.%I for update to anon, authenticated using (public.pode_escrever_time(id_time)) with check (public.pode_escrever_time(id_time))', t);
    execute format('create policy clube_delete on public.%I for delete to anon, authenticated using (public.pode_escrever_time(id_time))', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $do$;

commit;
