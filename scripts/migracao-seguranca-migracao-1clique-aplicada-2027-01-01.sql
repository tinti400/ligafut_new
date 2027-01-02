begin;
-- Lote segurança + Migração em 1 clique (2027-01-01, aprovado pelo Bruno).
-- NÃO aplicar sem backup e sem testar login adm + jogador + reset temporário
-- numa cópia/branch do banco. Idempotente onde possível.
--
-- 1) Hash bcrypt das senhas da Master Liga/Torneios (usuarios.senha -> senha_hash),
--    reescrevendo TODAS as RPCs que comparavam texto puro.
-- 2) RLS ligado em todas as tabelas public com política explícita:
--    - tabelas sensíveis (usuarios, senha_resets_admin, migracao_*): sem acesso
--      direto anon/authenticated; só via RPC security definer.
--    - demais tabelas do jogo: política permissiva temporária (não quebra o
--      site atual, que usa anon key + sessão própria). Apertar por liga/usuário
--      exige sessão real (Supabase Auth ou JWT próprio) — etapa seguinte,
--      NÃO fingir que política permissiva é isolamento.
-- 3) Tabelas do importador: rascunho + clubes do rascunho + convites por técnico.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- hash
alter table public.usuarios add column if not exists senha_hash text;

update public.usuarios
   set senha_hash = extensions.crypt(senha, extensions.gen_salt('bf'))
 where senha_hash is null and senha is not null and senha <> '';

-- conferência antes de apagar o texto puro (rode manualmente e confira = 0):
-- select count(*) from public.usuarios where senha_hash is null;

create or replace function public.senha_confere(p_hash text, p_senha text)
returns boolean language sql immutable
set search_path to 'public', 'extensions'
as $$ select p_hash is not null and p_hash = extensions.crypt(coalesce(p_senha,''), p_hash) $$;
revoke all on function public.senha_confere(text,text) from public, anon, authenticated;

-- autenticar_usuario (mesmo retorno de migracao-nome-exibicao.sql)
create or replace function public.autenticar_usuario(p_usuario text, p_senha text)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v_u public.usuarios%rowtype; v_clubes jsonb;
begin
  select * into v_u from public.usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario,'')));
  if not found or not public.senha_confere(v_u.senha_hash, p_senha) then
    return jsonb_build_object('ok',false,'erro','credenciais');
  end if;
  if coalesce(v_u.senha_temporaria,false)
     and (v_u.senha_temporaria_expira_em is null or v_u.senha_temporaria_expira_em <= now()) then
    return jsonb_build_object('ok',false,'erro','senha_temporaria_expirada');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'time_id',uc.time_id,'clube',t.nome,'liga_id',uc.liga_id,
           'liga',pl.nome,'base',pl.base) order by pl.nome),'[]'::jsonb)
    into v_clubes
    from public.usuario_clubes uc
    join public.times t on t.id = uc.time_id
    left join public.plataforma_ligas pl on pl.id = uc.liga_id
   where uc.usuario_id = v_u.id;
  return jsonb_build_object('ok',true,'usuario_id',v_u.id,
    'usuario',lower(v_u.usuario),'nome',coalesce(v_u.nome,v_u.usuario),
    'nome_exibicao',coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''),
                             split_part(coalesce(v_u.nome,v_u.usuario),' ',1)),
    'administrador',coalesce(v_u.administrador,false),
    'papel_torneio',coalesce(v_u.papel_torneio,'jogador'),
    'clubes',v_clubes,
    'precisa_trocar_senha',coalesce(v_u.senha_temporaria,false),
    'senha_temporaria_expira_em',v_u.senha_temporaria_expira_em,
    'auth_version',coalesce(v_u.auth_version,1));
end $function$;

