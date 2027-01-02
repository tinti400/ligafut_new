-- ============================================================================
-- LIGA DAS LIGAS — Ranking Nacional de Técnicos (aprovado por Bruno 2027-01-02)
-- ============================================================================
-- Regras exatas:
--   Temporada de 30 dias, zera e recomeça (virada automática e idempotente:
--   ldl_temporada_atual() fecha a vencida, grava o campeão e abre a seguinte
--   encadeada no fim da anterior; é chamada pelo motor e pelas leituras).
--   Pontos: vitória 10, empate 4, derrota 0, +1 por gol do clube do técnico,
--   título de liga 100, título de copa 60. Sem moeda, só status + card.
--   Só pontua jogo de liga OFICIAL (ADM da liga oficializa com 1 toque via
--   ldl_oficializar_liga, só dono da liga ou criador) e só contra técnico real
--   (os dois clubes com usuário humano em usuario_clubes naquela liga).
--   Anti-farma: teto de 6 jogos pontuáveis por técnico por dia (fuso
--   America/Sao_Paulo; o 7º jogo do dia entra com 0 e volta a valer se um
--   placar anterior do dia for apagado — recálculo determinístico por ordem
--   de lançamento). Título não conta no teto. Chave única por evento impede
--   duplicação em relançamento; editar placar recalcula; apagar placar
--   desativa os pontos (linha fica como rastro, relançar reativa na MESMA
--   temporada/dia originais — não dá pra farmar movendo ponto de temporada).
--   Temporada encerrada congela: editar/apagar placar antigo não muda o
--   ranking fechado nem o campeão gravado.
--   Overall do técnico (simples, documentado): base 70
--     + min(22, floor(pontos_da_temporada / 12))
--     + forma dos últimos 5 jogos pontuados (vitória +1, empate 0, derrota -1)
--   limitado ao piso 50 e ao teto 99. Sem jogo: 70.
-- Segurança: é a ÚNICA ponte entre ligas. Tabelas ldl_* com RLS ligado, sem
-- policy e sem grant pra anon/authenticated (leitura direta negada). Público
-- só via RPC security definer devolvendo agregado (nome de exibição do
-- técnico, clube, liga, pontos, overall) — nunca caixa, elenco, e-mail ou
-- login. Escrita só pelo motor (triggers nos eventos reais de resultado/
-- título) e pela oficialização autorizada (dono_liga). Nenhuma escrita
-- cruzada entre ligas: o motor só lê o resultado e grava pontos do técnico.
-- Fontes reais de resultado ligadas por trigger (qualquer tela/fluxo):
--   liga_jogos (/liga), copa_jogos (/copa), rodadas.jogos (/jogos, com guarda
--   anti-duplicação contra o mesmo confronto já pontuado em liga_jogos),
--   liga.campeao_id finalizada (título 100), copa.campeao_id finalizada (60).
-- ============================================================================

create table if not exists public.ldl_temporadas (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique,
  inicio timestamptz not null,
  fim timestamptz not null,
  encerrada_em timestamptz,
  campeao_usuario_id bigint,
  campeao_nome text,
  campeao_pontos integer
);

create table if not exists public.ldl_oficiais (
  liga_id uuid primary key references public.plataforma_ligas(id) on delete cascade,
  oficial boolean not null default false,
  oficializada_por text,
  oficializada_em timestamptz,
  atualizada_por text,
  atualizada_em timestamptz not null default now()
);

create table if not exists public.ldl_pontos (
  id uuid primary key default gen_random_uuid(),
  temporada_id uuid not null references public.ldl_temporadas(id),
  usuario_id bigint not null,
  liga_id uuid references public.plataforma_ligas(id) on delete cascade,
  time_id uuid,
  adversario_time_id uuid,
  origem text not null check (origem in ('jogo_liga','jogo_copa','titulo_liga','titulo_copa')),
  chave text not null unique,
  resultado text check (resultado in ('V','E','D','T')),
  gols integer not null default 0,
  pontos_calculados integer not null default 0,
  pontos integer not null default 0,
  pontuou boolean not null default true,
  ativo boolean not null default true,
  dia date not null,
  criado_em timestamptz not null default clock_timestamp(),
  atualizado_em timestamptz not null default now()
);
create index if not exists ldl_pontos_temporada_usuario_idx
  on public.ldl_pontos (temporada_id, usuario_id) where ativo;
