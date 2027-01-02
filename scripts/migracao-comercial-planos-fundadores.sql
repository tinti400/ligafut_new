-- ============================================================================
-- ProLiga FC — FRENTE 4: comercial (planos de ADM + fundadores)
-- PREPARADO, NÃO APLICADO. Coordenador aplica com backup, depois do deploy
-- do cliente (o cliente degrada honesto sem esta migração: mostra
-- "cobrança ainda não ativada" e não gera pedido).
--
-- Regras de Bruno (2027-01-02):
--   Básico R$ 19,90/1 liga · Médio R$ 49,90/3 · Premium R$ 99,90/6.
--   PERÍODO não definido: fica em plataforma_comercial_config.periodo_dias
--   (nulo = a definir), editável pelo adm criador em /admin/comercial.
--   Cobrança nasce DESLIGADA (cobranca_ativa=false, sem WhatsApp): pedido
--   só é gerado com ativa + período + WhatsApp configurados. Ninguém é
--   cobrado por esta migração.
--   Fundadores: 10 primeiros criadores de liga ganham acesso vitalício
--   (plano 'vitalicio', teto de 6 ligas = Premium, sem vencimento).
--   Critério auditável, duas vias, nenhuma automática nesta migração:
--     a) registrar_fundadores() (adm criador): concede na ordem da
--        PRIMEIRA liga criada em plataforma_ligas (min(created_at) por
--        dono, desempate pelo login), pulando o próprio 'adm'. A lista
--        ordenada é conferível antes em fundadores_candidatos().
--     b) reivindicar_fundador() (o próprio ADM, chamado pelo cliente
--        após criar a 1ª liga): só funciona com fundador_ativo=true
--        (Bruno liga na abertura da oferta) e vaga restante; a ordem é
--        a da concessão registrada (fundador_numero/fundador_em).
--   ATENÇÃO: donos de liga anteriores à oferta (ligas do próprio Bruno e
--   legadas) aparecem no topo de (a) — Bruno decide se eles consomem vaga
--   antes de rodar registrar_fundadores(). Nada é concedido sozinho.
--
-- Segurança/isolamento:
--   - plano_pedidos: SELECT só do próprio usuário ou do adm criador;
--     escrita direta nenhuma (sem policy de insert/update/delete) — só
--     pelas RPCs security definer abaixo. Preço e período são snapshot
--     do servidor, nunca vêm do cliente.
--   - plataforma_comercial_config: sem policy e sem grant; leitura só
--     pela RPC pública (WhatsApp só aparece com cobrança ativa), escrita
--     só adm criador via RPC.
--   - plataforma_admins: policies apertadas — o próprio usuário não
--     consegue se marcar fundador nem se dar vencimento/plano pago
--     (insert/update próprios só 'basico' sem fundador/vencimento;
--     delete só criador). Quem ativa plano é validar_pedido_plano.
--   - Validação idempotente: pedido resolvido devolve o status, não
--     ativa/estende de novo (mesmo padrão de validar_pedido_moedas).
-- Idempotente: pode rodar de novo sem duplicar config, pedido ou fundador.
-- Rollback: dropar funções/tabelas novas e as colunas novas de
-- plataforma_admins; restaurar policies iso_* de plataforma_admins do
-- backup pré-aplicação.
-- ============================================================================

begin;

-- 1. Assinatura/fundador na linha que já existe (plataforma_admins) --------
alter table public.plataforma_admins
  add column if not exists plano_vencimento timestamptz,
  add column if not exists plano_ativado_em timestamptz,
  add column if not exists fundador boolean not null default false,
  add column if not exists fundador_numero integer,
  add column if not exists fundador_em timestamptz;

create unique index if not exists plataforma_admins_fundador_numero_uidx
  on public.plataforma_admins (fundador_numero) where fundador_numero is not null;

-- Aperta as policies: sem isto, o insert próprio ('basico') poderia nascer
-- com fundador=true. Update próprio não toca linha de fundador.
drop policy if exists iso_insert on public.plataforma_admins;
drop policy if exists iso_update on public.plataforma_admins;
drop policy if exists iso_delete on public.plataforma_admins;
create policy iso_insert on public.plataforma_admins for insert to anon, authenticated
  with check (public.eh_criador() or (
    lower(usuario) = public.sessao_usuario() and plano = 'basico'
    and coalesce(fundador, false) = false and fundador_numero is null
    and fundador_em is null and plano_vencimento is null));