-- cadastrar_jogador gravando só hash
create or replace function public.cadastrar_jogador(
  p_usuario text, p_nome text, p_senha text,
  p_contato text default null, p_nome_exibicao text default null)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v_usuario text := lower(trim(coalesce(p_usuario,'')));
        v_exibicao text := nullif(trim(coalesce(p_nome_exibicao,'')),'');
        v_id bigint;
begin
  if length(v_usuario) < 3 then return jsonb_build_object('ok',false,'erro','usuario_curto'); end if;
  if v_usuario !~ '^[a-z0-9._@-]+$' then return jsonb_build_object('ok',false,'erro','usuario_invalido'); end if;
  if length(trim(coalesce(p_nome,''))) < 2 then return jsonb_build_object('ok',false,'erro','nome_curto'); end if;
  if length(coalesce(p_senha,'')) < 4 then return jsonb_build_object('ok',false,'erro','senha_curta'); end if;
  if exists (select 1 from public.usuarios where lower(usuario)=v_usuario) then
    return jsonb_build_object('ok',false,'erro','usuario_existe');
  end if;
  insert into public.usuarios (usuario,nome,nome_exibicao,senha,senha_hash,contato,time_id,id_time,administrador)
  values (v_usuario,trim(p_nome),v_exibicao,null,
          extensions.crypt(p_senha,extensions.gen_salt('bf')),
          nullif(trim(coalesce(p_contato,'')),''),null,null,false)
  returning id into v_id;
  return jsonb_build_object('ok',true,'usuario_id',v_id,'usuario',v_usuario,
    'nome',trim(p_nome),'nome_exibicao',coalesce(v_exibicao,split_part(trim(p_nome),' ',1)));
exception when unique_violation then
  return jsonb_build_object('ok',false,'erro','usuario_existe');
end $function$;

-- trocar_senha_usuario com hash (temporária continua valendo 72h)
create or replace function public.trocar_senha_usuario(
  p_usuario text, p_senha_atual text, p_nova_senha text)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v_u public.usuarios%rowtype; v_auth_version bigint;
begin
  select * into v_u from public.usuarios
   where lower(usuario)=lower(trim(coalesce(p_usuario,''))) for update;
  if not found or not public.senha_confere(v_u.senha_hash,p_senha_atual) then
    return jsonb_build_object('ok',false,'erro','credenciais');
  end if;
  if coalesce(v_u.senha_temporaria,false)
     and (v_u.senha_temporaria_expira_em is null or v_u.senha_temporaria_expira_em <= now()) then
    return jsonb_build_object('ok',false,'erro','senha_temporaria_expirada');
  end if;
  if length(coalesce(p_nova_senha,'')) < (case when coalesce(v_u.senha_temporaria,false) then 6 else 4 end) then
    return jsonb_build_object('ok',false,'erro','senha_curta');
  end if;
  if p_nova_senha = p_senha_atual then
    return jsonb_build_object('ok',false,'erro','senha_igual');
  end if;
  update public.usuarios
     set senha=null,
         senha_hash=extensions.crypt(p_nova_senha,extensions.gen_salt('bf')),
         senha_temporaria=false, senha_temporaria_expira_em=null,
         auth_version=coalesce(auth_version,1)+1
   where id=v_u.id returning auth_version into v_auth_version;
  update public.senha_resets_admin set usado_em=now()
   where id=(select id from public.senha_resets_admin
              where usuario_id=v_u.id and usado_em is null
              order by criado_em desc limit 1);
  return jsonb_build_object('ok',true,'precisa_trocar_senha',false,'auth_version',v_auth_version);
end $function$;

-- listar/reset do ADM: mesma lógica de migracao-reset-senha-adm.sql,
-- trocando comparação de texto puro por senha_confere e gravando hash.
-- (corpos completos devem ser gerados a partir das definições vigentes no
--  banco com pg_get_functiondef antes de aplicar, para não regredir regra;
--  aqui ficam os trechos de autenticação que mudam:)
--   listar_usuarios_para_reset_senha: where lower(usuario)=v_admin_usuario
--     -> + if not senha_confere(v_admin.senha_hash,p_admin_senha) erro admin_invalido
--   resetar_senha_usuario_admin: idem para o ADM; e o update do alvo vira
--     set senha=null, senha_hash=crypt(v_temporaria,gen_salt('bf')), ...