create index if not exists ldl_pontos_usuario_dia_idx
  on public.ldl_pontos (usuario_id, dia) where ativo;

-- ordem real de lançamento mesmo em lote na mesma transação (teto/forma)
alter table public.ldl_pontos
  alter column criado_em set default clock_timestamp();
alter table public.ldl_temporadas enable row level security;
alter table public.ldl_oficiais enable row level security;
alter table public.ldl_pontos enable row level security;
revoke all on public.ldl_temporadas, public.ldl_oficiais, public.ldl_pontos
  from public, anon, authenticated;

-- Nome público do técnico: nome de exibição escolhido; nunca login/e-mail.
create or replace function public.ldl_nome_publico(p_usuario_id bigint)
returns text language sql stable security definer set search_path to 'public'
as $fn$
  select coalesce(
    nullif(btrim(u.nome_exibicao), ''),
    nullif(split_part(btrim(coalesce(u.nome, '')), ' ', 1), ''),
    'Técnico')
  from public.usuarios u where u.id = p_usuario_id
$fn$;

-- Temporada atual: cria a 1ª, fecha vencidas (gravando campeão) e abre a
-- seguinte encadeada. Idempotente e segura sob concorrência (advisory lock).
create or replace function public.ldl_temporada_atual()
returns uuid language plpgsql security definer set search_path to 'public'
as $fn$
declare v public.ldl_temporadas%rowtype; v_camp record;
begin
  perform pg_advisory_xact_lock(987001);
  loop
    select * into v from public.ldl_temporadas
     where encerrada_em is null order by numero desc limit 1;
    if not found then
      insert into public.ldl_temporadas (numero, inicio, fim)
      values (coalesce((select max(numero) from public.ldl_temporadas), 0) + 1,
              now(), now() + interval '30 days')
      returning * into v;
      return v.id;
    end if;
    if now() < v.fim then return v.id; end if;
    select usuario_id, sum(pontos) as pts into v_camp
      from public.ldl_pontos
     where temporada_id = v.id and ativo
     group by usuario_id order by pts desc, usuario_id asc limit 1;
    update public.ldl_temporadas
       set encerrada_em = now(),
           campeao_usuario_id = v_camp.usuario_id,
           campeao_nome = case when v_camp.usuario_id is null then null
                               else public.ldl_nome_publico(v_camp.usuario_id) end,
           campeao_pontos = v_camp.pts
     where id = v.id;
    insert into public.ldl_temporadas (numero, inicio, fim)
    values (v.numero + 1, v.fim, v.fim + interval '30 days')
    on conflict (numero) do nothing;
  end loop;
end $fn$;

-- Teto diário: os 6 primeiros jogos ativos do dia (ordem de lançamento)
-- valem; do 7º em diante, 0. Recalcula ao lançar/editar/apagar.
create or replace function public.ldl_recalcular_dia(p_usuario_id bigint, p_dia date)
returns void language sql security definer set search_path to 'public'
as $fn$
  with ranked as (
    select id, row_number() over (order by criado_em, id) as rn
      from public.ldl_pontos
     where usuario_id = p_usuario_id and dia = p_dia and ativo
       and origem in ('jogo_liga','jogo_copa')
  )
  update public.ldl_pontos p
     set pontuou = (r.rn <= 6),
         pontos = case when r.rn <= 6 then p.pontos_calculados else 0 end,
         atualizado_em = now()
    from ranked r where r.id = p.id
$fn$;

-- Desativa os pontos de um evento (placar apagado, liga desoficializada,
-- clube sem técnico, título retirado). Temporada encerrada fica congelada.
create or replace function public.ldl_desativar(p_chave_base text)
returns void language plpgsql security definer set search_path to 'public'
as $fn$
declare r record;
begin
  for r in
    update public.ldl_pontos p
       set ativo = false, pontos = 0, pontuou = false, atualizado_em = now()
     where p.chave like p_chave_base || ':%' and p.ativo
       and exists (select 1 from public.ldl_temporadas t
                    where t.id = p.temporada_id and t.encerrada_em is null)
    returning p.usuario_id, p.dia
  loop
    perform public.ldl_recalcular_dia(r.usuario_id, r.dia);
  end loop;
