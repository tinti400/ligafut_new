-- ProLiga Manager: rodada simultânea.
-- ADM abre a rodada com prazo; cada técnico humano confirma "pronto" com
-- formação/tática; quando todos confirmam OU o prazo vence, a rodada
-- simula de uma vez pra todo mundo (ninguém vê resultado antes). Quem não
-- confirmou joga com a última escalação salva; clube sem dono, a máquina
-- escala sozinha. Avanço automático abre a próxima rodada/fase.
-- Universo separado: só login Manager (manager_usuarios), nada da Master Liga.
-- Idempotente.

create table if not exists public.manager_rodadas (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  temporada int not null,
  fase text not null,
  rodada int not null,
  status text not null default 'aberta'
    check (status in ('aberta', 'simulando', 'simulada', 'cancelada')),
  prazo_em timestamptz not null,
  prazo_horas numeric not null default 24,
  auto_abrir_proxima boolean not null default true,
  aberta_por uuid references public.manager_usuarios(id) on delete set null,
  aberta_em timestamptz not null default now(),
  reivindicada_em timestamptz,
  simulada_em timestamptz,
  jornal text,
  created_at timestamptz not null default now()
);
-- Uma única rodada aberta/simulando por universo de cada vez.
create unique index if not exists manager_rodadas_uma_aberta_uidx
  on public.manager_rodadas (universo_id)
  where status in ('aberta', 'simulando');
create index if not exists manager_rodadas_universo_idx
  on public.manager_rodadas (universo_id, temporada, rodada desc);

create table if not exists public.manager_confirmacoes (
  id uuid primary key default gen_random_uuid(),
  rodada_id uuid not null references public.manager_rodadas(id) on delete cascade,
  clube_id uuid not null references public.manager_clubes(id) on delete cascade,
  manager_usuario_id uuid not null references public.manager_usuarios(id) on delete cascade,
  formacao text not null,
  tatica text not null,
  confirmado_em timestamptz not null default now(),
  unique (rodada_id, clube_id)
);
create index if not exists manager_confirmacoes_rodada_idx
  on public.manager_confirmacoes (rodada_id);

alter table public.manager_rodadas enable row level security;
alter table public.manager_confirmacoes enable row level security;
drop policy if exists manager_rodadas_acesso_total on public.manager_rodadas;
create policy manager_rodadas_acesso_total on public.manager_rodadas
  for all to anon, authenticated using (true) with check (true);
drop policy if exists manager_confirmacoes_acesso_total on public.manager_confirmacoes;
create policy manager_confirmacoes_acesso_total on public.manager_confirmacoes
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_rodadas to anon, authenticated;
grant select, insert, update, delete on public.manager_confirmacoes to anon, authenticated;
grant all on public.manager_rodadas to service_role;
grant all on public.manager_confirmacoes to service_role;

