-- ProLiga Manager: janela de transferências do universo.
-- Máquina negocia entre si e com humano: aceita, recusa e contrapropõe
-- por critério (valor vs overall, caixa, posição carente, moral).
-- Negociação pode incluir percentual dos direitos: máximo 2 donos,
-- nunca 3; fatia menor ou igual à do sócio é bloqueada; sócio sai
-- recebendo a parte dele do preço. Universo separado da Master Liga.
-- Idempotente. RLS permissivo: padrão atual do site.

alter table public.manager_universos
  add column if not exists janela_aberta boolean not null default false,
  add column if not exists janela_abre_em timestamptz,
  add column if not exists janela_fecha_em timestamptz;

create table if not exists public.manager_propostas (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  jogador_id uuid not null references public.manager_elencos(id) on delete cascade,
  clube_comprador_id uuid not null references public.manager_clubes(id),
  clube_vendedor_id uuid not null references public.manager_clubes(id),
  aguardando_clube_id uuid not null references public.manager_clubes(id),
  valor numeric not null check (valor > 0),
  percentual int not null default 100 check (percentual between 10 and 100),
  status text not null default 'pendente'
    check (status in ('pendente','aceita','recusada','contraproposta','expirada','cancelada')),
  origem text not null default 'humano' check (origem in ('humano','maquina')),
  rodada_negociacao int not null default 0,
  motivo text,
  criado_por_manager_id uuid,
  created_at timestamptz not null default now(),
  respondido_em timestamptz
);
create unique index if not exists manager_propostas_pendente_unica
  on public.manager_propostas(jogador_id, clube_comprador_id)
  where status = 'pendente';
create index if not exists manager_propostas_universo_idx
  on public.manager_propostas(universo_id, status, created_at desc);

create table if not exists public.manager_direitos (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  jogador_id uuid not null references public.manager_elencos(id) on delete cascade,
  clube_id uuid not null references public.manager_clubes(id),
  percentual int not null check (percentual between 1 and 100),
  created_at timestamptz not null default now(),
  unique (jogador_id, clube_id)
);

-- Semente: clube atual é dono de 100% de cada jogador.
insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
select universo_id, id, clube_id, 100 from public.manager_elencos
on conflict (jogador_id, clube_id) do nothing;

