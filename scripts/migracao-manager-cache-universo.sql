-- ProLiga Manager: versão do universo pro cache no cliente.
-- Problema (Bruno, 2026-12-29): a página demorava muito no 4G porque
-- todo carregamento baixava o pacote inteiro (Liga Tinti medido:
-- 9,65 MB de JSON, ~2,5 MB gzip). O cliente agora guarda o pacote no
-- IndexedDB com esta versão e só baixa de novo quando ela muda;
-- revalidar é uma consulta de ~50 bytes nesta tabela.
-- A versão é um contador por universo, incrementado por triggers
-- statement-level em toda tabela que entra no pacote. Idempotente.

create table if not exists public.manager_universo_versoes (
  universo_id uuid primary key references public.manager_universos(id) on delete cascade,
  versao bigint not null default 1,
  atualizado_em timestamptz not null default now()
);
alter table public.manager_universo_versoes enable row level security;
drop policy if exists manager_universo_versoes_leitura on public.manager_universo_versoes;
create policy manager_universo_versoes_leitura
  on public.manager_universo_versoes for select to anon, authenticated using (true);
grant select on public.manager_universo_versoes to anon, authenticated;

insert into public.manager_universo_versoes (universo_id)
select id from public.manager_universos
on conflict (universo_id) do nothing;

-- Funções/triggers gerados por tabela: insert/update/delete em
-- qualquer tabela do pacote incrementa a versão do universo afetado
-- uma vez por statement (não por linha: gravar a rodada mexe em
-- milhares de linhas em poucos statements).
do $do$
declare
  t record;
  expr_novas text;
  expr_antigas text;
  expr_ambas text;
begin
  for t in
    select * from (values
      ('manager_universos', 'id'),
      ('manager_competicoes', 'universo_id'),
      ('manager_clubes', 'universo_id'),
      ('manager_jogos', 'universo_id'),
      ('manager_elencos', 'universo_id'),
      ('manager_clube_competicoes', 'universo_id'),
      ('manager_calendario_anual', 'universo_id'),
      ('manager_rodadas', 'universo_id'),
      ('manager_propostas', 'universo_id'),
      ('manager_eventos', 'universo_id')
    ) as v(tabela, coluna)
  loop
    expr_novas := format('select distinct %I as universo_id from novas', t.coluna);
    expr_antigas := format('select distinct %I as universo_id from antigas', t.coluna);
    expr_ambas := expr_novas || ' union ' || expr_antigas;
    execute format($f$
      create or replace function public.manager_bump_versao_%s_ins()
      returns trigger language plpgsql security definer set search_path to 'public' as $fn$
      begin
        insert into public.manager_universo_versoes (universo_id, versao)
        select universo_id, 1 from (%s) s where universo_id is not null
        on conflict (universo_id) do update
          set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
        return null;
      end $fn$;
      create or replace function public.manager_bump_versao_%s_upd()
      returns trigger language plpgsql security definer set search_path to 'public' as $fn$
      begin
        insert into public.manager_universo_versoes (universo_id, versao)
        select universo_id, 1 from (%s) s where universo_id is not null
        on conflict (universo_id) do update
          set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
        return null;
      end $fn$;
      create or replace function public.manager_bump_versao_%s_del()
      returns trigger language plpgsql security definer set search_path to 'public' as $fn$
      begin
        insert into public.manager_universo_versoes (universo_id, versao)
        select universo_id, 1 from (%s) s where universo_id is not null
        on conflict (universo_id) do update
          set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
        return null;
      end $fn$;
    $f$, t.tabela, expr_novas, t.tabela, expr_ambas, t.tabela, expr_antigas);
    execute format('drop trigger if exists trg_bump_versao_ins on public.%I', t.tabela);
    execute format('drop trigger if exists trg_bump_versao_upd on public.%I', t.tabela);
    execute format('drop trigger if exists trg_bump_versao_del on public.%I', t.tabela);
    execute format('create trigger trg_bump_versao_ins after insert on public.%I referencing new table as novas for each statement execute function public.manager_bump_versao_%s_ins()', t.tabela, t.tabela);
    execute format('create trigger trg_bump_versao_upd after update on public.%I referencing old table as antigas new table as novas for each statement execute function public.manager_bump_versao_%s_upd()', t.tabela, t.tabela);
    execute format('create trigger trg_bump_versao_del after delete on public.%I referencing old table as antigas for each statement execute function public.manager_bump_versao_%s_del()', t.tabela, t.tabela);
  end loop;
end
$do$;

