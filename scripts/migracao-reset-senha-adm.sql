-- Reset de senha pelo administrador da liga.
-- A senha temporária nunca é gravada na auditoria e só é retornada uma vez
-- pela RPC de reset. A senha atual do usuário não é selecionada nem exibida.

alter table public.usuarios
  add column if not exists senha_temporaria boolean not null default false,
  add column if not exists senha_temporaria_expira_em timestamptz,
  add column if not exists senha_resetada_em timestamptz,
  add column if not exists senha_resetada_por text,
  add column if not exists auth_version bigint not null default 1;

create table if not exists public.senha_resets_admin (
  id uuid primary key default gen_random_uuid(),
  usuario_id bigint not null references public.usuarios(id) on delete cascade,
  admin_usuario text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  usado_em timestamptz
);

create index if not exists senha_resets_admin_usuario_idx
  on public.senha_resets_admin (usuario_id, criado_em desc);

alter table public.senha_resets_admin enable row level security;
revoke all on table public.senha_resets_admin from anon, authenticated;

create or replace function public.autenticar_usuario(p_usuario text, p_senha text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_u public.usuarios%rowtype;
  v_clubes jsonb;
begin
  select * into v_u
    from public.usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')))
     and senha = p_senha;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;

  if coalesce(v_u.senha_temporaria, false)
     and (v_u.senha_temporaria_expira_em is null
          or v_u.senha_temporaria_expira_em <= now()) then
    return jsonb_build_object('ok', false, 'erro', 'senha_temporaria_expirada');
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'time_id', uc.time_id,
               'clube', t.nome,
               'liga_id', uc.liga_id,
               'liga', pl.nome,
               'base', pl.base
             ) order by pl.nome
           ),
           '[]'::jsonb
         )
    into v_clubes
    from public.usuario_clubes uc
    join public.times t on t.id = uc.time_id
    left join public.plataforma_ligas pl on pl.id = uc.liga_id
   where uc.usuario_id = v_u.id;

  return jsonb_build_object(
    'ok', true,
    'usuario_id', v_u.id,
    'usuario', lower(v_u.usuario),
    'nome', coalesce(v_u.nome, v_u.usuario),
    'administrador', coalesce(v_u.administrador, false),
    'clubes', v_clubes,
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'senha_temporaria_expira_em', v_u.senha_temporaria_expira_em,
    'auth_version', coalesce(v_u.auth_version, 1)
  );
end
$function$;

