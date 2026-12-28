-- ProLiga Manager: várias ligas por técnico + ADM criador universal +
-- cadastro podendo ser ADM da própria liga. Idempotente.
-- Senha nunca sai daqui: o login universal 'adm' é conferido no banco
-- contra a conta administradora da plataforma e promovido a
-- admin_manager no Manager (hash bcrypt, sem texto puro novo).

alter table public.manager_usuarios
  add column if not exists quer_adm_liga boolean not null default false;
alter table public.manager_universos
  add column if not exists criado_por_manager uuid
    references public.manager_usuarios(id) on delete set null;
alter table public.manager_universos
  add column if not exists descricao text;
create unique index if not exists manager_universos_nome_uidx
  on public.manager_universos (lower(nome));

-- Quem administra uma liga: ADM global do Manager (inclui o criador
-- universal) OU quem criou aquela liga.
create or replace function public.manager_pode_administrar(p_universo uuid, p_ator uuid)
returns boolean
language sql stable security definer set search_path to 'public'
as $function$
  select exists (
    select 1 from public.manager_usuarios u
     where u.id = p_ator and u.papel_manager = 'admin_manager'
  ) or exists (
    select 1 from public.manager_universos un
     where un.id = p_universo and un.criado_por_manager = p_ator
  )
$function$;
grant execute on function public.manager_pode_administrar(uuid, uuid) to anon, authenticated;

-- Cadastro: 'adm' é reservado ao criador universal; quem marca
-- quer_adm_liga pode criar e administrar a própria liga.
drop function if exists public.cadastrar_manager(text, text, text, text, text);
create function public.cadastrar_manager(
  p_usuario text, p_nome text, p_senha text,
  p_contato text default null, p_nome_exibicao text default null,
  p_quer_adm boolean default false
) returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_exibicao text := nullif(trim(coalesce(p_nome_exibicao,'')),'');
  v_id uuid;
begin
  if v_usuario = 'adm' then
    return jsonb_build_object('ok', false, 'erro', 'adm_universal');
  end if;
  if length(v_usuario) < 3 then return jsonb_build_object('ok', false, 'erro', 'usuario_curto'); end if;
  if v_usuario !~ '^[a-z0-9._@-]+$' then return jsonb_build_object('ok', false, 'erro', 'usuario_invalido'); end if;
  if length(trim(coalesce(p_nome, ''))) < 2 then return jsonb_build_object('ok', false, 'erro', 'nome_curto'); end if;
  if length(coalesce(p_senha, '')) < 4 then return jsonb_build_object('ok', false, 'erro', 'senha_curta'); end if;
  if exists (select 1 from public.manager_usuarios where lower(usuario) = v_usuario) then
    return jsonb_build_object('ok', false, 'erro', 'usuario_existe');
  end if;
  insert into public.manager_usuarios
    (usuario, nome, nome_exibicao, contato, senha_hash, papel_manager, quer_adm_liga)
  values (v_usuario, trim(p_nome), v_exibicao, nullif(trim(coalesce(p_contato, '')), ''),
          extensions.crypt(p_senha, extensions.gen_salt('bf')), 'tecnico',
          coalesce(p_quer_adm, false))
  returning id into v_id;
  return jsonb_build_object(
    'ok', true, 'manager_usuario_id', v_id, 'usuario', v_usuario,
    'nome', trim(p_nome),
    'nome_exibicao', coalesce(v_exibicao, split_part(trim(p_nome),' ',1)),
    'papel_manager', 'tecnico', 'quer_adm_liga', coalesce(p_quer_adm, false),
    'clube_manager', null
  );
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'usuario_existe');
end
$function$;
grant execute on function public.cadastrar_manager(text,text,text,text,text,boolean) to anon, authenticated;

-- Login: se for o criador universal (adm administrador da plataforma,
-- senha conferida no banco), entra como admin_manager. A conta Manager
-- 'adm' é criada/promovida na hora, com hash da mesma credencial.
create or replace function public.autenticar_manager(p_usuario text, p_senha text)
returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare
  v_usuario text := lower(trim(coalesce(p_usuario, '')));
  v_u public.manager_usuarios%rowtype;
  v_criador public.usuarios%rowtype;
  v_clube jsonb;
begin
  if v_usuario = 'adm' then
    select * into v_criador from public.usuarios
     where lower(usuario) = 'adm' and coalesce(administrador, false)
       and senha = coalesce(p_senha, '');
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
$function$;
grant execute on function public.autenticar_manager(text, text) to anon, authenticated;