-- Confirmações não têm universo_id: resolve pela rodada.
create or replace function public.manager_bump_versao_confirmacoes_ins()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  insert into public.manager_universo_versoes (universo_id, versao)
  select distinct r.universo_id, 1 from novas n
  join public.manager_rodadas r on r.id = n.rodada_id
  on conflict (universo_id) do update
    set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
  return null;
end $fn$;
create or replace function public.manager_bump_versao_confirmacoes_upd()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  insert into public.manager_universo_versoes (universo_id, versao)
  select distinct r.universo_id, 1
  from (select rodada_id from novas union select rodada_id from antigas) n
  join public.manager_rodadas r on r.id = n.rodada_id
  on conflict (universo_id) do update
    set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
  return null;
end $fn$;
create or replace function public.manager_bump_versao_confirmacoes_del()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  insert into public.manager_universo_versoes (universo_id, versao)
  select distinct r.universo_id, 1 from antigas n
  join public.manager_rodadas r on r.id = n.rodada_id
  on conflict (universo_id) do update
    set versao = public.manager_universo_versoes.versao + 1, atualizado_em = now();
  return null;
end $fn$;
drop trigger if exists trg_bump_versao_ins on public.manager_confirmacoes;
drop trigger if exists trg_bump_versao_upd on public.manager_confirmacoes;
drop trigger if exists trg_bump_versao_del on public.manager_confirmacoes;
create trigger trg_bump_versao_ins after insert on public.manager_confirmacoes
  referencing new table as novas for each statement
  execute function public.manager_bump_versao_confirmacoes_ins();
create trigger trg_bump_versao_upd after update on public.manager_confirmacoes
  referencing old table as antigas new table as novas for each statement
  execute function public.manager_bump_versao_confirmacoes_upd();
create trigger trg_bump_versao_del after delete on public.manager_confirmacoes
  referencing old table as antigas for each statement
  execute function public.manager_bump_versao_confirmacoes_del();

-- Pacote passa a devolver a versão junto (cache no cliente).
CREATE OR REPLACE FUNCTION public.manager_pacote_universo(p_universo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_u public.manager_universos%rowtype;
  v_rodada_aberta uuid;
  v_versao bigint;
begin
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'universo');
  end if;
  select versao into v_versao from public.manager_universo_versoes
   where universo_id = p_universo;
  select id into v_rodada_aberta
    from public.manager_rodadas
   where universo_id = p_universo and status in ('aberta', 'simulando')
   order by aberta_em desc limit 1;
  return (
    with clubes_ordenados as (
      select c.*, (row_number() over (order by c.forca desc, c.id) - 1) as idx
        from public.manager_clubes c
       where c.universo_id = p_universo
    )
    select jsonb_build_object(
      'ok', true,
      'versao', coalesce(v_versao, 0),
      'universo', to_jsonb(v_u),
      'competicoes', coalesce((
        select jsonb_agg(to_jsonb(c) order by c.ordem)
          from public.manager_competicoes c where c.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clubes: [id, nome, divisao, forca, caixa, moral_torcida,
      -- moral_elenco, formacao, tatica, dono_usuario, dono_manager_id,
      -- aberto_humano, uf, divisao_regional, pais, liga_pais,
      -- substituicoes] — a posição no array é o índice referenciado
      -- por elencos/jogos/clube_competicoes.
      'clubes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.id, c.nome, c.divisao, c.forca, c.caixa,
                 c.moral_torcida, c.moral_elenco, c.formacao, c.tatica,
                 c.dono_usuario, c.dono_manager_id, c.aberto_humano,
                 c.uf, c.divisao_regional, c.pais, c.liga_pais,
                 c.substituicoes) order by c.idx)
          from clubes_ordenados c
      ), '[]'::jsonb),
      -- Jogos: [id, competicao, divisao, rodada, mandante_idx,
      -- visitante_idx, gols_mandante, gols_visitante,
      -- vencedor_penaltis_id, artilheiros, status, eventos_partida]
      'jogos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 j.id, j.competicao, j.divisao, j.rodada,
                 m.idx, v.idx, j.gols_mandante, j.gols_visitante,
                 j.vencedor_penaltis_id, j.artilheiros, j.status, coalesce(j.eventos_partida, '[]'::jsonb))
               order by j.rodada, j.id)
          from public.manager_jogos j
          join clubes_ordenados m on m.id = j.mandante_id
          join clubes_ordenados v on v.id = j.visitante_id
         where j.universo_id = p_universo and j.temporada = v_u.temporada
      ), '[]'::jsonb),
      -- Elencos: [id, clube_idx, nome, posicao, overall, titular,
      -- reserva, posicao_escalacao, gols_temporada,
      -- complemento_regional] (setor deriva da posição no cliente)
      'elencos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 e.id, c.idx, e.nome, e.posicao, e.overall,
                 e.titular, e.reserva, e.posicao_escalacao,
                 e.gols_temporada,
                 e.origem_tipo = 'complemento_regional',
                 e.energia, e.nacionalidade)
               order by e.overall desc, e.id)
          from public.manager_elencos e
          join clubes_ordenados c on c.id = e.clube_id
         where e.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clube-competições: [clube_idx, competicao, status, criterio,
      -- fase_entrada]
      'clube_competicoes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.idx, cc.competicao, cc.status, cc.criterio,
                 cc.fase_entrada) order by cc.id)
          from public.manager_clube_competicoes cc
          join clubes_ordenados c on c.id = cc.clube_id
         where cc.universo_id = p_universo and cc.temporada = v_u.temporada
      ), '[]'::jsonb),
      'calendario', coalesce((
        select jsonb_agg(to_jsonb(a) order by a.ordem)
          from public.manager_calendario_anual a
         where a.universo_id = p_universo and a.temporada = v_u.temporada
      ), '[]'::jsonb),
      'rodadas', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.created_at desc)
          from (
            select * from public.manager_rodadas
             where universo_id = p_universo
             order by created_at desc limit 5
          ) r
      ), '[]'::jsonb),
      'confirmacoes', coalesce((
        select jsonb_agg(to_jsonb(cf))
          from public.manager_confirmacoes cf
         where cf.rodada_id = v_rodada_aberta
      ), '[]'::jsonb),
      'propostas', coalesce((
        select jsonb_agg(to_jsonb(p) order by p.created_at desc)
          from (
            select * from public.manager_propostas
             where universo_id = p_universo
             order by created_at desc limit 200
          ) p
      ), '[]'::jsonb),
      'eventos', coalesce((
        select jsonb_agg(to_jsonb(ev) order by ev.created_at desc)
          from (
            select * from public.manager_eventos
             where universo_id = p_universo
               and tipo in ('transferencia', 'proposta', 'janela')
             order by created_at desc limit 80
          ) ev
      ), '[]'::jsonb)
    )
  );
