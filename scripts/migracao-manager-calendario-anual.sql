-- ProLiga Manager: calendário anual pronto.
-- O ano inteiro nasce agendado em 01/01: 59 datas (21 estaduais jan–mar
-- + 38 nacional abr–dez), cada uma com as competições que jogam nela.
-- Ninguém "ativa" rodada/fase: o ADM da liga só dá o start na próxima
-- data, na ordem do calendário (manager_start_rodada). Sozinho na liga,
-- o start confirma e simula na hora; com mais técnicos, abre a janela
-- de confirmação simultânea com prazo padrão de 24h.
-- Fases dependentes (mata-mata) já estão no calendário com vaga a
-- definir e preenchem conforme os resultados.
-- Idempotente.

create table if not exists public.manager_calendario_anual (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  temporada int not null,
  ordem int not null check (ordem between 1 and 59),
  fase text not null check (fase in ('estadual', 'nacional')),
  rodada int not null,
  data_jogo date not null,
  titulo text not null,
  competicoes jsonb not null default '[]'::jsonb,
  status text not null default 'agendado'
    check (status in ('agendado', 'atual', 'concluido')),
  created_at timestamptz not null default now(),
  unique (universo_id, temporada, ordem)
);
create index if not exists manager_calendario_anual_universo_idx
  on public.manager_calendario_anual (universo_id, temporada, ordem);

alter table public.manager_calendario_anual enable row level security;
drop policy if exists manager_calendario_anual_acesso_total on public.manager_calendario_anual;
create policy manager_calendario_anual_acesso_total on public.manager_calendario_anual
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_calendario_anual to anon, authenticated;
grant all on public.manager_calendario_anual to service_role;

-- Datas jogadas pelo estado do universo (21 estaduais + rodada nacional).
create or replace function public.manager_datas_jogadas(p_universo uuid)
returns int
language sql stable security definer set search_path to 'public'
as $function$
  select case
    when coalesce(fase_atual, 'estadual') = 'estadual'
      then least(21, greatest(0, coalesce(rodada_fase, 0)))
    else 21 + least(38, greatest(0, coalesce(rodada_atual, 0)))
  end
  from public.manager_universos where id = p_universo;
$function$;

-- Gera (ou regenera) o calendário do ano inteiro do universo.
-- Datas iguais às do cliente (managerCalendarioAnual.ts):
-- estaduais 10/01 + 4 dias/rodada; nacional 04/04 + 7 dias/rodada.
create or replace function public.manager_gerar_calendario_anual(
  p_universo uuid, p_temporada int default null)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_temporada int;
  v_jogadas int;
