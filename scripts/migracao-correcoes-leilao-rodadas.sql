-- ============================================================================
-- Correções frente B (teste ponta a ponta EA FC 2027-01-01)
-- Leilão 90s + colunas de bônus de patrocínio da Liga.
--
-- COMO APLICAR (coordenador): faça backup antes (pg_dump ou snapshot do
-- Supabase) e rode este arquivo inteiro de uma vez. É idempotente: pode
-- rodar de novo sem duplicar nada. Aplique ANTES do deploy do código que
-- acompanha esta migração (a tela da Liga grava premiacao_patrocinios_*).
--
-- Regras que ficam valendo no banco (não só na tela):
--  * Leilão é EXCLUSIVIDADE POR LIGA: só clube da liga do leilão dá lance;
--    clube de outra liga é rejeitado na RPC. Jogador entra com o liga_id
--    do leilão.
--  * Incremento mínimo único: +R$ 2 mi (botão e manual), igual à tela
--    (src/utils/leilaoRegras.ts). Antes a RPC exigia +4 mi / +20 mi.
--  * Lance sem saldo e lance contra si mesmo: rejeitados na RPC.
--  * Salário do jogador leiloado: 0,75% do valor final (regra única,
--    src/utils/salario.ts). Antes era 7,5% (10x).
--  * Movimentação financeira grava de verdade (id_time uuid + liga_id +
--    saldo antes/depois). Antes: text em coluna uuid, erro engolido.
--  * Fechamento sem saldo / elenco cheio (25) / jogador já no elenco:
--    leilão vai pra 'cancelado' SEM debitar e com UM BID de falha.
--    Antes ficava 'ativo' expirado gerando BID a cada auto-finalização,
--    e duplicado debitava sem entregar.
--  * Admin cancela leilão ativo antes do fim via RPC
--    cancelar_leilao_sistema (o trigger prevent_early_end continua
--    barrando qualquer outro caminho de encerramento antecipado).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1) Colunas pro estorno exato do bônus de patrocínio na tela da Liga
--    (o fluxo antigo de Rodadas já guardava premiacao_patrocinios_* no JSON;
--    liga_jogos precisa das colunas próprias).
-- ----------------------------------------------------------------------------
alter table public.liga_jogos
  add column if not exists premiacao_patrocinios_time1 bigint not null default 0,
  add column if not exists premiacao_patrocinios_time2 bigint not null default 0;

