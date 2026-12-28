-- ProLiga Manager — página inicial de cada clube + escalação do técnico.
-- Não é campinho: cada time tem página própria e, dentro dela, a
-- escalação pra escolher os 11 titulares e os reservas. A simulação usa
-- a escalação escolhida; força recalcula pelos titulares (improvisar
-- fora da posição custa overall). Universo separado, login Manager.
-- Idempotente.

alter table public.manager_elencos
  add column if not exists reserva boolean not null default false;
alter table public.manager_elencos
  add column if not exists posicao_escalacao text;

-- Banco inicial: quem não é titular começa de reserva.
update public.manager_elencos set reserva = true
 where titular = false and reserva = false;

-- Snapshot da escalação confirmada pra rodada simultânea.
alter table public.manager_confirmacoes
  add column if not exists titulares jsonb;
alter table public.manager_confirmacoes
  add column if not exists reservas jsonb;

-- Penalidade de improvisação (espelho de managerEscalacao.ts):
-- exata 0, mesmo setor 1, setor vizinho 3, incompatível null.
create or replace function public.manager_penalidade_posicao(
  p_posicao text, p_slot text
) returns int
language sql immutable
as $function$
  select case
    when p_posicao = p_slot then 0
    when p_posicao = 'GOL' or p_slot = 'GOL' then null
    when (case when p_posicao in ('LD','ZAG','LE') then 'DEF'
               when p_posicao in ('VOL','MC','MEI') then 'MEI'
               when p_posicao in ('PE','PD','ATA') then 'ATA' end)
       = (case when p_slot in ('LD','ZAG','LE') then 'DEF'
               when p_slot in ('VOL','MC','MEI') then 'MEI'
               when p_slot in ('PE','PD','ATA') then 'ATA' end) then 1
    when (case when p_slot in ('LD','ZAG','LE') then 'DEF'
               when p_slot in ('VOL','MC','MEI') then 'MEI'
               when p_slot in ('PE','PD','ATA') then 'ATA' end) = 'MEI' then 3
    when (case when p_slot in ('LD','ZAG','LE') then 'DEF' else 'ATA' end) = 'DEF'
     and p_posicao in ('VOL','MC','MEI') then 3
    when p_slot in ('PE','PD','ATA') and p_posicao in ('VOL','MC','MEI') then 3
    else null
  end
$function$;

-- Salva a escalação do técnico: formação, tática, 11 titulares por
-- posição e reservas. Valida tudo no banco (11, 1 goleiro, compatível,
-- sem repetir, elenco do próprio clube) e recalcula a força do clube.
create or replace function public.manager_salvar_escalacao(
  p_clube uuid,
  p_ator_manager_id uuid,
  p_formacao text,
  p_tatica text,
  p_titulares jsonb,  -- [{"jogador_id": uuid, "posicao": "GOL"}, ...] x11
  p_reservas jsonb    -- [uuid, ...] até 12
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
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
     set formacao = p_formacao, tatica = p_tatica, forca = v_forca
   where id = p_clube;

  return jsonb_build_object('ok', true, 'forca', v_forca,
    'titulares', 11, 'reservas', coalesce(array_length(v_res_ids, 1), 0));
end
$function$;

-- Confirmar "pronto" agora guarda o snapshot dos 11 + reservas salvos,
-- pra simulação usar exatamente a escalação confirmada.
create or replace function public.manager_confirmar_pronto(
  p_rodada uuid, p_clube uuid, p_formacao text, p_tatica text,
  p_ator_manager_id uuid
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_r public.manager_rodadas%rowtype;
  v_confirmados int;
  v_humanos int;
  v_titulares jsonb;
  v_reservas jsonb;
begin
  select * into v_r from public.manager_rodadas where id = p_rodada for update;
  if not found or v_r.status <> 'aberta' then
    return jsonb_build_object('ok', false, 'erro', 'rodada_fechada');
  end if;
  if now() > v_r.prazo_em then
    return jsonb_build_object('ok', false, 'erro', 'prazo_vencido');
  end if;
  if not exists (select 1 from public.manager_clubes
                  where id = p_clube and universo_id = v_r.universo_id
                    and dono_manager_id = p_ator_manager_id) then
    return jsonb_build_object('ok', false, 'erro', 'clube_nao_e_seu');
  end if;
  if p_formacao not in ('4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2')
     or p_tatica not in ('defensiva', 'equilibrada', 'ofensiva', 'pressao_total') then
    return jsonb_build_object('ok', false, 'erro', 'escalacao_invalida');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'jogador_id', e.id, 'posicao', e.posicao_escalacao)
           order by e.posicao_escalacao), '[]'::jsonb)
    into v_titulares
    from public.manager_elencos e
   where e.clube_id = p_clube and e.titular;
  select coalesce(jsonb_agg(e.id), '[]'::jsonb) into v_reservas
    from public.manager_elencos e
   where e.clube_id = p_clube and e.reserva;
  insert into public.manager_confirmacoes
    (rodada_id, clube_id, manager_usuario_id, formacao, tatica, titulares, reservas)
  values (p_rodada, p_clube, p_ator_manager_id, p_formacao, p_tatica, v_titulares, v_reservas)
  on conflict (rodada_id, clube_id) do update
    set formacao = excluded.formacao, tatica = excluded.tatica,
        titulares = excluded.titulares, reservas = excluded.reservas,
        manager_usuario_id = excluded.manager_usuario_id,
        confirmado_em = now();
  update public.manager_clubes
     set formacao = p_formacao, tatica = p_tatica
   where id = p_clube;
  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = p_rodada;
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = v_r.universo_id and dono_manager_id is not null;
  return jsonb_build_object('ok', true, 'confirmados', v_confirmados,
    'total_humanos', v_humanos,
    'pronta', v_humanos = 0 or v_confirmados >= v_humanos);
end
$function$;

grant execute on function public.manager_salvar_escalacao(uuid, uuid, text, text, jsonb, jsonb)
  to anon, authenticated;
grant execute on function public.manager_penalidade_posicao(text, text)
  to anon, authenticated;
