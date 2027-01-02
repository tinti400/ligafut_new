-- ============================================================================
-- ProLiga FC — Isolamento total de ligas, GUARDS DE RPC (PREPARADO, NÃO APLICADO)
-- Gerado 2027-01-01: cada função abaixo é a definição ATUAL do banco com um
-- guard de sessão inserido no início do corpo (resto idêntico, assinatura
-- idêntica). Aplicar DEPOIS do deploy do cliente com header x-proliga-sessao,
-- na mesma janela de migracao-isolamento-policies.sql (policies antes).
--
-- Chamada de servidor (service_role/postgres, ex.: webhook Pix, scripts do
-- ADM) passa sem sessão: _chamada_servidor() lê o GUC `role` do PostgREST.
-- Anon/authenticated sem token válido = sem_permissao em tudo aqui.
-- ============================================================================

begin;

create or replace function public._chamada_servidor()
returns boolean language sql stable security definer set search_path to 'public'
as $fn$ select coalesce(current_setting('role', true), '') in ('service_role','postgres')
            or coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role','') = 'service_role' $fn$;
grant execute on function public._chamada_servidor() to anon, authenticated; -- RPCs invoker chamam como anon; só revela o role

-- Clube pertence ao usuário da sessão (master).
create or replace function public.meu_time(p_time_id uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $fn$ select exists (select 1 from public.usuario_clubes uc
                        where uc.time_id = p_time_id
                          and uc.usuario_id = public.sessao_usuario_id()) $fn$;
grant execute on function public.meu_time(uuid) to anon, authenticated;


-- atualizar_saldo(id_time uuid, valor numeric)
CREATE OR REPLACE FUNCTION public.atualizar_saldo(id_time uuid, valor numeric)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_time(id_time))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update times set saldo = saldo + valor where id = id_time;
end;
$function$;

-- descontar_dinheiro(id_time_param uuid, valor_multa numeric)
CREATE OR REPLACE FUNCTION public.descontar_dinheiro(id_time_param uuid, valor_multa numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_time(id_time_param))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if valor_multa is null or valor_multa <= 0 then
    raise exception 'valor_multa deve ser > 0';
  end if;

  update public.times
     set saldo = coalesce(saldo,0) - valor_multa
   where id = id_time_param;

  if not found then
    raise exception 'Time % não encontrado', id_time_param;
  end if;
end;
$function$;

-- descontar_dinheiro(id_time_param uuid, valor_multa integer)
CREATE OR REPLACE FUNCTION public.descontar_dinheiro(id_time_param uuid, valor_multa integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_time(id_time_param))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update times
  set saldo = GREATEST(0, saldo - valor_multa)
  where id = id_time_param;
end;
$function$;

-- registrar_movimentacao(_id_time uuid, _valor numeric, _descricao text, _temporada text)
CREATE OR REPLACE FUNCTION public.registrar_movimentacao(_id_time uuid, _valor numeric, _descricao text, _temporada text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  tem_temporada boolean;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_time(_id_time))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='movimentacoes_financeiras' and column_name='temporada'
  ) into tem_temporada;

  if tem_temporada then
    insert into public.movimentacoes_financeiras (id_time, valor, descricao, temporada)
    values (_id_time, _valor, _descricao, _temporada);
  else
    insert into public.movimentacoes_financeiras (id_time, valor, descricao)
    values (_id_time, _valor, _descricao);
  end if;

  update public.times
     set saldo = coalesce(saldo,0) + coalesce(_valor,0)
   where id = _id_time;
end;
$function$;

-- registrar_movimentacao(_id_time uuid, _valor numeric, _descricao text, _temporada text, _tipo text)
CREATE OR REPLACE FUNCTION public.registrar_movimentacao(_id_time uuid, _valor numeric, _descricao text, _temporada text DEFAULT NULL::text, _tipo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  tem_temporada boolean;
  tem_tipo boolean;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_time(_id_time))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='movimentacoes_financeiras' and column_name='temporada'
  ) into tem_temporada;

  select exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='movimentacoes_financeiras' and column_name='tipo'
  ) into tem_tipo;

  if tem_temporada and tem_tipo then
    insert into public.movimentacoes_financeiras (id_time, valor, descricao, temporada, tipo)
    values (_id_time, _valor, _descricao, _temporada, _tipo);
  elsif tem_temporada then
    insert into public.movimentacoes_financeiras (id_time, valor, descricao, temporada)
    values (_id_time, _valor, _descricao, _temporada);
  elsif tem_tipo then
    insert into public.movimentacoes_financeiras (id_time, valor, descricao, tipo)
    values (_id_time, _valor, _descricao, _tipo);
  else
    insert into public.movimentacoes_financeiras (id_time, valor, descricao)
    values (_id_time, _valor, _descricao);
  end if;

  update public.times
     set saldo = coalesce(saldo,0) + coalesce(_valor,0)
   where id = _id_time;
end;
$function$;

