-- "Como quer ser chamado": nome de exibição escolhido pelo jogador/técnico,
-- usado nas boas-vindas e nas telas. Universos separados: coluna própria
-- em usuarios (Master Liga/Torneios) e em manager_usuarios (Manager).
-- Idempotente.

alter table public.usuarios add column if not exists nome_exibicao text;
alter table public.manager_usuarios add column if not exists nome_exibicao text;

drop function if exists public.cadastrar_jogador(text, text, text, text);
create function public.cadastrar_jogador(
  p_usuario text, p_nome text, p_senha text,
  p_contato text default null, p_nome_exibicao text default null
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario,'')));
  v_exibicao text := nullif(trim(coalesce(p_nome_exibicao,'')),'');
  v_id bigint;
begin
  if length(v_usuario) < 3 then return jsonb_build_object('ok',false,'erro','usuario_curto'); end if;
  if v_usuario !~ '^[a-z0-9._@-]+$' then return jsonb_build_object('ok',false,'erro','usuario_invalido'); end if;
  if length(trim(coalesce(p_nome,''))) < 2 then return jsonb_build_object('ok',false,'erro','nome_curto'); end if;
  if length(coalesce(p_senha,'')) < 4 then return jsonb_build_object('ok',false,'erro','senha_curta'); end if;
  if exists (select 1 from usuarios where lower(usuario)=v_usuario) then
    return jsonb_build_object('ok',false,'erro','usuario_existe');
  end if;
  insert into usuarios (usuario, nome, nome_exibicao, senha, contato, time_id, id_time, administrador)
  values (v_usuario, trim(p_nome), v_exibicao, p_senha,
          nullif(trim(coalesce(p_contato,'')),''), null, null, false)
  returning id into v_id;
  return jsonb_build_object('ok',true,'usuario_id',v_id,'usuario',v_usuario,
    'nome',trim(p_nome),'nome_exibicao',coalesce(v_exibicao, split_part(trim(p_nome),' ',1)));
exception when unique_violation then
  return jsonb_build_object('ok',false,'erro','usuario_existe');
end $function$;

create or replace function public.autenticar_usuario(p_usuario text, p_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public'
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
               'time_id', uc.time_id, 'clube', t.nome,
               'liga_id', uc.liga_id, 'liga', pl.nome, 'base', pl.base
             ) order by pl.nome
           ), '[]'::jsonb)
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
    'nome_exibicao', coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''), split_part(coalesce(v_u.nome, v_u.usuario),' ',1)),
    'administrador', coalesce(v_u.administrador, false),
    'papel_torneio', coalesce(v_u.papel_torneio, 'jogador'),
    'clubes', v_clubes,
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'senha_temporaria_expira_em', v_u.senha_temporaria_expira_em,
    'auth_version', coalesce(v_u.auth_version, 1)
  );
end
$function$;

drop function if exists public.cadastrar_manager(text, text, text, text);
create function public.cadastrar_manager(
  p_usuario text, p_nome text, p_senha text,
  p_contato text default null, p_nome_exibicao text default null
) returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_exibicao text := nullif(trim(coalesce(p_nome_exibicao,'')),'');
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
  insert into public.manager_usuarios (usuario, nome, nome_exibicao, contato, senha_hash, papel_manager)
  values (v_usuario, trim(p_nome), v_exibicao, nullif(trim(coalesce(p_contato, '')), ''),
          extensions.crypt(p_senha, extensions.gen_salt('bf')), 'tecnico')
  returning id into v_id;
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_id, 'usuario', v_usuario,
    'nome', trim(p_nome),
    'nome_exibicao', coalesce(v_exibicao, split_part(trim(p_nome),' ',1)),
    'papel_manager', 'tecnico', 'clube_manager', null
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
    'nome', v_u.nome,
    'nome_exibicao', coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''), split_part(v_u.nome,' ',1)),
    'papel_manager', v_u.papel_manager,
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'clube_manager', v_clube
  );
end
$function$;

grant execute on function public.cadastrar_jogador(text,text,text,text,text) to anon, authenticated;
grant execute on function public.cadastrar_manager(text,text,text,text,text) to anon, authenticated;
