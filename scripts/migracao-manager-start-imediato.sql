-- ProLiga Manager: start da rodada imediato pro técnico solo online e
-- prazo da rodada decidido pelo ADM (Bruno, 2026-12-29).
-- Problema: ao dar start na rodada 2 aparecia "programada pra
-- 14/01/2026" — a data do calendário é só referência do universo,
-- não trava. Sendo o único técnico online, o start simula na hora.
-- Com mais técnicos online, vale o prazo que o ADM configurou pra
-- liga (prazo_rodada_horas / data fixa no start): gira quando todos
-- confirmarem ou o prazo vencer.
-- Bônus: rodada travada em 'simulando' (cliente caiu no meio, caso da
-- rodada 2 da Liga Tinti) é destravada pelo start depois de 5 min.
-- Idempotente.

alter table public.manager_universos
  add column if not exists prazo_rodada_horas numeric not null default 24;
do $check$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'manager_universos_prazo_rodada_check') then
    alter table public.manager_universos
      add constraint manager_universos_prazo_rodada_check
      check (prazo_rodada_horas > 0 and prazo_rodada_horas <= 720);
  end if;
end
$check$;

-- Quantos técnicos com clube estão online no universo (janela 90s,
-- mesma da presença/rodada ao vivo).
create or replace function public.manager_tecnicos_online(p_universo uuid)
returns int
language sql stable security definer set search_path to 'public'
as $function$
  select count(distinct p.manager_usuario_id)::int
    from public.manager_presenca p
    join public.manager_clubes c
      on c.universo_id = p.universo_id
     and c.dono_manager_id = p.manager_usuario_id
   where p.universo_id = p_universo
     and p.visto_em > now() - interval '90 seconds';
$function$;
grant execute on function public.manager_tecnicos_online(uuid) to anon, authenticated;

-- ADM da liga decide o limite pra rodada ir: horas a partir do start
-- ou data/hora fixa. Salva na liga (vale pras próximas) e, se já tem
-- rodada aberta, aplica nela na hora.
create or replace function public.manager_definir_prazo_rodada(
  p_universo uuid, p_ator_manager_id uuid,
  p_prazo_horas numeric default null, p_prazo_em timestamptz default null)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_horas numeric;
  v_prazo timestamptz;
begin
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
grant execute on function public.manager_definir_prazo_rodada(uuid, uuid, numeric, timestamptz)
  to anon, authenticated;

-- START: único botão, na próxima data do calendário. A data do
-- calendário (ex.: 14/01) é referência do universo e NÃO trava nada:
-- - único técnico online (ou único humano): confirma o ADM e a
--   rodada fica pronta pra simular NA HORA (prazo vencido no ato);
-- - mais técnicos online: abre/confirma com o prazo do ADM (o salvo
--   na liga, ou o passado neste start) e gira quando todos
--   confirmarem ou o prazo vencer;
-- - rodada travada em 'simulando' há mais de 5 min é destravada.
drop function if exists public.manager_start_rodada(uuid, uuid);
create or replace function public.manager_start_rodada(
  p_universo uuid, p_ator_manager_id uuid,
  p_prazo_horas numeric default null, p_prazo_em timestamptz default null)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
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
grant execute on function public.manager_start_rodada(uuid, uuid, numeric, timestamptz)
  to anon, authenticated;

-- Reivindicação: todos prontos, prazo vencido OU único técnico
-- online. Reivindicação abandonada retoma depois de 5 minutos.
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
  if v_r.status = 'simulando'
     and v_r.reivindicada_em > now() - interval '5 minutes' then
    return jsonb_build_object('ok', false, 'erro', 'simulando');
  end if;
  if v_r.status not in ('aberta', 'simulando') then
    return jsonb_build_object('ok', false, 'erro', 'rodada_fechada');
  end if;
  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = p_rodada;
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = v_r.universo_id and dono_manager_id is not null;
  insert into public.manager_presenca (universo_id, manager_usuario_id, visto_em)
  values (v_r.universo_id, p_ator_manager_id, now())
  on conflict (universo_id, manager_usuario_id)
  do update set visto_em = now();
  v_online := public.manager_tecnicos_online(v_r.universo_id);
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

-- Concluir: próxima rodada auto-aberta já nasce com o prazo que o ADM
-- configurou pra liga (não mais o da rodada anterior).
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
  if v_r.auto_abrir_proxima then
    v_prox := public.manager_proxima_rodada(v_r.universo_id);
    select coalesce(prazo_rodada_horas, v_r.prazo_horas, 24) into v_horas
      from public.manager_universos where id = v_r.universo_id;
    if (v_prox ->> 'ok')::boolean
       and not (v_prox ->> 'fase' = 'nacional' and (v_prox ->> 'rodada')::int > 38) then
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