-- Próxima rodada/fase a partir do estado do universo (calendário real).
create or replace function public.manager_proxima_rodada(p_universo uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare v_u public.manager_universos%rowtype;
begin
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

-- ADM abre a rodada com prazo (horas a partir de agora ou data/hora fixa).
create or replace function public.manager_abrir_rodada(
  p_universo uuid, p_prazo_horas numeric, p_prazo_em timestamptz,
  p_auto_abrir boolean, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_prox jsonb;
  v_prazo timestamptz;
  v_horas numeric := coalesce(nullif(p_prazo_horas, 0), 24);
  v_id uuid;
begin
  if not exists (select 1 from public.manager_usuarios
                  where id = p_ator_manager_id and papel_manager = 'admin_manager') then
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
  if v_prazo <= now() then
    return jsonb_build_object('ok', false, 'erro', 'prazo_passado');
  end if;
  insert into public.manager_rodadas
    (universo_id, temporada, fase, rodada, prazo_em, prazo_horas,
     auto_abrir_proxima, aberta_por)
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
    'fase', v_prox ->> 'fase', 'rodada', (v_prox ->> 'rodada')::int,
    'prazo_em', v_prazo);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
end
$function$;

-- Técnico confirma "pronto" com formação/tática (snapshot da escalação).
create or replace function public.manager_confirmar_pronto(
  p_rodada uuid, p_clube uuid, p_formacao text, p_tatica text,
  p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_confirmados int;
  v_humanos int;
begin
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
  insert into public.manager_confirmacoes
    (rodada_id, clube_id, manager_usuario_id, formacao, tatica)
  values (p_rodada, p_clube, p_ator_manager_id, p_formacao, p_tatica)
  on conflict (rodada_id, clube_id) do update
    set formacao = excluded.formacao, tatica = excluded.tatica,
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

-- Reivindicação atômica da simulação: só um cliente simula a rodada, e só
-- quando todos confirmaram ou o prazo venceu. Reivindicação abandonada
-- (cliente caiu) pode ser retomada depois de 5 minutos.
create or replace function public.manager_reivindicar_simulacao(
  p_rodada uuid, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_confirmados int;
  v_humanos int;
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
  if now() <= v_r.prazo_em and v_humanos > 0 and v_confirmados < v_humanos then
    return jsonb_build_object('ok', false, 'erro', 'aguardando',
      'confirmados', v_confirmados, 'total_humanos', v_humanos);
  end if;
  update public.manager_rodadas
     set status = 'simulando', reivindicada_em = now()
   where id = p_rodada;
  return jsonb_build_object('ok', true, 'fase', v_r.fase, 'rodada', v_r.rodada,
    'confirmados', v_confirmados, 'total_humanos', v_humanos);
end
$function$;

-- Conclui a simulação com o jornal da rodada e, se auto_abrir, já abre a
-- próxima rodada/fase com o mesmo prazo (avanço automático). Não abre
-- além do fim do calendário nacional (rodada 38) — aí é encerrar temporada.
create or replace function public.manager_concluir_rodada(
  p_rodada uuid, p_jornal text, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_prox jsonb;
  v_nova_id uuid;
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
    if (v_prox ->> 'ok')::boolean
       and not (v_prox ->> 'fase' = 'nacional' and (v_prox ->> 'rodada')::int > 38) then
      insert into public.manager_rodadas
        (universo_id, temporada, fase, rodada, prazo_em, prazo_horas,
         auto_abrir_proxima, aberta_por)
      values (v_r.universo_id, (v_prox ->> 'temporada')::int, v_prox ->> 'fase',
              (v_prox ->> 'rodada')::int,
              now() + make_interval(hours => v_r.prazo_horas::int,
                      mins => ((v_r.prazo_horas - floor(v_r.prazo_horas)) * 60)::int),
              v_r.prazo_horas, true, v_r.aberta_por)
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

-- ADM cancela rodada aberta (ex.: abriu com prazo errado).
create or replace function public.manager_cancelar_rodada(
  p_rodada uuid, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.manager_usuarios
                  where id = p_ator_manager_id and papel_manager = 'admin_manager') then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_rodadas set status = 'cancelada'
   where id = p_rodada and status = 'aberta';
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'rodada_fechada');
  end if;
  return jsonb_build_object('ok', true);
end
$function$;

grant execute on function public.manager_proxima_rodada(uuid) to anon, authenticated;
grant execute on function public.manager_abrir_rodada(uuid, numeric, timestamptz, boolean, uuid) to anon, authenticated;
grant execute on function public.manager_confirmar_pronto(uuid, uuid, text, text, uuid) to anon, authenticated;
grant execute on function public.manager_reivindicar_simulacao(uuid, uuid) to anon, authenticated;
grant execute on function public.manager_concluir_rodada(uuid, text, uuid) to anon, authenticated;
grant execute on function public.manager_cancelar_rodada(uuid, uuid) to anon, authenticated;
