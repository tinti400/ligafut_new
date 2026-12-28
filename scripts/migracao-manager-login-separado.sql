-- ProLiga Manager: login de time SEPARADO do login da Master Liga.
-- Regra do Bruno: Brasfoot é universo separado. Conta, papel e sessão do
-- Manager não usam nem misturam com usuarios/usuario_clubes da Master
-- Liga (EA FC/eFootball), e vice-versa.
-- Idempotente. A conta admin_manager inicial é semeada fora deste arquivo
-- (senha temporária nunca vai pro repositório).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.manager_usuarios (
  id uuid primary key default gen_random_uuid(),
  usuario text not null,
  nome text not null,
  contato text,
  senha_hash text not null,
  papel_manager text not null default 'tecnico'
    check (papel_manager in ('tecnico', 'admin_manager')),
  senha_temporaria boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists manager_usuarios_usuario_uidx
  on public.manager_usuarios (lower(usuario));

-- Clube do Manager pertence a um usuário Manager, nunca a um login da
-- Master Liga. dono_usuario fica só como rótulo de exibição do técnico
-- Manager (preenchido junto com dono_manager_id).
alter table public.manager_clubes
  add column if not exists dono_manager_id uuid
    references public.manager_usuarios(id) on delete set null;
create unique index if not exists manager_clubes_um_por_tecnico_uidx
  on public.manager_clubes (universo_id, dono_manager_id)
  where dono_manager_id is not null;
create index if not exists manager_clubes_dono_manager_idx
  on public.manager_clubes (dono_manager_id);

-- Limpa qualquer vínculo antigo feito com login da Master Liga
-- (dono_usuario sem dono_manager_id não é técnico Manager válido).
update public.manager_clubes
   set dono_usuario = null, assumido_em = null
 where dono_manager_id is null and dono_usuario is not null;

alter table public.manager_usuarios enable row level security;
drop policy if exists manager_usuarios_sem_acesso_direto on public.manager_usuarios;
-- Sem policy de leitura/escrita pra anon: acesso só pelas RPCs abaixo
-- (security definer). Senha nunca sai da tabela.
revoke all on public.manager_usuarios from anon, authenticated;
grant all on public.manager_usuarios to service_role;

create or replace function public.cadastrar_manager(
  p_usuario text, p_nome text, p_senha text, p_contato text default null
) returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_id uuid;
begin
  if length(v_usuario) < 3 then
    return jsonb_build_object('ok', false, 'erro', 'usuario_curto');
  end if;
  if v_usuario !~ '^[a-z0-9._@-]+$' then
    return jsonb_build_object('ok', false, 'erro', 'usuario_invalido');
  end if;
  if length(trim(coalesce(p_nome, ''))) < 2 then
    return jsonb_build_object('ok', false, 'erro', 'nome_curto');
  end if;
  if length(coalesce(p_senha, '')) < 4 then
    return jsonb_build_object('ok', false, 'erro', 'senha_curta');
  end if;
  if exists (select 1 from public.manager_usuarios where lower(usuario) = v_usuario) then
    return jsonb_build_object('ok', false, 'erro', 'usuario_existe');
  end if;
  insert into public.manager_usuarios (usuario, nome, contato, senha_hash, papel_manager)
  values (v_usuario, trim(p_nome), nullif(trim(coalesce(p_contato, '')), ''),
          extensions.crypt(p_senha, extensions.gen_salt('bf')), 'tecnico')
  returning id into v_id;
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_id, 'usuario', v_usuario,
    'nome', trim(p_nome), 'papel_manager', 'tecnico', 'clube_manager', null
  );
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'usuario_existe');
end
$function$;

create or replace function public.autenticar_manager(p_usuario text, p_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare
  v_u public.manager_usuarios%rowtype;
  v_clube jsonb;
begin
  select * into v_u
    from public.manager_usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')))
     and senha_hash = extensions.crypt(coalesce(p_senha, ''), senha_hash);
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;
  select jsonb_build_object('clube_id', c.id, 'clube', c.nome, 'divisao', c.divisao)
    into v_clube
    from public.manager_clubes c
   where c.dono_manager_id = v_u.id
   limit 1;
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_u.id, 'usuario', lower(v_u.usuario),
    'nome', v_u.nome, 'papel_manager', v_u.papel_manager,
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'clube_manager', v_clube
  );
end
$function$;

create or replace function public.trocar_senha_manager(
  p_usuario text, p_senha_atual text, p_nova_senha text
) returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare v_u public.manager_usuarios%rowtype;
begin
  select * into v_u
    from public.manager_usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')))
     and senha_hash = extensions.crypt(coalesce(p_senha_atual, ''), senha_hash)
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;
  if length(coalesce(p_nova_senha, '')) < 6 then
    return jsonb_build_object('ok', false, 'erro', 'senha_curta');
  end if;
  if p_nova_senha = p_senha_atual then
    return jsonb_build_object('ok', false, 'erro', 'senha_igual');
  end if;
  update public.manager_usuarios
     set senha_hash = extensions.crypt(p_nova_senha, extensions.gen_salt('bf')),
         senha_temporaria = false
   where id = v_u.id;
  return jsonb_build_object('ok', true);
end
$function$;

grant execute on function public.cadastrar_manager(text, text, text, text) to anon, authenticated;
grant execute on function public.autenticar_manager(text, text) to anon, authenticated;
grant execute on function public.trocar_senha_manager(text, text, text) to anon, authenticated;