create or replace function public.trocar_senha_usuario(
  p_usuario text,
  p_senha_atual text,
  p_nova_senha text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_u public.usuarios%rowtype;
  v_nova text := coalesce(p_nova_senha, '');
  v_auth_version bigint;
begin
  select * into v_u
    from public.usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')))
     and senha = p_senha_atual
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;

  if coalesce(v_u.senha_temporaria, false)
     and (v_u.senha_temporaria_expira_em is null
          or v_u.senha_temporaria_expira_em <= now()) then
    return jsonb_build_object('ok', false, 'erro', 'senha_temporaria_expirada');
  end if;

  if length(v_nova) < (case when coalesce(v_u.senha_temporaria, false) then 6 else 4 end) then
    return jsonb_build_object('ok', false, 'erro', 'senha_curta');
  end if;

  if v_nova = p_senha_atual then
    return jsonb_build_object('ok', false, 'erro', 'senha_igual');
  end if;

  update public.usuarios
     set senha = v_nova,
         senha_temporaria = false,
         senha_temporaria_expira_em = null,
         auth_version = coalesce(auth_version, 1) + 1
   where id = v_u.id
   returning auth_version into v_auth_version;

  update public.senha_resets_admin
     set usado_em = now()
   where id = (
     select id
       from public.senha_resets_admin
      where usuario_id = v_u.id
        and usado_em is null
      order by criado_em desc
      limit 1
   );

  return jsonb_build_object(
    'ok', true,
    'precisa_trocar_senha', false,
    'auth_version', v_auth_version
  );
end
$function$;

create or replace function public.listar_usuarios_para_reset_senha(
  p_admin_usuario text,
  p_admin_senha text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin public.usuarios%rowtype;
  v_admin_usuario text := lower(trim(coalesce(p_admin_usuario, '')));
  v_master boolean;
  v_usuarios jsonb;
begin
  select * into v_admin
    from public.usuarios
   where lower(usuario) = v_admin_usuario
     and senha = p_admin_senha;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'admin_invalido');
  end if;

  if coalesce(v_admin.senha_temporaria, false) then
    return jsonb_build_object('ok', false, 'erro', 'admin_senha_temporaria');
  end if;

  v_master := v_admin_usuario = 'adm' and coalesce(v_admin.administrador, false);

  if not v_master and not exists (
    select 1
      from public.plataforma_ligas pl
     where lower(pl.dono_usuario) = v_admin_usuario
  ) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  select coalesce(jsonb_agg(item order by item->>'nome', item->>'usuario'), '[]'::jsonb)
    into v_usuarios
    from (
      select jsonb_build_object(
               'usuario_id', u.id,
               'usuario', lower(u.usuario),
               'nome', coalesce(nullif(trim(u.nome), ''), u.usuario),
               'senha_temporaria_pendente', coalesce(u.senha_temporaria, false),
               'senha_temporaria_expira_em', u.senha_temporaria_expira_em,
               'senha_resetada_em', u.senha_resetada_em,
               'senha_resetada_por', u.senha_resetada_por,
               'clubes', coalesce(
                 (
                   select jsonb_agg(
                            jsonb_build_object(
                              'time_id', uc.time_id,
                              'clube', t.nome,
                              'liga_id', uc.liga_id,
                              'liga', pl.nome,
                              'base', pl.base
                            ) order by pl.nome, t.nome
                          )
                     from public.usuario_clubes uc
                     join public.times t on t.id = uc.time_id
                     left join public.plataforma_ligas pl on pl.id = uc.liga_id
                    where uc.usuario_id = u.id
                      and (v_master or lower(pl.dono_usuario) = v_admin_usuario)
                 ),
                 '[]'::jsonb
               )
             ) as item
        from public.usuarios u
       where u.id <> v_admin.id
         and not coalesce(u.administrador, false)
         and (
           v_master
           or exists (
             select 1
               from public.usuario_clubes uc
               join public.plataforma_ligas pl on pl.id = uc.liga_id
              where uc.usuario_id = u.id
                and lower(pl.dono_usuario) = v_admin_usuario
           )
         )
    ) candidatos;

  return jsonb_build_object(
    'ok', true,
    'admin_usuario', v_admin_usuario,
    'master', v_master,
    'usuarios', v_usuarios
  );
end
$function$;

create or replace function public.resetar_senha_usuario_admin(
  p_admin_usuario text,
  p_admin_senha text,
  p_usuario_alvo text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_admin public.usuarios%rowtype;
  v_alvo public.usuarios%rowtype;
  v_admin_usuario text := lower(trim(coalesce(p_admin_usuario, '')));
  v_alvo_usuario text := lower(trim(coalesce(p_usuario_alvo, '')));
  v_master boolean;
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text := '';
  v_temporaria text;
  v_expira_em timestamptz := now() + interval '72 hours';
  i integer;
begin
  select * into v_admin
    from public.usuarios
   where lower(usuario) = v_admin_usuario
     and senha = p_admin_senha;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'admin_invalido');
  end if;

  if coalesce(v_admin.senha_temporaria, false) then
    return jsonb_build_object('ok', false, 'erro', 'admin_senha_temporaria');
  end if;

  v_master := v_admin_usuario = 'adm' and coalesce(v_admin.administrador, false);

  if not v_master and not exists (
    select 1
      from public.plataforma_ligas pl
     where lower(pl.dono_usuario) = v_admin_usuario
  ) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  select * into v_alvo
    from public.usuarios
   where lower(usuario) = v_alvo_usuario
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'usuario_nao_encontrado');
  end if;

  if v_alvo.id = v_admin.id then
    return jsonb_build_object('ok', false, 'erro', 'reset_proprio_usuario');
  end if;

  if coalesce(v_alvo.administrador, false) then
    return jsonb_build_object('ok', false, 'erro', 'alvo_administrador');
  end if;

  if not v_master and not exists (
    select 1
      from public.usuario_clubes uc
      join public.plataforma_ligas pl on pl.id = uc.liga_id
     where uc.usuario_id = v_alvo.id
       and lower(pl.dono_usuario) = v_admin_usuario
  ) then
    return jsonb_build_object('ok', false, 'erro', 'usuario_fora_da_liga');
  end if;

  v_bytes := extensions.gen_random_bytes(10);
  for i in 0..9 loop
    v_codigo := v_codigo || substr(
      v_alfabeto,
      1 + (get_byte(v_bytes, i) % length(v_alfabeto)),
      1
    );
  end loop;
  v_temporaria := 'PL-' || substr(v_codigo, 1, 4) || '-' || substr(v_codigo, 5, 4)
                  || '-' || substr(v_codigo, 9, 2);

  update public.usuarios
     set senha = v_temporaria,
         senha_temporaria = true,
         senha_temporaria_expira_em = v_expira_em,
         senha_resetada_em = now(),
         senha_resetada_por = v_admin_usuario,
         auth_version = coalesce(auth_version, 1) + 1
   where id = v_alvo.id;

  insert into public.senha_resets_admin (
    usuario_id,
    admin_usuario,
    expira_em
  ) values (
    v_alvo.id,
    v_admin_usuario,
    v_expira_em
  );

  return jsonb_build_object(
    'ok', true,
    'usuario_id', v_alvo.id,
    'usuario', lower(v_alvo.usuario),
    'nome', coalesce(nullif(trim(v_alvo.nome), ''), v_alvo.usuario),
    'senha_temporaria', v_temporaria,
    'expira_em', v_expira_em,
    'precisa_trocar_senha', true
  );
end
$function$;

create or replace function public.validar_sessao_usuario(
  p_usuario text,
  p_auth_version bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_u public.usuarios%rowtype;
begin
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

revoke all on function public.listar_usuarios_para_reset_senha(text, text) from public;
revoke all on function public.resetar_senha_usuario_admin(text, text, text) from public;
revoke all on function public.validar_sessao_usuario(text, bigint) from public;

grant execute on function public.listar_usuarios_para_reset_senha(text, text)
  to anon, authenticated, service_role;
grant execute on function public.resetar_senha_usuario_admin(text, text, text)
  to anon, authenticated, service_role;
grant execute on function public.validar_sessao_usuario(text, bigint)
  to anon, authenticated, service_role;
