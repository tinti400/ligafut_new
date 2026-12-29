-- ProLiga Manager: fluxo start -> ao vivo (Bruno, 2026-12-29).
-- A rodada 2 da Liga Tinti ficou travada em 'simulando' (cliente caiu
-- no meio) e o ao vivo nunca abriu. Correções:
-- 1. manager_liberar_simulacao: cliente que falhou libera a
--    reivindicação na hora (status volta pra 'aberta'), sem esperar
--    os 5 minutos de destravamento.
-- 2. manager_reivindicar_simulacao: único técnico online (ou único
--    humano) retoma simulação abandonada imediatamente ao dar start
--    de novo — não há outro cliente simulando pra duplicar jogos.
-- Idempotente.

create or replace function public.manager_liberar_simulacao(
  p_rodada uuid, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
begin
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
grant execute on function public.manager_liberar_simulacao(uuid, uuid)
  to anon, authenticated;

create or replace function public.manager_reivindicar_simulacao(
  p_rodada uuid, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_confirmados int;
  v_humanos int;
  v_online int;
begin
  if not exists (select 1 from public.manager_usuarios where id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_login_manager');
  end if;
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada'); end if;
  if v_r.status = 'simulada' then
    return jsonb_build_object('ok', false, 'erro', 'ja_simulada');
  end if;
  insert into public.manager_presenca (universo_id, manager_usuario_id, visto_em)
  values (v_r.universo_id, p_ator_manager_id, now())
  on conflict (universo_id, manager_usuario_id)
  do update set visto_em = now();
  v_online := public.manager_tecnicos_online(v_r.universo_id);
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = v_r.universo_id and dono_manager_id is not null;
  -- Simulação abandonada: retoma depois de 5 min, ou na hora se o
  -- ator é o único técnico online / único humano (solo não duplica).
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