end $fn$;

create or replace function public.ldl_liga_oficial(p_liga_id uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $fn$
  select coalesce((select oficial from public.ldl_oficiais where liga_id = p_liga_id), false)
$fn$;

-- Motor de um jogo: lança/edita/apaga de forma idempotente pela chave.
create or replace function public.ldl_sincronizar_jogo(
  p_origem text, p_chave_base text, p_liga_id uuid,
  p_time1 uuid, p_time2 uuid, p_gols1 integer, p_gols2 integer)
returns void language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_u1 bigint; v_u2 bigint; v_temp uuid; v_dia date;
  v_lado record;
begin
  if p_liga_id is null or p_time1 is null or p_time2 is null
     or p_time1 = p_time2 or p_gols1 is null or p_gols2 is null
     or p_gols1 < 0 or p_gols2 < 0
     or not public.ldl_liga_oficial(p_liga_id) then
    perform public.ldl_desativar(p_chave_base);
    return;
  end if;
  select usuario_id into v_u1 from public.usuario_clubes
   where time_id = p_time1 and liga_id = p_liga_id limit 1;
  select usuario_id into v_u2 from public.usuario_clubes
   where time_id = p_time2 and liga_id = p_liga_id limit 1;
  -- Só contra técnico real, e nunca contra si mesmo.
  if v_u1 is null or v_u2 is null or v_u1 = v_u2 then
    perform public.ldl_desativar(p_chave_base);
    return;
  end if;
  -- Técnico trocou de clube: pontos do dono anterior neste evento saem.
  update public.ldl_pontos p
     set ativo = false, pontos = 0, pontuou = false, atualizado_em = now()
   where p.chave like p_chave_base || ':%' and p.ativo
     and p.usuario_id not in (v_u1, v_u2)
     and exists (select 1 from public.ldl_temporadas t
                  where t.id = p.temporada_id and t.encerrada_em is null);

  v_temp := public.ldl_temporada_atual();
  v_dia := (now() at time zone 'America/Sao_Paulo')::date;
  for v_lado in
    select * from (values
      (v_u1, p_time1, p_time2, p_gols1, p_gols2),
      (v_u2, p_time2, p_time1, p_gols2, p_gols1)
    ) as s(usuario_id, time_id, adversario_id, gols, gols_adv)
  loop
    insert into public.ldl_pontos
      (temporada_id, usuario_id, liga_id, time_id, adversario_time_id,
       origem, chave, resultado, gols, pontos_calculados, pontos, dia)
    values
      (v_temp, v_lado.usuario_id, p_liga_id, v_lado.time_id, v_lado.adversario_id,
       p_origem, p_chave_base || ':' || v_lado.usuario_id,
       case when v_lado.gols > v_lado.gols_adv then 'V'
            when v_lado.gols = v_lado.gols_adv then 'E' else 'D' end,
       v_lado.gols,
       (case when v_lado.gols > v_lado.gols_adv then 10
             when v_lado.gols = v_lado.gols_adv then 4 else 0 end) + v_lado.gols,
       0, v_dia)
    on conflict (chave) do update
       set pontos_calculados = excluded.pontos_calculados,
           resultado = excluded.resultado, gols = excluded.gols,
           time_id = excluded.time_id,
           adversario_time_id = excluded.adversario_time_id,
           liga_id = excluded.liga_id, origem = excluded.origem,
           ativo = true, atualizado_em = now()
     where exists (select 1 from public.ldl_temporadas t
                    where t.id = public.ldl_pontos.temporada_id
                      and t.encerrada_em is null);
    -- Recalcula o teto no dia ORIGINAL da linha (edição não muda de dia).
    select dia into v_dia from public.ldl_pontos
     where chave = p_chave_base || ':' || v_lado.usuario_id;
    perform public.ldl_recalcular_dia(v_lado.usuario_id, v_dia);
  end loop;
end $fn$;

-- Motor de título (liga 100 / copa 60), fora do teto diário.
create or replace function public.ldl_sincronizar_titulo(
  p_origem text, p_chave_base text, p_liga_id uuid,
  p_campeao_time_id uuid, p_pontos integer)
returns void language plpgsql security definer set search_path to 'public'
as $fn$
declare v_u bigint; v_temp uuid;
begin
  if p_liga_id is null or p_campeao_time_id is null
     or not public.ldl_liga_oficial(p_liga_id) then
    perform public.ldl_desativar(p_chave_base);
    return;
  end if;
  select usuario_id into v_u from public.usuario_clubes
   where time_id = p_campeao_time_id and liga_id = p_liga_id limit 1;
  if v_u is null then
    perform public.ldl_desativar(p_chave_base);
    return;
  end if;
  update public.ldl_pontos p
     set ativo = false, pontos = 0, pontuou = false, atualizado_em = now()
   where p.chave like p_chave_base || ':%' and p.ativo and p.usuario_id <> v_u
     and exists (select 1 from public.ldl_temporadas t
                  where t.id = p.temporada_id and t.encerrada_em is null);
  v_temp := public.ldl_temporada_atual();
  insert into public.ldl_pontos
    (temporada_id, usuario_id, liga_id, time_id, origem, chave, resultado,
     gols, pontos_calculados, pontos, pontuou, dia)
  values
    (v_temp, v_u, p_liga_id, p_campeao_time_id, p_origem,
     p_chave_base || ':' || v_u, 'T', 0, p_pontos, p_pontos, true,
     (now() at time zone 'America/Sao_Paulo')::date)
  on conflict (chave) do update
     set pontos_calculados = excluded.pontos_calculados,
         pontos = excluded.pontos, pontuou = true, ativo = true,
         time_id = excluded.time_id, liga_id = excluded.liga_id,
         atualizado_em = now()
   where exists (select 1 from public.ldl_temporadas t
                  where t.id = public.ldl_pontos.temporada_id
                    and t.encerrada_em is null);
end $fn$;

-- ---------------------------------------------------------------------------
-- Triggers nos eventos reais
-- ---------------------------------------------------------------------------
create or replace function public.ldl_trg_liga_jogos()
returns trigger language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid; r record;
begin
  if tg_op = 'DELETE' then
    select liga_id into v_liga from public.liga where id = old.liga_id;
    perform public.ldl_sincronizar_jogo('jogo_liga', 'jogo:liga_jogos:' || old.id,
      v_liga, old.id_time1, old.id_time2, null, null);
    return old;
  end if;
  select liga_id into v_liga from public.liga where id = new.liga_id;
  -- Mesmo confronto E mesmo placar já pontuado hoje via rodadas: o sistema
  -- atual (liga_jogos) manda, o evento de rodadas sai pra não duplicar
  -- (os dois lados, pela chave base).
  if new.gols_time1 is not null and new.gols_time2 is not null and v_liga is not null then
    for r in
      select distinct regexp_replace(p.chave, ':[0-9]+$', '') as base
        from public.ldl_pontos p
       where p.chave like 'jogo:rodadas:%' and p.ativo and p.liga_id = v_liga
         and p.time_id = new.id_time1 and p.adversario_time_id = new.id_time2
         and p.gols = new.gols_time1
         and p.dia = (now() at time zone 'America/Sao_Paulo')::date
    loop
      perform public.ldl_desativar(r.base);
    end loop;
  end if;
  perform public.ldl_sincronizar_jogo('jogo_liga', 'jogo:liga_jogos:' || new.id,
    v_liga, new.id_time1, new.id_time2, new.gols_time1, new.gols_time2);
  return new;
end $fn$;

drop trigger if exists ldl_liga_jogos on public.liga_jogos;
create trigger ldl_liga_jogos
  after insert or update of gols_time1, gols_time2, id_time1, id_time2 or delete
  on public.liga_jogos for each row execute function public.ldl_trg_liga_jogos();

create or replace function public.ldl_trg_copa_jogos()
returns trigger language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid;
begin
  if tg_op = 'DELETE' then
    select liga_id into v_liga from public.copa where id = old.copa_id;
    perform public.ldl_sincronizar_jogo('jogo_copa', 'jogo:copa_jogos:' || old.id,
      coalesce(v_liga, old.liga_id), old.id_time1, old.id_time2, null, null);
    return old;
  end if;
  select liga_id into v_liga from public.copa where id = new.copa_id;
  perform public.ldl_sincronizar_jogo('jogo_copa', 'jogo:copa_jogos:' || new.id,
    coalesce(v_liga, new.liga_id), new.id_time1, new.id_time2,
    new.gols_time1, new.gols_time2);
  return new;
end $fn$;

drop trigger if exists ldl_copa_jogos on public.copa_jogos;
create trigger ldl_copa_jogos
  after insert or update of gols_time1, gols_time2, id_time1, id_time2 or delete
  on public.copa_jogos for each row execute function public.ldl_trg_copa_jogos();

create or replace function public.ldl_trg_rodadas()
returns trigger language plpgsql security definer set search_path to 'public'
as $fn$
declare j jsonb; v_m uuid; v_v uuid; v_gm int; v_gv int; v_dup boolean;
begin
  if tg_op in ('UPDATE','DELETE') then
    for j in select value from jsonb_array_elements(coalesce(old.jogos, '[]'::jsonb)) loop
      if j->>'mandante' ~ '^[0-9a-f-]{36}$' and j->>'visitante' ~ '^[0-9a-f-]{36}$'
         and (tg_op = 'DELETE' or not exists (
           select 1 from jsonb_array_elements(coalesce(new.jogos, '[]'::jsonb)) n
            where n->>'mandante' = j->>'mandante'
              and n->>'visitante' = j->>'visitante')) then
        perform public.ldl_desativar(
          'jogo:rodadas:' || old.id || ':' || (j->>'mandante') || ':' || (j->>'visitante'));
      end if;
    end loop;
    if tg_op = 'DELETE' then return old; end if;
  end if;
  for j in select value from jsonb_array_elements(coalesce(new.jogos, '[]'::jsonb)) loop
    continue when j->>'mandante' !~ '^[0-9a-f-]{36}$'
               or j->>'visitante' !~ '^[0-9a-f-]{36}$';
    v_m := (j->>'mandante')::uuid; v_v := (j->>'visitante')::uuid;
    v_gm := nullif(j->>'gols_mandante', '')::int;
    v_gv := nullif(j->>'gols_visitante', '')::int;
    -- Guarda anti-duplicação: confronto já com placar em liga_jogos (sistema
    -- atual) não pontua de novo via rodadas.
    select exists (
      select 1 from public.liga l join public.liga_jogos lj on lj.liga_id = l.id
       where l.liga_id = new.liga_id and lj.id_time1 = v_m and lj.id_time2 = v_v
         and lj.gols_time1 = v_gm and lj.gols_time2 = v_gv
    ) into v_dup;
    if v_dup then
      perform public.ldl_desativar(
        'jogo:rodadas:' || new.id || ':' || v_m || ':' || v_v);
    else
      perform public.ldl_sincronizar_jogo('jogo_liga',
        'jogo:rodadas:' || new.id || ':' || v_m || ':' || v_v,
        new.liga_id, v_m, v_v, v_gm, v_gv);
    end if;
  end loop;
  return new;
end $fn$;

drop trigger if exists ldl_rodadas on public.rodadas;
create trigger ldl_rodadas
  after insert or update of jogos, liga_id or delete
  on public.rodadas for each row execute function public.ldl_trg_rodadas();

create or replace function public.ldl_trg_titulo_liga()
returns trigger language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if tg_op = 'DELETE' then
    perform public.ldl_sincronizar_titulo('titulo_liga', 'titulo:liga:' || old.id,
      old.liga_id, null, 100);
    return old;
  end if;
  perform public.ldl_sincronizar_titulo('titulo_liga', 'titulo:liga:' || new.id,
    new.liga_id,
    case when new.status = 'finalizada' then new.campeao_id end, 100);
  return new;
end $fn$;

drop trigger if exists ldl_titulo_liga on public.liga;
create trigger ldl_titulo_liga
  after insert or update of campeao_id, status, liga_id or delete
  on public.liga for each row execute function public.ldl_trg_titulo_liga();

create or replace function public.ldl_trg_titulo_copa()
returns trigger language plpgsql security definer set search_path to 'public'
as $fn$
begin
  if tg_op = 'DELETE' then
    perform public.ldl_sincronizar_titulo('titulo_copa', 'titulo:copa:' || old.id,
      old.liga_id, null, 60);
    return old;
  end if;
  perform public.ldl_sincronizar_titulo('titulo_copa', 'titulo:copa:' || new.id,
    new.liga_id,
    case when new.status = 'finalizada' then new.campeao_id end, 60);
  return new;
end $fn$;

drop trigger if exists ldl_titulo_copa on public.copa;
create trigger ldl_titulo_copa
  after insert or update of campeao_id, status, liga_id or delete
  on public.copa for each row execute function public.ldl_trg_titulo_copa();

-- ---------------------------------------------------------------------------
-- Agregado público da temporada (só nome/clube/liga/pontos/overall)
-- ---------------------------------------------------------------------------
create or replace function public.ldl_agregado(p_temporada_id uuid)
returns table (
  usuario_id bigint, tecnico text, clube text, liga text, base text,
  pontos bigint, jogos bigint, vitorias bigint, empates bigint,
  derrotas bigint, gols bigint, titulos bigint, forma jsonb, overall integer)
language sql stable security definer set search_path to 'public'
as $fn$
  with agg as (
    select p.usuario_id,
           sum(p.pontos) as pontos,
           count(*) filter (where p.origem in ('jogo_liga','jogo_copa')) as jogos,
           count(*) filter (where p.resultado = 'V') as vitorias,
           count(*) filter (where p.resultado = 'E') as empates,
           count(*) filter (where p.resultado = 'D') as derrotas,
           coalesce(sum(p.gols), 0) as gols,
           count(*) filter (where p.origem in ('titulo_liga','titulo_copa')) as titulos
      from public.ldl_pontos p
     where p.temporada_id = p_temporada_id and p.ativo
     group by p.usuario_id
  ),
  principal as (
    select distinct on (x.usuario_id) x.usuario_id, t.nome as clube,
           pl.nome as liga, pl.base
      from (select usuario_id, time_id, liga_id, sum(pontos) as pts,
                   max(atualizado_em) as ult
              from public.ldl_pontos
             where temporada_id = p_temporada_id and ativo
               and time_id is not null
             group by usuario_id, time_id, liga_id) x
      left join public.times t on t.id = x.time_id
      left join public.plataforma_ligas pl on pl.id = x.liga_id
     order by x.usuario_id, x.pts desc, x.ult desc
  ),
  forma as (
    select usuario_id,
           coalesce(jsonb_agg(resultado order by criado_em desc, id desc), '[]'::jsonb) as forma,
           coalesce(sum(case resultado when 'V' then 1 when 'D' then -1 else 0 end), 0) as forma_soma
      from (select usuario_id, resultado, criado_em, id,
                   row_number() over (partition by usuario_id
                                      order by criado_em desc, id desc) as rn
              from public.ldl_pontos
             where temporada_id = p_temporada_id and ativo
               and origem in ('jogo_liga','jogo_copa')) s
     where rn <= 5 group by usuario_id
  )
  select a.usuario_id, public.ldl_nome_publico(a.usuario_id),
         pr.clube, pr.liga, pr.base,
         a.pontos, a.jogos, a.vitorias, a.empates, a.derrotas, a.gols,
         a.titulos, coalesce(f.forma, '[]'::jsonb),
         greatest(50, least(99,
           70 + least(22, floor(a.pontos / 12.0)::int)
              + coalesce(f.forma_soma, 0)::int))
    from agg a
    left join principal pr on pr.usuario_id = a.usuario_id
    left join forma f on f.usuario_id = a.usuario_id
$fn$;

create or replace function public.ldl_temporada_json(p_id uuid)
returns jsonb language sql stable security definer set search_path to 'public'
as $fn$
  select jsonb_build_object(
    'numero', numero, 'inicio', inicio, 'fim', fim,
    'dias_restantes', greatest(0, ceil(extract(epoch from (fim - now())) / 86400)::int),
    'campeao_anterior', (
      select jsonb_build_object('tecnico', campeao_nome, 'pontos', campeao_pontos,
                                'temporada', numero)
        from public.ldl_temporadas
       where encerrada_em is not null and campeao_usuario_id is not null
       order by numero desc limit 1))
  from public.ldl_temporadas where id = p_id
$fn$;

-- Ranking público (sem sessão): só agregado.
create or replace function public.ldl_ranking()
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_temp uuid; v_rows jsonb;
begin
  v_temp := public.ldl_temporada_atual();
  select coalesce(jsonb_agg(row_to_json(r)::jsonb order by r.posicao), '[]'::jsonb)
    into v_rows
    from (select row_number() over (
                   order by pontos desc, vitorias desc, gols desc,
                            jogos asc, tecnico asc)::int as posicao, *
            from public.ldl_agregado(v_temp)) r;
  return jsonb_build_object(
    'ok', true,
    'temporada', public.ldl_temporada_json(v_temp),
    'regras', jsonb_build_object(
      'vitoria', 10, 'empate', 4, 'gol', 1,
      'titulo_liga', 100, 'titulo_copa', 60,
      'teto_jogos_dia', 6, 'dias_temporada', 30),
    'ligas_oficiais', (select count(*) from public.ldl_oficiais where oficial),
    'ranking', v_rows);
end $fn$;

-- Card público do técnico (sem sessão): só agregado + últimos resultados
-- (resultado/pontos/dia, sem adversário nem dado privado).
create or replace function public.ldl_card(p_usuario_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_temp uuid; v_row record; v_pos int; v_ult jsonb;
  v_clube text; v_liga text; v_base text;
begin
  if p_usuario_id is null or not exists (
       select 1 from public.usuarios where id = p_usuario_id) then
    return jsonb_build_object('ok', false, 'erro', 'Técnico não encontrado.');
  end if;
  v_temp := public.ldl_temporada_atual();
  select * into v_row from public.ldl_agregado(v_temp)
   where usuario_id = p_usuario_id;
  if found then
    select count(*) + 1 into v_pos from public.ldl_agregado(v_temp) a
     where (a.pontos, a.vitorias, a.gols, -a.jogos)
         > (v_row.pontos, v_row.vitorias, v_row.gols, -v_row.jogos);
  else
    -- Sem ponto ainda: card nasce se ele tem clube em liga oficial.
    select t.nome, pl.nome, pl.base into v_clube, v_liga, v_base
      from public.usuario_clubes uc
      join public.ldl_oficiais o on o.liga_id = uc.liga_id and o.oficial
      left join public.times t on t.id = uc.time_id
      left join public.plataforma_ligas pl on pl.id = uc.liga_id
     where uc.usuario_id = p_usuario_id
     order by uc.created_at asc limit 1;
    if not found then
      return jsonb_build_object('ok', false,
        'erro', 'Este técnico ainda não está numa liga oficial da Liga das Ligas.');
    end if;
    v_pos := null;
  end if;
  select coalesce(jsonb_agg(x order by x->>'dia' desc), '[]'::jsonb) into v_ult
    from (select jsonb_build_object(
                   'resultado', resultado, 'pontos', pontos,
                   'origem', origem, 'dia', dia) as x
            from public.ldl_pontos
           where temporada_id = v_temp and ativo and usuario_id = p_usuario_id
           order by criado_em desc limit 8) s;
  return jsonb_build_object(
    'ok', true,
    'temporada', public.ldl_temporada_json(v_temp),
    'card', jsonb_build_object(
      'usuario_id', p_usuario_id,
      'tecnico', public.ldl_nome_publico(p_usuario_id),
      'clube', coalesce(v_row.clube, v_clube),
      'liga', coalesce(v_row.liga, v_liga),
      'base', coalesce(v_row.base, v_base),
      'posicao', v_pos,
      'pontos', coalesce(v_row.pontos, 0),
      'jogos', coalesce(v_row.jogos, 0),
      'vitorias', coalesce(v_row.vitorias, 0),
      'empates', coalesce(v_row.empates, 0),
      'derrotas', coalesce(v_row.derrotas, 0),
      'gols', coalesce(v_row.gols, 0),
      'titulos', coalesce(v_row.titulos, 0),
      'forma', coalesce(v_row.forma, '[]'::jsonb),
      'overall', coalesce(v_row.overall, 70),
      'ultimos', v_ult));
end $fn$;

-- Estado da oficialização pra tela do ADM (quem/quando só pro dono/criador).
create or replace function public.ldl_estado_liga(p_liga_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v public.ldl_oficiais%rowtype; v_pode boolean;
begin
  v_pode := public.dono_liga(p_liga_id);
  select * into v from public.ldl_oficiais where liga_id = p_liga_id;
  return jsonb_build_object(
    'ok', true,
    'oficial', coalesce(v.oficial, false),
    'oficializada_em', v.oficializada_em,
    'oficializada_por', case when v_pode then v.oficializada_por end,
    'pode_oficializar', v_pode);
end $fn$;

-- Oficializar/desoficializar com 1 toque: só dono da liga ou criador,
-- sessão real conferida no servidor (dono_liga lê o header da sessão).
create or replace function public.ldl_oficializar_liga(
  p_liga_id uuid, p_oficial boolean)
returns jsonb language plpgsql security definer set search_path to 'public'
as $fn$
declare v_usuario text;
begin
  if p_liga_id is null or not exists (
       select 1 from public.plataforma_ligas where id = p_liga_id) then
    return jsonb_build_object('ok', false, 'erro', 'Liga não encontrada.');
  end if;
  if not public.dono_liga(p_liga_id) then
    return jsonb_build_object('ok', false,
      'erro', 'Só o ADM dono da liga pode oficializar na Liga das Ligas.');
  end if;
  v_usuario := public.sessao_usuario();
  insert into public.ldl_oficiais
    (liga_id, oficial, oficializada_por, oficializada_em,
     atualizada_por, atualizada_em)
  values (p_liga_id, coalesce(p_oficial, true),
          case when coalesce(p_oficial, true) then v_usuario end,
          case when coalesce(p_oficial, true) then now() end,
          v_usuario, now())
  on conflict (liga_id) do update
     set oficial = excluded.oficial,
         oficializada_por = case when excluded.oficial
                                 then excluded.oficializada_por
                                 else public.ldl_oficiais.oficializada_por end,
         oficializada_em = case when excluded.oficial
                                then excluded.oficializada_em
                                else public.ldl_oficiais.oficializada_em end,
         atualizada_por = excluded.atualizada_por,
         atualizada_em = now();
  perform public.ldl_temporada_atual();
  return public.ldl_estado_liga(p_liga_id) || jsonb_build_object('ok', true);
end $fn$;

-- Internos sem EXECUTE público; RPCs públicas só com agregado/autorização.
revoke all on function
  public.ldl_nome_publico(bigint), public.ldl_temporada_atual(),
  public.ldl_recalcular_dia(bigint, date), public.ldl_desativar(text),
  public.ldl_liga_oficial(uuid),
  public.ldl_sincronizar_jogo(text, text, uuid, uuid, uuid, integer, integer),
  public.ldl_sincronizar_titulo(text, text, uuid, uuid, integer),
  public.ldl_agregado(uuid), public.ldl_temporada_json(uuid),
  public.ldl_trg_liga_jogos(), public.ldl_trg_copa_jogos(),
  public.ldl_trg_rodadas(), public.ldl_trg_titulo_liga(),
  public.ldl_trg_titulo_copa()
from public, anon, authenticated;

grant execute on function
  public.ldl_ranking(), public.ldl_card(bigint),
  public.ldl_estado_liga(uuid), public.ldl_oficializar_liga(uuid, boolean)
to anon, authenticated;

-- Temporada 1 começa agora (30 dias).
select public.ldl_temporada_atual() as temporada_1;
