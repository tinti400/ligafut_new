-- ============================================================================
-- ProLiga FC — Isolamento total de ligas, FASE ADITIVA (banco)
-- Aplicada em 2027-01-01. NÃO quebra o cliente atual (sem header de sessão):
--   * cria a tabela `sessoes` trancada (RLS, sem grant p/ anon/authenticated)
--   * autenticar_usuario / autenticar_manager passam a emitir `sessao_token`
--     (campo NOVO na resposta; nenhum campo existente é removido/alterado)
--   * helpers SECURITY DEFINER que leem o header `x-proliga-sessao`
--     (request.headers do PostgREST) e validam hash + expiração + auth_version
--   * troca/reset de senha apaga as sessões do usuário (e o auth_version
--     continua invalidando qualquer sessão que escape)
--   * backfill de liga_id onde o caminho é certo (classificacao,
--     copa_classificacao). Rodadas nulas NÃO são preenchidas: são o
--     campeonato legado de 32 clubes misturando as 2 ligas (jogos cruzados),
--     sem liga_id correto — ficam visíveis só ao criador quando as policies
--     entrarem (pode_liga(null) = só criador).
-- As policies e os guards de RPC ficam em migracao-isolamento-policies.sql e
-- migracao-isolamento-rpcs.sql e só são aplicados DEPOIS do deploy do cliente
-- que envia o header (ordem no cabeçalho de cada arquivo).
-- Backup prévio: ~/workspace/proliga-fc/backup-antes-isolamento-2027-01-01.json
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Tabela de sessões (token opaco; no banco só o sha256)
-- ---------------------------------------------------------------------------
create table if not exists public.sessoes (
  id                uuid primary key default gen_random_uuid(),
  token_hash        text not null unique,
  tipo              text not null check (tipo in ('master','manager')),
  usuario_id        bigint references public.usuarios(id) on delete cascade,
  manager_usuario_id uuid references public.manager_usuarios(id) on delete cascade,
  criada_em         timestamptz not null default now(),
  expira_em         timestamptz not null default (now() + interval '30 days'),
  auth_version      bigint not null default 1,
  check ((tipo = 'master')  = (usuario_id is not null)),
  check ((tipo = 'manager') = (manager_usuario_id is not null))
);
create index if not exists sessoes_token_hash_idx on public.sessoes (token_hash);
create index if not exists sessoes_usuario_idx    on public.sessoes (usuario_id);
create index if not exists sessoes_manager_idx    on public.sessoes (manager_usuario_id);
create index if not exists sessoes_expira_idx     on public.sessoes (expira_em);

alter table public.sessoes enable row level security;
revoke all on public.sessoes from public, anon, authenticated;
-- sem policy de propósito: só funções SECURITY DEFINER (dono) acessam.

-- Manager não tinha auth_version; aditivo, default 1.
alter table public.manager_usuarios
  add column if not exists auth_version bigint not null default 1;

-- Índices de apoio aos helpers (aditivos).
create index if not exists usuario_clubes_usuario_liga_idx
  on public.usuario_clubes (usuario_id, liga_id);
create index if not exists manager_clubes_dono_universo_idx
  on public.manager_clubes (dono_manager_id, universo_id);
create index if not exists torneio_inscricoes_torneio_usuario_idx
  on public.torneio_inscricoes (torneio_id, lower(usuario));

-- ---------------------------------------------------------------------------
-- 2. Internos: hash do header e emissão de sessão (sem EXECUTE p/ anon)
-- ---------------------------------------------------------------------------
create or replace function public._sessao_token_hash()
returns text
language plpgsql stable security definer
set search_path to 'public','extensions'
as $fn$
declare v_headers text; v_token text;
begin
  v_headers := current_setting('request.headers', true);
  if v_headers is null or v_headers = '' then return null; end if;
  v_token := nullif(trim(coalesce(v_headers::jsonb ->> 'x-proliga-sessao','')), '');
  if v_token is null then return null; end if;
  return encode(extensions.digest(v_token, 'sha256'), 'hex');
exception when others then
  return null;
end $fn$;
revoke all on function public._sessao_token_hash() from public, anon, authenticated;

create or replace function public._criar_sessao(
  p_tipo text, p_usuario_id bigint, p_manager_usuario_id uuid, p_auth_version bigint)