-- remover_pontos_classificacao(id_time_param uuid, pontos_remover integer)
CREATE OR REPLACE FUNCTION public.remover_pontos_classificacao(id_time_param uuid, pontos_remover integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.times t where t.id=id_time_param and public.dono_liga(t.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if pontos_remover is null or pontos_remover <= 0 then raise exception 'pontos_remover deve ser > 0'; end if;
  -- ajuste aqui conforme seu modelo (classificacao_liga ou só cálculo no front)
  update public.classificacao_liga
     set pontos = greatest(0, pontos - pontos_remover),
         pontos_deduzidos = coalesce(pontos_deduzidos,0) + pontos_remover,
         pontos_final = greatest(0, (pontos - pontos_remover))
   where id_time = id_time_param
     and temporada = (select coalesce(max(temporada),1) from public.classificacao_liga);
end; $function$;

-- trocar_patrocinios(p_id_time uuid, p_master uuid, p_fornecedor uuid, p_secundario uuid, p_temporada text)
CREATE OR REPLACE FUNCTION public.trocar_patrocinios(p_id_time uuid, p_master uuid, p_fornecedor uuid, p_secundario uuid, p_temporada text DEFAULT '2025'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_old_total numeric := 0;
  v_new_total numeric := 0;
  v_delta     numeric := 0;
  v_now       timestamptz := now();

  vm numeric := 0;  vf numeric := 0;  vs numeric := 0;
  rm jsonb := '{}'::jsonb; rf jsonb := '{}'::jsonb; rs jsonb := '{}'::jsonb;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.meu_time(p_id_time) or exists (select 1 from public.times t where t.id=p_id_time and public.dono_liga(t.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_id_time is null then
    raise exception 'id_time não pode ser nulo';
  end if;

  -- valores antigos (se houver registro na mesma temporada)
  select coalesce(pm.valor_fixo,0)+coalesce(pf.valor_fixo,0)+coalesce(ps.valor_fixo,0)
    into v_old_total
  from public.patrocinios_escolhidos e
  left join public.patrocinios pm on pm.id = e.id_patrocinio_master
  left join public.patrocinios pf on pf.id = e.id_patrocinio_fornecedor
  left join public.patrocinios ps on ps.id = e.id_patrocinio_secundario
  where e.id_time = p_id_time
    and coalesce(e.temporada, p_temporada) = p_temporada;

  -- novos valores
  select coalesce(valor_fixo,0), coalesce(regra,'{}'::jsonb)
    into vm, rm from public.patrocinios where id = p_master;
  select coalesce(valor_fixo,0), coalesce(regra,'{}'::jsonb)
    into vf, rf from public.patrocinios where id = p_fornecedor;
  select coalesce(valor_fixo,0), coalesce(regra,'{}'::jsonb)
    into vs, rs from public.patrocinios where id = p_secundario;

  v_new_total := vm + vf + vs;
  v_delta := v_new_total - coalesce(v_old_total,0);

  -- upsert
  insert into public.patrocinios_escolhidos(
    id_time, id_patrocinio_master, id_patrocinio_fornecedor, id_patrocinio_secundario,
    temporada, snapshot_fixo_total, snapshot_regras, updated_at
  ) values (
    p_id_time, p_master, p_fornecedor, p_secundario,
    p_temporada, v_new_total,
    jsonb_build_object(
      'master', jsonb_build_object('id', p_master, 'regra', rm),
      'fornecedor', jsonb_build_object('id', p_fornecedor, 'regra', rf),
      'secundario', jsonb_build_object('id', p_secundario, 'regra', rs)
    ),
    v_now
  )
  on conflict (id_time, temporada) do update
     set id_patrocinio_master     = excluded.id_patrocinio_master,
         id_patrocinio_fornecedor = excluded.id_patrocinio_fornecedor,
         id_patrocinio_secundario = excluded.id_patrocinio_secundario,
         snapshot_fixo_total      = excluded.snapshot_fixo_total,
         snapshot_regras          = excluded.snapshot_regras,
         updated_at               = excluded.updated_at;

  -- ajusta caixa somente pelo DELTA
  if v_delta <> 0 then
    -- troque por sua função padrão se usar outro nome
    perform public.atualizar_saldo(p_id_time, v_delta);

    insert into public.movimentacoes(id_time, tipo, valor, descricao, data)
    values (p_id_time, 'troca_patrocinio', v_delta,
            format('Troca de patrocinadores %s (delta %s)',
                   p_temporada, to_char(v_delta,'FM999G999G999G990D00')), v_now);

    insert into public.bid(tipo_evento, descricao, id_time1, valor, data_evento)
    values ('patrocinio_troca',
            format('Troca de patrocinadores (%s). Delta: %s',
                   p_temporada, to_char(v_delta,'FM999G999G999G990D00')),
            p_id_time, v_delta, v_now);
  end if;
end;
$function$;

-- aceitar_proposta(p_proposta_id uuid)
CREATE OR REPLACE FUNCTION public.aceitar_proposta(p_proposta_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  prop record;
  j jsonb;
  v_tipo text;
  v_valor int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.propostas_app p where p.id=p_proposta_id and (public.meu_time(p.id_time_alvo) or public.dono_liga(p.liga_id))))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  -- Trava a proposta para evitar race
  select *
    into prop
  from public.propostas_app
  where id = p_proposta_id
  for update;

  if not found then
    raise exception 'Proposta não encontrada';
  end if;

  if prop.status is distinct from 'pendente' then
    raise exception 'Proposta com status % não pode ser aceita', prop.status;
  end if;

  v_tipo  := prop.tipo_proposta;
  v_valor := prop.valor_oferecido;

  -- =========================
  -- 1) Troca simples OU troca_composta sem dinheiro (>0)
  -- =========================
  if v_tipo = 'troca_simples'
     or (v_tipo = 'troca_composta' and (v_valor is null or v_valor <= 0)) then

    -- jogador alvo (pertence ao time_alvo) vai para o time_origem; mantém valor, zera jogos
    update public.elenco
       set id_time = prop.id_time_origem,
           jogos   = 0
     where id = prop.jogador_id;

    -- jogadores oferecidos (pertencem ao time_origem) vão para o time_alvo; mantém valor, zera jogos
    for j in
      select jsonb_array_elements(coalesce(prop.jogadores_oferecidos, '[]'::jsonb))
    loop
      update public.elenco
         set id_time = prop.id_time_alvo,
             jogos   = 0
       where id = (j->>'id')::uuid;
    end loop;

  -- =========================
  -- 2) Dinheiro OU troca_composta com dinheiro > 0
  -- =========================
  elsif v_tipo = 'dinheiro'
     or (v_tipo = 'troca_composta' and v_valor > 0) then

    -- alvo vai para o time_origem
    update public.elenco
       set id_time = prop.id_time_origem,
           jogos   = 0
     where id = prop.jogador_id;

    -- atualiza o valor do ALVO somente quando há dinheiro > 0
    if v_valor is not null and v_valor > 0 then
      update public.elenco
         set valor = v_valor
       where id = prop.jogador_id;
    end if;

    -- oferecidos (se houver) vão para o time_alvo; mantém valor, zera jogos
    for j in
      select jsonb_array_elements(coalesce(prop.jogadores_oferecidos, '[]'::jsonb))
    loop
      update public.elenco
         set id_time = prop.id_time_alvo,
             jogos   = 0
       where id = (j->>'id')::uuid;
    end loop;

  -- =========================
  -- 3) Comprar percentual (se ainda não implementado)
  -- =========================
  elsif v_tipo = 'comprar_percentual' then
    raise exception 'Tipo comprar_percentual não implementado neste RPC';
  else
    raise exception 'Tipo de proposta % não suportado', v_tipo;
  end if;

  -- Marca a proposta como aceita
  update public.propostas_app
     set status   = 'aceita',
         aceita_em = now()
   where id = p_proposta_id;

end
$function$;

-- creditar_premio_temporada(p_liga_id uuid, p_id_time uuid, p_valor bigint, p_descricao text)
CREATE OR REPLACE FUNCTION public.creditar_premio_temporada(p_liga_id uuid, p_id_time uuid, p_valor bigint, p_descricao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_claim uuid;
  v_saldo bigint;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.dono_liga(p_liga_id))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if p_liga_id is null or p_id_time is null or coalesce(p_valor, 0) <= 0
     or nullif(trim(p_descricao), '') is null then
    return jsonb_build_object('ok', false, 'erro', 'liga_id, time, valor e descrição são obrigatórios.');
  end if;
  if not exists (select 1 from times where id = p_id_time and liga_id = p_liga_id) then
    return jsonb_build_object('ok', false, 'erro', 'Clube não pertence a esta liga.');
  end if;

  insert into movimentacoes_financeiras (id, id_time, tipo, valor, descricao, liga_id)
  values (gen_random_uuid(), p_id_time, 'entrada', p_valor, p_descricao, p_liga_id)
  on conflict (liga_id, descricao)
    where descricao like 'Premiação Divisão %'
       or descricao like '%Bônus de título do patrocinador master%'
  do nothing
  returning id into v_claim;

  if v_claim is null then
    return jsonb_build_object('ok', true, 'ja_pago', true, 'valor', 0);
  end if;

  update times set saldo = coalesce(saldo, 0) + p_valor
  where id = p_id_time and liga_id = p_liga_id
  returning saldo into v_saldo;

  return jsonb_build_object('ok', true, 'ja_pago', false, 'valor', p_valor, 'saldo', v_saldo);
end $function$;

-- validar_pedido_moedas(p_pedido uuid, p_validador text, p_acao text)
CREATE OR REPLACE FUNCTION public.validar_pedido_moedas(p_pedido uuid, p_validador text, p_acao text DEFAULT 'pagar'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_ped public.moedas_pedidos%rowtype;
  v_dono text;
  v_saldo bigint;
  v_validador text := lower(trim(coalesce(p_validador,'')));
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.moedas_pedidos m where m.id=p_pedido and public.dono_liga(m.liga_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  v_validador := coalesce(public.sessao_usuario(), v_validador); -- string do cliente ignorada
  select * into v_ped from public.moedas_pedidos where id=p_pedido for update;
  if not found then raise exception 'Pedido de moedas não encontrado.'; end if;
  select dono_usuario into v_dono from public.plataforma_ligas where id=v_ped.liga_id;
  if v_validador <> lower(coalesce(v_dono,'')) and v_validador <> 'adm' then
    raise exception 'Só o administrador da liga pode validar moedas.';
  end if;
  if v_ped.status <> 'pendente' then
    return jsonb_build_object('ok',true,'idempotente',true,'status',v_ped.status);
  end if;
  if p_acao = 'recusar' then
    update public.moedas_pedidos set status='recusado', validado_por=v_validador, validado_em=now() where id=p_pedido;
    return jsonb_build_object('ok',true,'status','recusado');
  end if;
  if p_acao <> 'pagar' then raise exception 'Ação inválida.'; end if;

  update public.moedas_pedidos set status='pago', validado_por=v_validador, validado_em=now() where id=p_pedido;

  insert into public.carteiras (id_usuario, usuario, liga_id, saldo)
  values (gen_random_uuid(), lower(v_ped.usuario), v_ped.liga_id, 0)
  on conflict (lower(usuario), liga_id) where usuario is not null do nothing;

  update public.carteiras set saldo = saldo + v_ped.moedas_credito, updated_at = now()
   where lower(usuario)=lower(v_ped.usuario) and liga_id is not distinct from v_ped.liga_id
  returning saldo into v_saldo;

  insert into public.carteira_mov (id_usuario, usuario, liga_id, tipo, origem, referencia, valor_moedas, saldo_apos)
  values (gen_random_uuid(), lower(v_ped.usuario), v_ped.liga_id, 'credito', 'compra_manual_whatsapp', v_ped.id, v_ped.moedas_credito, v_saldo);

  if v_ped.time_id is not null then
    insert into public.bid (tipo_evento, descricao, id_time1, valor, liga_id)
    values ('moedas', '🪙 ' || coalesce(v_ped.clube,'Clube') || ' comprou ' || to_char(v_ped.moedas_credito,'FM999G999G999G999') || ' moedas (R$ ' || to_char(v_ped.valor_brl,'FM999G990D00') || ') — pedido ' || v_ped.codigo || ' validado pelo ADM',
            v_ped.time_id, v_ped.valor_brl, v_ped.liga_id);
  end if;
  return jsonb_build_object('ok',true,'status','pago','saldo',v_saldo);
end $function$;

-- aceitar_solicitacao_liga(p_solicitacao_id uuid, p_clube_id uuid)
CREATE OR REPLACE FUNCTION public.aceitar_solicitacao_liga(p_solicitacao_id uuid, p_clube_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_sol plataforma_solicitacoes%rowtype; v_clube times%rowtype; v_u usuarios%rowtype;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.plataforma_solicitacoes s where s.id=p_solicitacao_id and public.dono_liga(s.liga_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_sol from plataforma_solicitacoes where id=p_solicitacao_id and status='pendente' for update;
  if not found then return jsonb_build_object('ok',false,'erro','solicitacao nao pendente'); end if;
  if v_sol.usuario is null or trim(v_sol.usuario)='' then
    return jsonb_build_object('ok',false,'erro','sem login vinculado');
  end if;
  select * into v_u from usuarios where lower(usuario)=lower(trim(v_sol.usuario));
  if not found then return jsonb_build_object('ok',false,'erro','login nao encontrado'); end if;
  if exists (select 1 from usuario_clubes where usuario_id=v_u.id and liga_id=v_sol.liga_id) then
    return jsonb_build_object('ok',false,'erro','jogador ja tem clube nesta liga');
  end if;
  select t.* into v_clube from times t
   where t.liga_id=v_sol.liga_id
     and (p_clube_id is null or t.id=p_clube_id)
     and (t.tecnico is null or t.tecnico='')
     and not exists (select 1 from usuario_clubes uc where uc.time_id=t.id)
     and not exists (select 1 from plataforma_solicitacoes s where s.clube_id=t.id and s.status='aceita')
   order by t.nome limit 1 for update of t;
  if not found then return jsonb_build_object('ok',false,'erro','sem clube livre'); end if;
  update plataforma_solicitacoes set status='aceita', clube_id=v_clube.id where id=p_solicitacao_id;
  update times set tecnico=coalesce(nullif(trim(v_u.nome),''), v_sol.nome) where id=v_clube.id;
  update plataforma_ligas set vagas=greatest(0,vagas-1) where id=v_sol.liga_id;
  insert into usuario_clubes (usuario_id, usuario, time_id, liga_id)
  values (v_u.id, lower(v_u.usuario), v_clube.id, v_sol.liga_id);
  -- time_id principal só se ainda não tiver (não rouba o clube de outra liga)
  update usuarios set time_id=v_clube.id, id_time=v_clube.id, liga_id=v_sol.liga_id
   where id=v_u.id and time_id is null;
  return jsonb_build_object('ok',true,'clube',v_clube.nome,'clube_id',v_clube.id,'usuario',lower(v_u.usuario));
end $function$;

-- gerar_mundo_liga(p_liga_id uuid)
CREATE OR REPLACE FUNCTION public.gerar_mundo_liga(p_liga_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_liga plataforma_ligas%rowtype;
  v_molde uuid;
  v_clubes int; v_base int; v_mercado int; v_qtd int; v_caixa bigint; v_ovr int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.dono_liga(p_liga_id))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_liga from plataforma_ligas where id=p_liga_id;
  if not found then return jsonb_build_object('ok',false,'erro','liga nao encontrada'); end if;
  if v_liga.mundo_gerado then
    perform public.inicializar_estado_liga(p_liga_id);
    return jsonb_build_object('ok',true,'ja_existia',true);
  end if;
  v_ovr := least(85, greatest(65, coalesce((v_liga.regras->>'mercadoOverallMax')::int,(v_liga.regras->>'mercado_overall_max')::int,71)));
  v_qtd := least(32, greatest(4, coalesce(nullif(v_liga.total_clubes,0),16)));
  if v_qtd % 2 = 1 then v_qtd := v_qtd + 1; end if;
  v_caixa := greatest(1, coalesce(v_liga.caixa_inicial,1600000000));
  select id into v_molde from plataforma_ligas where base='ea_fc' and mundo_gerado and id<>p_liga_id order by created_at limit 1;
  insert into times (nome,saldo,divisao,liga_id,logo_url,logo)
  select nome,v_caixa,divisao,p_liga_id,logo_url,logo from times where liga_id=v_molde order by nome limit v_qtd;
  get diagnostics v_clubes=row_count;
  while v_clubes < v_qtd loop
    v_clubes := v_clubes + 1;
    insert into times (nome,saldo,divisao,liga_id) values ('Clube '||v_clubes, v_caixa, 1, p_liga_id);
  end loop;
  if v_liga.base = 'efootball' then
    insert into jogadores_base_liga (nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,status,destino,time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
    select nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,
           case when overall<=v_ovr then 'mercado' else 'base' end,
           case when overall<=v_ovr then 'mercado_transferencias' else destino end,
           time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
    from jogadores_base_efootball;
  else
    insert into jogadores_base_liga (nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,status,destino,time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
    select nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,
           case when overall<=v_ovr then 'mercado' else 'base' end,
           case when overall<=v_ovr then 'mercado_transferencias' else destino end,
           time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
    from jogadores_base_liga where liga_id=v_molde;
  end if;
  get diagnostics v_base=row_count;
  insert into mercado_transferencias (nome,posicao,overall,valor,imagem_url,salario,link_sofifa,status,foto,nacionalidade,time_origem,percentual,data_listagem,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
  select nome,posicao,overall,valor,imagem_url,coalesce(salario,0)::bigint,link_sofifa,'disponivel',foto,nacionalidade,time_origem,100,now(),raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
  from jogadores_base_liga where liga_id=p_liga_id and overall<=v_ovr;
  get diagnostics v_mercado=row_count;
  update plataforma_ligas set mundo_gerado=true,total_clubes=v_qtd,vagas=v_qtd where id=p_liga_id;
  update plataforma_bases set total_jogadores=v_base where id=v_liga.base_id;
  -- Estado completo: janela, roubo, campeonato/participantes, patrocínios.
  perform public.inicializar_estado_liga(p_liga_id);
  return jsonb_build_object('ok',true,'clubes',v_qtd,'caixa',v_caixa,'base',v_base,'mercado',v_mercado);
end $function$;

-- inicializar_estado_liga(p_liga_id uuid)
CREATE OR REPLACE FUNCTION public.inicializar_estado_liga(p_liga_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_liga plataforma_ligas%rowtype;
  v_ovr int;
  v_mercado int := 0;
  v_campeonato uuid;
  v_participantes int := 0;
  v_patrocinios int := 0;
  v_molde uuid;
  v_orfaos int := 0;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.dono_liga(p_liga_id))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_liga from plataforma_ligas where id = p_liga_id;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'liga nao encontrada');
  end if;

  -- Janela de transferências: nasce aberta, toggle do admin faz upsert.
  insert into configuracoes (id, liga_id, aberto, valor)
  values ('estado_mercado', p_liga_id, true, '')
  on conflict (id, liga_id) do nothing;

  -- Evento Roubo: defaults das regras (perda 3, roubos/time 3, bloqueios 3).
  -- limite_roubo (legado) e limite_roubos_por_time (efetivo) nascem iguais e
  -- são sincronizados pelo admin; aqui só completa o que estiver nulo.
  insert into configuracoes (
    id, liga_id, aberto, ativo, fase, ordem, vez, roubos, bloqueios,
    ultimos_bloqueios, ja_perderam, concluidos, limite_bloqueios,
    limite_perda, limite_roubo, limite_roubos_por_time, roubo_evento_num,
    bloqueios_persistentes, pausado, pausa_acumulada
  ) values (
    '56f3af29-a4ac-4a76-aeb3-35400aa2a773', p_liga_id, false, false, 'inativa',
    '[]'::jsonb, '0', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb,
    '[]'::jsonb, 3, 3, 3, 3, 0, '{}'::jsonb, false, 0
  )
  on conflict (id, liga_id) do update set
    limite_bloqueios = coalesce(configuracoes.limite_bloqueios, 3),
    limite_perda = coalesce(configuracoes.limite_perda, 3),
    limite_roubo = coalesce(configuracoes.limite_roubo, configuracoes.limite_roubos_por_time, 3),
    limite_roubos_por_time = coalesce(configuracoes.limite_roubos_por_time, configuracoes.limite_roubo, 3),
    roubo_evento_num = coalesce(configuracoes.roubo_evento_num, 0),
    bloqueios_persistentes = coalesce(configuracoes.bloqueios_persistentes, '{}'::jsonb);

  -- Mercado semeado a partir da base copiada da liga (se ainda vazio).
  if not exists (select 1 from mercado_transferencias where liga_id = p_liga_id)
     and exists (select 1 from jogadores_base_liga where liga_id = p_liga_id) then
    v_ovr := least(85, greatest(65, coalesce(
      (v_liga.regras->>'mercadoOverallMax')::int,
      (v_liga.regras->>'mercado_overall_max')::int, 71)));
    insert into mercado_transferencias (
      nome, posicao, overall, valor, imagem_url, salario, link_sofifa, status,
      foto, nacionalidade, time_origem, percentual, data_listagem, raridade,
      pac, sho, pas, dri, def, phy, pace, shooting, passing, dribbling,
      defending, physical, liga_id)
    select nome, posicao, overall, valor, imagem_url, coalesce(salario, 0)::bigint,
           link_sofifa, 'disponivel', foto, nacionalidade, time_origem, 100, now(),
           raridade, pac, sho, pas, dri, def, phy, pace, shooting, passing,
           dribbling, defending, physical, p_liga_id
    from jogadores_base_liga
    where liga_id = p_liga_id and overall <= v_ovr;
    get diagnostics v_mercado = row_count;
  end if;

  -- Campeonato (linha `liga`) + participantes.
  select id into v_campeonato from liga
  where liga_id = p_liga_id order by criado_em desc limit 1;
  if v_campeonato is null then
    insert into liga (nome, temporada, status, campeao_id, liga_id)
    values (v_liga.nome || ' Brasileirão', '2025-26', 'preparacao', null, p_liga_id)
    returning id into v_campeonato;
  end if;
  if not exists (select 1 from liga_participantes where liga_id = v_campeonato) then
    insert into liga_participantes (liga_id, id_time)
    select v_campeonato, t.id from times t where t.liga_id = p_liga_id;
    get diagnostics v_participantes = row_count;
  end if;

  -- Catálogo de patrocínios: cópia do molde (primeira liga com catálogo),
  -- ids novos; sem molde, catálogo padrão conhecido.
  if not exists (select 1 from patrocinios where liga_id = p_liga_id) then
    select pl.id into v_molde
    from plataforma_ligas pl
    where pl.id <> p_liga_id
      and exists (select 1 from patrocinios p where p.liga_id = pl.id)
    order by pl.created_at limit 1;
    if v_molde is not null then
      insert into patrocinios (
        id, nome, categoria, divisao, valor_fixo, beneficio,
        descricao_beneficio, tipo_pagamento, regra, ativo, temporada, liga_id)
      select gen_random_uuid()::text, nome, categoria, divisao, valor_fixo,
             beneficio, descricao_beneficio, tipo_pagamento, regra, ativo,
             temporada, p_liga_id
      from patrocinios where liga_id = v_molde;
      get diagnostics v_patrocinios = row_count;
    else
      insert into patrocinios (
        id, nome, categoria, divisao, valor_fixo, beneficio,
        descricao_beneficio, tipo_pagamento, regra, ativo, liga_id)
      values
        (gen_random_uuid()::text,'GlobalBank','master',1,55000000,'Fixo maior + bônus por desempenho no campeonato','Fixo alto, sem bônus','misto','{"perfil":"A","por_lider":1000000,"por_posicao_top4":1500000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'Titan Energy','master',1,30000000,'Fixo médio + bônus grande por vitória e gol','Fixo + bônus por vitória e gol','misto','{"perfil":"B","por_gol":500000,"por_vitoria":3500000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'PrimeTel','master',1,20000000,'Fixo menor + desempenho e bônus forte por título','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","bonus_titulo":40000000,"por_posicao_top4":1000000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'SportMax','fornecedor',1,18000000,'Protege +1 jogador no Evento Roubo (4 protegidos)','Fixo alto, sem bônus','misto','{"perfil":"A","protecao_roubo_extra":1}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'VictoryWear','fornecedor',1,15000000,'Moral do elenco +6 e bônus por clean sheet','Fixo + bônus por vitória e clean sheet','misto','{"perfil":"B","por_clean_sheet":500000,"moral_elenco_bonus":6}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'ProGear','fornecedor',1,12000000,'Desconto de 25% no upgrade do estádio','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","desconto_upgrade_estadio_pct":0.25}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'FastDelivery','secundario',1,14000000,'Bilheteria +15% nos jogos em casa','Fixo alto, sem bônus','misto','{"perfil":"A","bilheteria_pct":0.15}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'MediaPlus','secundario',1,10000000,'Moral da torcida +8 permanente','Fixo + bônus por gol e vitória','misto','{"perfil":"B","moral_torcida_bonus":8}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'EcoFoods','secundario',1,8000000,'Desconto de 10% na folha salarial por jogo','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","desconto_salario_pct":0.1}'::jsonb,true,p_liga_id);
      get diagnostics v_patrocinios = row_count;
    end if;
  end if;

  -- Direitos órfãos desta liga: sem elenco, elenco de outra liga ou sem time.
  delete from direitos_federativos d
  where d.liga_id = p_liga_id
    and (not exists (select 1 from elenco e where e.id = d.elenco_id and e.liga_id = p_liga_id)
         or not exists (select 1 from times t where t.id = d.id_time));
  get diagnostics v_orfaos = row_count;

  return jsonb_build_object(
    'ok', true, 'liga_id', p_liga_id, 'mercado_semeado', v_mercado,
    'campeonato_id', v_campeonato, 'participantes_semeados', v_participantes,
    'patrocinios_semeados', v_patrocinios, 'direitos_orfaos_removidos', v_orfaos);
end $function$;

-- adm_limpar_mercado(p_liga uuid)
CREATE OR REPLACE FUNCTION public.adm_limpar_mercado(p_liga uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare removidos int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.dono_liga(p_liga))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  delete from public.mercado_transferencias where liga_id = p_liga;
  get diagnostics removidos = row_count;
  update public.jogadores_base_liga set status = 'base', destino = null
    where liga_id = p_liga and status = 'mercado';
  return jsonb_build_object('removidos', removidos);
end $function$;

-- adm_mover_jogadores_base(p_liga uuid, p_ids uuid[], p_destino text, p_duracao integer)
CREATE OR REPLACE FUNCTION public.adm_mover_jogadores_base(p_liga uuid, p_ids uuid[], p_destino text, p_duracao integer DEFAULT 90)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  movidos int := 0; bloqueados int := 0; r record;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.dono_liga(p_liga))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if p_destino not in ('mercado','leilao','base') then
    raise exception 'destino inválido: %', p_destino;
  end if;
  for r in select * from public.jogadores_base_liga
           where liga_id = p_liga and id = any(p_ids) loop
    -- Em elenco nunca se move: draftado não aparece nem é ofertado.
    if exists (select 1 from public.elenco e
               where e.liga_id = p_liga and e.base_jogador_id = r.id) then
      bloqueados := bloqueados + 1; continue;
    end if;
    -- Sai dos outros lugares antes de entrar no destino.
    delete from public.mercado_transferencias
      where liga_id = p_liga and base_jogador_id = r.id;
    delete from public.leiloes_sistema
      where liga_id = p_liga and base_jogador_id = r.id and status = 'ativo';
    if p_destino = 'mercado' then
      insert into public.mercado_transferencias
        (jogador_id,nome,posicao,overall,valor,imagem_url,salario,link_sofifa,status,foto,nacionalidade,time_origem,data_listagem,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id,base_jogador_id)
      values (gen_random_uuid(),r.nome,r.posicao,r.overall,r.valor,coalesce(r.imagem_url,r.foto),r.salario,r.link_sofifa,'disponivel',coalesce(r.foto,r.imagem_url),r.nacionalidade,r.time_origem,now(),r.raridade,r.pac,r.sho,r.pas,r.dri,r.def,r.phy,r.pace,r.shooting,r.passing,r.dribbling,r.defending,r.physical,p_liga,r.id);
    elsif p_destino = 'leilao' then
      insert into public.leiloes_sistema
        (nome,posicao,overall,valor_atual,valor_inicial,imagem_url,link_sofifa,nacionalidade,status,fim,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,time_origem,foto,liga_id,base_jogador_id)
      values (r.nome,r.posicao,r.overall,r.valor,r.valor,coalesce(r.imagem_url,r.foto),r.link_sofifa,r.nacionalidade,'ativo',now() + make_interval(secs => greatest(10,p_duracao)),r.raridade,r.pac,r.sho,r.pas,r.dri,r.def,r.phy,r.pace,r.shooting,r.passing,r.dribbling,r.defending,r.physical,r.time_origem,coalesce(r.foto,r.imagem_url),p_liga,r.id);
    end if;
    update public.jogadores_base_liga
      set status = p_destino, destino = p_destino, enviado_em = now()
      where id = r.id;
    movidos := movidos + 1;
  end loop;
  return jsonb_build_object('movidos', movidos, 'bloqueados_elenco', bloqueados);
end $function$;

-- cancelar_leilao_sistema(p_leilao_id text, p_motivo text)
CREATE OR REPLACE FUNCTION public.cancelar_leilao_sistema(p_leilao_id text, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_leilao record;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.leiloes_sistema l where l.id::text=p_leilao_id and public.dono_liga(l.liga_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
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

-- finalizar_leilao_sistema(p_leilao_id text)
CREATE OR REPLACE FUNCTION public.finalizar_leilao_sistema(p_leilao_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.leiloes_sistema l where l.id::text=p_leilao_id and public.pode_liga(l.liga_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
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

-- finalizar_leilao(p_leilao_id uuid)
CREATE OR REPLACE FUNCTION public.finalizar_leilao(p_leilao_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.leiloes_sistema l where l.id=p_leilao_id and public.pode_liga(l.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  UPDATE public.leiloes_sistema ls
     SET status = 'leiloado'
   WHERE ls.id = p_leilao_id;
END;
$function$;

-- prorrogar_leilao(p_leilao_id uuid, p_segundos integer)
CREATE OR REPLACE FUNCTION public.prorrogar_leilao(p_leilao_id uuid, p_segundos integer DEFAULT 30)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare
  v_status text;
  v_fim timestamptz;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.leiloes_sistema l where l.id=p_leilao_id and public.pode_liga(l.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select status, fim
    into v_status, v_fim
  from public.leiloes_sistema
  where id = p_leilao_id
  for update;

  if not found then
    raise exception 'Leilão não encontrado.';
  end if;

  -- volta a 'ativo' e empurra o fim em +p_segundos contando do maior entre fim atual e now()
  update public.leiloes_sistema
     set status = 'ativo',
         fim = greatest(v_fim, now()) + make_interval(secs => greatest(1, p_segundos))
   where id = p_leilao_id;
end;
$function$;

-- dar_lance_no_leilao(p_leilao_id uuid, p_valor_novo numeric, p_id_time_vencedor uuid, p_nome_time_vencedor text, p_estender boolean, p_is_manual boolean)
CREATE OR REPLACE FUNCTION public.dar_lance_no_leilao(p_leilao_id uuid, p_valor_novo numeric, p_id_time_vencedor uuid, p_nome_time_vencedor text, p_estender boolean DEFAULT false, p_is_manual boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.meu_time(p_id_time_vencedor) or public.eh_criador())) then raise exception 'sem_permissao' using errcode = '42501'; end if;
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

-- roubar_jogador_evento(p_liga_id uuid, p_id_time uuid, p_elenco_id uuid)
CREATE OR REPLACE FUNCTION public.roubar_jogador_evento(p_liga_id uuid, p_id_time uuid, p_elenco_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_cfg configuracoes%rowtype;
  v_jogador elenco%rowtype;
  v_alvo uuid;
  v_vez_id text;
  v_limite_perda int;
  v_limite_roubos int;
  v_limite_elenco int;
  v_perdas int := 0;
  v_contra int := 0;
  v_total int := 0;
  v_preco bigint;
  v_saldo_ladrao bigint;
  v_saldo_alvo_antes bigint;
  v_nome_ladrao text;
  v_nome_alvo text;
  v_logo_ladrao text;
  v_logo_alvo text;
  v_qtd_elenco int;
  v_protegido boolean := false;
  v_evento int;
  v_roubos jsonb;
  v_bloqueios jsonb;
  v_persist jsonb;
  v_lista jsonb;
  v_donos record;
  v_partes jsonb := '[]'::jsonb;
  v_restante bigint;
  v_i int := 0;
  v_n_donos int := 0;
  v_parte_valor bigint;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or ((public.meu_time(p_id_time) or public.eh_criador()) and public.pode_liga(p_liga_id))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if p_liga_id is null or p_id_time is null or p_elenco_id is null then
    return jsonb_build_object('ok', false, 'erro', 'liga_id, time e jogador são obrigatórios.');
  end if;
  if not exists (select 1 from plataforma_ligas where id = p_liga_id) then
    return jsonb_build_object('ok', false, 'erro', 'Liga não encontrada.');
  end if;

  select * into v_cfg from configuracoes
  where id = '56f3af29-a4ac-4a76-aeb3-35400aa2a773' and liga_id = p_liga_id
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento Roubo sem estado nesta liga. O administrador precisa iniciar o evento.');
  end if;
  if coalesce(v_cfg.ativo, false) is not true or coalesce(v_cfg.fase, '') <> 'acao' then
    return jsonb_build_object('ok', false, 'erro', 'O Evento Roubo não está na fase de ação.');
  end if;
  if coalesce(v_cfg.pausado, false) then
    return jsonb_build_object('ok', false, 'erro', 'Evento está pausado.');
  end if;

  v_vez_id := v_cfg.ordem ->> coalesce(nullif(v_cfg.vez, '')::int, 0);
  if v_vez_id is null or v_vez_id <> p_id_time::text then
    return jsonb_build_object('ok', false, 'erro', 'Não é a sua vez.');
  end if;

  select * into v_jogador from elenco
  where id = p_elenco_id and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Jogador não encontrado nesta liga.');
  end if;
  v_alvo := nullif(v_jogador.id_time, '')::uuid;
  if v_alvo is null then
    return jsonb_build_object('ok', false, 'erro', 'Jogador sem clube dono.');
  end if;
  if v_alvo = p_id_time then
    return jsonb_build_object('ok', false, 'erro', 'Não dá pra roubar de si mesmo.');
  end if;

  -- Proteção: bloqueio do alvo neste evento + bloqueio persistente vigente.
  v_evento := coalesce(v_cfg.roubo_evento_num, 0);
  select exists (
    select 1 from jsonb_array_elements(coalesce(v_cfg.bloqueios -> v_alvo::text, '[]'::jsonb)) b
    where (b ->> 'id') = p_elenco_id::text
       or ((b ->> 'id') is null and (b ->> 'nome') = v_jogador.nome)
  ) into v_protegido;
  if not v_protegido then
    v_protegido := coalesce((v_cfg.bloqueios_persistentes ->> p_elenco_id::text)::int, -1) >= v_evento
                   and (v_cfg.bloqueios_persistentes ? p_elenco_id::text);
  end if;
  if v_protegido then
    return jsonb_build_object('ok', false, 'erro', 'Esse jogador está protegido no bloqueio e não pode ser roubado.');
  end if;

  -- Contadores e limites.
  v_limite_perda := coalesce(v_cfg.limite_perda, 3);
  v_limite_roubos := coalesce(v_cfg.limite_roubos_por_time, v_cfg.limite_roubo, 3);
  select coalesce(sum((r.value ->> v_alvo::text)::int), 0) into v_perdas
  from jsonb_each(coalesce(v_cfg.roubos, '{}'::jsonb)) r;
  v_contra := coalesce((v_cfg.roubos -> p_id_time::text ->> v_alvo::text)::int, 0);
  select coalesce(sum(v.value::int), 0) into v_total
  from jsonb_each_text(coalesce(v_cfg.roubos -> p_id_time::text, '{}'::jsonb)) v;
  if v_perdas >= v_limite_perda then
    return jsonb_build_object('ok', false, 'erro', 'Esse time não pode perder mais jogadores neste evento.');
  end if;
  if v_contra >= 2 then
    return jsonb_build_object('ok', false, 'erro', 'Você já atingiu o limite contra esse alvo (2).');
  end if;
  if v_total >= v_limite_roubos then
    return jsonb_build_object('ok', false, 'erro', 'Você atingiu o limite total de roubos neste evento.');
  end if;

  select coalesce((regras->>'limiteElenco')::int, (regras->>'limite_elenco')::int, 25)
  into v_limite_elenco from plataforma_ligas where id = p_liga_id;
  select count(*) into v_qtd_elenco from elenco
  where liga_id = p_liga_id and id_time = p_id_time::text;
  if v_qtd_elenco >= coalesce(v_limite_elenco, 25) then
    return jsonb_build_object('ok', false, 'erro', 'Seu elenco está cheio (' || coalesce(v_limite_elenco, 25) || '). Venda alguém antes de roubar.');
  end if;

  select saldo, nome, logo_url into v_saldo_ladrao, v_nome_ladrao, v_logo_ladrao
  from times where id = p_id_time and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Seu clube não pertence a esta liga.');
  end if;
  select saldo, nome, logo_url into v_saldo_alvo_antes, v_nome_alvo, v_logo_alvo
  from times where id = v_alvo and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Clube alvo não pertence a esta liga.');
  end if;

  v_preco := floor(greatest(0, coalesce(v_jogador.valor, 0)) * 0.5)::bigint;
  if v_preco > coalesce(v_saldo_ladrao, 0) then
    return jsonb_build_object('ok', false, 'erro', 'Saldo insuficiente para pagar o roubo.');
  end if;

  -- Divisão entre donos dos direitos (máx. 2); sem direitos, vítima recebe tudo.
  select count(*) into v_n_donos from direitos_federativos
  where elenco_id = p_elenco_id and liga_id = p_liga_id and percentual > 0;
  v_restante := v_preco;
  if v_n_donos = 0 then
    v_partes := jsonb_build_array(jsonb_build_object('id_time', v_alvo, 'valor', v_preco));
  else
    for v_donos in
      select id_time, percentual from direitos_federativos
      where elenco_id = p_elenco_id and liga_id = p_liga_id and percentual > 0
      order by percentual desc
    loop
      v_i := v_i + 1;
      if v_i = v_n_donos then
        v_parte_valor := v_restante;
      else
        v_parte_valor := floor(v_preco * v_donos.percentual / 100)::bigint;
      end if;
      v_restante := v_restante - v_parte_valor;
      v_partes := v_partes || jsonb_build_object('id_time', v_donos.id_time, 'valor', v_parte_valor);
    end loop;
  end if;

  -- Dinheiro e transferência (mesma transação).
  update times set saldo = saldo - v_preco where id = p_id_time;
  for v_donos in select * from jsonb_to_recordset(v_partes) as x(id_time uuid, valor bigint)
  loop
    if v_donos.valor > 0 then
      update times set saldo = saldo + v_donos.valor
      where id = v_donos.id_time and liga_id = p_liga_id;
    end if;
  end loop;
  update elenco set id_time = p_id_time::text, percentual = 100 where id = p_elenco_id;
  delete from direitos_federativos where elenco_id = p_elenco_id and liga_id = p_liga_id;

  -- Contadores, proteção do ladrão sobre o recém-roubado e persistente.
  v_roubos := coalesce(v_cfg.roubos, '{}'::jsonb);
  v_roubos := jsonb_set(v_roubos, array[p_id_time::text],
    coalesce(v_roubos -> p_id_time::text, '{}'::jsonb), true);
  v_roubos := jsonb_set(v_roubos, array[p_id_time::text, v_alvo::text],
    to_jsonb(v_contra + 1), true);
  v_bloqueios := coalesce(v_cfg.bloqueios, '{}'::jsonb);
  v_lista := coalesce(v_bloqueios -> p_id_time::text, '[]'::jsonb);
  if not exists (select 1 from jsonb_array_elements(v_lista) b
                 where (b ->> 'id') = p_elenco_id::text) then
    v_lista := v_lista || jsonb_build_object(
      'id', p_elenco_id, 'nome', v_jogador.nome, 'posicao', v_jogador.posicao);
  end if;
  v_bloqueios := jsonb_set(v_bloqueios, array[p_id_time::text], v_lista, true);
  v_persist := jsonb_set(coalesce(v_cfg.bloqueios_persistentes, '{}'::jsonb),
    array[p_elenco_id::text], to_jsonb(v_evento + 1), true);
  update configuracoes
  set roubos = v_roubos, bloqueios = v_bloqueios, bloqueios_persistentes = v_persist
  where id = v_cfg.id and liga_id = p_liga_id;

  -- BID, extrato dos dois lados e aviso à vítima.
  insert into bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
  values ('roubo',
    v_jogador.nome || ' foi roubado por ' || coalesce(v_nome_ladrao, 'clube') ||
    ' de ' || coalesce(v_nome_alvo, 'clube') || ' por R$ ' || v_preco,
    p_id_time, v_alvo, v_preco, now(), p_liga_id);
  insert into movimentacoes (id_time, tipo, descricao, valor, origem, data, liga_id,
                             saldo_antes, saldo_depois)
  values (p_id_time, 'saida',
    'Evento Roubo: ' || v_jogador.nome || ' roubado de ' || coalesce(v_nome_alvo, 'clube'),
    v_preco, 'evento_roubo', now(), p_liga_id,
    v_saldo_ladrao, v_saldo_ladrao - v_preco);
  for v_donos in select * from jsonb_to_recordset(v_partes) as x(id_time uuid, valor bigint)
  loop
    if v_donos.valor > 0 then
      insert into movimentacoes (id_time, tipo, descricao, valor, origem, data, liga_id)
      values (v_donos.id_time, 'entrada',
        'Evento Roubo: ' || v_jogador.nome || ' roubado por ' || coalesce(v_nome_ladrao, 'clube'),
        v_donos.valor, 'evento_roubo', now(), p_liga_id);
    end if;
  end loop;
  insert into notificacoes (id_time, titulo, mensagem, liga_id)
  values (v_alvo, '⚔️ Seu jogador foi roubado!',
    coalesce(v_nome_ladrao, 'Um clube') || ' roubou ' || v_jogador.nome ||
    ' no Evento Roubo e pagou R$ ' || v_preco || ' (50% do valor). Veja no BID.',
    p_liga_id);

  return jsonb_build_object(
    'ok', true, 'preco', v_preco,
    'jogador', jsonb_build_object('id', v_jogador.id, 'nome', v_jogador.nome,
                                  'posicao', v_jogador.posicao, 'valor', v_jogador.valor),
    'de', jsonb_build_object('id', v_alvo, 'nome', v_nome_alvo, 'logo_url', v_logo_alvo,
      'saldo_antes', v_saldo_alvo_antes,
      'saldo_depois', (select saldo from times where id = v_alvo)),
    'para', jsonb_build_object('id', p_id_time, 'nome', v_nome_ladrao, 'logo_url', v_logo_ladrao,
      'saldo_antes', v_saldo_ladrao,
      'saldo_depois', (select saldo from times where id = p_id_time)),
    'roubos', v_roubos);
end $function$;

-- rodadas_patch_jogo(p_rodada_id uuid, p_index integer, p_patch jsonb)
CREATE OR REPLACE FUNCTION public.rodadas_patch_jogo(p_rodada_id uuid, p_index integer, p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_jogos jsonb;
  v_len integer;
  v_jogo jsonb;
  v_novo jsonb;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.rodadas rd where rd.id=p_rodada_id and public.pode_liga(rd.liga_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  -- trava a rodada p/ evitar corrida (2 saves ao mesmo tempo)
  select jogos into v_jogos
  from public.rodadas
  where id = p_rodada_id
  for update;

  if v_jogos is null then
    raise exception 'Rodada % não encontrada ou jogos nulo', p_rodada_id;
  end if;

  v_len := jsonb_array_length(v_jogos);
  if p_index < 0 or p_index >= v_len then
    raise exception 'Índice inválido (%). Tamanho do array: %', p_index, v_len;
  end if;

  v_jogo := v_jogos -> p_index;

  -- mescla: mantém tudo do jogo e sobrescreve com o patch enviado
  -- (|| em jsonb faz merge de objetos: direita ganha)
  v_novo := v_jogo || coalesce(p_patch, '{}'::jsonb);

  -- salva só o item do índice
  update public.rodadas
  set jogos = jsonb_set(v_jogos, array[p_index::text], v_novo, true)
  where id = p_rodada_id;

  return v_novo;
end;
$function$;

-- ajustar_jogos_jogadores(p_ids uuid[], p_delta integer)
CREATE OR REPLACE FUNCTION public.ajustar_jogos_jogadores(p_ids uuid[], p_delta integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (not exists (select 1 from public.elenco e where e.id = any(p_ids) and not public.pode_liga(e.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update elenco
    set jogos = greatest(0, coalesce(jogos,0) + p_delta)
  where id = any(p_ids);
end $function$;

-- recalcular_classificacao_copa(p_copa_id uuid)
CREATE OR REPLACE FUNCTION public.recalcular_classificacao_copa(p_copa_id uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.copa c where c.id=p_copa_id and public.pode_liga(c.liga_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  DELETE FROM copa_classificacao
  WHERE copa_id = p_copa_id;

  INSERT INTO copa_classificacao (
    copa_id,
    grupo,
    id_time,
    time_nome,
    posicao,
    jogos,
    pontos,
    vitorias,
    empates,
    derrotas,
    gols_pro,
    gols_contra,
    saldo_gols,
    atualizado_em
  )
  WITH participantes AS (
    SELECT DISTINCT
      cj.copa_id,
      cj.grupo,
      cj.id_time1 AS id_time
    FROM copa_jogos cj
    WHERE cj.copa_id = p_copa_id
      AND cj.fase = 'grupos'
      AND cj.id_time1 IS NOT NULL

    UNION

    SELECT DISTINCT
      cj.copa_id,
      cj.grupo,
      cj.id_time2 AS id_time
    FROM copa_jogos cj
    WHERE cj.copa_id = p_copa_id
      AND cj.fase = 'grupos'
      AND cj.id_time2 IS NOT NULL
  ),

  resultados AS (
    SELECT
      cj.copa_id,
      cj.grupo,
      cj.id_time1 AS id_time,
      1 AS jogos,
      CASE
        WHEN cj.gols_time1 > cj.gols_time2 THEN 3
        WHEN cj.gols_time1 = cj.gols_time2 THEN 1
        ELSE 0
      END AS pontos,
      CASE WHEN cj.gols_time1 > cj.gols_time2 THEN 1 ELSE 0 END AS vitorias,
      CASE WHEN cj.gols_time1 = cj.gols_time2 THEN 1 ELSE 0 END AS empates,
      CASE WHEN cj.gols_time1 < cj.gols_time2 THEN 1 ELSE 0 END AS derrotas,
      cj.gols_time1 AS gols_pro,
      cj.gols_time2 AS gols_contra
    FROM copa_jogos cj
    WHERE cj.copa_id = p_copa_id
      AND cj.fase = 'grupos'
      AND cj.status = 'finalizado'
      AND cj.gols_time1 IS NOT NULL
      AND cj.gols_time2 IS NOT NULL

    UNION ALL

    SELECT
      cj.copa_id,
      cj.grupo,
      cj.id_time2 AS id_time,
      1 AS jogos,
      CASE
        WHEN cj.gols_time2 > cj.gols_time1 THEN 3
        WHEN cj.gols_time2 = cj.gols_time1 THEN 1
        ELSE 0
      END AS pontos,
      CASE WHEN cj.gols_time2 > cj.gols_time1 THEN 1 ELSE 0 END AS vitorias,
      CASE WHEN cj.gols_time2 = cj.gols_time1 THEN 1 ELSE 0 END AS empates,
      CASE WHEN cj.gols_time2 < cj.gols_time1 THEN 1 ELSE 0 END AS derrotas,
      cj.gols_time2 AS gols_pro,
      cj.gols_time1 AS gols_contra
    FROM copa_jogos cj
    WHERE cj.copa_id = p_copa_id
      AND cj.fase = 'grupos'
      AND cj.status = 'finalizado'
      AND cj.gols_time1 IS NOT NULL
      AND cj.gols_time2 IS NOT NULL
  ),

  tabela AS (
    SELECT
      p.copa_id,
      p.grupo,
      p.id_time,
      t.nome AS time_nome,
      COALESCE(SUM(r.jogos), 0)::int AS jogos,
      COALESCE(SUM(r.pontos), 0)::int AS pontos,
      COALESCE(SUM(r.vitorias), 0)::int AS vitorias,
      COALESCE(SUM(r.empates), 0)::int AS empates,
      COALESCE(SUM(r.derrotas), 0)::int AS derrotas,
      COALESCE(SUM(r.gols_pro), 0)::int AS gols_pro,
      COALESCE(SUM(r.gols_contra), 0)::int AS gols_contra,
      COALESCE(SUM(r.gols_pro - r.gols_contra), 0)::int AS saldo_gols
    FROM participantes p
    LEFT JOIN resultados r
      ON r.copa_id = p.copa_id
      AND r.grupo = p.grupo
      AND r.id_time = p.id_time
    LEFT JOIN times t
      ON t.id = p.id_time
    GROUP BY p.copa_id, p.grupo, p.id_time, t.nome
  ),

  ranking AS (
    SELECT
      *,
      ROW_NUMBER() OVER (
        PARTITION BY copa_id, grupo
        ORDER BY pontos DESC, vitorias DESC, saldo_gols DESC, gols_pro DESC, gols_contra ASC, time_nome ASC
      ) AS posicao
    FROM tabela
  )

  SELECT
    copa_id,
    grupo,
    id_time,
    time_nome,
    posicao,
    jogos,
    pontos,
    vitorias,
    empates,
    derrotas,
    gols_pro,
    gols_contra,
    saldo_gols,
    now()
  FROM ranking;
END;
$function$;

-- validar_sessao_usuario(p_usuario text, p_auth_version bigint)
CREATE OR REPLACE FUNCTION public.validar_sessao_usuario(p_usuario text, p_auth_version bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_u public.usuarios%rowtype;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (lower(coalesce(public.sessao_usuario(),'')) = lower(trim(coalesce(p_usuario,''))))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_u
    from public.usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')));

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'sessao_invalida');
  end if;

  if coalesce(v_u.senha_temporaria, false) then
    return jsonb_build_object(
      'ok', false,
      'erro', 'precisa_trocar_senha',
      'precisa_trocar_senha', true
    );
  end if;

  if p_auth_version is not null
     and p_auth_version <> coalesce(v_u.auth_version, 1) then
    return jsonb_build_object('ok', false, 'erro', 'sessao_invalida');
  end if;

  return jsonb_build_object(
    'ok', true,
    'precisa_trocar_senha', false,
    'auth_version', coalesce(v_u.auth_version, 1)
  );
end
$function$;

-- manager_abrir_rodada(p_universo uuid, p_prazo_horas numeric, p_prazo_em timestamp with time zone, p_auto_abrir boolean, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_abrir_rodada(p_universo uuid, p_prazo_horas numeric, p_prazo_em timestamp with time zone, p_auto_abrir boolean, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_prox jsonb; v_prazo timestamptz;
  v_horas numeric := coalesce(nullif(p_prazo_horas, 0), 24);
  v_id uuid;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if exists (select 1 from public.manager_rodadas
              where universo_id = p_universo and status in ('aberta', 'simulando')) then
    return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
  end if;
  v_prox := public.manager_proxima_rodada(p_universo);
  if not (v_prox ->> 'ok')::boolean then return v_prox; end if;
  v_prazo := coalesce(p_prazo_em, now() + make_interval(hours => v_horas::int,
                     mins => ((v_horas - floor(v_horas)) * 60)::int));
  if v_prazo <= now() then return jsonb_build_object('ok', false, 'erro', 'prazo_passado'); end if;
  insert into public.manager_rodadas
    (universo_id, temporada, fase, rodada, prazo_em, prazo_horas, auto_abrir_proxima, aberta_por)
  values (p_universo, (v_prox ->> 'temporada')::int, v_prox ->> 'fase',
          (v_prox ->> 'rodada')::int, v_prazo, v_horas,
          coalesce(p_auto_abrir, true), p_ator_manager_id)
  returning id into v_id;
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (p_universo, 'rodada',
    'Rodada ' || (v_prox ->> 'rodada') || ' (' || (v_prox ->> 'fase') ||
    ') aberta pra confirmação simultânea, prazo até ' ||
    to_char(v_prazo at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || '.');
  return jsonb_build_object('ok', true, 'rodada_id', v_id,
    'fase', v_prox ->> 'fase', 'rodada', (v_prox ->> 'rodada')::int, 'prazo_em', v_prazo);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
end
$function$;

-- manager_definir_janela(p_universo uuid, p_aberta boolean, p_abre_em timestamp with time zone, p_fecha_em timestamp with time zone, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_definir_janela(p_universo uuid, p_aberta boolean, p_abre_em timestamp with time zone DEFAULT NULL::timestamp with time zone, p_fecha_em timestamp with time zone DEFAULT NULL::timestamp with time zone, p_ator_manager_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_universos
     set janela_aberta = p_aberta, janela_abre_em = p_abre_em, janela_fecha_em = p_fecha_em
   where id = p_universo;
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (p_universo, 'janela',
    case when p_aberta then '🪟 Janela de transferências aberta pelo ADM.'
         else '🪟 Janela de transferências fechada pelo ADM.' end);
  return jsonb_build_object('ok', true, 'janela_aberta', public.manager_janela_aberta(p_universo));
end
$function$;

-- manager_definir_prazo_rodada(p_universo uuid, p_ator_manager_id uuid, p_prazo_horas numeric, p_prazo_em timestamp with time zone)
CREATE OR REPLACE FUNCTION public.manager_definir_prazo_rodada(p_universo uuid, p_ator_manager_id uuid, p_prazo_horas numeric DEFAULT NULL::numeric, p_prazo_em timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_horas numeric;
  v_prazo timestamptz;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if p_prazo_em is not null then
    if p_prazo_em <= now() then
      return jsonb_build_object('ok', false, 'erro', 'prazo_passado');
    end if;
    v_horas := round((extract(epoch from (p_prazo_em - now())) / 3600)::numeric, 2);
    v_prazo := p_prazo_em;
  else
    v_horas := coalesce(nullif(p_prazo_horas, 0), 24);
    if v_horas <= 0 or v_horas > 720 then
      return jsonb_build_object('ok', false, 'erro', 'prazo_invalido');
    end if;
    v_prazo := now() + make_interval(hours => v_horas::int,
                   mins => ((v_horas - floor(v_horas)) * 60)::int);
  end if;
  update public.manager_universos
     set prazo_rodada_horas = least(720, greatest(0.01, v_horas))
   where id = p_universo;
  update public.manager_rodadas
     set prazo_em = v_prazo, prazo_horas = v_horas
   where universo_id = p_universo and status = 'aberta';
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (p_universo, 'rodada',
    '⏱️ ADM definiu o prazo da rodada: gira até ' ||
    to_char(v_prazo at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') ||
    ' (' || v_horas || 'h) ou quando todos confirmarem.');
  return jsonb_build_object('ok', true, 'prazo_horas', v_horas, 'prazo_em', v_prazo);
end
$function$;

-- manager_start_rodada(p_universo uuid, p_ator_manager_id uuid, p_prazo_horas numeric, p_prazo_em timestamp with time zone)
CREATE OR REPLACE FUNCTION public.manager_start_rodada(p_universo uuid, p_ator_manager_id uuid, p_prazo_horas numeric DEFAULT NULL::numeric, p_prazo_em timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_u public.manager_universos%rowtype;
  v_r public.manager_rodadas%rowtype;
  v_jogadas int;
  v_fase text;
  v_rodada int;
  v_data date;
  v_clube record;
  v_confirmados int;
  v_humanos int;
  v_online int;
  v_solo boolean;
  v_destravada boolean := false;
  v_prazo timestamptz;
  v_horas numeric;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then return jsonb_build_object('ok', false, 'erro', 'universo'); end if;
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  -- Prazo passado neste start vira o prazo salvo da liga (ADM decide).
  if p_prazo_em is not null or p_prazo_horas is not null then
    declare v_def jsonb;
    begin
      v_def := public.manager_definir_prazo_rodada(
        p_universo, p_ator_manager_id, p_prazo_horas, p_prazo_em);
      if not (v_def ->> 'ok')::boolean then return v_def; end if;
      select * into v_u from public.manager_universos where id = p_universo;
    end;
  end if;
  v_horas := coalesce(v_u.prazo_rodada_horas, 24);
  v_prazo := coalesce(p_prazo_em,
    now() + make_interval(hours => v_horas::int,
              mins => ((v_horas - floor(v_horas)) * 60)::int));

  -- Quem dá o start está online por definição.
  insert into public.manager_presenca (universo_id, manager_usuario_id, visto_em)
  values (p_universo, p_ator_manager_id, now())
  on conflict (universo_id, manager_usuario_id)
  do update set visto_em = now();
  v_online := public.manager_tecnicos_online(p_universo);
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = p_universo and dono_manager_id is not null;
  v_solo := v_humanos <= 1 or v_online <= 1;

  perform public.manager_sincronizar_calendario(p_universo);
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);
  if v_jogadas >= 59 then
    return jsonb_build_object('ok', false, 'erro', 'temporada_encerrada');
  end if;
  select fase, rodada, data_jogo into v_fase, v_rodada, v_data
    from public.manager_calendario_anual
   where universo_id = p_universo and temporada = v_u.temporada
     and ordem = v_jogadas + 1;

  select * into v_r from public.manager_rodadas
   where universo_id = p_universo and status in ('aberta', 'simulando')
   order by aberta_em desc limit 1 for update;
  if v_r.id is not null and v_r.status = 'simulando'
     and coalesce(v_r.reivindicada_em, v_r.aberta_em) <= now() - interval '5 minutes' then
    -- Simulação abandonada no meio: destrava pra rodar de novo.
    update public.manager_rodadas
       set status = 'aberta', reivindicada_em = null
     where id = v_r.id returning * into v_r;
    v_destravada := true;
  end if;
  if v_r.id is null then
    insert into public.manager_rodadas
      (universo_id, temporada, fase, rodada, prazo_em, prazo_horas,
       auto_abrir_proxima, aberta_por)
    values (p_universo, v_u.temporada, v_fase, v_rodada,
            v_prazo, v_horas, true, p_ator_manager_id)
    returning * into v_r;
    insert into public.manager_eventos (universo_id, tipo, descricao)
    values (p_universo, 'rodada',
      '▶ Start no calendário: ' || v_fase || ' rodada ' || v_rodada ||
      ' (data do calendário ' || to_char(v_data, 'DD/MM/YYYY') ||
      ' é referência, não trava).');
  elsif v_r.status = 'aberta'
        and (p_prazo_em is not null or p_prazo_horas is not null) then
    update public.manager_rodadas
       set prazo_em = v_prazo, prazo_horas = v_horas
     where id = v_r.id returning * into v_r;
  end if;

  -- O start já confirma o clube do ADM com a escalação salva.
  select id, formacao, tatica into v_clube
    from public.manager_clubes
   where universo_id = p_universo and dono_manager_id = p_ator_manager_id
   limit 1;
  if v_clube.id is not null and v_r.status = 'aberta' then
    insert into public.manager_confirmacoes
      (rodada_id, clube_id, manager_usuario_id, formacao, tatica)
    values (v_r.id, v_clube.id, p_ator_manager_id,
            coalesce(v_clube.formacao, '4-4-2'), coalesce(v_clube.tatica, 'equilibrada'))
    on conflict (rodada_id, clube_id) do update
      set formacao = excluded.formacao, tatica = excluded.tatica,
          confirmado_em = now();
  end if;

  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = v_r.id;

  -- Solo online: simula na hora, ignorando a data do calendário e o
  -- prazo — prazo vencido no ato libera a reivindicação do cliente.
  if v_solo and v_r.status = 'aberta' then
    update public.manager_rodadas set prazo_em = now()
     where id = v_r.id returning * into v_r;
  end if;

  return jsonb_build_object('ok', true, 'rodada_id', v_r.id,
    'fase', v_r.fase, 'rodada', v_r.rodada, 'data_jogo', v_data,
    'ordem', v_jogadas + 1, 'confirmados', v_confirmados,
    'total_humanos', v_humanos, 'tecnicos_online', v_online,
    'solo_online', v_solo, 'destravada', v_destravada,
    'pronta', v_solo or v_humanos = 0 or v_confirmados >= v_humanos,
    'prazo_em', v_r.prazo_em, 'prazo_horas', v_horas);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
end
$function$;

-- manager_registrar_presenca(p_universo uuid, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_registrar_presenca(p_universo uuid, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_online int;
  v_clubes jsonb;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id())) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not exists (select 1 from public.manager_usuarios where id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'usuario');
  end if;
  insert into public.manager_presenca (universo_id, manager_usuario_id, visto_em)
  values (p_universo, p_ator_manager_id, now())
  on conflict (universo_id, manager_usuario_id)
  do update set visto_em = now();

  select count(distinct p.manager_usuario_id),
         coalesce(jsonb_agg(distinct c.id), '[]'::jsonb)
    into v_online, v_clubes
  from public.manager_presenca p
  join public.manager_clubes c
    on c.universo_id = p.universo_id
   and c.dono_manager_id = p.manager_usuario_id
  where p.universo_id = p_universo
    and p.visto_em > now() - interval '90 seconds';

  return jsonb_build_object(
    'ok', true,
    'online', coalesce(v_online, 0),
    'clubes_online', coalesce(v_clubes, '[]'::jsonb)
  );
end
$function$;

-- manager_cancelar_rodada(p_rodada uuid, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_cancelar_rodada(p_rodada uuid, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_universo uuid;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_rodadas rd where rd.id=p_rodada and public.pode_universo_manager(rd.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select universo_id into v_universo from public.manager_rodadas where id = p_rodada;
  if v_universo is null or not public.manager_pode_administrar(v_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_rodadas set status = 'cancelada'
   where id = p_rodada and status = 'aberta';
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada_fechada'); end if;
  return jsonb_build_object('ok', true);
end
$function$;

-- manager_concluir_rodada(p_rodada uuid, p_jornal text, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_concluir_rodada(p_rodada uuid, p_jornal text, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_prox jsonb;
  v_nova_id uuid;
  v_horas numeric;
  v_ordem int;
  v_data date;
  v_data_anterior date;
  v_dia5 date;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_rodadas rd where rd.id=p_rodada and public.pode_universo_manager(rd.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada'); end if;
  if v_r.status = 'simulada' then
    return jsonb_build_object('ok', true, 'ja_simulada', true);
  end if;
  update public.manager_rodadas
     set status = 'simulada', simulada_em = now(), jornal = p_jornal
   where id = p_rodada;
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (v_r.universo_id, 'jornal', coalesce(p_jornal, 'Rodada simulada.'));
  -- Contador do universo avança aqui, na mesma transação: concluir a
  -- rodada e ficar com o calendário parado na mesma data não acontece
  -- mais, mesmo se o cliente cair logo depois desta chamada.
  if v_r.fase = 'estadual' and v_r.rodada >= 21 then
    update public.manager_universos
       set fase_atual = 'nacional', rodada_fase = 0
     where id = v_r.universo_id;
  elsif v_r.fase = 'estadual' then
    update public.manager_universos
       set rodada_fase = greatest(coalesce(rodada_fase, 0), v_r.rodada)
     where id = v_r.universo_id;
  else
    update public.manager_universos
       set rodada_atual = greatest(coalesce(rodada_atual, 0), v_r.rodada),
           rodada_fase = greatest(coalesce(rodada_fase, 0), v_r.rodada)
     where id = v_r.universo_id;
  end if;
  -- Folha do dia 5 cruzado entre a data anterior e a data desta
  -- rodada do calendário anual. Idempotente (índice único por
  -- clube/mês): o cliente também tenta e não cobra duas vezes.
  v_ordem := case when v_r.fase = 'estadual' then v_r.rodada
                  else 21 + v_r.rodada end;
  select data_jogo into v_data
    from public.manager_calendario_anual
   where universo_id = v_r.universo_id and temporada = v_r.temporada
     and ordem = v_ordem;
  select data_jogo into v_data_anterior
    from public.manager_calendario_anual
   where universo_id = v_r.universo_id and temporada = v_r.temporada
     and ordem = v_ordem - 1;
  if v_data is not null then
    v_dia5 := date_trunc('month', v_data)::date + 4;
    if v_dia5 <= v_data
       and (v_data_anterior is null or v_dia5 > v_data_anterior) then
      perform public.manager_pagar_folha(
        v_r.universo_id, to_char(v_dia5, 'YYYY-MM'), v_data);
    end if;
  end if;
  if v_r.auto_abrir_proxima then
    v_prox := public.manager_proxima_rodada(v_r.universo_id);
    select coalesce(prazo_rodada_horas, v_r.prazo_horas, 24) into v_horas
      from public.manager_universos where id = v_r.universo_id;
    if (v_prox ->> 'ok')::boolean
       and not (v_prox ->> 'fase' = 'nacional' and (v_prox ->> 'rodada')::int > 38)
       and not (v_prox ->> 'fase' = 'estadual' and (v_prox ->> 'rodada')::int > 21) then
      insert into public.manager_rodadas
        (universo_id, temporada, fase, rodada, prazo_em, prazo_horas,
         auto_abrir_proxima, aberta_por)
      values (v_r.universo_id, (v_prox ->> 'temporada')::int, v_prox ->> 'fase',
              (v_prox ->> 'rodada')::int,
              now() + make_interval(hours => v_horas::int,
                      mins => ((v_horas - floor(v_horas)) * 60)::int),
              v_horas, true, v_r.aberta_por)
      returning id into v_nova_id;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'proxima_rodada_id', v_nova_id,
    'proxima_fase', v_prox ->> 'fase',
    'proxima_rodada', nullif(v_prox ->> 'rodada', '')::int);
exception when unique_violation then
  return jsonb_build_object('ok', true, 'proxima_rodada_id', null);
end
$function$;

-- manager_liberar_simulacao(p_rodada uuid, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_liberar_simulacao(p_rodada uuid, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_r public.manager_rodadas%rowtype;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_rodadas rd where rd.id=p_rodada and public.pode_universo_manager(rd.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not exists (select 1 from public.manager_usuarios where id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_login_manager');
  end if;
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada'); end if;
  if v_r.status = 'simulando' then
    update public.manager_rodadas
       set status = 'aberta', reivindicada_em = null
     where id = p_rodada;
  end if;
  return jsonb_build_object('ok', true, 'status',
    case when v_r.status = 'simulando' then 'aberta' else v_r.status end);
end
$function$;

-- manager_reivindicar_simulacao(p_rodada uuid, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_reivindicar_simulacao(p_rodada uuid, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_u public.manager_universos%rowtype;
  v_confirmados int;
  v_humanos int;
  v_online int;
  v_jogos int;
  v_contador int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_rodadas rd where rd.id=p_rodada and public.pode_universo_manager(rd.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not exists (select 1 from public.manager_usuarios where id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_login_manager');
  end if;
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada'); end if;
  if v_r.status = 'simulada' then
    return jsonb_build_object('ok', false, 'erro', 'ja_simulada');
  end if;
  -- Recuperação: rodada abandonada (cliente caiu depois de gravar os
  -- jogos, antes de concluir) NÃO re-simula. Jogos da rodada no banco
  -- + contador atrás = conclui e abre a próxima. Estadual conta jogo
  -- fora da 'liga'; nacional conta a 'liga' (rodada estadual e
  -- nacional dividem o mesmo número na temporada).
  select * into v_u from public.manager_universos where id = v_r.universo_id;
  v_contador := case when v_r.fase = 'estadual'
                     then coalesce(v_u.rodada_fase, 0)
                     else coalesce(v_u.rodada_atual, 0) end;
  if v_contador < v_r.rodada
     and (v_r.status = 'aberta'
          or v_r.reivindicada_em is null
          or v_r.reivindicada_em < now() - interval '2 minutes') then
    select count(*) into v_jogos
      from public.manager_jogos
     where universo_id = v_r.universo_id
       and temporada = v_r.temporada
       and rodada = v_r.rodada
       and ((v_r.fase = 'estadual' and competicao <> 'liga')
         or (v_r.fase <> 'estadual' and competicao = 'liga'));
    if v_jogos >= 20 then
      perform public.manager_concluir_rodada(
        p_rodada,
        '📰 Jornal da rodada — ' ||
          case when v_r.fase = 'estadual' then 'Estaduais' else 'Brasileiro' end ||
          ', rodada ' || v_r.rodada || ': ' || v_jogos ||
          ' jogos já estavam gravados; a rodada foi concluída sem repetir.',
        p_ator_manager_id);
      return jsonb_build_object('ok', false, 'erro', 'ja_simulada',
        'recuperada', true, 'jogos', v_jogos);
    end if;
  end if;
  insert into public.manager_presenca (universo_id, manager_usuario_id, visto_em)
  values (v_r.universo_id, p_ator_manager_id, now())
  on conflict (universo_id, manager_usuario_id)
  do update set visto_em = now();
  v_online := public.manager_tecnicos_online(v_r.universo_id);
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = v_r.universo_id and dono_manager_id is not null;
  -- Simulação abandonada sem jogos gravados: retoma depois de 5 min,
  -- ou na hora se o ator é o único técnico online / único humano.
  if v_r.status = 'simulando'
     and v_r.reivindicada_em > now() - interval '5 minutes'
     and v_online > 1 and v_humanos > 1 then
    return jsonb_build_object('ok', false, 'erro', 'simulando');
  end if;
  if v_r.status not in ('aberta', 'simulando') then
    return jsonb_build_object('ok', false, 'erro', 'rodada_fechada');
  end if;
  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = p_rodada;
  if now() <= v_r.prazo_em and v_humanos > 1 and v_online > 1
     and v_confirmados < v_humanos then
    return jsonb_build_object('ok', false, 'erro', 'aguardando',
      'confirmados', v_confirmados, 'total_humanos', v_humanos,
      'tecnicos_online', v_online);
  end if;
  update public.manager_rodadas
     set status = 'simulando', reivindicada_em = now()
   where id = p_rodada;
  return jsonb_build_object('ok', true, 'fase', v_r.fase, 'rodada', v_r.rodada,
    'confirmados', v_confirmados, 'total_humanos', v_humanos,
    'tecnicos_online', v_online);
end
$function$;

-- manager_confirmar_pronto(p_rodada uuid, p_clube uuid, p_formacao text, p_tatica text, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_confirmar_pronto(p_rodada uuid, p_clube uuid, p_formacao text, p_tatica text, p_ator_manager_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_confirmados int;
  v_humanos int;
  v_titulares jsonb;
  v_reservas jsonb;
  v_substituicoes jsonb;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and (public.eh_criador_manager() or exists (select 1 from public.manager_clubes c where c.id=p_clube and c.dono_manager_id=public.sessao_manager_id())))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found or v_r.status <> 'aberta' then
    return jsonb_build_object('ok', false, 'erro', 'rodada_fechada');
  end if;
  if now() > v_r.prazo_em then
    return jsonb_build_object('ok', false, 'erro', 'prazo_vencido');
  end if;
  if not exists (select 1 from public.manager_clubes
                  where id = p_clube and universo_id = v_r.universo_id
                    and dono_manager_id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'clube_nao_e_seu');
  end if;
  if p_formacao not in ('4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2')
     or p_tatica not in ('defensiva', 'equilibrada', 'ofensiva', 'pressao_total') then
    return jsonb_build_object('ok', false, 'erro', 'escalacao_invalida');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'jogador_id', e.id, 'posicao', e.posicao_escalacao)
           order by e.posicao_escalacao), '[]'::jsonb)
    into v_titulares
    from public.manager_elencos e
   where e.clube_id = p_clube and e.titular;
  select coalesce(jsonb_agg(e.id), '[]'::jsonb) into v_reservas
    from public.manager_elencos e
   where e.clube_id = p_clube and e.reserva;
  select coalesce(substituicoes, '[]'::jsonb) into v_substituicoes
    from public.manager_clubes where id = p_clube;
  insert into public.manager_confirmacoes
    (rodada_id, clube_id, manager_usuario_id, formacao, tatica, titulares, reservas, substituicoes)
  values (p_rodada, p_clube, p_ator_manager_id, p_formacao, p_tatica, v_titulares, v_reservas, v_substituicoes)
  on conflict (rodada_id, clube_id) do update
    set formacao = excluded.formacao, tatica = excluded.tatica,
        titulares = excluded.titulares, reservas = excluded.reservas,
        substituicoes = excluded.substituicoes,
        manager_usuario_id = excluded.manager_usuario_id,
        confirmado_em = now();
  update public.manager_clubes
     set formacao = p_formacao, tatica = p_tatica
   where id = p_clube;
  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = p_rodada;
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = v_r.universo_id and dono_manager_id is not null;
  return jsonb_build_object('ok', true, 'confirmados', v_confirmados,
    'total_humanos', v_humanos,
    'pronta', v_humanos = 0 or v_confirmados >= v_humanos);
end
$function$;

-- manager_salvar_escalacao(p_clube uuid, p_ator_manager_id uuid, p_formacao text, p_tatica text, p_titulares jsonb, p_reservas jsonb, p_substituicoes jsonb)
CREATE OR REPLACE FUNCTION public.manager_salvar_escalacao(p_clube uuid, p_ator_manager_id uuid, p_formacao text, p_tatica text, p_titulares jsonb, p_reservas jsonb, p_substituicoes jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_slots text[];
  v_tit_ids uuid[];
  v_res_ids uuid[];
  v_forca int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and (public.eh_criador_manager() or exists (select 1 from public.manager_clubes c where c.id=p_clube and c.dono_manager_id=public.sessao_manager_id())))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not exists (select 1 from public.manager_clubes
                  where id = p_clube and dono_manager_id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'clube_nao_e_seu');
  end if;
  if p_tatica not in ('defensiva', 'equilibrada', 'ofensiva', 'pressao_total') then
    return jsonb_build_object('ok', false, 'erro', 'tatica_invalida');
  end if;
  v_slots := case p_formacao
    when '4-4-2'   then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','ATA','ATA']
    when '4-3-3'   then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PE','ATA','PD']
    when '3-5-2'   then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','MEI','LE','ATA','ATA']
    when '4-2-3-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','VOL','PE','MEI','PD','ATA']
    when '5-3-2'   then array['GOL','LD','ZAG','ZAG','ZAG','LE','VOL','MC','MEI','ATA','ATA']
    when '3-4-3'   then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','LE','PE','ATA','PD']
    when '4-1-4-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MC','MC','PD','ATA']
    when '4-5-1'   then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MC','MEI','PD','ATA']
    when '5-4-1'   then array['GOL','LD','ZAG','ZAG','ZAG','LE','PE','VOL','MC','PD','ATA']
    when '3-4-2-1' then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','LE','MEI','MEI','ATA']
    when '4-4-1-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','MEI','ATA']
    when '4-3-1-2' then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','ATA','ATA']
    when '4-1-3-2' then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MEI','PD','ATA','ATA']
    else null end;
  if v_slots is null then
    return jsonb_build_object('ok', false, 'erro', 'formacao_invalida');
  end if;
  if jsonb_typeof(p_titulares) <> 'array' or jsonb_array_length(p_titulares) <> 11 then
    return jsonb_build_object('ok', false, 'erro', 'titulares_11');
  end if;
  if jsonb_typeof(p_reservas) <> 'array' or jsonb_array_length(p_reservas) > 12 then
    return jsonb_build_object('ok', false, 'erro', 'reservas_max_12');
  end if;

  select array_agg((t ->> 'jogador_id')::uuid) into v_tit_ids
    from jsonb_array_elements(p_titulares) t;
  select coalesce(array_agg(r::uuid), '{}') into v_res_ids
    from jsonb_array_elements_text(p_reservas) r;

  -- Sem repetir jogador (titular x titular, titular x reserva, reserva x reserva).
  if (select count(*) from unnest(v_tit_ids || v_res_ids)) <>
     (select count(distinct x) from unnest(v_tit_ids || v_res_ids) x) then
    return jsonb_build_object('ok', false, 'erro', 'jogador_repetido');
  end if;
  -- Todo mundo é do elenco deste clube.
  if exists (select 1 from unnest(v_tit_ids || v_res_ids) x
              where not exists (select 1 from public.manager_elencos e
                                 where e.id = x and e.clube_id = p_clube)) then
    return jsonb_build_object('ok', false, 'erro', 'jogador_fora_do_elenco');
  end if;
  -- Posições dos slots batem com a formação (multiconjunto) e cada
  -- jogador é compatível com o slot dele; exatamente 1 goleiro.
  if (select array_agg(p order by p) from (
        select t ->> 'posicao' as p from jsonb_array_elements(p_titulares) t) s)
     is distinct from (select array_agg(p order by p) from unnest(v_slots) p) then
    return jsonb_build_object('ok', false, 'erro', 'posicoes_da_formacao');
  end if;
  if exists (select 1 from jsonb_array_elements(p_titulares) t
              join public.manager_elencos e on e.id = (t ->> 'jogador_id')::uuid
             where public.manager_penalidade_posicao(e.posicao, t ->> 'posicao') is null) then
    return jsonb_build_object('ok', false, 'erro', 'posicao_incompativel');
  end if;
  if (select count(*) from public.manager_elencos e
       where e.id = any(v_tit_ids) and e.posicao = 'GOL') <> 1 then
    return jsonb_build_object('ok', false, 'erro', 'um_goleiro');
  end if;

  -- Substituições planejadas: até 5, sai titular, entra reserva,
  -- ninguém entra/sai duas vezes, minuto entre 1 e 90.
  if p_substituicoes is null then p_substituicoes := '[]'::jsonb; end if;
  if jsonb_typeof(p_substituicoes) <> 'array'
     or jsonb_array_length(p_substituicoes) > 5 then
    return jsonb_build_object('ok', false, 'erro', 'substituicoes_max_5');
  end if;
  if exists (select 1 from jsonb_array_elements(p_substituicoes) x
              where (x ->> 'sai_id')::uuid <> all(v_tit_ids)
                 or (x ->> 'entra_id')::uuid <> all(v_res_ids)
                 or coalesce((x ->> 'minuto')::int, 0) not between 1 and 90) then
    return jsonb_build_object('ok', false, 'erro', 'substituicao_invalida');
  end if;
  if (select count(*) from jsonb_array_elements(p_substituicoes))
     <> (select count(distinct x ->> 'sai_id') from jsonb_array_elements(p_substituicoes) x)
     or (select count(*) from jsonb_array_elements(p_substituicoes))
     <> (select count(distinct x ->> 'entra_id') from jsonb_array_elements(p_substituicoes) x) then
    return jsonb_build_object('ok', false, 'erro', 'substituicao_repetida');
  end if;

  update public.manager_elencos
     set titular = false, reserva = false, posicao_escalacao = null
   where clube_id = p_clube;
  update public.manager_elencos e
     set titular = true, posicao_escalacao = t ->> 'posicao'
    from jsonb_array_elements(p_titulares) t
   where e.id = (t ->> 'jogador_id')::uuid;
  update public.manager_elencos set reserva = true
   where id = any(v_res_ids);

  select round(avg(e.overall - public.manager_penalidade_posicao(e.posicao, e.posicao_escalacao)))::int
    into v_forca
    from public.manager_elencos e
   where e.clube_id = p_clube and e.titular;

  update public.manager_clubes
     set formacao = p_formacao, tatica = p_tatica, forca = v_forca,
         substituicoes = p_substituicoes
   where id = p_clube;

  return jsonb_build_object('ok', true, 'forca', v_forca,
    'titulares', 11, 'reservas', coalesce(array_length(v_res_ids, 1), 0),
    'substituicoes', jsonb_array_length(p_substituicoes));
end
$function$;

-- manager_criar_liga(p_nome text, p_ator uuid)
CREATE OR REPLACE FUNCTION public.manager_criar_liga(p_nome text, p_ator uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '180s'
AS $function$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_modelo uuid;
  v_novo uuid;
  v_temporada int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator is not distinct from public.sessao_manager_id())) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not exists (select 1 from public.manager_usuarios where id = p_ator) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if length(v_nome) < 3 then return jsonb_build_object('ok', false, 'erro', 'nome_curto'); end if;
  if exists (select 1 from public.manager_universos where lower(nome) = lower(v_nome)) then
    return jsonb_build_object('ok', false, 'erro', 'liga_existe');
  end if;
  select id, temporada into v_modelo, v_temporada
    from public.manager_universos where nome = 'Brasil' limit 1;
  if v_modelo is null then return jsonb_build_object('ok', false, 'erro', 'sem_modelo'); end if;

  insert into public.manager_universos
    (nome, temporada, rodada_atual, status, fase_atual, rodada_fase,
     janela_aberta, criado_por_manager, descricao)
  values (v_nome, v_temporada, 0, 'ativo', 'estadual', 0, false, p_ator,
          'Liga criada no ProLiga Manager: calendário real, clubes reais.')
  returning id into v_novo;

  insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
  select v_novo, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio
    from public.manager_competicoes where universo_id = v_modelo;

  create temp table _mapa_clubes (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_clubes (antigo, novo)
  select id, gen_random_uuid() from public.manager_clubes where universo_id = v_modelo;

  insert into public.manager_clubes
    (id, universo_id, nome, divisao, forca, caixa, moral_torcida, moral_elenco,
     formacao, tatica, dono_usuario, aberto_humano, assumido_em, dono_manager_id, uf, divisao_regional, pais, liga_pais)
  select m.novo, v_novo, c.nome, c.divisao, c.forca, c.caixa, 50, 50,
         c.formacao, c.tatica, null, true, null, null, c.uf, c.divisao_regional, c.pais, c.liga_pais
    from public.manager_clubes c join _mapa_clubes m on m.antigo = c.id
   where c.universo_id = v_modelo;

  create temp table _mapa_jogadores (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_jogadores (antigo, novo)
  select id, gen_random_uuid() from public.manager_elencos where universo_id = v_modelo;

  insert into public.manager_elencos
    (id, universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
     setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
     origem_tipo, titular, gols_temporada, reserva, posicao_escalacao)
  select mj.novo, v_novo, mc.novo, e.fonte, e.base_jogador_id, e.nome, e.nome_chave,
         e.posicao, e.setor, e.overall, e.nacionalidade, e.valor, e.salario,
         e.imagem_url, e.clube_origem, e.origem_tipo, e.titular, 0,
         e.reserva, e.posicao_escalacao
    from public.manager_elencos e
    join _mapa_clubes mc on mc.antigo = e.clube_id
    join _mapa_jogadores mj on mj.antigo = e.id
   where e.universo_id = v_modelo;

  insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
  select v_novo, mj.novo, mc.novo, 100
    from public.manager_direitos d
    join _mapa_jogadores mj on mj.antigo = d.jogador_id
    join _mapa_clubes mc on mc.antigo = d.clube_id
   where d.universo_id = v_modelo and d.percentual = 100;

  insert into public.manager_clube_competicoes
    (universo_id, clube_id, competicao, temporada, status, criterio, fase_entrada)
  select v_novo, mc.novo, cc.competicao, cc.temporada, cc.status, cc.criterio, cc.fase_entrada
    from public.manager_clube_competicoes cc
    join _mapa_clubes mc on mc.antigo = cc.clube_id
   where cc.universo_id = v_modelo;

  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (v_novo, 'liga', 'Liga ' || v_nome || ' criada: temporada começa pelos estaduais.');
  return jsonb_build_object('ok', true, 'universo_id', v_novo, 'nome', v_nome);
end
$function$;

-- manager_criar_liga_com_clube(p_nome text, p_ator uuid, p_clube_modelo_id uuid)
CREATE OR REPLACE FUNCTION public.manager_criar_liga_com_clube(p_nome text, p_ator uuid, p_clube_modelo_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '180s'
AS $function$
declare
  v_resultado jsonb;
  v_universo uuid;
  v_modelo record;
  v_clube uuid;
  v_usuario text;
  v_nome_tecnico text;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator is not distinct from public.sessao_manager_id())) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select usuario, nome into v_usuario, v_nome_tecnico
    from public.manager_usuarios where id = p_ator;
  if v_usuario is null then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  select c.* into v_modelo
    from public.manager_clubes c
    join public.manager_universos u on u.id = c.universo_id
   where c.id = p_clube_modelo_id and u.nome = 'Brasil';
  if v_modelo.id is null then
    return jsonb_build_object('ok', false, 'erro', 'clube_invalido');
  end if;

  v_resultado := public.manager_criar_liga(p_nome, p_ator);
  if coalesce((v_resultado->>'ok')::boolean, false) is not true then
    return v_resultado;
  end if;
  v_universo := (v_resultado->>'universo_id')::uuid;

  -- O clone do clube escolhido: mesmo nome, país, liga e divisão.
  select id into v_clube
    from public.manager_clubes
   where universo_id = v_universo
     and nome = v_modelo.nome
     and coalesce(pais, 'Brasil') = coalesce(v_modelo.pais, 'Brasil')
     and coalesce(liga_pais, '') = coalesce(v_modelo.liga_pais, '')
     and divisao = v_modelo.divisao
   order by id
   limit 1;
  if v_clube is null then
    raise exception 'clube_escolhido_nao_clonado';
  end if;

  update public.manager_clubes
     set dono_manager_id = p_ator, dono_usuario = v_usuario,
         assumido_em = now(), aberto_humano = true
   where id = v_clube;

  update public.manager_universos
     set temporada = 2026, rodada_atual = 0, fase_atual = 'estadual',
         rodada_fase = 0, data_inicio = date '2026-01-01',
         data_atual = date '2026-01-01'
   where id = v_universo;

  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (v_universo, v_clube, 'assumiu',
          coalesce(v_nome_tecnico, v_usuario) || ' assumiu o ' || v_modelo.nome ||
          ' em 01/01/2026, no pontapé inicial da temporada.');

  return jsonb_build_object(
    'ok', true, 'universo_id', v_universo, 'nome', v_resultado->>'nome',
    'clube_id', v_clube, 'clube_nome', v_modelo.nome,
    'data_inicio', '2026-01-01', 'temporada', 2026);
end
$function$;

-- manager_criar_proposta(p_jogador uuid, p_comprador uuid, p_valor numeric, p_percentual integer, p_ator_manager_id uuid, p_origem text)
CREATE OR REPLACE FUNCTION public.manager_criar_proposta(p_jogador uuid, p_comprador uuid, p_valor numeric, p_percentual integer, p_ator_manager_id uuid DEFAULT NULL::uuid, p_origem text DEFAULT 'humano'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  j record; comprador record; socio_pct int; nova_id uuid;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.manager_elencos e where e.id=p_jogador and public.pode_universo_manager(e.universo_id)) and (coalesce(p_origem,'humano') <> 'humano' or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_clubes c where c.id=p_comprador and c.dono_manager_id=public.sessao_manager_id()))))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into j from public.manager_elencos where id = p_jogador;
  if not found then return jsonb_build_object('ok', false, 'erro', 'jogador_nao_encontrado'); end if;
  select * into comprador from public.manager_clubes where id = p_comprador;
  if not found or comprador.universo_id <> j.universo_id then
    return jsonb_build_object('ok', false, 'erro', 'comprador_invalido');
  end if;
  if not public.manager_janela_aberta(j.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  if j.clube_id = p_comprador then
    return jsonb_build_object('ok', false, 'erro', 'jogador_ja_e_do_clube');
  end if;
  if p_origem = 'humano' and (p_ator_manager_id is null or comprador.dono_manager_id <> p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if comprador.caixa < p_valor then
    return jsonb_build_object('ok', false, 'erro', 'caixa_insuficiente');
  end if;
  select coalesce(max(percentual),0) into socio_pct from public.manager_direitos
   where jogador_id = j.id and clube_id not in (j.clube_id, p_comprador);
  if socio_pct > 0 and p_percentual <= socio_pct then
    return jsonb_build_object('ok', false, 'erro', 'fatia_menor_que_socio',
                              'percentual_socio', socio_pct);
  end if;
  if exists (select 1 from public.manager_propostas
              where jogador_id = j.id and clube_comprador_id = p_comprador
                and status = 'pendente') then
    return jsonb_build_object('ok', false, 'erro', 'proposta_ja_pendente');
  end if;
  insert into public.manager_propostas (
    universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
    aguardando_clube_id, valor, percentual, origem, criado_por_manager_id, motivo)
  values (j.universo_id, j.id, p_comprador, j.clube_id, j.clube_id,
          p_valor, p_percentual, p_origem, p_ator_manager_id,
          format('%s propôs R$ %s mi por %s%% de %s.',
                 comprador.nome, trim(to_char(p_valor,'FM999990.0')), p_percentual, j.nome))
  returning id into nova_id;
  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (j.universo_id, p_comprador, 'proposta',
    format('📨 %s propôs R$ %s mi por %s%% de %s.',
           comprador.nome, trim(to_char(p_valor,'FM999990.0')), p_percentual, j.nome));
  -- Vendedor máquina responde na hora.
  return jsonb_build_object('ok', true, 'proposta_id', nova_id)
         || public.manager_decidir_maquina(nova_id);
end $function$;

-- manager_responder_proposta(p_proposta uuid, p_acao text, p_valor numeric, p_percentual integer, p_ator_manager_id uuid)
CREATE OR REPLACE FUNCTION public.manager_responder_proposta(p_proposta uuid, p_acao text, p_valor numeric DEFAULT NULL::numeric, p_percentual integer DEFAULT NULL::integer, p_ator_manager_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  p record; aguardando record; j record; nova_id uuid; outro uuid;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (p_ator_manager_id is not distinct from public.sessao_manager_id() and exists (select 1 from public.manager_propostas pr join public.manager_clubes c on c.id=pr.aguardando_clube_id where pr.id=p_proposta and (c.dono_manager_id=public.sessao_manager_id() or public.eh_criador_manager())))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into p from public.manager_propostas where id = p_proposta;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  if not public.manager_janela_aberta(p.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  select * into aguardando from public.manager_clubes where id = p.aguardando_clube_id;
  if p_ator_manager_id is null or aguardando.dono_manager_id <> p_ator_manager_id then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id;
  if p_acao = 'aceitar' then
    return public.manager_executar_transferencia(p.id);
  elsif p_acao = 'recusar' then
    update public.manager_propostas set status='recusada', respondido_em=now(),
      motivo = format('%s recusou a proposta.', aguardando.nome) where id = p.id;
    insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
    values (p.universo_id, p.aguardando_clube_id, 'proposta',
      format('🚫 %s recusou R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p.valor,'FM999990.0')), p.percentual, j.nome));
    return jsonb_build_object('ok', true, 'status', 'recusada');
  elsif p_acao = 'contraproposta' then
    if p_valor is null or p_valor <= 0 then
      return jsonb_build_object('ok', false, 'erro', 'valor_invalido');
    end if;
    outro := case when p.aguardando_clube_id = p.clube_vendedor_id
                  then p.clube_comprador_id else p.clube_vendedor_id end;
    update public.manager_propostas set status='contraproposta', respondido_em=now()
     where id = p.id;
    insert into public.manager_propostas (
      universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
      aguardando_clube_id, valor, percentual, origem, rodada_negociacao,
      criado_por_manager_id, motivo)
    values (p.universo_id, p.jogador_id, p.clube_comprador_id, p.clube_vendedor_id,
      outro, p_valor, coalesce(p_percentual, p.percentual), 'humano',
      p.rodada_negociacao + 1, p_ator_manager_id,
      format('%s contrapropôs R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p_valor,'FM999990.0')),
             coalesce(p_percentual, p.percentual), j.nome))
    returning id into nova_id;
    insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
    values (p.universo_id, p.aguardando_clube_id, 'proposta',
      format('↩️ %s contrapropôs R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p_valor,'FM999990.0')),
             coalesce(p_percentual, p.percentual), j.nome));
    -- Outro lado máquina responde na hora.
    return jsonb_build_object('ok', true, 'proposta_id', nova_id)
           || public.manager_decidir_maquina(nova_id);
  end if;
  return jsonb_build_object('ok', false, 'erro', 'acao_invalida');
end $function$;

-- manager_gerar_calendario_anual(p_universo uuid, p_temporada integer)
CREATE OR REPLACE FUNCTION public.manager_gerar_calendario_anual(p_universo uuid, p_temporada integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_temporada int;
  v_jogadas int;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select coalesce(p_temporada, temporada) into v_temporada
    from public.manager_universos where id = p_universo;
  if v_temporada is null then
    return jsonb_build_object('ok', false, 'erro', 'universo');
  end if;
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);

  insert into public.manager_calendario_anual
    (universo_id, temporada, ordem, fase, rodada, data_jogo, titulo, competicoes, status)
  select
    p_universo, v_temporada, ordem,
    case when ordem <= 21 then 'estadual' else 'nacional' end,
    case when ordem <= 21 then ordem else ordem - 21 end,
    case when ordem <= 21
      then make_date(v_temporada, 1, 10) + (ordem - 1) * 4
      else make_date(v_temporada, 4, 4) + (ordem - 22) * 7 end,
    case when ordem <= 21
      then 'Estaduais · rodada ' || ordem
      else 'Brasileiro · rodada ' || (ordem - 21) end,
    case
      when ordem <= 21 then
        '["Estaduais (todas as divisões regionais)"]'::jsonb ||
        case ordem
          when 4 then '["Libertadores · 1ª fase preliminar (ida) (vaga a definir)"]'::jsonb
          when 6 then '["Libertadores · 1ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          when 8 then '["Libertadores · 2ª fase preliminar (ida) (vaga a definir)"]'::jsonb
          when 10 then '["Libertadores · 2ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          when 12 then '["Libertadores · 3ª fase preliminar (ida) (vaga a definir)", "Sul-Americana · 1ª fase (vaga a definir)"]'::jsonb
          when 14 then '["Libertadores · 3ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          else '[]'::jsonb end
      else
        '["Brasileirão Séries A, B, C e D"]'::jsonb ||
        case ordem - 21
          when 2 then '["Copa do Brasil · 1ª fase", "Libertadores · fase de grupos 1", "Sul-Americana · fase de grupos 1"]'::jsonb
          when 4 then '["Copa do Brasil · 2ª fase (vaga a definir)", "Libertadores · fase de grupos 2", "Sul-Americana · fase de grupos 2"]'::jsonb
          when 6 then '["Libertadores · fase de grupos 3", "Sul-Americana · fase de grupos 3"]'::jsonb
          when 8 then '["Copa do Brasil · 3ª fase (ida) (vaga a definir)", "Libertadores · fase de grupos 4", "Sul-Americana · fase de grupos 4"]'::jsonb
          when 10 then '["Copa do Brasil · 3ª fase (volta) (vaga a definir)", "Libertadores · fase de grupos 5", "Sul-Americana · fase de grupos 5"]'::jsonb
          when 12 then '["Libertadores · fase de grupos 6", "Sul-Americana · fase de grupos 6"]'::jsonb
          when 14 then '["Copa do Brasil · oitavas (ida) (vaga a definir)"]'::jsonb
          when 16 then '["Copa do Brasil · oitavas (volta) (vaga a definir)"]'::jsonb
          when 18 then '["Sul-Americana · playoffs (ida) (vaga a definir)"]'::jsonb
          when 20 then '["Copa do Brasil · quartas (ida) (vaga a definir)", "Sul-Americana · playoffs (volta) (vaga a definir)"]'::jsonb
          when 22 then '["Copa do Brasil · quartas (volta) (vaga a definir)", "Libertadores · oitavas (ida) (vaga a definir)", "Sul-Americana · oitavas (ida) (vaga a definir)"]'::jsonb
          when 24 then '["Libertadores · oitavas (volta) (vaga a definir)", "Sul-Americana · oitavas (volta) (vaga a definir)"]'::jsonb
          when 26 then '["Copa do Brasil · semifinal (ida) (vaga a definir)", "Libertadores · quartas (ida) (vaga a definir)", "Sul-Americana · quartas (ida) (vaga a definir)"]'::jsonb
          when 28 then '["Copa do Brasil · semifinal (volta) (vaga a definir)", "Libertadores · quartas (volta) (vaga a definir)", "Sul-Americana · quartas (volta) (vaga a definir)"]'::jsonb
          when 30 then '["Libertadores · semifinal (ida) (vaga a definir)", "Sul-Americana · semifinal (ida) (vaga a definir)"]'::jsonb
          when 32 then '["Copa do Brasil · final (ida) (vaga a definir)", "Libertadores · semifinal (volta) (vaga a definir)", "Sul-Americana · semifinal (volta) (vaga a definir)"]'::jsonb
          when 34 then '["Copa do Brasil · final (volta) (vaga a definir)", "Sul-Americana · final (vaga a definir)"]'::jsonb
          when 36 then '["Libertadores · final (vaga a definir)"]'::jsonb
          else '[]'::jsonb end
    end ||
    '["Ligas sul-americanas e do mundo (rodada da liga de cada país)", "Continentais UEFA/AFC/CAF/Concacaf/OFC e Intercontinental FIFA nas suas datas (vaga a definir)"]'::jsonb,
    case when ordem <= v_jogadas then 'concluido'
         when ordem = v_jogadas + 1 then 'atual'
         else 'agendado' end
  from generate_series(1, 59) as ordem
  on conflict (universo_id, temporada, ordem) do update
    set fase = excluded.fase, rodada = excluded.rodada,
        data_jogo = excluded.data_jogo, titulo = excluded.titulo,
        competicoes = excluded.competicoes, status = excluded.status;

  return jsonb_build_object('ok', true, 'temporada', v_temporada,
    'datas', 59, 'jogadas', v_jogadas,
    'proxima_ordem', case when v_jogadas < 59 then v_jogadas + 1 end);
end
$function$;

-- manager_pagar_folha(p_universo uuid, p_referencia text, p_data date)
CREATE OR REPLACE FUNCTION public.manager_pagar_folha(p_universo uuid, p_referencia text, p_data date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  clube record;
  folha numeric;
  saldo numeric;
  inseridos int;
  pagos int := 0;
  total numeric := 0;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if p_referencia !~ '^\d{4}-\d{2}$' then
    return jsonb_build_object('ok', false, 'erro', 'referencia_invalida');
  end if;
  for clube in
    select id, nome from public.manager_clubes
     where universo_id = p_universo
     order by nome
     for update
  loop
    select coalesce(round(sum(
      case when salario is not null and salario > 0 and salario <= 50
           then salario
           else round((0.02 * 8 * power(1.25, overall - 70))::numeric, 2)
      end), 2), 0)
      into folha
      from public.manager_elencos
     where clube_id = clube.id;
    if folha <= 0 then continue; end if;

    insert into public.manager_extrato
      (universo_id, clube_id, tipo, descricao, valor, referencia, data_calendario)
    values
      (p_universo, clube.id, 'salario',
       format('💸 Folha salarial de %s: R$ %s mi', p_referencia,
              trim(to_char(folha, 'FM999990.00'))),
       -folha, p_referencia, p_data)
    on conflict (clube_id, referencia) where tipo = 'salario' do nothing;
    get diagnostics inseridos = row_count;
    if inseridos = 0 then continue; end if; -- mês já cobrado deste clube

    update public.manager_clubes
       set caixa = caixa - folha
     where id = clube.id
    returning caixa into saldo;
    update public.manager_extrato
       set saldo_apos = saldo
     where clube_id = clube.id and tipo = 'salario' and referencia = p_referencia;

    pagos := pagos + 1;
    total := total + folha;
  end loop;
  return jsonb_build_object('ok', true, 'referencia', p_referencia,
                            'clubes_pagos', pagos, 'total_mi', round(total, 2));
end $function$;

-- manager_rodar_mercado_maquina(p_universo uuid, p_max integer)
CREATE OR REPLACE FUNCTION public.manager_rodar_mercado_maquina(p_universo uuid, p_max integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET statement_timeout TO '60s'
AS $function$
declare
  clube record; alvo record; necessidade record; oferta record;
  feitos int := 0; propostas_humano int := 0; recusadas int := 0;
  exemplos jsonb := '[]'::jsonb; resultado jsonb;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if not public.manager_janela_aberta(p_universo) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  for clube in
    select * from public.manager_clubes
     where universo_id = p_universo and dono_manager_id is null and caixa > 10
     order by caixa desc
  loop
    exit when feitos + propostas_humano >= p_max;
    -- Setor titular mais fraco do clube
    select setor, floor(avg(overall)) + 1 as overall_minimo into necessidade
      from (
        select setor, overall,
               row_number() over (partition by setor order by overall desc) rn
          from public.manager_elencos where clube_id = clube.id
      ) t
     where rn <= case setor when 'GOL' then 1 when 'DEF' then 4 else 3 end
     group by setor order by avg(overall) asc limit 1;
    if necessidade is null then continue; end if;

    select j.*, c.nome as vendedor_nome, c.dono_manager_id as vendedor_dono,
           public.manager_preco_justo(j.id) as justo
      into alvo
      from public.manager_elencos j
      join public.manager_clubes c on c.id = j.clube_id
     where j.universo_id = p_universo
       and j.clube_id <> clube.id
       and j.setor = necessidade.setor
       and j.overall >= necessidade.overall_minimo
       and (select count(*) from public.manager_elencos e where e.clube_id = j.clube_id) > 18
       and not exists (select 1 from public.manager_propostas pr
                        where pr.jogador_id = j.id
                          and pr.clube_comprador_id = clube.id
                          and pr.status = 'pendente')
     order by (j.overall - public.manager_preco_justo(j.id) / 12.0) desc,
              j.overall desc
     limit 1;
    if alvo is null then continue; end if;

    oferta := null;
    select case when alvo.justo > (clube.caixa - greatest(5, clube.caixa*0.2)) * 0.9
                then 80 else 100 end as percentual,
           round(least(clube.caixa - greatest(5, clube.caixa*0.2),
                       alvo.justo * (case when alvo.justo > (clube.caixa - greatest(5, clube.caixa*0.2)) * 0.9
                                          then 0.8 else 1 end) * 0.97), 1) as valor
      into oferta;
    if oferta.valor is null or oferta.valor < 1 then continue; end if;

    resultado := public.manager_criar_proposta(
      alvo.id, clube.id, oferta.valor, oferta.percentual, null, 'maquina');
    if resultado->>'status' = 'aceita' then
      feitos := feitos + 1;
      exemplos := exemplos || jsonb_build_object(
        'comprador', clube.nome, 'jogador', alvo.nome, 'vendedor', alvo.vendedor_nome,
        'valor', oferta.valor, 'percentual', oferta.percentual);
    elsif resultado->>'status' = 'aguardando_humano' then
      propostas_humano := propostas_humano + 1;
      exemplos := exemplos || jsonb_build_object(
        'comprador', clube.nome, 'jogador', alvo.nome, 'vendedor', alvo.vendedor_nome,
        'valor', oferta.valor, 'percentual', oferta.percentual, 'aguardando_humano', true);
    else
      recusadas := recusadas + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'transferencias', feitos,
    'propostas_para_humano', propostas_humano, 'recusadas', recusadas,
    'exemplos', exemplos);
end $function$;

-- manager_sincronizar_calendario(p_universo uuid)
CREATE OR REPLACE FUNCTION public.manager_sincronizar_calendario(p_universo uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_temporada int;
  v_jogadas int;
  v_data date;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_universo_manager(p_universo))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select temporada into v_temporada
    from public.manager_universos where id = p_universo;
  if v_temporada is null then return; end if;
  if not exists (select 1 from public.manager_calendario_anual
                  where universo_id = p_universo and temporada = v_temporada) then
    perform public.manager_gerar_calendario_anual(p_universo, v_temporada);
  end if;
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);
  update public.manager_calendario_anual
     set status = case when ordem <= v_jogadas then 'concluido'
                       when ordem = v_jogadas + 1 then 'atual'
                       else 'agendado' end
   where universo_id = p_universo and temporada = v_temporada;
  select data_jogo into v_data
    from public.manager_calendario_anual
   where universo_id = p_universo and temporada = v_temporada
     and ordem = least(59, v_jogadas + 1);
  update public.manager_universos
     set data_atual = coalesce(v_data, data_atual)
   where id = p_universo;
end
$function$;

-- manager_pacote_universo(p_universo uuid)
CREATE OR REPLACE FUNCTION public.manager_pacote_universo(p_universo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_u public.manager_universos%rowtype;
  v_rodada_aberta uuid;
  v_versao bigint;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.pode_universo_manager(p_universo))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'universo');
  end if;
  select versao into v_versao from public.manager_universo_versoes
   where universo_id = p_universo;
  select id into v_rodada_aberta
    from public.manager_rodadas
   where universo_id = p_universo and status in ('aberta', 'simulando')
   order by aberta_em desc limit 1;
  return (
    with clubes_ordenados as (
      select c.*, (row_number() over (order by c.forca desc, c.id) - 1) as idx
        from public.manager_clubes c
       where c.universo_id = p_universo
    )
    select jsonb_build_object(
      'ok', true,
      'versao', coalesce(v_versao, 0),
      'universo', to_jsonb(v_u),
      'competicoes', coalesce((
        select jsonb_agg(to_jsonb(c) order by c.ordem)
          from public.manager_competicoes c where c.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clubes: [id, nome, divisao, forca, caixa, moral_torcida,
      -- moral_elenco, formacao, tatica, dono_usuario, dono_manager_id,
      -- aberto_humano, uf, divisao_regional, pais, liga_pais,
      -- substituicoes] — a posição no array é o índice referenciado
      -- por elencos/jogos/clube_competicoes.
      'clubes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.id, c.nome, c.divisao, c.forca, c.caixa,
                 c.moral_torcida, c.moral_elenco, c.formacao, c.tatica,
                 c.dono_usuario, c.dono_manager_id, c.aberto_humano,
                 c.uf, c.divisao_regional, c.pais, c.liga_pais,
                 c.substituicoes) order by c.idx)
          from clubes_ordenados c
      ), '[]'::jsonb),
      -- Jogos: [id, competicao, divisao, rodada, mandante_idx,
      -- visitante_idx, gols_mandante, gols_visitante,
      -- vencedor_penaltis_id, artilheiros, status, eventos_partida]
      'jogos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 j.id, j.competicao, j.divisao, j.rodada,
                 m.idx, v.idx, j.gols_mandante, j.gols_visitante,
                 j.vencedor_penaltis_id, j.artilheiros, j.status, coalesce(j.eventos_partida, '[]'::jsonb))
               order by j.rodada, j.id)
          from public.manager_jogos j
          join clubes_ordenados m on m.id = j.mandante_id
          join clubes_ordenados v on v.id = j.visitante_id
         where j.universo_id = p_universo and j.temporada = v_u.temporada
      ), '[]'::jsonb),
      -- Elencos: [id, clube_idx, nome, posicao, overall, titular,
      -- reserva, posicao_escalacao, gols_temporada,
      -- complemento_regional] (setor deriva da posição no cliente)
      'elencos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 e.id, c.idx, e.nome, e.posicao, e.overall,
                 e.titular, e.reserva, e.posicao_escalacao,
                 e.gols_temporada,
                 e.origem_tipo = 'complemento_regional',
                 e.energia, e.nacionalidade)
               order by e.overall desc, e.id)
          from public.manager_elencos e
          join clubes_ordenados c on c.id = e.clube_id
         where e.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clube-competições: [clube_idx, competicao, status, criterio,
      -- fase_entrada]
      'clube_competicoes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.idx, cc.competicao, cc.status, cc.criterio,
                 cc.fase_entrada) order by cc.id)
          from public.manager_clube_competicoes cc
          join clubes_ordenados c on c.id = cc.clube_id
         where cc.universo_id = p_universo and cc.temporada = v_u.temporada
      ), '[]'::jsonb),
      'calendario', coalesce((
        select jsonb_agg(to_jsonb(a) order by a.ordem)
          from public.manager_calendario_anual a
         where a.universo_id = p_universo and a.temporada = v_u.temporada
      ), '[]'::jsonb),
      'rodadas', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.created_at desc)
          from (
            select * from public.manager_rodadas
             where universo_id = p_universo
             order by created_at desc limit 5
          ) r
      ), '[]'::jsonb),
      'confirmacoes', coalesce((
        select jsonb_agg(to_jsonb(cf))
          from public.manager_confirmacoes cf
         where cf.rodada_id = v_rodada_aberta
      ), '[]'::jsonb),
      'propostas', coalesce((
        select jsonb_agg(to_jsonb(p) order by p.created_at desc)
          from (
            select * from public.manager_propostas
             where universo_id = p_universo
             order by created_at desc limit 200
          ) p
      ), '[]'::jsonb),
      'eventos', coalesce((
        select jsonb_agg(to_jsonb(ev) order by ev.created_at desc)
          from (
            select * from public.manager_eventos
             where universo_id = p_universo
               and tipo in ('transferencia', 'proposta', 'janela')
             order by created_at desc limit 80
          ) ev
      ), '[]'::jsonb)
    )
  );
end
$function$;

-- manager_proxima_rodada(p_universo uuid)
CREATE OR REPLACE FUNCTION public.manager_proxima_rodada(p_universo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_u public.manager_universos%rowtype;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (public.sessao_manager_id() is not null)) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then return jsonb_build_object('ok', false, 'erro', 'universo'); end if;
  if coalesce(v_u.fase_atual, 'estadual') = 'estadual' then
    return jsonb_build_object('ok', true, 'temporada', v_u.temporada,
      'fase', 'estadual', 'rodada', coalesce(v_u.rodada_fase, 0) + 1);
  end if;
  return jsonb_build_object('ok', true, 'temporada', v_u.temporada,
    'fase', 'nacional', 'rodada', coalesce(v_u.rodada_atual, 0) + 1);
end
$function$;

-- manager_decidir_maquina(p_proposta uuid)
CREATE OR REPLACE FUNCTION public.manager_decidir_maquina(p_proposta uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  p record; j record; aguardando record; justo_fatia numeric; razao numeric;
  contra_valor numeric; nova_id uuid; resultado jsonb; reserva numeric;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.manager_propostas pr where pr.id=p_proposta and public.pode_universo_manager(pr.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into p from public.manager_propostas where id = p_proposta;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  select * into aguardando from public.manager_clubes where id = p.aguardando_clube_id;
  if aguardando.dono_manager_id is not null then
    return jsonb_build_object('ok', true, 'status', 'aguardando_humano');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id;
  justo_fatia := public.manager_preco_justo(j.id) * p.percentual / 100;
  razao := p.valor / nullif(justo_fatia, 0);

  if p.aguardando_clube_id = p.clube_vendedor_id then
    -- Máquina vendedora
    if razao >= 1 or (p.rodada_negociacao >= 3 and razao >= 0.9) then
      resultado := public.manager_executar_transferencia(p.id);
      return resultado || jsonb_build_object('decisao', 'aceitou');
    elsif razao >= 0.8 and p.rodada_negociacao < 3 then
      contra_valor := round((p.valor + justo_fatia) / 2, 1);
      update public.manager_propostas set status='contraproposta', respondido_em=now(),
        motivo = format('Abaixo do justo (R$ %s mi por %s%%). Contraproposta da máquina.',
                        trim(to_char(justo_fatia,'FM999990.0')), p.percentual)
       where id = p.id;
      insert into public.manager_propostas (
        universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
        aguardando_clube_id, valor, percentual, origem, rodada_negociacao, motivo)
      values (p.universo_id, p.jogador_id, p.clube_comprador_id, p.clube_vendedor_id,
        p.clube_comprador_id, contra_valor, p.percentual, 'maquina',
        p.rodada_negociacao + 1,
        format('🤖 %s contrapropôs R$ %s mi por %s%% de %s.',
               aguardando.nome, trim(to_char(contra_valor,'FM999990.0')), p.percentual, j.nome))
      returning id into nova_id;
      insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
      select p.universo_id, p.clube_vendedor_id, 'proposta',
             format('🤖 %s contrapropôs R$ %s mi por %s%% de %s.',
                    aguardando.nome, trim(to_char(contra_valor,'FM999990.0')), p.percentual, j.nome);
      return public.manager_decidir_maquina(nova_id)
             || jsonb_build_object('decisao', 'contraproposta', 'contra_valor', contra_valor);
    else
      update public.manager_propostas set status='recusada', respondido_em=now(),
        motivo = format('Proposta baixa: justo é R$ %s mi por %s%%.',
                        trim(to_char(justo_fatia,'FM999990.0')), p.percentual)
       where id = p.id;
      insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
      values (p.universo_id, p.clube_vendedor_id, 'proposta',
        format('🤖 %s recusou R$ %s mi por %s%% de %s (justo R$ %s mi).',
               aguardando.nome, trim(to_char(p.valor,'FM999990.0')), p.percentual, j.nome,
               trim(to_char(justo_fatia,'FM999990.0'))));
      return jsonb_build_object('ok', true, 'status', 'recusada', 'decisao', 'recusou',
                                'justo', round(justo_fatia,1));
    end if;
  else
    -- Máquina compradora diante de contraproposta
    reserva := greatest(5, aguardando.caixa * 0.15);
    if p.valor <= justo_fatia * 1.1 and p.valor <= aguardando.caixa - reserva then
      resultado := public.manager_executar_transferencia(p.id);
      return resultado || jsonb_build_object('decisao', 'aceitou_contraproposta');
    else
      update public.manager_propostas set status='recusada', respondido_em=now(),
        motivo = 'Contraproposta acima do teto ou do caixa da máquina.'
       where id = p.id;
      return jsonb_build_object('ok', true, 'status', 'recusada', 'decisao', 'recusou_contraproposta',
                                'justo', round(justo_fatia,1));
    end if;
  end if;
end $function$;

-- manager_executar_transferencia(p_proposta uuid)
CREATE OR REPLACE FUNCTION public.manager_executar_transferencia(p_proposta uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  p record; j record; comprador record; vendedor record;
  socio_id uuid; socio_pct int := 0; comprador_pct int := 0;
  pago_socio numeric := 0; pago_vendedor numeric;
  nome_comprador text; nome_vendedor text;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.manager_propostas pr where pr.id=p_proposta and public.pode_universo_manager(pr.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into p from public.manager_propostas where id = p_proposta for update;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  if not public.manager_janela_aberta(p.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id for update;
  if j.clube_id <> p.clube_vendedor_id then
    update public.manager_propostas set status='expirada', respondido_em=now() where id=p.id;
    return jsonb_build_object('ok', false, 'erro', 'jogador_mudou_de_clube');
  end if;
  select * into comprador from public.manager_clubes where id = p.clube_comprador_id for update;
  select * into vendedor from public.manager_clubes where id = p.clube_vendedor_id for update;
  if comprador.caixa < p.valor then
    return jsonb_build_object('ok', false, 'erro', 'caixa_insuficiente');
  end if;
  if (select count(*) from public.manager_elencos where clube_id = vendedor.id) <= 18 then
    return jsonb_build_object('ok', false, 'erro', 'elenco_minimo_vendedor');
  end if;
  if (select count(*) from public.manager_elencos where clube_id = comprador.id) >= 30 then
    return jsonb_build_object('ok', false, 'erro', 'elenco_cheio_comprador');
  end if;

  select clube_id, percentual into socio_id, socio_pct
    from public.manager_direitos
   where jogador_id = j.id and clube_id <> vendedor.id limit 1;
  socio_pct := coalesce(socio_pct, 0);
  if socio_id = comprador.id then comprador_pct := socio_pct; socio_id := null; socio_pct := 0; end if;
  if socio_pct > 0 and p.percentual <= socio_pct then
    return jsonb_build_object('ok', false, 'erro', 'fatia_menor_que_socio');
  end if;

  -- Sócio terceiro sai recebendo a parte dele do preço.
  if socio_id is not null then
    pago_socio := round(p.valor * socio_pct / p.percentual, 1);
  end if;
  pago_vendedor := p.valor - pago_socio;

  update public.manager_clubes set caixa = caixa - p.valor where id = comprador.id;
  update public.manager_clubes set caixa = caixa + pago_vendedor where id = vendedor.id;
  if socio_id is not null then
    update public.manager_clubes set caixa = caixa + pago_socio where id = socio_id;
  end if;

  -- Direitos: máximo 2 donos depois da venda.
  delete from public.manager_direitos where jogador_id = j.id;
  insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
  values (p.universo_id, j.id, comprador.id, least(100, comprador_pct + p.percentual));
  if comprador_pct + p.percentual < 100 then
    insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
    values (p.universo_id, j.id, vendedor.id, 100 - comprador_pct - p.percentual);
  end if;

  update public.manager_elencos
     set clube_id = comprador.id, clube_origem = comprador.nome, titular = false
   where id = j.id;
  perform public.manager_recalcular_clube(vendedor.id);
  perform public.manager_recalcular_clube(comprador.id);

  update public.manager_propostas
     set status='aceita', respondido_em=now(),
         motivo = coalesce(motivo, 'Transferência concluída.')
   where id = p.id;
  update public.manager_propostas
     set status='expirada', respondido_em=now()
   where jogador_id = j.id and status='pendente' and id <> p.id;

  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (p.universo_id, comprador.id, 'transferencia',
    format('💸 %s contratou %s (%s %s) do %s por R$ %s mi (%s%% dos direitos)%s',
      comprador.nome, j.nome, j.posicao, j.overall, vendedor.nome,
      trim(to_char(p.valor, 'FM999990.0')), p.percentual,
      case when socio_id is not null
        then format('; sócio recebeu R$ %s mi e saiu', trim(to_char(pago_socio, 'FM999990.0')))
        else '' end));

  return jsonb_build_object('ok', true, 'status', 'aceita',
    'jogador', j.nome, 'comprador', comprador.nome, 'vendedor', vendedor.nome,
    'valor', p.valor, 'percentual', p.percentual,
    'pago_vendedor', pago_vendedor, 'pago_socio', pago_socio);
end $function$;

-- manager_recalcular_clube(p_clube uuid)
CREATE OR REPLACE FUNCTION public.manager_recalcular_clube(p_clube uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (exists (select 1 from public.manager_clubes c where c.id=p_clube and public.pode_universo_manager(c.universo_id)))) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update public.manager_elencos e set titular = (
    select rn <= case e.setor when 'GOL' then 1 when 'DEF' then 4 else 3 end
    from (
      select id, row_number() over (partition by setor order by overall desc, nome) rn
      from public.manager_elencos where clube_id = p_clube
    ) r where r.id = e.id
  ) where e.clube_id = p_clube;
  update public.manager_clubes c set forca = coalesce((
    select round(avg(overall))::int from public.manager_elencos
    where clube_id = p_clube and titular
  ), c.forca) where c.id = p_clube;
end $function$;

-- manager_atualizar_clubes(p_lote jsonb)
CREATE OR REPLACE FUNCTION public.manager_atualizar_clubes(p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_qtd integer := 0;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (not exists (select 1 from jsonb_array_elements(coalesce(p_lote,'[]'::jsonb)) item join public.manager_clubes c on c.id=(item->>'id')::uuid where not public.pode_universo_manager(c.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  update public.manager_clubes c set
    caixa = coalesce(l.caixa, c.caixa),
    moral_torcida = coalesce(l.moral_torcida, c.moral_torcida),
    moral_elenco = coalesce(l.moral_elenco, c.moral_elenco),
    forca = coalesce(l.forca, c.forca),
    divisao = coalesce(l.divisao, c.divisao),
    divisao_regional = coalesce(l.divisao_regional, c.divisao_regional),
    liga_pais = case when l.tem_liga_pais then l.liga_pais else c.liga_pais end
  from (
    select
      (item->>'id')::uuid as id,
      (item->>'caixa')::numeric as caixa,
      (item->>'moral_torcida')::integer as moral_torcida,
      (item->>'moral_elenco')::integer as moral_elenco,
      (item->>'forca')::integer as forca,
      item->>'divisao' as divisao,
      (item->>'divisao_regional')::integer as divisao_regional,
      item->>'liga_pais' as liga_pais,
      (item ? 'liga_pais') as tem_liga_pais
    from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb)) as item
  ) l
  where c.id = l.id;
  get diagnostics v_qtd = row_count;
  return jsonb_build_object('ok', true, 'clubes', v_qtd);
end;
$function$;

-- manager_atualizar_energia(p_lote jsonb)
CREATE OR REPLACE FUNCTION public.manager_atualizar_energia(p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  item jsonb;
  atualizados int := 0;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (not exists (select 1 from jsonb_array_elements(coalesce(p_lote,'[]'::jsonb)) item join public.manager_elencos e on e.id=(item->>'jogador_id')::uuid where not public.pode_universo_manager(e.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  for item in select * from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  loop
    update public.manager_elencos
       set energia = least(100, greatest(0, (item->>'energia')::int))
     where id = (item->>'jogador_id')::uuid;
    atualizados := atualizados + 1;
  end loop;
  return jsonb_build_object('ok', true, 'atualizados', atualizados);
end $function$;

-- manager_somar_gols(p_lote jsonb)
CREATE OR REPLACE FUNCTION public.manager_somar_gols(p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_qtd integer := 0;
begin
  -- [isolamento] guard de sessão
  if not (public._chamada_servidor() or (not exists (select 1 from jsonb_array_elements(coalesce(p_lote,'[]'::jsonb)) item join public.manager_elencos e on e.id=(item->>'jogador_id')::uuid where not public.pode_universo_manager(e.universo_id)))) then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  update public.manager_elencos e set
    gols_temporada = coalesce(e.gols_temporada, 0) + l.gols
  from (
    select
      (item->>'jogador_id')::uuid as jogador_id,
      coalesce((item->>'gols')::integer, 0) as gols
    from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb)) as item
  ) l
  where e.id = l.jogador_id;
  get diagnostics v_qtd = row_count;
  return jsonb_build_object('ok', true, 'jogadores', v_qtd);
end;
$function$;

-- Funções SQL (sem corpo plpgsql): guard embutido na consulta.
-- adm_contagens_base: só dono/criador (senão devolve {}).
create or replace function public.adm_contagens_base(p_liga uuid)
returns jsonb language sql stable security definer set search_path to 'public'
as $fn$
  select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb)
  from (select estado, count(*) n from public.jogadores_base_estado
        where liga_id = p_liga
          and (public._chamada_servidor() or public.dono_liga(p_liga))
        group by estado) s
$fn$;

-- clubes_livres_liga: vitrine p/ master logado (quem pede vaga ainda não é
-- membro); sem sessão, nada.
create or replace function public.clubes_livres_liga(p_liga_id uuid)
returns table(id uuid, nome text, saldo bigint)
language sql security definer set search_path to 'public'
as $fn$
  select t.id, t.nome, t.saldo from public.times t
   where t.liga_id = p_liga_id
     and (public._chamada_servidor() or public.sessao_usuario_id() is not null)
     and (t.tecnico is null or t.tecnico = '')
     and not exists (select 1 from public.usuario_clubes uc where uc.time_id = t.id)
     and not exists (select 1 from public.plataforma_solicitacoes s
                      where s.clube_id = t.id and s.status = 'aceita')
   order by t.nome
$fn$;

-- cobrar_parcela_emprestimo NÃO existia (cliente caía no fallback não-atômico
-- direto em times/emprestimos). Criada atômica, só dono da liga/criador,
-- espelhando o fallback: saldo suficiente, debita, baixa parcela, quita.
create or replace function public.cobrar_parcela_emprestimo(p_emprestimo_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_e public.emprestimos%rowtype; v_saldo bigint;
begin
  select * into v_e from public.emprestimos where id = p_emprestimo_id for update;
  if not found then return jsonb_build_object('ok',false,'erro','emprestimo_nao_encontrado'); end if;
  if not (public._chamada_servidor() or public.dono_liga(v_e.liga_id)) then
    return jsonb_build_object('ok',false,'erro','sem_permissao');
  end if;
  if coalesce(v_e.parcelas_restantes,0) <= 0 then
    return jsonb_build_object('ok',false,'erro','sem_parcelas');
  end if;
  update public.times set saldo = coalesce(saldo,0) - v_e.valor_parcela
   where id = v_e.id_time and coalesce(saldo,0) >= v_e.valor_parcela
  returning saldo into v_saldo;
  if not found then return jsonb_build_object('ok',false,'erro','saldo_insuficiente'); end if;
  update public.emprestimos
     set parcelas_restantes = parcelas_restantes - 1,
         status = case when parcelas_restantes - 1 <= 0 then 'quitado' else 'ativo' end
   where id = v_e.id;
  return jsonb_build_object('ok',true,'saldo',v_saldo,
    'parcelas_restantes', v_e.parcelas_restantes - 1);
end $fn$;
grant execute on function public.cobrar_parcela_emprestimo(bigint) to anon, authenticated;

-- Mortas/sem uso no cliente (grep 2027-01-01): revoga EXECUTE de
-- anon/authenticated/public, mantém service_role. Inclui variantes de saldo
-- não usadas (atualizar_saldo é a viva, 25 chamadas, guard acima) e funções
-- que referenciam tabelas/colunas inexistentes (copa_fase_liga,
-- liga_copa_rodadas) — chamá-las hoje só gera erro.
revoke execute on function
  public.atualizar_saldo_time(uuid, numeric),
  public.incrementar_saldo(uuid, numeric),
  public.increment_saldo_return(uuid, numeric),
  public.pagar_premios_partida(integer, numeric, numeric, numeric, numeric, numeric, numeric),
  public.atualizar_classificacao_copa(),
  public.gera_liga_copa_confrontos(text),
  public.lc_salvar_resultado(uuid, integer, integer, integer),
  public.lc_ajustar_resultado(uuid, integer, integer, integer),
  public.lc_excluir_resultado(uuid, integer),
  public.encerrar_roubo_e_bloqueio(uuid),
  public.creditar_moedas_por_pix(uuid)
from public, anon, authenticated;
grant execute on function
  public.atualizar_saldo_time(uuid, numeric),
  public.incrementar_saldo(uuid, numeric),
  public.increment_saldo_return(uuid, numeric),
  public.pagar_premios_partida(integer, numeric, numeric, numeric, numeric, numeric, numeric),
  public.atualizar_classificacao_copa(),
  public.gera_liga_copa_confrontos(text),
  public.lc_salvar_resultado(uuid, integer, integer, integer),
  public.lc_ajustar_resultado(uuid, integer, integer, integer),
  public.lc_excluir_resultado(uuid, integer),
  public.encerrar_roubo_e_bloqueio(uuid),
  public.creditar_moedas_por_pix(uuid)
to service_role;
-- creditar_moedas_por_pix: só o webhook Pix (service_role) chama; anon
-- creditar moeda do nada era um POST.

commit;