alter table public.manager_propostas enable row level security;
alter table public.manager_direitos enable row level security;
do $$
declare t text;
begin
  foreach t in array array['manager_propostas','manager_direitos'] loop
    execute format('drop policy if exists %I on public.%I', t || '_acesso_total', t);
    execute format('create policy %I on public.%I for all to anon, authenticated using (true) with check (true)', t || '_acesso_total', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

create or replace function public.manager_janela_aberta(p_universo uuid)
returns boolean language sql stable as $$
  select coalesce((
    select janela_aberta
       and (janela_abre_em is null or now() >= janela_abre_em)
       and (janela_fecha_em is null or now() <= janela_fecha_em)
    from public.manager_universos where id = p_universo
  ), false)
$$;

create or replace function public.manager_valor_mercado(p_overall int)
returns numeric language sql immutable as $$
  select round((8 * power(1.25, p_overall - 70))::numeric, 1)
$$;

-- Preço justo total (100%) do vendedor máquina. Espelha
-- src/utils/managerTransferencias.ts.
create or replace function public.manager_preco_justo(p_jogador uuid)
returns numeric language plpgsql stable as $$
declare
  j record; v record; preco numeric; qtd_setor int; melhores int; caixa_tipico numeric;
begin
  select * into j from public.manager_elencos where id = p_jogador;
  if not found then return 0; end if;
  select * into v from public.manager_clubes where id = j.clube_id;
  preco := public.manager_valor_mercado(j.overall);
  if j.titular then preco := preco * 1.25; end if;
  select count(*), count(*) filter (where overall > j.overall)
    into qtd_setor, melhores
    from public.manager_elencos where clube_id = j.clube_id and setor = j.setor;
  if qtd_setor <= 3 then preco := preco * 1.15; end if;
  if not j.titular and melhores >= 2 then preco := preco * 0.85; end if;
  caixa_tipico := case v.divisao when 'A' then 480 when 'B' then 200
                    when 'C' then 90 when 'D' then 35 else 10 end;
  if v.caixa < caixa_tipico * 0.4 then preco := preco * 0.9; end if;
  if v.moral_elenco < 40 then preco := preco * 0.92; end if;
  return round(preco, 1);
end $$;

-- Titulares = melhor XI (1 GOL, 4 DEF, 3 MEI, 3 ATA); força = média.
create or replace function public.manager_recalcular_clube(p_clube uuid)
returns void language plpgsql as $$
begin
  update public.manager_elencos e set titular = (
    select rn <= case e.setor when 'GOL' then 1 when 'DEF' then 4 else 3 end
    from (
      select id, row_number() over (partition by setor order by overall desc, nome) rn
      from public.manager_elencos where clube_id = p_clube
    ) r where r.id = e.id
  ) where e.clube_id = p_clube;
  update public.manager_clubes c set forca = coalesce((
    select round(avg(overall))::int from public.manager_elencos
    where clube_id = p_clube and titular
  ), c.forca) where c.id = p_clube;
end $$;

-- Executa a transferência de uma proposta aceita, com direitos.
create or replace function public.manager_executar_transferencia(p_proposta uuid)
returns jsonb language plpgsql as $$
declare
  p record; j record; comprador record; vendedor record;
  socio_id uuid; socio_pct int := 0; comprador_pct int := 0;
  pago_socio numeric := 0; pago_vendedor numeric;
  nome_comprador text; nome_vendedor text;
begin
  select * into p from public.manager_propostas where id = p_proposta for update;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  if not public.manager_janela_aberta(p.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id for update;
  if j.clube_id <> p.clube_vendedor_id then
    update public.manager_propostas set status='expirada', respondido_em=now() where id=p.id;
    return jsonb_build_object('ok', false, 'erro', 'jogador_mudou_de_clube');
  end if;
  select * into comprador from public.manager_clubes where id = p.clube_comprador_id for update;
  select * into vendedor from public.manager_clubes where id = p.clube_vendedor_id for update;
  if comprador.caixa < p.valor then
    return jsonb_build_object('ok', false, 'erro', 'caixa_insuficiente');
  end if;
  if (select count(*) from public.manager_elencos where clube_id = vendedor.id) <= 18 then
    return jsonb_build_object('ok', false, 'erro', 'elenco_minimo_vendedor');
  end if;
  if (select count(*) from public.manager_elencos where clube_id = comprador.id) >= 30 then
    return jsonb_build_object('ok', false, 'erro', 'elenco_cheio_comprador');
  end if;

  select clube_id, percentual into socio_id, socio_pct
    from public.manager_direitos
   where jogador_id = j.id and clube_id <> vendedor.id limit 1;
  socio_pct := coalesce(socio_pct, 0);
  if socio_id = comprador.id then comprador_pct := socio_pct; socio_id := null; socio_pct := 0; end if;
  if socio_pct > 0 and p.percentual <= socio_pct then
    return jsonb_build_object('ok', false, 'erro', 'fatia_menor_que_socio');
  end if;

  -- Sócio terceiro sai recebendo a parte dele do preço.
  if socio_id is not null then
    pago_socio := round(p.valor * socio_pct / p.percentual, 1);
  end if;
  pago_vendedor := p.valor - pago_socio;

  update public.manager_clubes set caixa = caixa - p.valor where id = comprador.id;
  update public.manager_clubes set caixa = caixa + pago_vendedor where id = vendedor.id;
  if socio_id is not null then
    update public.manager_clubes set caixa = caixa + pago_socio where id = socio_id;
  end if;

  -- Direitos: máximo 2 donos depois da venda.
  delete from public.manager_direitos where jogador_id = j.id;
  insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
  values (p.universo_id, j.id, comprador.id, least(100, comprador_pct + p.percentual));
  if comprador_pct + p.percentual < 100 then
    insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
    values (p.universo_id, j.id, vendedor.id, 100 - comprador_pct - p.percentual);
  end if;

  update public.manager_elencos
     set clube_id = comprador.id, clube_origem = comprador.nome, titular = false
   where id = j.id;
  perform public.manager_recalcular_clube(vendedor.id);
  perform public.manager_recalcular_clube(comprador.id);

  update public.manager_propostas
     set status='aceita', respondido_em=now(),
         motivo = coalesce(motivo, 'Transferência concluída.')
   where id = p.id;
  update public.manager_propostas
     set status='expirada', respondido_em=now()
   where jogador_id = j.id and status='pendente' and id <> p.id;

  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (p.universo_id, comprador.id, 'transferencia',
    format('💸 %s contratou %s (%s %s) do %s por R$ %s mi (%s%% dos direitos)%s',
      comprador.nome, j.nome, j.posicao, j.overall, vendedor.nome,
      trim(to_char(p.valor, 'FM999990.0')), p.percentual,
      case when socio_id is not null
        then format('; sócio recebeu R$ %s mi e saiu', trim(to_char(pago_socio, 'FM999990.0')))
        else '' end));

  return jsonb_build_object('ok', true, 'status', 'aceita',
    'jogador', j.nome, 'comprador', comprador.nome, 'vendedor', vendedor.nome,
    'valor', p.valor, 'percentual', p.percentual,
    'pago_vendedor', pago_vendedor, 'pago_socio', pago_socio);
end $$;

-- Máquina decide a proposta que aguarda um clube sem dono humano.
create or replace function public.manager_decidir_maquina(p_proposta uuid)
returns jsonb language plpgsql as $$
declare
  p record; j record; aguardando record; justo_fatia numeric; razao numeric;
  contra_valor numeric; nova_id uuid; resultado jsonb; reserva numeric;
begin
  select * into p from public.manager_propostas where id = p_proposta;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  select * into aguardando from public.manager_clubes where id = p.aguardando_clube_id;
  if aguardando.dono_manager_id is not null then
    return jsonb_build_object('ok', true, 'status', 'aguardando_humano');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id;
  justo_fatia := public.manager_preco_justo(j.id) * p.percentual / 100;
  razao := p.valor / nullif(justo_fatia, 0);

  if p.aguardando_clube_id = p.clube_vendedor_id then
    -- Máquina vendedora
    if razao >= 1 or (p.rodada_negociacao >= 3 and razao >= 0.9) then
      resultado := public.manager_executar_transferencia(p.id);
      return resultado || jsonb_build_object('decisao', 'aceitou');
    elsif razao >= 0.8 and p.rodada_negociacao < 3 then
      contra_valor := round((p.valor + justo_fatia) / 2, 1);
      update public.manager_propostas set status='contraproposta', respondido_em=now(),
        motivo = format('Abaixo do justo (R$ %s mi por %s%%). Contraproposta da máquina.',
                        trim(to_char(justo_fatia,'FM999990.0')), p.percentual)
       where id = p.id;
      insert into public.manager_propostas (
        universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
        aguardando_clube_id, valor, percentual, origem, rodada_negociacao, motivo)
      values (p.universo_id, p.jogador_id, p.clube_comprador_id, p.clube_vendedor_id,
        p.clube_comprador_id, contra_valor, p.percentual, 'maquina',
        p.rodada_negociacao + 1,
        format('🤖 %s contrapropôs R$ %s mi por %s%% de %s.',
               aguardando.nome, trim(to_char(contra_valor,'FM999990.0')), p.percentual, j.nome))
      returning id into nova_id;
      insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
      select p.universo_id, p.clube_vendedor_id, 'proposta',
             format('🤖 %s contrapropôs R$ %s mi por %s%% de %s.',
                    aguardando.nome, trim(to_char(contra_valor,'FM999990.0')), p.percentual, j.nome);
      return public.manager_decidir_maquina(nova_id)
             || jsonb_build_object('decisao', 'contraproposta', 'contra_valor', contra_valor);
    else
      update public.manager_propostas set status='recusada', respondido_em=now(),
        motivo = format('Proposta baixa: justo é R$ %s mi por %s%%.',
                        trim(to_char(justo_fatia,'FM999990.0')), p.percentual)
       where id = p.id;
      insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
      values (p.universo_id, p.clube_vendedor_id, 'proposta',
        format('🤖 %s recusou R$ %s mi por %s%% de %s (justo R$ %s mi).',
               aguardando.nome, trim(to_char(p.valor,'FM999990.0')), p.percentual, j.nome,
               trim(to_char(justo_fatia,'FM999990.0'))));
      return jsonb_build_object('ok', true, 'status', 'recusada', 'decisao', 'recusou',
                                'justo', round(justo_fatia,1));
    end if;
  else
    -- Máquina compradora diante de contraproposta
    reserva := greatest(5, aguardando.caixa * 0.15);
    if p.valor <= justo_fatia * 1.1 and p.valor <= aguardando.caixa - reserva then
      resultado := public.manager_executar_transferencia(p.id);
      return resultado || jsonb_build_object('decisao', 'aceitou_contraproposta');
    else
      update public.manager_propostas set status='recusada', respondido_em=now(),
        motivo = 'Contraproposta acima do teto ou do caixa da máquina.'
       where id = p.id;
      return jsonb_build_object('ok', true, 'status', 'recusada', 'decisao', 'recusou_contraproposta',
                                'justo', round(justo_fatia,1));
    end if;
  end if;
end $$;

create or replace function public.manager_criar_proposta(
  p_jogador uuid, p_comprador uuid, p_valor numeric, p_percentual int,
  p_ator_manager_id uuid default null, p_origem text default 'humano'
) returns jsonb language plpgsql as $$
declare
  j record; comprador record; socio_pct int; nova_id uuid;
begin
  select * into j from public.manager_elencos where id = p_jogador;
  if not found then return jsonb_build_object('ok', false, 'erro', 'jogador_nao_encontrado'); end if;
  select * into comprador from public.manager_clubes where id = p_comprador;
  if not found or comprador.universo_id <> j.universo_id then
    return jsonb_build_object('ok', false, 'erro', 'comprador_invalido');
  end if;
  if not public.manager_janela_aberta(j.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  if j.clube_id = p_comprador then
    return jsonb_build_object('ok', false, 'erro', 'jogador_ja_e_do_clube');
  end if;
  if p_origem = 'humano' and (p_ator_manager_id is null or comprador.dono_manager_id <> p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if comprador.caixa < p_valor then
    return jsonb_build_object('ok', false, 'erro', 'caixa_insuficiente');
  end if;
  select coalesce(max(percentual),0) into socio_pct from public.manager_direitos
   where jogador_id = j.id and clube_id not in (j.clube_id, p_comprador);
  if socio_pct > 0 and p_percentual <= socio_pct then
    return jsonb_build_object('ok', false, 'erro', 'fatia_menor_que_socio',
                              'percentual_socio', socio_pct);
  end if;
  if exists (select 1 from public.manager_propostas
              where jogador_id = j.id and clube_comprador_id = p_comprador
                and status = 'pendente') then
    return jsonb_build_object('ok', false, 'erro', 'proposta_ja_pendente');
  end if;
  insert into public.manager_propostas (
    universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
    aguardando_clube_id, valor, percentual, origem, criado_por_manager_id, motivo)
  values (j.universo_id, j.id, p_comprador, j.clube_id, j.clube_id,
          p_valor, p_percentual, p_origem, p_ator_manager_id,
          format('%s propôs R$ %s mi por %s%% de %s.',
                 comprador.nome, trim(to_char(p_valor,'FM999990.0')), p_percentual, j.nome))
  returning id into nova_id;
  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (j.universo_id, p_comprador, 'proposta',
    format('📨 %s propôs R$ %s mi por %s%% de %s.',
           comprador.nome, trim(to_char(p_valor,'FM999990.0')), p_percentual, j.nome));
  -- Vendedor máquina responde na hora.
  return jsonb_build_object('ok', true, 'proposta_id', nova_id)
         || public.manager_decidir_maquina(nova_id);
end $$;

create or replace function public.manager_responder_proposta(
  p_proposta uuid, p_acao text, p_valor numeric default null,
  p_percentual int default null, p_ator_manager_id uuid default null
) returns jsonb language plpgsql as $$
declare
  p record; aguardando record; j record; nova_id uuid; outro uuid;
begin
  select * into p from public.manager_propostas where id = p_proposta;
  if not found or p.status <> 'pendente' then
    return jsonb_build_object('ok', false, 'erro', 'proposta_invalida');
  end if;
  if not public.manager_janela_aberta(p.universo_id) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  select * into aguardando from public.manager_clubes where id = p.aguardando_clube_id;
  if p_ator_manager_id is null or aguardando.dono_manager_id <> p_ator_manager_id then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  select * into j from public.manager_elencos where id = p.jogador_id;
  if p_acao = 'aceitar' then
    return public.manager_executar_transferencia(p.id);
  elsif p_acao = 'recusar' then
    update public.manager_propostas set status='recusada', respondido_em=now(),
      motivo = format('%s recusou a proposta.', aguardando.nome) where id = p.id;
    insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
    values (p.universo_id, p.aguardando_clube_id, 'proposta',
      format('🚫 %s recusou R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p.valor,'FM999990.0')), p.percentual, j.nome));
    return jsonb_build_object('ok', true, 'status', 'recusada');
  elsif p_acao = 'contraproposta' then
    if p_valor is null or p_valor <= 0 then
      return jsonb_build_object('ok', false, 'erro', 'valor_invalido');
    end if;
    outro := case when p.aguardando_clube_id = p.clube_vendedor_id
                  then p.clube_comprador_id else p.clube_vendedor_id end;
    update public.manager_propostas set status='contraproposta', respondido_em=now()
     where id = p.id;
    insert into public.manager_propostas (
      universo_id, jogador_id, clube_comprador_id, clube_vendedor_id,
      aguardando_clube_id, valor, percentual, origem, rodada_negociacao,
      criado_por_manager_id, motivo)
    values (p.universo_id, p.jogador_id, p.clube_comprador_id, p.clube_vendedor_id,
      outro, p_valor, coalesce(p_percentual, p.percentual), 'humano',
      p.rodada_negociacao + 1, p_ator_manager_id,
      format('%s contrapropôs R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p_valor,'FM999990.0')),
             coalesce(p_percentual, p.percentual), j.nome))
    returning id into nova_id;
    insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
    values (p.universo_id, p.aguardando_clube_id, 'proposta',
      format('↩️ %s contrapropôs R$ %s mi por %s%% de %s.',
             aguardando.nome, trim(to_char(p_valor,'FM999990.0')),
             coalesce(p_percentual, p.percentual), j.nome));
    -- Outro lado máquina responde na hora.
    return jsonb_build_object('ok', true, 'proposta_id', nova_id)
           || public.manager_decidir_maquina(nova_id);
  end if;
  return jsonb_build_object('ok', false, 'erro', 'acao_invalida');
end $$;

-- Mercado da máquina: clubes sem dono compram por necessidade de setor,
-- negociam entre si e mandam proposta pra humano quando o alvo é dele.
create or replace function public.manager_rodar_mercado_maquina(
  p_universo uuid, p_max int default 12
) returns jsonb language plpgsql as $$
declare
  clube record; alvo record; necessidade record; oferta record;
  feitos int := 0; propostas_humano int := 0; recusadas int := 0;
  exemplos jsonb := '[]'::jsonb; resultado jsonb;
begin
  if not public.manager_janela_aberta(p_universo) then
    return jsonb_build_object('ok', false, 'erro', 'janela_fechada');
  end if;
  for clube in
    select * from public.manager_clubes
     where universo_id = p_universo and dono_manager_id is null and caixa > 10
     order by caixa desc
  loop
    exit when feitos + propostas_humano >= p_max;
    -- Setor titular mais fraco do clube
    select setor, floor(avg(overall)) + 1 as overall_minimo into necessidade
      from (
        select setor, overall,
               row_number() over (partition by setor order by overall desc) rn
          from public.manager_elencos where clube_id = clube.id
      ) t
     where rn <= case setor when 'GOL' then 1 when 'DEF' then 4 else 3 end
     group by setor order by avg(overall) asc limit 1;
    if necessidade is null then continue; end if;

    select j.*, c.nome as vendedor_nome, c.dono_manager_id as vendedor_dono,
           public.manager_preco_justo(j.id) as justo
      into alvo
      from public.manager_elencos j
      join public.manager_clubes c on c.id = j.clube_id
     where j.universo_id = p_universo
       and j.clube_id <> clube.id
       and j.setor = necessidade.setor
       and j.overall >= necessidade.overall_minimo
       and (select count(*) from public.manager_elencos e where e.clube_id = j.clube_id) > 18
       and not exists (select 1 from public.manager_propostas pr
                        where pr.jogador_id = j.id
                          and pr.clube_comprador_id = clube.id
                          and pr.status = 'pendente')
     order by (j.overall - public.manager_preco_justo(j.id) / 12.0) desc,
              j.overall desc
     limit 1;
    if alvo is null then continue; end if;

    oferta := null;
    select case when alvo.justo > (clube.caixa - greatest(5, clube.caixa*0.2)) * 0.9
                then 80 else 100 end as percentual,
           round(least(clube.caixa - greatest(5, clube.caixa*0.2),
                       alvo.justo * (case when alvo.justo > (clube.caixa - greatest(5, clube.caixa*0.2)) * 0.9
                                          then 0.8 else 1 end) * 0.97), 1) as valor
      into oferta;
    if oferta.valor is null or oferta.valor < 1 then continue; end if;

    resultado := public.manager_criar_proposta(
      alvo.id, clube.id, oferta.valor, oferta.percentual, null, 'maquina');
    if resultado->>'status' = 'aceita' then
      feitos := feitos + 1;
      exemplos := exemplos || jsonb_build_object(
        'comprador', clube.nome, 'jogador', alvo.nome, 'vendedor', alvo.vendedor_nome,
        'valor', oferta.valor, 'percentual', oferta.percentual);
    elsif resultado->>'status' = 'aguardando_humano' then
      propostas_humano := propostas_humano + 1;
      exemplos := exemplos || jsonb_build_object(
        'comprador', clube.nome, 'jogador', alvo.nome, 'vendedor', alvo.vendedor_nome,
        'valor', oferta.valor, 'percentual', oferta.percentual, 'aguardando_humano', true);
    else
      recusadas := recusadas + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'transferencias', feitos,
    'propostas_para_humano', propostas_humano, 'recusadas', recusadas,
    'exemplos', exemplos);
end $$;

create or replace function public.manager_definir_janela(
  p_universo uuid, p_aberta boolean,
  p_abre_em timestamptz default null, p_fecha_em timestamptz default null,
  p_ator_manager_id uuid default null
) returns jsonb language plpgsql as $$
begin
  if not exists (select 1 from public.manager_usuarios
                  where id = p_ator_manager_id and papel_manager = 'admin') then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  update public.manager_universos
     set janela_aberta = p_aberta, janela_abre_em = p_abre_em,
         janela_fecha_em = p_fecha_em
   where id = p_universo;
  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (p_universo, 'janela',
    case when p_aberta then '🪟 Janela de transferências aberta pelo ADM.'
         else '🪟 Janela de transferências fechada pelo ADM.' end);
  return jsonb_build_object('ok', true, 'janela_aberta',
                            public.manager_janela_aberta(p_universo));
end $$;

grant execute on function public.manager_janela_aberta(uuid) to anon, authenticated;
grant execute on function public.manager_valor_mercado(int) to anon, authenticated;
grant execute on function public.manager_preco_justo(uuid) to anon, authenticated;
grant execute on function public.manager_criar_proposta(uuid, uuid, numeric, int, uuid, text) to anon, authenticated;
grant execute on function public.manager_responder_proposta(uuid, text, numeric, int, uuid) to anon, authenticated;
grant execute on function public.manager_rodar_mercado_maquina(uuid, int) to anon, authenticated;
grant execute on function public.manager_definir_janela(uuid, boolean, timestamptz, timestamptz, uuid) to anon, authenticated;