create policy iso_update on public.plataforma_admins for update to anon, authenticated
  using (public.eh_criador() or (lower(usuario) = public.sessao_usuario() and coalesce(fundador, false) = false))
  with check (public.eh_criador() or (
    lower(usuario) = public.sessao_usuario() and plano = 'basico'
    and coalesce(fundador, false) = false and fundador_numero is null
    and fundador_em is null and plano_vencimento is null));
create policy iso_delete on public.plataforma_admins for delete to anon, authenticated
  using (public.eh_criador());

-- 2. Config comercial (singleton) ------------------------------------------
create table if not exists public.plataforma_comercial_config (
  id integer primary key check (id = 1),
  periodo_dias integer check (periodo_dias is null or periodo_dias > 0),
  cobranca_ativa boolean not null default false,
  whatsapp_cobranca text,
  fundador_ativo boolean not null default false,
  fundador_vagas integer not null default 10 check (fundador_vagas >= 0),
  atualizado_por text,
  updated_at timestamptz not null default now()
);
insert into public.plataforma_comercial_config (id) values (1)
  on conflict (id) do nothing;
alter table public.plataforma_comercial_config enable row level security;
revoke all on public.plataforma_comercial_config from public, anon, authenticated;

-- 3. Pedidos de plano (espelho do padrão moedas_pedidos) --------------------
create table if not exists public.plano_pedidos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique
    default ('PLN-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8))),
  usuario text not null,
  usuario_id bigint,
  plano text not null check (plano in ('basico', 'medio', 'premium')),
  valor_brl numeric(10,2) not null check (valor_brl > 0),
  periodo_dias integer check (periodo_dias is null or periodo_dias > 0),
  status text not null default 'pendente'
    check (status in ('pendente', 'pago', 'recusado', 'cancelado')),
  vencimento_resultante timestamptz,
  validado_por text,
  validado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Um pedido pendente por ADM (repetir o mesmo plano devolve o existente).
create unique index if not exists plano_pedidos_um_pendente_uidx
  on public.plano_pedidos (lower(usuario)) where status = 'pendente';
create index if not exists plano_pedidos_status_idx
  on public.plano_pedidos (status, created_at desc);

alter table public.plano_pedidos enable row level security;
drop policy if exists iso_select on public.plano_pedidos;
create policy iso_select on public.plano_pedidos for select to anon, authenticated
  using (public.eh_criador()
         or lower(usuario) = public.sessao_usuario()
         or (usuario_id is not null and usuario_id = public.sessao_usuario_id()));
revoke all on public.plano_pedidos from public, anon, authenticated;
grant select on public.plano_pedidos to anon, authenticated;

-- 4. Preço oficial no servidor (espelha PLANOS em src/utils/plataforma.ts) --
create or replace function public.comercial_preco_plano(p_plano text)
returns numeric language sql immutable
as $fn$ select case p_plano
  when 'basico' then 19.90::numeric
  when 'medio' then 49.90::numeric
  when 'premium' then 99.90::numeric
end $fn$;
revoke all on function public.comercial_preco_plano(text) from public, anon, authenticated;

-- 5. Config pública (contador honesto; WhatsApp só com cobrança ativa) -----
create or replace function public.comercial_config_publica()
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v public.plataforma_comercial_config%rowtype; v_preenchidas integer;
begin
  select * into v from public.plataforma_comercial_config where id = 1;
  select count(*) into v_preenchidas from public.plataforma_admins where fundador;
  return jsonb_build_object(
    'periodo_dias', v.periodo_dias,
    'cobranca_ativa', coalesce(v.cobranca_ativa, false),
    'whatsapp_cobranca', case when v.cobranca_ativa then v.whatsapp_cobranca end,
    'fundador_ativo', coalesce(v.fundador_ativo, false),
    'fundador_vagas', coalesce(v.fundador_vagas, 10),
    'fundador_preenchidas', v_preenchidas,
    'fundador_restantes', greatest(0, coalesce(v.fundador_vagas, 10) - v_preenchidas));
end $fn$;
grant execute on function public.comercial_config_publica() to anon, authenticated;

-- Config completa/salvar: só adm criador.
create or replace function public.comercial_config_criador()
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v public.plataforma_comercial_config%rowtype;
begin
  if not public.eh_criador() then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v from public.plataforma_comercial_config where id = 1;
  return jsonb_build_object('ok', true,
    'periodo_dias', v.periodo_dias, 'cobranca_ativa', v.cobranca_ativa,
    'whatsapp_cobranca', v.whatsapp_cobranca, 'fundador_ativo', v.fundador_ativo,
    'fundador_vagas', v.fundador_vagas, 'atualizado_por', v.atualizado_por,
    'updated_at', v.updated_at);
end $fn$;
grant execute on function public.comercial_config_criador() to anon, authenticated;

create or replace function public.comercial_config_salvar(
  p_periodo_dias integer, p_cobranca_ativa boolean, p_whatsapp text,
  p_fundador_ativo boolean, p_fundador_vagas integer)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_whats text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), '');