begin
  select coalesce(p_temporada, temporada) into v_temporada
    from public.manager_universos where id = p_universo;
  if v_temporada is null then
    return jsonb_build_object('ok', false, 'erro', 'universo');
  end if;
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);

  insert into public.manager_calendario_anual
    (universo_id, temporada, ordem, fase, rodada, data_jogo, titulo, competicoes, status)
  select
    p_universo, v_temporada, ordem,
    case when ordem <= 21 then 'estadual' else 'nacional' end,
    case when ordem <= 21 then ordem else ordem - 21 end,
    case when ordem <= 21
      then make_date(v_temporada, 1, 10) + (ordem - 1) * 4
      else make_date(v_temporada, 4, 4) + (ordem - 22) * 7 end,
    case when ordem <= 21
      then 'Estaduais · rodada ' || ordem
      else 'Brasileiro · rodada ' || (ordem - 21) end,
    case
      when ordem <= 21 then
        '["Estaduais (todas as divisões regionais)"]'::jsonb ||
        case ordem
          when 4 then '["Libertadores · 1ª fase preliminar (ida) (vaga a definir)"]'::jsonb
          when 6 then '["Libertadores · 1ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          when 8 then '["Libertadores · 2ª fase preliminar (ida) (vaga a definir)"]'::jsonb
          when 10 then '["Libertadores · 2ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          when 12 then '["Libertadores · 3ª fase preliminar (ida) (vaga a definir)", "Sul-Americana · 1ª fase (vaga a definir)"]'::jsonb
          when 14 then '["Libertadores · 3ª fase preliminar (volta) (vaga a definir)"]'::jsonb
          else '[]'::jsonb end
      else
        '["Brasileirão Séries A, B, C e D"]'::jsonb ||
        case ordem - 21
          when 2 then '["Copa do Brasil · 1ª fase", "Libertadores · fase de grupos 1", "Sul-Americana · fase de grupos 1"]'::jsonb
          when 4 then '["Copa do Brasil · 2ª fase (vaga a definir)", "Libertadores · fase de grupos 2", "Sul-Americana · fase de grupos 2"]'::jsonb
          when 6 then '["Libertadores · fase de grupos 3", "Sul-Americana · fase de grupos 3"]'::jsonb
          when 8 then '["Copa do Brasil · 3ª fase (ida) (vaga a definir)", "Libertadores · fase de grupos 4", "Sul-Americana · fase de grupos 4"]'::jsonb
          when 10 then '["Copa do Brasil · 3ª fase (volta) (vaga a definir)", "Libertadores · fase de grupos 5", "Sul-Americana · fase de grupos 5"]'::jsonb
          when 12 then '["Libertadores · fase de grupos 6", "Sul-Americana · fase de grupos 6"]'::jsonb
          when 14 then '["Copa do Brasil · oitavas (ida) (vaga a definir)"]'::jsonb
          when 16 then '["Copa do Brasil · oitavas (volta) (vaga a definir)"]'::jsonb
          when 18 then '["Sul-Americana · playoffs (ida) (vaga a definir)"]'::jsonb
          when 20 then '["Copa do Brasil · quartas (ida) (vaga a definir)", "Sul-Americana · playoffs (volta) (vaga a definir)"]'::jsonb
          when 22 then '["Copa do Brasil · quartas (volta) (vaga a definir)", "Libertadores · oitavas (ida) (vaga a definir)", "Sul-Americana · oitavas (ida) (vaga a definir)"]'::jsonb
          when 24 then '["Libertadores · oitavas (volta) (vaga a definir)", "Sul-Americana · oitavas (volta) (vaga a definir)"]'::jsonb
          when 26 then '["Copa do Brasil · semifinal (ida) (vaga a definir)", "Libertadores · quartas (ida) (vaga a definir)", "Sul-Americana · quartas (ida) (vaga a definir)"]'::jsonb
          when 28 then '["Copa do Brasil · semifinal (volta) (vaga a definir)", "Libertadores · quartas (volta) (vaga a definir)", "Sul-Americana · quartas (volta) (vaga a definir)"]'::jsonb
          when 30 then '["Libertadores · semifinal (ida) (vaga a definir)", "Sul-Americana · semifinal (ida) (vaga a definir)"]'::jsonb
          when 32 then '["Copa do Brasil · final (ida) (vaga a definir)", "Libertadores · semifinal (volta) (vaga a definir)", "Sul-Americana · semifinal (volta) (vaga a definir)"]'::jsonb
          when 34 then '["Copa do Brasil · final (volta) (vaga a definir)", "Sul-Americana · final (vaga a definir)"]'::jsonb
          when 36 then '["Libertadores · final (vaga a definir)"]'::jsonb
          else '[]'::jsonb end
    end ||
    '["Ligas sul-americanas e do mundo (rodada da liga de cada país)", "Continentais UEFA/AFC/CAF/Concacaf/OFC e Intercontinental FIFA nas suas datas (vaga a definir)"]'::jsonb,
    case when ordem <= v_jogadas then 'concluido'
         when ordem = v_jogadas + 1 then 'atual'
         else 'agendado' end
  from generate_series(1, 59) as ordem
  on conflict (universo_id, temporada, ordem) do update
    set fase = excluded.fase, rodada = excluded.rodada,
        data_jogo = excluded.data_jogo, titulo = excluded.titulo,
        competicoes = excluded.competicoes, status = excluded.status;

  return jsonb_build_object('ok', true, 'temporada', v_temporada,
    'datas', 59, 'jogadas', v_jogadas,
    'proxima_ordem', case when v_jogadas < 59 then v_jogadas + 1 end);
end
$function$;
grant execute on function public.manager_gerar_calendario_anual(uuid, int) to anon, authenticated;
grant execute on function public.manager_datas_jogadas(uuid) to anon, authenticated;

-- Sincroniza status das datas e a data atual do universo com o progresso.
create or replace function public.manager_sincronizar_calendario(p_universo uuid)
returns void
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_temporada int;
  v_jogadas int;
  v_data date;
begin
  select temporada into v_temporada
    from public.manager_universos where id = p_universo;
  if v_temporada is null then return; end if;
  if not exists (select 1 from public.manager_calendario_anual
                  where universo_id = p_universo and temporada = v_temporada) then
    perform public.manager_gerar_calendario_anual(p_universo, v_temporada);
  end if;
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);
  update public.manager_calendario_anual
     set status = case when ordem <= v_jogadas then 'concluido'
                       when ordem = v_jogadas + 1 then 'atual'
                       else 'agendado' end
   where universo_id = p_universo and temporada = v_temporada;
  select data_jogo into v_data
    from public.manager_calendario_anual
   where universo_id = p_universo and temporada = v_temporada
     and ordem = least(59, v_jogadas + 1);
  update public.manager_universos
     set data_atual = coalesce(v_data, data_atual)
   where id = p_universo;
end
$function$;

-- Liga nova nasce com o calendário do ano inteiro pronto.
create or replace function public.manager_calendario_ao_criar_universo()
returns trigger
language plpgsql security definer set search_path to 'public'
as $function$
begin
  perform public.manager_gerar_calendario_anual(new.id, new.temporada);
  return new;