-- Criar liga nova: clona o universo Brasil (100 clubes reais, elencos,
-- competições e calendário) zerado, sem donos. Só ADM global ou quem
-- escolheu ser ADM da própria liga no cadastro.
create or replace function public.manager_criar_liga(p_nome text, p_ator uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_modelo uuid;
  v_novo uuid;
  v_temporada int;
begin
  if not exists (select 1 from public.manager_usuarios
                  where id = p_ator
                    and (papel_manager = 'admin_manager' or quer_adm_liga)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if length(v_nome) < 3 then return jsonb_build_object('ok', false, 'erro', 'nome_curto'); end if;
  if exists (select 1 from public.manager_universos where lower(nome) = lower(v_nome)) then
    return jsonb_build_object('ok', false, 'erro', 'liga_existe');
  end if;
  select id, temporada into v_modelo, v_temporada
    from public.manager_universos where nome = 'Brasil' limit 1;
  if v_modelo is null then return jsonb_build_object('ok', false, 'erro', 'sem_modelo'); end if;

  insert into public.manager_universos
    (nome, temporada, rodada_atual, status, fase_atual, rodada_fase,
     janela_aberta, criado_por_manager, descricao)
  values (v_nome, v_temporada, 0, 'ativo', 'estadual', 0, false, p_ator,
          'Liga criada no ProLiga Manager: calendário real, clubes reais.')
  returning id into v_novo;

  insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
  select v_novo, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio
    from public.manager_competicoes where universo_id = v_modelo;

  create temp table _mapa_clubes (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_clubes (antigo, novo)
  select id, gen_random_uuid() from public.manager_clubes where universo_id = v_modelo;

  insert into public.manager_clubes
    (id, universo_id, nome, divisao, forca, caixa, moral_torcida, moral_elenco,
     formacao, tatica, dono_usuario, aberto_humano, assumido_em, dono_manager_id, uf)
  select m.novo, v_novo, c.nome, c.divisao, c.forca, c.caixa, 50, 50,
         c.formacao, c.tatica, null, true, null, null, c.uf
    from public.manager_clubes c join _mapa_clubes m on m.antigo = c.id
   where c.universo_id = v_modelo;

  create temp table _mapa_jogadores (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_jogadores (antigo, novo)
  select id, gen_random_uuid() from public.manager_elencos where universo_id = v_modelo;

  insert into public.manager_elencos
    (id, universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
     setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
     origem_tipo, titular, gols_temporada, reserva, posicao_escalacao)
  select mj.novo, v_novo, mc.novo, e.fonte, e.base_jogador_id, e.nome, e.nome_chave,
         e.posicao, e.setor, e.overall, e.nacionalidade, e.valor, e.salario,
         e.imagem_url, e.clube_origem, e.origem_tipo, e.titular, 0,
         e.reserva, e.posicao_escalacao
    from public.manager_elencos e
    join _mapa_clubes mc on mc.antigo = e.clube_id
    join _mapa_jogadores mj on mj.antigo = e.id
   where e.universo_id = v_modelo;

  insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
  select v_novo, mj.novo, mc.novo, 100
    from public.manager_direitos d
    join _mapa_jogadores mj on mj.antigo = d.jogador_id
    join _mapa_clubes mc on mc.antigo = d.clube_id
   where d.universo_id = v_modelo and d.percentual = 100;

  insert into public.manager_clube_competicoes
    (universo_id, clube_id, competicao, temporada, status, criterio)
  select v_novo, mc.novo, cc.competicao, cc.temporada, cc.status, cc.criterio
    from public.manager_clube_competicoes cc
    join _mapa_clubes mc on mc.antigo = cc.clube_id
   where cc.universo_id = v_modelo;

  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (v_novo, 'liga', 'Liga ' || v_nome || ' criada: temporada começa pelos estaduais.');
  return jsonb_build_object('ok', true, 'universo_id', v_novo, 'nome', v_nome);
end
$function$;
grant execute on function public.manager_criar_liga(text, uuid) to anon, authenticated;

-- Rodada simultânea e janela: ADM global OU criador da liga.
-- (manager_definir_janela conferia papel 'admin', que não existe: corrigido.)
create or replace function public.manager_abrir_rodada(
  p_universo uuid, p_prazo_horas numeric, p_prazo_em timestamptz,
  p_auto_abrir boolean, p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_prox jsonb; v_prazo timestamptz;
  v_horas numeric := coalesce(nullif(p_prazo_horas, 0), 24);
  v_id uuid;
begin
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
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
  if v_prazo <= now() then return jsonb_build_object('ok', false, 'erro', 'prazo_passado'); end if;
  insert into public.manager_rodadas
    (universo_id, temporada, fase, rodada, prazo_em, prazo_horas, auto_abrir_proxima, aberta_por)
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
    'fase', v_prox ->> 'fase', 'rodada', (v_prox ->> 'rodada')::int, 'prazo_em', v_prazo);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
end
$function$;

create or replace function public.manager_cancelar_rodada(p_rodada uuid, p_ator_manager_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare v_universo uuid;
begin
  select universo_id into v_universo from public.manager_rodadas where id = p_rodada;
  if v_universo is null or not public.manager_pode_administrar(v_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_rodadas set status = 'cancelada'
   where id = p_rodada and status = 'aberta';
  if not found then return jsonb_build_object('ok', false, 'erro', 'rodada_fechada'); end if;
  return jsonb_build_object('ok', true);
end
$function$;

create or replace function public.manager_definir_janela(
  p_universo uuid, p_aberta boolean,
  p_abre_em timestamptz default null, p_fecha_em timestamptz default null,
  p_ator_manager_id uuid default null
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.manager_pode_administrar(p_universo, p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_universos
     set janela_aberta = p_aberta, janela_abre_em = p_abre_em, janela_fecha_em = p_fecha_em
   where id = p_universo;
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (p_universo, 'janela',
    case when p_aberta then '🪟 Janela de transferências aberta pelo ADM.'
         else '🪟 Janela de transferências fechada pelo ADM.' end);
  return jsonb_build_object('ok', true, 'janela_aberta', public.manager_janela_aberta(p_universo));
end
$function$;

grant execute on function public.manager_abrir_rodada(uuid, numeric, timestamptz, boolean, uuid) to anon, authenticated;
grant execute on function public.manager_cancelar_rodada(uuid, uuid) to anon, authenticated;
grant execute on function public.manager_definir_janela(uuid, boolean, timestamptz, timestamptz, uuid) to anon, authenticated;