begin
  if not public.eh_criador() then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if p_periodo_dias is not null and p_periodo_dias <= 0 then
    return jsonb_build_object('ok', false, 'erro', 'periodo_invalido'); end if;
  if v_whats is not null then
    if length(v_whats) in (10, 11) then v_whats := '55' || v_whats; end if;
    if length(v_whats) < 12 or length(v_whats) > 13 then
      return jsonb_build_object('ok', false, 'erro', 'whatsapp_invalido'); end if;
  end if;
  -- Ligar a cobrança exige período definido e WhatsApp: sem isso, nada cobra.
  if coalesce(p_cobranca_ativa, false) and (p_periodo_dias is null or v_whats is null) then
    return jsonb_build_object('ok', false, 'erro', 'cobranca_exige_periodo_e_whatsapp'); end if;
  if coalesce(p_fundador_vagas, 10) < 0 then
    return jsonb_build_object('ok', false, 'erro', 'vagas_invalidas'); end if;
  update public.plataforma_comercial_config set
    periodo_dias = p_periodo_dias,
    cobranca_ativa = coalesce(p_cobranca_ativa, false),
    whatsapp_cobranca = v_whats,
    fundador_ativo = coalesce(p_fundador_ativo, false),
    fundador_vagas = coalesce(p_fundador_vagas, 10),
    atualizado_por = public.sessao_usuario(), updated_at = now()
  where id = 1;
  return jsonb_build_object('ok', true);
end $fn$;
grant execute on function public.comercial_config_salvar(integer, boolean, text, boolean, integer)
  to anon, authenticated;