-- ----------------------------------------------------------------------------
-- 2) Lance: incremento único +2 mi, saldo, auto-lance e ISOLAMENTO POR LIGA
-- ----------------------------------------------------------------------------
create or replace function public.dar_lance_no_leilao(
  p_leilao_id uuid,
  p_valor_novo numeric,
  p_id_time_vencedor uuid,
  p_nome_time_vencedor text,
  p_estender boolean default false,
  p_is_manual boolean default false
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_fim                 timestamptz;
  v_status              text;
  v_valor_atual         numeric;
  v_nome_anterior       text;
  v_id_anterior         uuid;
  v_liga_id             uuid;
  v_segundos_restantes  int;
  v_saldo               numeric;
  v_liga_time           uuid;
  -- Incremento único, igual à tela (LEILAO_INCREMENTO_MINIMO = 2 mi).
  -- p_is_manual é mantido por compatibilidade e não muda mais o mínimo.
  v_minimo              constant numeric := 2000000;
begin
  select ls.fim, ls.status, ls.valor_atual, ls.nome_time_vencedor,
         ls.id_time_vencedor, ls.liga_id,
         greatest(0, floor(extract(epoch from (ls.fim - now()))))::int
    into v_fim, v_status, v_valor_atual, v_nome_anterior,
         v_id_anterior, v_liga_id, v_segundos_restantes
    from public.leiloes_sistema ls
   where ls.id = p_leilao_id
   for update;

  if not found then
    raise exception 'Leilão inexistente';
  end if;
  if v_status <> 'ativo' then
    raise exception 'Leilão não está ativo';
  end if;
  if v_fim <= now() then
    raise exception 'Leilão encerrado';
  end if;
  if v_liga_id is null then
    -- Leilão sem liga não pertence a ninguém: ninguém pode dar lance.
    raise exception 'Leilão sem liga definida';
  end if;
  if v_id_anterior is not null and v_id_anterior = p_id_time_vencedor then
    raise exception 'Você já está liderando este leilão';
  end if;
  if p_valor_novo is null or p_valor_novo < coalesce(v_valor_atual, 0) + v_minimo then
    raise exception 'Lance mínimo não atingido';
  end if;

  -- Clube precisa existir, ser DA MESMA LIGA do leilão e ter saldo.
  select t.saldo, t.liga_id
    into v_saldo, v_liga_time
    from public.times t
   where t.id = p_id_time_vencedor
   for update;

  if not found then
    raise exception 'Time não encontrado';
  end if;
  if v_liga_time is distinct from v_liga_id then
    raise exception 'Este leilão é exclusivo de outra liga';
  end if;
  if coalesce(v_saldo, 0) < p_valor_novo then
    raise exception 'Saldo insuficiente';
  end if;

  update public.leiloes_sistema ls
     set valor_atual        = p_valor_novo,
         anterior           = v_nome_anterior,
         id_time_vencedor   = p_id_time_vencedor,
         nome_time_vencedor = p_nome_time_vencedor,
         fim = case
                 when p_estender and v_segundos_restantes < 15
                 then now() + interval '15 seconds'
                 else v_fim
               end
   where ls.id = p_leilao_id;
end;
$function$;

-- ----------------------------------------------------------------------------
-- 3) Fechamento: liga_id, salário 0,75%, extrato, falha sem spam/sem débito
-- ----------------------------------------------------------------------------
create or replace function public.finalizar_leilao_sistema(p_leilao_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_leilao record;
  v_saldo numeric;
  v_novo_saldo numeric;
  v_elenco_id uuid;
  v_valor_final numeric;
  v_liga_id uuid;
  v_liga_time uuid;
  v_tamanho_elenco int;
begin
  select *
    into v_leilao
    from public.leiloes_sistema
   where id::text = p_leilao_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Leilão não encontrado.');
  end if;

  -- Idempotente: refinalizar não debita de novo nem gera BID de novo.
  if v_leilao.status <> 'ativo' then
    return jsonb_build_object(
      'ok', true,
      'ja_finalizado', true,
      'status', v_leilao.status
    );
  end if;

  if v_leilao.fim > now() then
    return jsonb_build_object('ok', false, 'erro', 'Leilão ainda não terminou.');
  end if;

  v_valor_final := coalesce(v_leilao.valor_atual, 0);
  v_liga_id := v_leilao.liga_id;

  -- Sem vencedor: cancela e publica no BID da liga do leilão.
  if v_leilao.id_time_vencedor is null or v_leilao.nome_time_vencedor is null then
    update public.leiloes_sistema
       set status = 'cancelado'
     where id = v_leilao.id;

    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    select
      'leilao_expirado',
      'Leilão de ' || coalesce(v_leilao.nome, 'jogador') || ' expirou sem lances.',
      (select t.id from public.times t where t.liga_id = v_liga_id order by t.nome limit 1),
      null, now(), v_liga_id
    where exists (select 1 from public.times t where t.liga_id = v_liga_id);

    return jsonb_build_object('ok', true, 'cancelado', true);
  end if;

  select t.saldo, t.liga_id
    into v_saldo, v_liga_time
    from public.times t
   where t.id = v_leilao.id_time_vencedor
   for update;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'erro', 'Time vencedor não encontrado: ' || v_leilao.id_time_vencedor::text
    );
  end if;

  -- Isolamento: vencedor de outra liga nunca recebe o jogador.
  -- (A RPC de lance já barra; isto é defesa em profundidade.)
  if v_liga_id is null then
    v_liga_id := v_liga_time;
  elsif v_liga_time is distinct from v_liga_id then
    update public.leiloes_sistema set status = 'cancelado' where id = v_leilao.id;
    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    values (
      'leilao_falha_liga',
      coalesce(v_leilao.nome_time_vencedor, 'Um time') ||
      ' venceu o leilão de ' || coalesce(v_leilao.nome, 'jogador') ||
      ', mas pertence a outra liga. Leilão cancelado sem débito.',
      v_leilao.id_time_vencedor, v_valor_final, now(), v_liga_id
    );
    return jsonb_build_object('ok', false, 'erro', 'Vencedor pertence a outra liga. Leilão cancelado.');
  end if;

  -- Sem saldo no fechamento: cancela (sai de 'ativo'), UM BID, sem débito.
  if coalesce(v_saldo, 0) < v_valor_final then
    update public.leiloes_sistema set status = 'cancelado' where id = v_leilao.id;
    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    values (
      'leilao_falha_saldo',
      coalesce(v_leilao.nome_time_vencedor, 'Um time') ||
      ' venceu o leilão de ' || coalesce(v_leilao.nome, 'jogador') ||
      ', mas não tinha saldo suficiente no fechamento. Leilão cancelado sem débito.',
      v_leilao.id_time_vencedor, v_valor_final, now(), v_liga_id
    );
    return jsonb_build_object('ok', false, 'erro', 'Saldo insuficiente no fechamento. Leilão cancelado.');
  end if;

  -- Jogador já existe no elenco (mesmo nome, mesma liga): não debita.
  select e.id
    into v_elenco_id
    from public.elenco e
   where e.id_time = v_leilao.id_time_vencedor::text
     and e.liga_id is not distinct from v_liga_id
     and lower(e.nome) = lower(v_leilao.nome)
   limit 1;

  if v_elenco_id is not null then
    update public.leiloes_sistema set status = 'cancelado' where id = v_leilao.id;
    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    values (
      'leilao_falha_duplicado',
      coalesce(v_leilao.nome_time_vencedor, 'Um time') ||
      ' já tinha ' || coalesce(v_leilao.nome, 'o jogador') ||
      ' no elenco. Leilão cancelado sem débito.',
      v_leilao.id_time_vencedor, v_valor_final, now(), v_liga_id
    );
    return jsonb_build_object('ok', false, 'erro', 'Jogador já está no elenco. Leilão cancelado sem débito.');
  end if;

  -- Limite de elenco (25): não debita se não cabe.
  select count(*) into v_tamanho_elenco
    from public.elenco e
   where e.id_time = v_leilao.id_time_vencedor::text
     and e.liga_id is not distinct from v_liga_id;

  if v_tamanho_elenco >= 25 then
    update public.leiloes_sistema set status = 'cancelado' where id = v_leilao.id;
    insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
    values (
      'leilao_falha_elenco',
      coalesce(v_leilao.nome_time_vencedor, 'Um time') ||
      ' venceu o leilão de ' || coalesce(v_leilao.nome, 'jogador') ||
      ', mas o elenco já estava com 25 jogadores. Leilão cancelado sem débito.',
      v_leilao.id_time_vencedor, v_valor_final, now(), v_liga_id
    );
    return jsonb_build_object('ok', false, 'erro', 'Elenco cheio (25). Leilão cancelado sem débito.');
  end if;

  -- Entrega o jogador NA LIGA do leilão, salário 0,75% do valor final.
  insert into public.elenco (
    id_time, nome, posicao, overall, valor, salario, jogos,
    nacionalidade, imagem_url, foto, link_sofifa, percentual,
    jogador_uid, raridade, base_jogador_id,
    pac, sho, pas, dri, def, phy,
    pace, shooting, passing, dribbling, defending, physical,
    liga_id, created_at
  )
  values (
    v_leilao.id_time_vencedor::text,
    v_leilao.nome,
    v_leilao.posicao,
    v_leilao.overall,
    v_valor_final,
    round(v_valor_final * 0.0075),
    0,
    v_leilao.nacionalidade,
    v_leilao.imagem_url,
    v_leilao.foto,
    v_leilao.link_sofifa,
    100,
    v_leilao.jogador_uid,
    v_leilao.raridade,
    v_leilao.base_jogador_id,
    v_leilao.pac, v_leilao.sho, v_leilao.pas, v_leilao.dri, v_leilao.def, v_leilao.phy,
    v_leilao.pace, v_leilao.shooting, v_leilao.passing,
    v_leilao.dribbling, v_leilao.defending, v_leilao.physical,
    v_liga_id,
    now()
  )
  returning id into v_elenco_id;

  -- Debita o saldo.
  v_novo_saldo := coalesce(v_saldo, 0) - v_valor_final;
  update public.times set saldo = v_novo_saldo where id = v_leilao.id_time_vencedor;

  update public.leiloes_sistema set status = 'concluido' where id = v_leilao.id;

  -- Movimentação financeira (extrato): id_time uuid, liga e saldos.
  -- Sem exception engolindo erro: se falhar, a transação inteira volta.
  insert into public.movimentacoes (
    id_time, tipo, valor, descricao, data, liga_id, saldo_antes, saldo_depois
  )
  values (
    v_leilao.id_time_vencedor,
    'saida',
    v_valor_final,
    'Compra no leilão do sistema: ' || coalesce(v_leilao.nome, 'jogador'),
    now(),
    v_liga_id,
    coalesce(v_saldo, 0),
    v_novo_saldo
  );

  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  values (
    'leilao_concluido',
    coalesce(v_leilao.nome_time_vencedor, 'Um time') ||
    ' venceu o leilão de ' || coalesce(v_leilao.nome, 'jogador') ||
    ' por R$ ' || to_char(v_valor_final, 'FM999G999G999G999G990') || '.',
    v_leilao.id_time_vencedor,
    v_valor_final,
    now(),
    v_liga_id
  );

  return jsonb_build_object(
    'ok', true,
    'concluido', true,
    'id_elenco', v_elenco_id,
    'id_time_vencedor', v_leilao.id_time_vencedor::text,
    'nome_time_vencedor', v_leilao.nome_time_vencedor,
    'nome_jogador', v_leilao.nome,
    'valor_final', v_valor_final,
    'liga_id', v_liga_id
  );
