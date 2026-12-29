-- ProLiga Manager: rodada gravada nunca repete (Bruno, 2026-12-29).
-- Liga Tinti, rodada 8 dos estaduais: os 301 jogos foram gravados,
-- mas o cliente caiu antes de concluir (contador ficou em 7, rodada
-- presa em 'simulando', calendário com a 8ª como atual). O próximo
-- start re-simulava a 8ª rodada em vez de abrir as quartas do
-- Paulistão na 9ª. Correções:
-- 1. manager_concluir_rodada avança o contador do universo na própria
--    RPC (antes dependia de um update separado do cliente) e desconta
--    a folha do dia 5 cruzado pela data da rodada (idempotente).
-- 2. manager_reivindicar_simulacao recupera rodada abandonada que já
--    tem jogos gravados: conclui em vez de re-simular (nada de aplicar
--    moral/caixa/gols duas vezes).
-- Idempotente.

create or replace function public.manager_concluir_rodada(
  p_rodada uuid, p_jornal text, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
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
grant execute on function public.manager_concluir_rodada(uuid, text, uuid)
  to anon, authenticated;
alter function public.manager_concluir_rodada(uuid, text, uuid)
  set statement_timeout = '60s';

create or replace function public.manager_reivindicar_simulacao(
  p_rodada uuid, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_u public.manager_universos%rowtype;
  v_confirmados int;
  v_humanos int;
  v_online int;
  v_jogos int;
  v_contador int;
begin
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
grant execute on function public.manager_reivindicar_simulacao(uuid, uuid)
  to anon, authenticated;