-- 6. Criar pedido (ADM logado; preço/período snapshot do servidor) ---------
create or replace function public.criar_pedido_plano(p_plano text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_usuario text := public.sessao_usuario();
  v_cfg public.plataforma_comercial_config%rowtype;
  v_ped public.plano_pedidos%rowtype;
  v_preco numeric := public.comercial_preco_plano(p_plano);
begin
  if v_usuario is null then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if v_preco is null then return jsonb_build_object('ok', false, 'erro', 'plano_invalido'); end if;
  select * into v_cfg from public.plataforma_comercial_config where id = 1;
  if not coalesce(v_cfg.cobranca_ativa, false) or v_cfg.periodo_dias is null
     or nullif(v_cfg.whatsapp_cobranca, '') is null then
    return jsonb_build_object('ok', false, 'erro', 'cobranca_nao_ativada'); end if;
  if exists (select 1 from public.plataforma_admins
              where lower(usuario) = v_usuario and (fundador or plano = 'vitalicio')) then
    return jsonb_build_object('ok', false, 'erro', 'ja_vitalicio'); end if;
  select * into v_ped from public.plano_pedidos
   where lower(usuario) = v_usuario and status = 'pendente' for update;
  if found then
    if v_ped.plano = p_plano then
      return jsonb_build_object('ok', true, 'idempotente', true, 'pedido', to_jsonb(v_ped));
    end if;
    return jsonb_build_object('ok', false, 'erro', 'pedido_pendente_existente',
                              'pedido', to_jsonb(v_ped));
  end if;
  insert into public.plano_pedidos (usuario, usuario_id, plano, valor_brl, periodo_dias)
  values (v_usuario, public.sessao_usuario_id(), p_plano, v_preco, v_cfg.periodo_dias)
  returning * into v_ped;
  return jsonb_build_object('ok', true, 'idempotente', false, 'pedido', to_jsonb(v_ped));
end $fn$;
grant execute on function public.criar_pedido_plano(text) to anon, authenticated;

create or replace function public.cancelar_pedido_plano(p_pedido uuid)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_ped public.plano_pedidos%rowtype;
begin
  select * into v_ped from public.plano_pedidos where id = p_pedido for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if not (public.eh_criador() or lower(v_ped.usuario) = public.sessao_usuario()) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if v_ped.status <> 'pendente' then
    return jsonb_build_object('ok', true, 'idempotente', true, 'status', v_ped.status); end if;
  update public.plano_pedidos set status = 'cancelado', updated_at = now() where id = p_pedido;
  return jsonb_build_object('ok', true, 'status', 'cancelado');
end $fn$;
grant execute on function public.cancelar_pedido_plano(uuid) to anon, authenticated;

-- 7. Validar pedido (só adm criador; idempotente; estende vencimento) ------
create or replace function public.validar_pedido_plano(p_pedido uuid, p_acao text default 'pagar')
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_ped public.plano_pedidos%rowtype;
  v_ass public.plataforma_admins%rowtype;
  v_venc timestamptz;
begin
  if not public.eh_criador() then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into v_ped from public.plano_pedidos where id = p_pedido for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if v_ped.status <> 'pendente' then
    return jsonb_build_object('ok', true, 'idempotente', true, 'status', v_ped.status,
                              'vencimento_resultante', v_ped.vencimento_resultante); end if;
  if p_acao = 'recusar' then
    update public.plano_pedidos set status = 'recusado',
      validado_por = public.sessao_usuario(), validado_em = now(), updated_at = now()
     where id = p_pedido;
    return jsonb_build_object('ok', true, 'status', 'recusado');
  end if;
  if p_acao <> 'pagar' then return jsonb_build_object('ok', false, 'erro', 'acao_invalida'); end if;
  if v_ped.periodo_dias is null then
    return jsonb_build_object('ok', false, 'erro', 'periodo_nao_definido'); end if;

  select * into v_ass from public.plataforma_admins
   where lower(usuario) = lower(v_ped.usuario) for update;
  if found and (v_ass.fundador or v_ass.plano = 'vitalicio') then
    -- Fundador não perde o vitalício por um pedido pago: registra e mantém.
    update public.plano_pedidos set status = 'pago', vencimento_resultante = null,
      validado_por = public.sessao_usuario(), validado_em = now(), updated_at = now()
     where id = p_pedido;
    return jsonb_build_object('ok', true, 'status', 'pago', 'vitalicio', true);
  end if;

  v_venc := greatest(now(), coalesce(v_ass.plano_vencimento, now()))
            + make_interval(days => v_ped.periodo_dias);
  if found then
    update public.plataforma_admins set plano = v_ped.plano,
      plano_vencimento = v_venc, plano_ativado_em = now(), updated_at = now()
     where lower(usuario) = lower(v_ped.usuario);
  else
    insert into public.plataforma_admins (usuario, plano, plano_vencimento, plano_ativado_em)
    values (lower(v_ped.usuario), v_ped.plano, v_venc, now());
  end if;
  update public.plano_pedidos set status = 'pago', vencimento_resultante = v_venc,
    validado_por = public.sessao_usuario(), validado_em = now(), updated_at = now()
   where id = p_pedido;
  return jsonb_build_object('ok', true, 'status', 'pago', 'plano', v_ped.plano,
                            'vencimento_resultante', v_venc);
end $fn$;
grant execute on function public.validar_pedido_plano(uuid, text) to anon, authenticated;

-- 8. Fundadores -------------------------------------------------------------
-- Candidatos na ordem auditável: 1ª liga criada por dono (sem o 'adm').
create or replace function public.fundadores_candidatos()
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $fn$
begin
  if not public.eh_criador() then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  return jsonb_build_object('ok', true, 'candidatos', coalesce((
    select jsonb_agg(jsonb_build_object(
             'usuario', c.usuario, 'primeira_liga_em', c.primeira_liga_em,
             'primeira_liga', c.primeira_liga, 'total_ligas', c.total_ligas,
             'fundador', c.fundador, 'fundador_numero', c.fundador_numero)
           order by c.primeira_liga_em, c.usuario)
    from (
      select lower(pl.dono_usuario) as usuario,
             min(pl.created_at) as primeira_liga_em,
             (array_agg(pl.nome order by pl.created_at, pl.id))[1] as primeira_liga,
             count(*)::integer as total_ligas,
             coalesce(bool_or(pa.fundador), false) as fundador,
             max(pa.fundador_numero) as fundador_numero
      from public.plataforma_ligas pl
      left join public.plataforma_admins pa on lower(pa.usuario) = lower(pl.dono_usuario)
      where lower(pl.dono_usuario) <> 'adm'
      group by lower(pl.dono_usuario)
    ) c), '[]'::jsonb));
end $fn$;
grant execute on function public.fundadores_candidatos() to anon, authenticated;

-- Concessão interna serializada: próximo número, nunca reusa, teto de vagas.
create or replace function public._conceder_fundador(p_usuario text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_vagas integer; v_preenchidas integer; v_numero integer; v_ass public.plataforma_admins%rowtype; v_existe boolean;
begin
  perform pg_advisory_xact_lock(hashtext('proliga_fundadores'));
  select fundador_vagas into v_vagas from public.plataforma_comercial_config where id = 1;
  select * into v_ass from public.plataforma_admins where lower(usuario) = lower(p_usuario) for update;
  v_existe := found;
  if v_existe and v_ass.fundador then
    return jsonb_build_object('ok', true, 'idempotente', true, 'fundador_numero', v_ass.fundador_numero);
  end if;
  select count(*) into v_preenchidas from public.plataforma_admins where fundador;
  if v_preenchidas >= coalesce(v_vagas, 10) then
    return jsonb_build_object('ok', false, 'erro', 'vagas_esgotadas'); end if;
  select coalesce(max(fundador_numero), 0) + 1 into v_numero
    from public.plataforma_admins where fundador;
  if v_existe then
    update public.plataforma_admins set plano = 'vitalicio', plano_vencimento = null,
      plano_ativado_em = now(), fundador = true, fundador_numero = v_numero,
      fundador_em = now(), updated_at = now()
     where lower(usuario) = lower(p_usuario);
  else
    insert into public.plataforma_admins
      (usuario, plano, plano_ativado_em, fundador, fundador_numero, fundador_em)
    values (lower(p_usuario), 'vitalicio', now(), true, v_numero, now());
  end if;
  return jsonb_build_object('ok', true, 'idempotente', false, 'fundador_numero', v_numero);
end $fn$;
revoke all on function public._conceder_fundador(text) from public, anon, authenticated;

-- Via (a): adm criador concede aos primeiros criadores de liga, na ordem.
create or replace function public.registrar_fundadores()
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare r record; v_res jsonb; v_concedidos jsonb := '[]'::jsonb;
begin
  if not public.eh_criador() then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  for r in
    select lower(pl.dono_usuario) as usuario
    from public.plataforma_ligas pl
    where lower(pl.dono_usuario) <> 'adm'
    group by lower(pl.dono_usuario)
    order by min(pl.created_at), lower(pl.dono_usuario)
  loop
    v_res := public._conceder_fundador(r.usuario);
    if not (v_res ->> 'ok')::boolean then exit; end if; -- vagas esgotadas
    if not coalesce((v_res ->> 'idempotente')::boolean, false) then
      v_concedidos := v_concedidos || jsonb_build_object(
        'usuario', r.usuario, 'fundador_numero', (v_res ->> 'fundador_numero')::integer);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'concedidos_agora', v_concedidos,
    'config', public.comercial_config_publica());
end $fn$;
grant execute on function public.registrar_fundadores() to anon, authenticated;

-- Via (b): ADM que acabou de criar a 1ª liga reivindica, se a oferta
-- estiver aberta (fundador_ativo) e houver vaga. Sem vaga, erro honesto.
create or replace function public.reivindicar_fundador()
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_usuario text := public.sessao_usuario(); v_ativo boolean;
begin
  if v_usuario is null or v_usuario = 'adm' then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select fundador_ativo into v_ativo from public.plataforma_comercial_config where id = 1;
  if not coalesce(v_ativo, false) then
    return jsonb_build_object('ok', false, 'erro', 'oferta_nao_aberta'); end if;
  if not exists (select 1 from public.plataforma_ligas
                  where lower(dono_usuario) = v_usuario) then
    return jsonb_build_object('ok', false, 'erro', 'sem_liga_criada'); end if;
  return public._conceder_fundador(v_usuario);
end $fn$;
grant execute on function public.reivindicar_fundador() to anon, authenticated;

commit;