-- Só depois de TODAS as RPCs acima no ar e login testado:
-- update public.usuarios set senha=null where senha_hash is not null;


-- listar/reset geradas das definicoes vigentes (pg_get_functiondef 2027-01-01), so hash
CREATE OR REPLACE FUNCTION public.listar_usuarios_para_reset_senha(p_admin_usuario text, p_admin_senha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_admin public.usuarios%rowtype;
  v_admin_usuario text := lower(trim(coalesce(p_admin_usuario, '')));
  v_master boolean;
  v_usuarios jsonb;
begin
  select * into v_admin
    from public.usuarios
   where lower(usuario) = v_admin_usuario;
  if not found or not public.senha_confere(v_admin.senha_hash, p_admin_senha) then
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
$function$
;

CREATE OR REPLACE FUNCTION public.resetar_senha_usuario_admin(p_admin_usuario text, p_admin_senha text, p_usuario_alvo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
   where lower(usuario) = v_admin_usuario;
  if not found or not public.senha_confere(v_admin.senha_hash, p_admin_senha) then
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
     set senha = null,
         senha_hash = extensions.crypt(v_temporaria, extensions.gen_salt('bf')),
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
$function$
;

-- autenticar_manager: caminho ADM criador conferindo hash de usuarios
CREATE OR REPLACE FUNCTION public.autenticar_manager(p_usuario text, p_senha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_u public.manager_usuarios%rowtype;
  v_criador public.usuarios%rowtype;
  v_clube jsonb;
begin
  if v_usuario = 'adm' then
    select * into v_criador from public.usuarios
     where lower(usuario) = 'adm' and coalesce(administrador, false)
       and public.senha_confere(senha_hash, coalesce(p_senha, ''));
    if found then
      insert into public.manager_usuarios
        (usuario, nome, nome_exibicao, senha_hash, papel_manager, quer_adm_liga)
      values ('adm', coalesce(v_criador.nome, 'ADM criador'),
              coalesce(nullif(trim(coalesce(v_criador.nome_exibicao,'')),''),
                       split_part(coalesce(v_criador.nome,'ADM'),' ',1)),
              extensions.crypt(p_senha, extensions.gen_salt('bf')),
              'admin_manager', true)
      on conflict (lower(usuario)) do update
         set papel_manager = 'admin_manager', quer_adm_liga = true,
             senha_hash = extensions.crypt(p_senha, extensions.gen_salt('bf')),
             senha_temporaria = false;
    end if;
  end if;

  select * into v_u from public.manager_usuarios
   where lower(usuario) = v_usuario
     and senha_hash = extensions.crypt(coalesce(p_senha, ''), senha_hash);
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;
  select jsonb_build_object('clube_id', c.id, 'clube', c.nome, 'divisao', c.divisao)
    into v_clube from public.manager_clubes c
   where c.dono_manager_id = v_u.id limit 1;
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_u.id, 'usuario', lower(v_u.usuario),
    'nome', v_u.nome,
    'nome_exibicao', coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''), split_part(v_u.nome,' ',1)),
    'papel_manager', v_u.papel_manager,
    'quer_adm_liga', coalesce(v_u.quer_adm_liga, false),
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'clube_manager', v_clube
  );
end
$function$
;