returns jsonb
language plpgsql security definer
set search_path to 'public','extensions'
as $fn$
declare v_token text; v_expira timestamptz := now() + interval '30 days';
begin
  delete from public.sessoes where expira_em <= now();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessoes (token_hash, tipo, usuario_id, manager_usuario_id, expira_em, auth_version)
  values (encode(extensions.digest(v_token,'sha256'),'hex'),
          p_tipo, p_usuario_id, p_manager_usuario_id, v_expira, coalesce(p_auth_version,1));
  return jsonb_build_object('token', v_token, 'expira_em', v_expira);
end $fn$;
revoke all on function public._criar_sessao(text,bigint,uuid,bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Helpers de sessão/autorização (EXECUTE p/ anon: policies rodam como anon;
--    só revelam dados da própria sessão apresentada no header)
-- ---------------------------------------------------------------------------
create or replace function public.sessao_info()
returns jsonb
language plpgsql stable security definer
set search_path to 'public','extensions'
as $fn$
declare v_hash text; v_s public.sessoes%rowtype; v_u public.usuarios%rowtype;
        v_m public.manager_usuarios%rowtype; v_clubes jsonb;
begin
  v_hash := public._sessao_token_hash();
  if v_hash is null then return null; end if;
  select * into v_s from public.sessoes
   where token_hash = v_hash and expira_em > now();
  if not found then return null; end if;

  if v_s.tipo = 'master' then
    select * into v_u from public.usuarios where id = v_s.usuario_id;
    if not found then return null; end if;
    if coalesce(v_u.auth_version,1) <> v_s.auth_version then return null; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
             'time_id',uc.time_id,'clube',t.nome,'liga_id',uc.liga_id,
             'liga',pl.nome,'base',pl.base) order by pl.nome),'[]'::jsonb)
      into v_clubes
      from public.usuario_clubes uc
      join public.times t on t.id = uc.time_id
      left join public.plataforma_ligas pl on pl.id = uc.liga_id
     where uc.usuario_id = v_u.id;
    return jsonb_build_object(
      'ok', true, 'tipo','master',
      'usuario_id', v_u.id, 'manager_usuario_id', null,
      'usuario', lower(v_u.usuario),
      'nome', coalesce(v_u.nome, v_u.usuario),
      'administrador', coalesce(v_u.administrador,false),
      -- criador = 'adm' + administrador (mesma regra do reset de senha);
      -- administrador sozinho NÃO é criador (vasco@/botafogo@ também têm a flag)
      'eh_criador', (lower(v_u.usuario) = 'adm' and coalesce(v_u.administrador,false)),
      'papel_torneio', coalesce(v_u.papel_torneio,'jogador'),
      'auth_version', coalesce(v_u.auth_version,1),
      'clubes', v_clubes,
      'expira_em', v_s.expira_em);
  else
    select * into v_m from public.manager_usuarios where id = v_s.manager_usuario_id;
    if not found then return null; end if;
    if coalesce(v_m.auth_version,1) <> v_s.auth_version then return null; end if;
    return jsonb_build_object(
      'ok', true, 'tipo','manager',
      'usuario_id', null, 'manager_usuario_id', v_m.id,
      'usuario', lower(v_m.usuario),
      'nome', v_m.nome,
      'administrador', coalesce(v_m.papel_manager,'') = 'admin_manager',
      'eh_criador', coalesce(v_m.papel_manager,'') = 'admin_manager',
      'papel_manager', v_m.papel_manager,
      'auth_version', coalesce(v_m.auth_version,1),
      'clubes', '[]'::jsonb,
      'expira_em', v_s.expira_em);
  end if;
end $fn$;

create or replace function public.sessao_usuario_id()
returns bigint language sql stable security definer set search_path to 'public'
as $fn$ select case when public.sessao_info() ->> 'tipo' = 'master'
                    then (public.sessao_info() ->> 'usuario_id')::bigint end $fn$;

create or replace function public.sessao_manager_id()
returns uuid language sql stable security definer set search_path to 'public'
as $fn$ select case when public.sessao_info() ->> 'tipo' = 'manager'
                    then (public.sessao_info() ->> 'manager_usuario_id')::uuid end $fn$;

create or replace function public.sessao_usuario()
returns text language sql stable security definer set search_path to 'public'
as $fn$ select public.sessao_info() ->> 'usuario' $fn$;

create or replace function public.eh_criador()
returns boolean language sql stable security definer set search_path to 'public'
as $fn$ select coalesce(public.sessao_info() ->> 'tipo' = 'master'
                    and (public.sessao_info() ->> 'eh_criador')::boolean, false) $fn$;

