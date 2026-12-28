-- ProLiga Manager: presença dos técnicos na liga (heartbeat).
-- Regra do Bruno pra exibição minuto a minuto: só pula pro final se
-- tiver só 1 jogador online na liga; com 2+ online, o tempo passa
-- igual pra todo mundo, pra ninguém ver o resultado antes dos outros.
-- Conta só quem tem clube no universo (técnico da liga), visto nos
-- últimos 90 segundos. Idempotente.

create table if not exists public.manager_presenca (
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  manager_usuario_id uuid not null references public.manager_usuarios(id) on delete cascade,
  visto_em timestamptz not null default now(),
  primary key (universo_id, manager_usuario_id)
);
create index if not exists manager_presenca_universo_idx
  on public.manager_presenca (universo_id, visto_em desc);

alter table public.manager_presenca enable row level security;
drop policy if exists manager_presenca_acesso_total on public.manager_presenca;
create policy manager_presenca_acesso_total on public.manager_presenca
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_presenca to anon, authenticated;
grant all on public.manager_presenca to service_role;

-- Registra o heartbeat do técnico e devolve quantos técnicos com
-- clube estão online na liga agora (janela de 90 segundos) e quais
-- clubes são deles — a tela ao vivo mostra a competição dos times
-- online; o resto do universo só aparece na pesquisa (Bruno,
-- 2026-12-28).
create or replace function public.manager_registrar_presenca(
  p_universo uuid,
  p_ator_manager_id uuid
)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_online int;
  v_clubes jsonb;
begin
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
grant execute on function public.manager_registrar_presenca(uuid, uuid) to anon, authenticated;