end
$function$;
grant execute on function public.manager_pacote_universo(uuid)
  to anon, authenticated;
notify pgrst, 'reload schema';

-- Formações novas da Escalação tática (Bruno, 2026-12-29): a RPC de
-- salvar escalação aceita as 13 formações do campinho.
CREATE OR REPLACE FUNCTION public.manager_salvar_escalacao(p_clube uuid, p_ator_manager_id uuid, p_formacao text, p_tatica text, p_titulares jsonb, p_reservas jsonb, p_substituicoes jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_slots text[];
  v_tit_ids uuid[];
  v_res_ids uuid[];
  v_forca int;
begin
  if not exists (select 1 from public.manager_clubes
                  where id = p_clube and dono_manager_id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'clube_nao_e_seu');
  end if;
  if p_tatica not in ('defensiva', 'equilibrada', 'ofensiva', 'pressao_total') then
    return jsonb_build_object('ok', false, 'erro', 'tatica_invalida');
  end if;
  v_slots := case p_formacao
    when '4-4-2'   then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','ATA','ATA']
    when '4-3-3'   then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PE','ATA','PD']
    when '3-5-2'   then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','MEI','LE','ATA','ATA']
    when '4-2-3-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','VOL','PE','MEI','PD','ATA']
    when '5-3-2'   then array['GOL','LD','ZAG','ZAG','ZAG','LE','VOL','MC','MEI','ATA','ATA']
    when '3-4-3'   then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','LE','PE','ATA','PD']
    when '4-1-4-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MC','MC','PD','ATA']
    when '4-5-1'   then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MC','MEI','PD','ATA']
    when '5-4-1'   then array['GOL','LD','ZAG','ZAG','ZAG','LE','PE','VOL','MC','PD','ATA']
    when '3-4-2-1' then array['GOL','ZAG','ZAG','ZAG','LD','VOL','MC','LE','MEI','MEI','ATA']
    when '4-4-1-1' then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','MEI','ATA']
    when '4-3-1-2' then array['GOL','LD','ZAG','ZAG','LE','VOL','MC','MC','MEI','ATA','ATA']
    when '4-1-3-2' then array['GOL','LD','ZAG','ZAG','LE','VOL','PE','MEI','PD','ATA','ATA']
    else null end;
  if v_slots is null then
    return jsonb_build_object('ok', false, 'erro', 'formacao_invalida');
  end if;
  if jsonb_typeof(p_titulares) <> 'array' or jsonb_array_length(p_titulares) <> 11 then
    return jsonb_build_object('ok', false, 'erro', 'titulares_11');
  end if;
  if jsonb_typeof(p_reservas) <> 'array' or jsonb_array_length(p_reservas) > 12 then
    return jsonb_build_object('ok', false, 'erro', 'reservas_max_12');
  end if;

  select array_agg((t ->> 'jogador_id')::uuid) into v_tit_ids
    from jsonb_array_elements(p_titulares) t;
  select coalesce(array_agg(r::uuid), '{}') into v_res_ids
    from jsonb_array_elements_text(p_reservas) r;

  -- Sem repetir jogador (titular x titular, titular x reserva, reserva x reserva).
  if (select count(*) from unnest(v_tit_ids || v_res_ids)) <>
     (select count(distinct x) from unnest(v_tit_ids || v_res_ids) x) then
    return jsonb_build_object('ok', false, 'erro', 'jogador_repetido');
  end if;
  -- Todo mundo é do elenco deste clube.
  if exists (select 1 from unnest(v_tit_ids || v_res_ids) x
              where not exists (select 1 from public.manager_elencos e
                                 where e.id = x and e.clube_id = p_clube)) then
    return jsonb_build_object('ok', false, 'erro', 'jogador_fora_do_elenco');
  end if;
  -- Posições dos slots batem com a formação (multiconjunto) e cada
  -- jogador é compatível com o slot dele; exatamente 1 goleiro.
  if (select array_agg(p order by p) from (
        select t ->> 'posicao' as p from jsonb_array_elements(p_titulares) t) s)
     is distinct from (select array_agg(p order by p) from unnest(v_slots) p) then
    return jsonb_build_object('ok', false, 'erro', 'posicoes_da_formacao');
  end if;
  if exists (select 1 from jsonb_array_elements(p_titulares) t
              join public.manager_elencos e on e.id = (t ->> 'jogador_id')::uuid
             where public.manager_penalidade_posicao(e.posicao, t ->> 'posicao') is null) then
    return jsonb_build_object('ok', false, 'erro', 'posicao_incompativel');
  end if;
  if (select count(*) from public.manager_elencos e
       where e.id = any(v_tit_ids) and e.posicao = 'GOL') <> 1 then
    return jsonb_build_object('ok', false, 'erro', 'um_goleiro');
  end if;

  -- Substituições planejadas: até 5, sai titular, entra reserva,
  -- ninguém entra/sai duas vezes, minuto entre 1 e 90.
  if p_substituicoes is null then p_substituicoes := '[]'::jsonb; end if;
  if jsonb_typeof(p_substituicoes) <> 'array'
     or jsonb_array_length(p_substituicoes) > 5 then
    return jsonb_build_object('ok', false, 'erro', 'substituicoes_max_5');
  end if;
  if exists (select 1 from jsonb_array_elements(p_substituicoes) x
              where (x ->> 'sai_id')::uuid <> all(v_tit_ids)
                 or (x ->> 'entra_id')::uuid <> all(v_res_ids)
                 or coalesce((x ->> 'minuto')::int, 0) not between 1 and 90) then
    return jsonb_build_object('ok', false, 'erro', 'substituicao_invalida');
  end if;
  if (select count(*) from jsonb_array_elements(p_substituicoes))
     <> (select count(distinct x ->> 'sai_id') from jsonb_array_elements(p_substituicoes) x)
     or (select count(*) from jsonb_array_elements(p_substituicoes))
     <> (select count(distinct x ->> 'entra_id') from jsonb_array_elements(p_substituicoes) x) then
    return jsonb_build_object('ok', false, 'erro', 'substituicao_repetida');
  end if;

  update public.manager_elencos
     set titular = false, reserva = false, posicao_escalacao = null
   where clube_id = p_clube;
  update public.manager_elencos e
     set titular = true, posicao_escalacao = t ->> 'posicao'
    from jsonb_array_elements(p_titulares) t
   where e.id = (t ->> 'jogador_id')::uuid;
  update public.manager_elencos set reserva = true
   where id = any(v_res_ids);

  select round(avg(e.overall - public.manager_penalidade_posicao(e.posicao, e.posicao_escalacao)))::int
    into v_forca
    from public.manager_elencos e
   where e.clube_id = p_clube and e.titular;

  update public.manager_clubes
     set formacao = p_formacao, tatica = p_tatica, forca = v_forca,
         substituicoes = p_substituicoes
   where id = p_clube;

  return jsonb_build_object('ok', true, 'forca', v_forca,
    'titulares', 11, 'reservas', coalesce(array_length(v_res_ids, 1), 0),
    'substituicoes', jsonb_array_length(p_substituicoes));
end
$function$;
grant execute on function public.manager_salvar_escalacao(uuid, uuid, text, text, jsonb, jsonb, jsonb)
  to anon, authenticated;
notify pgrst, 'reload schema';