end;
$function$;

-- ----------------------------------------------------------------------------
-- 4) Cancelamento pelo admin antes do fim (caminho único e seguro).
--    O trigger continua barrando update direto; só esta RPC, que marca a
--    sessão com set_config local, consegue cancelar leilão ativo.
-- ----------------------------------------------------------------------------
create or replace function public.prevent_early_end()
returns trigger
language plpgsql
as $function$
begin
  if (tg_op = 'UPDATE')
     and new.status in ('leiloado', 'cancelado')
     and old.status = 'ativo'
  then
    if now() < new.fim
       and coalesce(current_setting('app.leilao_cancelamento_admin', true), '') <> 'on'
    then
      raise exception 'Não é permitido encerrar antes do horário de fim.';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.cancelar_leilao_sistema(p_leilao_id text, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_leilao record;
begin
  select * into v_leilao
    from public.leiloes_sistema
   where id::text = p_leilao_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Leilão não encontrado.');
  end if;

  if v_leilao.status = 'cancelado' then
    return jsonb_build_object('ok', true, 'ja_cancelado', true);
  end if;

  if v_leilao.status <> 'ativo' and v_leilao.status <> 'fila' then
    return jsonb_build_object(
      'ok', false,
      'erro', 'Leilão já encerrado (' || coalesce(v_leilao.status, '?') || '), não dá pra cancelar.'
    );
  end if;

  -- Autoriza o trigger só nesta transação.
  perform set_config('app.leilao_cancelamento_admin', 'on', true);

  update public.leiloes_sistema set status = 'cancelado' where id = v_leilao.id;

  -- BID exige id_time1: sem lance/vencedor, ancora num clube da liga
  -- (mesmo padrão do BID Sistema); sem clube na liga, cancela sem BID.
  insert into public.bid (tipo_evento, descricao, id_time1, valor, data_evento, liga_id)
  select
    'leilao_cancelado',
    coalesce(nullif(trim(p_motivo), ''),
         'Leilão de ' || coalesce(v_leilao.nome, 'jogador') || ' foi cancelado pelo administrador.'),
    coalesce(v_leilao.id_time_vencedor,
             (select t.id from public.times t
               where t.liga_id = v_leilao.liga_id
               order by t.nome limit 1)),
    v_leilao.valor_atual,
    now(),
    v_leilao.liga_id
  where coalesce(v_leilao.id_time_vencedor,
             (select t.id from public.times t
               where t.liga_id = v_leilao.liga_id
               order by t.nome limit 1)) is not null;

  return jsonb_build_object('ok', true, 'cancelado', true, 'liga_id', v_leilao.liga_id);
end;
$function$;

-- ----------------------------------------------------------------------------
-- 5) Reparo de dados órfãos de leilões antigos (idempotente, só preenche
--    liga_id nulo a partir do clube dono; não mexe em quem já tem liga).
-- ----------------------------------------------------------------------------
update public.elenco e
   set liga_id = t.liga_id
  from public.times t
 where e.liga_id is null
   and t.liga_id is not null
   and e.id_time = t.id::text;