end
$function$;
drop trigger if exists manager_calendario_ao_criar on public.manager_universos;
create trigger manager_calendario_ao_criar
  after insert on public.manager_universos
  for each row execute function public.manager_calendario_ao_criar_universo();

-- Rodada jogada / temporada virada: calendário e data atual acompanham.
create or replace function public.manager_calendario_ao_avancar()
returns trigger
language plpgsql security definer set search_path to 'public'
as $function$
begin
  if new.temporada is distinct from old.temporada
     or new.fase_atual is distinct from old.fase_atual
     or new.rodada_fase is distinct from old.rodada_fase
     or new.rodada_atual is distinct from old.rodada_atual then
    perform public.manager_sincronizar_calendario(new.id);
  end if;
  return new;
end
$function$;
drop trigger if exists manager_calendario_ao_avancar on public.manager_universos;
create trigger manager_calendario_ao_avancar
  after update on public.manager_universos
  for each row execute function public.manager_calendario_ao_avancar();

-- START: o único botão. ADM da liga (criador ou ADM do Manager) dá o
-- start na próxima data do calendário. Se a rodada já está aberta
-- (avanço automático), o start confirma o clube do ADM; sozinho na
-- liga, isso simula na hora. Com mais técnicos, abre/confirma e a
-- rodada gira quando todos confirmarem ou o prazo (24h) vencer.
create or replace function public.manager_start_rodada(
  p_universo uuid, p_ator_manager_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_u public.manager_universos%rowtype;
  v_r public.manager_rodadas%rowtype;
  v_jogadas int;
  v_fase text;
  v_rodada int;
  v_data date;
  v_clube record;
  v_confirmados int;
  v_humanos int;
begin
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then return jsonb_build_object('ok', false, 'erro', 'universo'); end if;
  if not (v_u.criado_por_manager = p_ator_manager_id
          or exists (select 1 from public.manager_usuarios
                      where id = p_ator_manager_id
                        and papel_manager = 'admin_manager')) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  perform public.manager_sincronizar_calendario(p_universo);
  v_jogadas := coalesce(public.manager_datas_jogadas(p_universo), 0);
  if v_jogadas >= 59 then
    return jsonb_build_object('ok', false, 'erro', 'temporada_encerrada');
  end if;
  select fase, rodada, data_jogo into v_fase, v_rodada, v_data
    from public.manager_calendario_anual
   where universo_id = p_universo and temporada = v_u.temporada
     and ordem = v_jogadas + 1;

  select * into v_r from public.manager_rodadas
   where universo_id = p_universo and status in ('aberta', 'simulando')
   order by aberta_em desc limit 1;
  if v_r.id is null then
    insert into public.manager_rodadas
      (universo_id, temporada, fase, rodada, prazo_em, prazo_horas,
       auto_abrir_proxima, aberta_por)
    values (p_universo, v_u.temporada, v_fase, v_rodada,
            now() + interval '24 hours', 24, true, p_ator_manager_id)
    returning * into v_r;
    insert into public.manager_eventos (universo_id, tipo, descricao)
    values (p_universo, 'rodada',
      '▶ Start no calendário: ' || v_fase || ' rodada ' || v_rodada ||
      ' (' || to_char(v_data, 'DD/MM/YYYY') || ').');
  end if;

  -- O start já confirma o clube do ADM com a escalação salva.
  select id, formacao, tatica into v_clube
    from public.manager_clubes
   where universo_id = p_universo and dono_manager_id = p_ator_manager_id
   limit 1;
  if v_clube.id is not null and v_r.status = 'aberta' then
    insert into public.manager_confirmacoes
      (rodada_id, clube_id, manager_usuario_id, formacao, tatica)
    values (v_r.id, v_clube.id, p_ator_manager_id,
            coalesce(v_clube.formacao, '4-4-2'), coalesce(v_clube.tatica, 'equilibrada'))
    on conflict (rodada_id, clube_id) do update
      set formacao = excluded.formacao, tatica = excluded.tatica,
          confirmado_em = now();
  end if;

  select count(*) into v_confirmados
    from public.manager_confirmacoes where rodada_id = v_r.id;
  select count(*) into v_humanos
    from public.manager_clubes
   where universo_id = p_universo and dono_manager_id is not null;

  return jsonb_build_object('ok', true, 'rodada_id', v_r.id,
    'fase', v_r.fase, 'rodada', v_r.rodada, 'data_jogo', v_data,
    'ordem', v_jogadas + 1, 'confirmados', v_confirmados,
    'total_humanos', v_humanos,
    'pronta', v_humanos = 0 or v_confirmados >= v_humanos,
    'prazo_em', v_r.prazo_em);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'rodada_ja_aberta');
end
$function$;
grant execute on function public.manager_start_rodada(uuid, uuid) to anon, authenticated;

-- Backfill: universos existentes ganham o calendário do ano inteiro.
do $backfill$
declare v_id uuid;
begin
  for v_id in select id from public.manager_universos loop
    perform public.manager_sincronizar_calendario(v_id);
  end loop;
end
$backfill$;