create or replace function public.eh_criador_manager()
returns boolean language sql stable security definer set search_path to 'public'
as $fn$ select coalesce(public.sessao_info() ->> 'tipo' = 'manager'
                    and (public.sessao_info() ->> 'eh_criador')::boolean, false) $fn$;

-- Dono da liga (ou criador): operações de ADM da liga.
create or replace function public.dono_liga(p_liga_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v jsonb := public.sessao_info();
begin
  if v is null or v ->> 'tipo' <> 'master' then return false; end if;
  if (v ->> 'eh_criador')::boolean then return true; end if;
  if p_liga_id is null then return false; end if;
  return exists (select 1 from public.plataforma_ligas pl
                  where pl.id = p_liga_id
                    and lower(pl.dono_usuario) = v ->> 'usuario');
end $fn$;

-- Membro da liga: criador, dono da plataforma ou vínculo usuario_clubes.
-- liga_id nulo (legado/órfão): só o criador enxerga.
create or replace function public.pode_liga(p_liga_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v jsonb := public.sessao_info();
begin
  if v is null or v ->> 'tipo' <> 'master' then return false; end if;
  if (v ->> 'eh_criador')::boolean then return true; end if;
  if p_liga_id is null then return false; end if;
  return exists (select 1 from public.plataforma_ligas pl
                  where pl.id = p_liga_id
                    and lower(pl.dono_usuario) = v ->> 'usuario')
      or exists (select 1 from public.usuario_clubes uc
                  where uc.usuario_id = (v ->> 'usuario_id')::bigint
                    and uc.liga_id = p_liga_id);
end $fn$;

create or replace function public.pode_time(p_time_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v_liga uuid;
begin
  if p_time_id is null then return false; end if;
  select liga_id into v_liga from public.times where id = p_time_id;
  if not found then return false; end if;
  return public.pode_liga(v_liga);
end $fn$;

-- Manager: criador manager (admin_manager), criador do universo ou dono de
-- clube no universo. criado_por (texto) é o legado de criado_por_manager.
create or replace function public.pode_universo_manager(p_universo_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v jsonb := public.sessao_info(); v_mgr uuid;
begin
  if v is null or v ->> 'tipo' <> 'manager' then return false; end if;
  if (v ->> 'eh_criador')::boolean then return true; end if;
  if p_universo_id is null then return false; end if;
  v_mgr := (v ->> 'manager_usuario_id')::uuid;
  return exists (select 1 from public.manager_universos u
                  where u.id = p_universo_id
                    and (u.criado_por_manager = v_mgr
                         or lower(coalesce(u.criado_por,'')) = v ->> 'usuario'))
      or exists (select 1 from public.manager_clubes c
                  where c.universo_id = p_universo_id
                    and c.dono_manager_id = v_mgr);
end $fn$;

-- Torneios rápidos: criador, quem criou (criado_por = usuario) ou inscrito.
create or replace function public.pode_torneio(p_torneio_id uuid)
returns boolean
language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v jsonb := public.sessao_info();
begin
  if v is null or v ->> 'tipo' <> 'master' then return false; end if;
  if (v ->> 'eh_criador')::boolean then return true; end if;
  if p_torneio_id is null then return false; end if;
  return exists (select 1 from public.torneios t
                  where t.id = p_torneio_id
                    and lower(coalesce(t.criado_por,'')) = v ->> 'usuario')
      or exists (select 1 from public.torneio_inscricoes i
                  where i.torneio_id = p_torneio_id
                    and lower(i.usuario) = v ->> 'usuario');
end $fn$;

-- Logout: apaga a sessão apresentada no header.
create or replace function public.encerrar_sessao()
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
declare v_hash text := public._sessao_token_hash(); v_n int;
begin
  if v_hash is null then return jsonb_build_object('ok',true,'encerrada',false); end if;
  delete from public.sessoes where token_hash = v_hash;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok',true,'encerrada', v_n > 0);
end $fn$;

grant execute on function
  public.sessao_info(), public.sessao_usuario_id(), public.sessao_manager_id(),
  public.sessao_usuario(), public.eh_criador(), public.eh_criador_manager(),
  public.dono_liga(uuid), public.pode_liga(uuid), public.pode_time(uuid),
  public.pode_universo_manager(uuid), public.pode_torneio(uuid),
  public.encerrar_sessao()
to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Login emite token (resposta atual preservada + sessao_token/expira)
-- ---------------------------------------------------------------------------
create or replace function public.autenticar_usuario(p_usuario text, p_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
declare v_u public.usuarios%rowtype; v_clubes jsonb; v_sessao jsonb;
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
  v_sessao := public._criar_sessao('master', v_u.id, null, coalesce(v_u.auth_version,1));
  return jsonb_build_object('ok',true,'usuario_id',v_u.id,
    'usuario',lower(v_u.usuario),'nome',coalesce(v_u.nome,v_u.usuario),
    'nome_exibicao',coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''),
                             split_part(coalesce(v_u.nome,v_u.usuario),' ',1)),
    'administrador',coalesce(v_u.administrador,false),
    'papel_torneio',coalesce(v_u.papel_torneio,'jogador'),
    'clubes',v_clubes,
    'precisa_trocar_senha',coalesce(v_u.senha_temporaria,false),
    'senha_temporaria_expira_em',v_u.senha_temporaria_expira_em,
    'auth_version',coalesce(v_u.auth_version,1),
    'sessao_token',v_sessao ->> 'token',
    'sessao_expira_em',v_sessao -> 'expira_em');
end $fn$;

create or replace function public.autenticar_manager(p_usuario text, p_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_u public.manager_usuarios%rowtype;
  v_criador public.usuarios%rowtype;
  v_clube jsonb;
  v_sessao jsonb;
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
  v_sessao := public._criar_sessao('manager', null, v_u.id, coalesce(v_u.auth_version,1));
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_u.id, 'usuario', lower(v_u.usuario),
    'nome', v_u.nome,
    'nome_exibicao', coalesce(nullif(trim(coalesce(v_u.nome_exibicao,'')),''), split_part(v_u.nome,' ',1)),
    'papel_manager', v_u.papel_manager,
    'quer_adm_liga', coalesce(v_u.quer_adm_liga, false),
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'clube_manager', v_clube,
    'auth_version', coalesce(v_u.auth_version,1),
    'sessao_token', v_sessao ->> 'token',
    'sessao_expira_em', v_sessao -> 'expira_em'
  );
end
$fn$;

-- ---------------------------------------------------------------------------
-- 5. Troca/reset de senha derruba as sessões (auth_version já invalidava;
--    apagar é a segunda trava e limpa a tabela)
-- ---------------------------------------------------------------------------
create or replace function public.trocar_senha_usuario(p_usuario text, p_senha_atual text, p_nova_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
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
  delete from public.sessoes where usuario_id = v_u.id;
  update public.senha_resets_admin set usado_em=now()
   where id=(select id from public.senha_resets_admin
              where usuario_id=v_u.id and usado_em is null
              order by criado_em desc limit 1);
  return jsonb_build_object('ok',true,'precisa_trocar_senha',false,'auth_version',v_auth_version);
end $fn$;

create or replace function public.trocar_senha_manager(p_usuario text, p_senha_atual text, p_nova_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
declare v_u public.manager_usuarios%rowtype; v_auth_version bigint;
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
         senha_temporaria = false,
         auth_version = coalesce(auth_version,1) + 1
   where id = v_u.id returning auth_version into v_auth_version;
  delete from public.sessoes where manager_usuario_id = v_u.id;
  return jsonb_build_object('ok', true, 'auth_version', v_auth_version);
end
$fn$;

create or replace function public.resetar_senha_usuario_admin(p_admin_usuario text, p_admin_senha text, p_usuario_alvo text)
returns jsonb
language plpgsql security definer set search_path to 'public','extensions'
as $fn$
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

  delete from public.sessoes where usuario_id = v_alvo.id;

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
$fn$;

-- ---------------------------------------------------------------------------
-- 6. Backfill de liga_id (só caminho certo)
-- ---------------------------------------------------------------------------
update public.classificacao c
   set liga_id = t.liga_id
  from public.times t
 where t.id = c.id_time and c.liga_id is null and t.liga_id is not null;

update public.copa_classificacao cc
   set liga_id = cp.liga_id
  from public.copa cp
 where cp.id = cc.copa_id and cc.liga_id is null and cp.liga_id is not null;

-- rodadas (62 nulas): campeonato legado misto das 2 ligas — sem backfill.
-- usuarios (3 nulos): legado, ignorar. jogadores_base_efootball: catálogo
-- global, nulo é o correto. Liga órfã e460cbcd: decisão do Bruno é manter;
-- as policies a deixarão visível só ao criador.

commit;