update public.bid b
   set liga_id = t.liga_id
  from public.times t
 where b.liga_id is null
   and t.liga_id is not null
   and b.id_time1 = t.id;

update public.movimentacoes m
   set liga_id = t.liga_id
  from public.times t
 where m.liga_id is null
   and t.liga_id is not null
   and m.id_time = t.id;

-- Leilão antigo sem liga mas com vencedor conhecido: herda a liga do clube.
-- (Sem vencedor e sem liga continua nulo = invisível pra todo mundo e sem
--  lance aceito, que é o comportamento seguro de isolamento.)
update public.leiloes_sistema ls
   set liga_id = t.liga_id
  from public.times t
 where ls.liga_id is null
   and t.liga_id is not null
   and ls.id_time_vencedor = t.id;

-- ----------------------------------------------------------------------------
-- 6) Permissões de execução (mesmo modelo das RPCs atuais: anon/authenticated)
-- ----------------------------------------------------------------------------
grant execute on function public.dar_lance_no_leilao(uuid, numeric, uuid, text, boolean, boolean)
  to anon, authenticated, service_role;
grant execute on function public.finalizar_leilao_sistema(text)
  to anon, authenticated, service_role;
grant execute on function public.cancelar_leilao_sistema(text, text)
  to anon, authenticated, service_role;

commit;