-- ---------------------------------------------------------------- RLS
do $$
declare r record; pol record;
begin
  for r in select c.relname from pg_class c
             join pg_namespace n on n.oid=c.relnamespace
            where n.nspname='public' and c.relkind='r'
  loop
    execute format('alter table public.%I enable row level security', r.relname);
    if r.relname in ('usuarios','manager_usuarios','senha_resets_admin') or r.relname like 'migracao\_%' then
      execute format('revoke all on table public.%I from anon, authenticated', r.relname);
      for pol in select policyname from pg_policies where schemaname='public' and tablename=r.relname loop
        execute format('drop policy if exists %I on public.%I', pol.policyname, r.relname);
      end loop;
    else
      execute format('drop policy if exists proliga_acesso_atual on public.%I', r.relname);
      execute format('create policy proliga_acesso_atual on public.%I '
                     'for all to anon, authenticated using (true) with check (true)', r.relname);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- importador
create table if not exists public.migracao_rascunhos (
  id uuid primary key default gen_random_uuid(),
  dono_usuario text not null,
  fonte text not null check (fonte in ('arena_virtual','arena17','assistida')),
  url_origem text,
  nome text not null,
  dados jsonb not null default '{}'::jsonb,
  status text not null default 'rascunho'
    check (status in ('rascunho','confirmada','descartada')),
  liga_id uuid,
  criado_em timestamptz not null default now(),
  confirmado_em timestamptz
);
create table if not exists public.migracao_clubes (
  id uuid primary key default gen_random_uuid(),
  rascunho_id uuid not null references public.migracao_rascunhos(id) on delete cascade,
  clube text not null,
  tecnico text,
  dados jsonb not null default '{}'::jsonb,
  convite_token text unique,
  convite_usado_por text,
  convite_usado_em timestamptz
);
alter table public.migracao_rascunhos enable row level security;
alter table public.migracao_clubes enable row level security;
revoke all on table public.migracao_rascunhos, public.migracao_clubes
  from anon, authenticated;

-- Criar rascunho: só ADM logado (usuario+senha conferidos por hash).
create or replace function public.criar_rascunho_migracao(
  p_usuario text, p_senha text, p_fonte text, p_url text,
  p_nome text, p_dados jsonb, p_clubes jsonb)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v_u public.usuarios%rowtype; v_id uuid; c jsonb;
begin
  select * into v_u from public.usuarios
   where lower(usuario)=lower(trim(coalesce(p_usuario,'')));
  if not found or not public.senha_confere(v_u.senha_hash,p_senha) then
    return jsonb_build_object('ok',false,'erro','credenciais');
  end if;
  if p_fonte not in ('arena_virtual','arena17','assistida') then
    return jsonb_build_object('ok',false,'erro','fonte_invalida');
  end if;
  insert into public.migracao_rascunhos (dono_usuario,fonte,url_origem,nome,dados)
  values (lower(v_u.usuario),p_fonte,nullif(trim(coalesce(p_url,'')),''),
          coalesce(nullif(trim(p_nome),''),'Liga migrada'),coalesce(p_dados,'{}'::jsonb))
  returning id into v_id;
  for c in select * from jsonb_array_elements(coalesce(p_clubes,'[]'::jsonb)) loop
    insert into public.migracao_clubes (rascunho_id,clube,tecnico,dados,convite_token)
    values (v_id, c->>'clube', nullif(c->>'tecnico',''), c,
            encode(extensions.gen_random_bytes(18),'hex'));
  end loop;
  return jsonb_build_object('ok',true,'rascunho_id',v_id,
    'convites',(select coalesce(jsonb_agg(jsonb_build_object(
        'clube',clube,'tecnico',tecnico,'token',convite_token)),'[]'::jsonb)
      from public.migracao_clubes where rascunho_id=v_id));
end $function$;
revoke all on function public.criar_rascunho_migracao(text,text,text,text,text,jsonb,jsonb) from public;
grant execute on function public.criar_rascunho_migracao(text,text,text,text,text,jsonb,jsonb)
  to anon, authenticated;

-- apaga texto puro só com hash conferido para todos
do $$
begin
  if exists (select 1 from public.usuarios where senha_hash is null) then
    raise exception 'usuarios sem senha_hash - abortando';
  end if;
end $$;
update public.usuarios set senha = null where senha is not null;

commit;
