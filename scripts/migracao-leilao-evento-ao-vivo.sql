-- ============================================================================
-- LEILÃO COMO EVENTO AO VIVO (Frente 2 — aprovado no lote, aplicar com backup)
-- ============================================================================
-- Desenho: o evento é a MOLDURA AGENDADA do leilão que já existe, não um
-- sistema paralelo. O ADM agenda data/hora pra liga dele, vincula a fila
-- (leiloes_sistema status='fila', a mesma da importação em /admin/leilao) e,
-- na hora marcada, a sala (/leilao/evento) puxa um jogador por vez pro
-- martelo: 90s, incremento +R$ 2 mi, anti-snipe +15s, salário 0,75% na
-- finalização — tudo pelas RPCs atuais (dar_lance_no_leilao /
-- finalizar_leilao_sistema / cancelar_leilao_sistema), sem tocar nelas.
--
-- Isolamento (inegociável): evento, presença e feed nascem com liga_id,
-- RLS de leitura só pra membro da liga (pode_liga, sessão real no header
-- x-proliga-sessao) e NENHUMA escrita direta do cliente — escrita só pelas
-- RPCs security definer abaixo, cada uma com guard de sessão:
--   agendar/editar/cancelar/vincular fila .. dono_liga (ADM da liga/criador)
--   iniciar próximo ........................ dono a qualquer hora; membro da
--     liga só a partir da hora marcada e só se não houver martelo vigente
--     (é o ritual começar sozinho com quem estiver na sala; itens, ordem e
--     valores foram presetados pelo ADM, duração fixa de 90s no servidor)
--   presença (ping) ........................ membro da liga; clube precisa
--     ser do próprio login (meu_time), ADM sem clube pinga como ADM.
-- O feed de narração é gravado por TRIGGER no servidor a partir das
-- mudanças reais de leiloes_sistema (lance/arremate/cancelamento/martelo):
-- cliente nenhum escreve narração, então ninguém forja "X cobriu Y".
--
-- Idempotente: pode rodar de novo sem duplicar nada. Não altera dados
-- existentes (colunas novas nascem nulas; leilão sem evento segue igual).
-- ============================================================================

-- 1) Tabelas do evento -------------------------------------------------------
create table if not exists public.leilao_eventos (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.plataforma_ligas(id) on delete cascade,
  titulo text not null,
  inicio timestamptz not null,
  status text not null default 'agendado'
    check (status in ('agendado', 'ao_vivo', 'encerrado', 'cancelado')),
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists leilao_eventos_liga_idx
  on public.leilao_eventos (liga_id, status, inicio);

create table if not exists public.leilao_evento_presenca (
  evento_id uuid not null references public.leilao_eventos(id) on delete cascade,
  liga_id uuid not null,
  usuario text not null,
  time_id uuid,
  nome_time text,
  ultimo_ping timestamptz not null default now(),
  primary key (evento_id, usuario)
);
create index if not exists leilao_evento_presenca_liga_idx
  on public.leilao_evento_presenca (liga_id, ultimo_ping desc);

create table if not exists public.leilao_evento_feed (
  id bigint generated always as identity primary key,
  evento_id uuid not null references public.leilao_eventos(id) on delete cascade,
  liga_id uuid not null,
  leilao_id uuid,
  tipo text not null check (tipo in
    ('agendado', 'iniciou', 'martelo', 'lance', 'arremate', 'sem_lance',
     'cancelado', 'encerrado')),
  texto text not null,
  valor numeric,
  criado_em timestamptz not null default clock_timestamp()
);
create index if not exists leilao_evento_feed_evento_idx
  on public.leilao_evento_feed (evento_id, id desc);

-- Vínculo fila <-> evento no leilão que já existe (nulo = leilão avulso).
alter table public.leiloes_sistema
  add column if not exists evento_id uuid references public.leilao_eventos(id) on delete set null,
  add column if not exists ordem_evento integer;
create index if not exists leiloes_sistema_evento_idx
  on public.leiloes_sistema (evento_id, status, ordem_evento);

-- 2) RLS: leitura só da própria liga; escrita direta negada (só RPC) --------
alter table public.leilao_eventos enable row level security;
alter table public.leilao_evento_presenca enable row level security;
alter table public.leilao_evento_feed enable row level security;

drop policy if exists iso_select on public.leilao_eventos;
create policy iso_select on public.leilao_eventos
  for select to anon, authenticated using (public.pode_liga(liga_id));
drop policy if exists iso_select on public.leilao_evento_presenca;
create policy iso_select on public.leilao_evento_presenca
  for select to anon, authenticated using (public.pode_liga(liga_id));
drop policy if exists iso_select on public.leilao_evento_feed;
create policy iso_select on public.leilao_evento_feed
  for select to anon, authenticated using (public.pode_liga(liga_id));

revoke all on public.leilao_eventos, public.leilao_evento_presenca,
  public.leilao_evento_feed from anon, authenticated;
grant select on public.leilao_eventos, public.leilao_evento_presenca,
  public.leilao_evento_feed to anon, authenticated;

-- 3) Feed por trigger: narração nasce da mudança real, não do cliente ------
create or replace function public.leilao_evento_feed_trigger()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_texto text;
  v_tipo text;
  v_valor numeric;
begin
  if new.evento_id is null then
    return new;
  end if;

  if old.status = 'fila' and new.status = 'ativo' then
    v_tipo := 'martelo';
    v_valor := new.valor_atual;
    v_texto := '🔨 No martelo: ' || coalesce(new.nome, 'Jogador')
      || case when new.posicao is not null or new.overall is not null
           then ' (' || coalesce(new.posicao, '')
                || case when new.overall is not null
                     then case when new.posicao is not null then ' • ' else '' end
                          || 'OVR ' || new.overall::text
                     else '' end || ')'
           else '' end
      || ' — lance inicial R$ '
      || trim(to_char(coalesce(new.valor_atual, 0) / 1000000.0, 'FM999999990.0'))
      || ' mi. 90 segundos!';
  elsif new.status in ('concluido', 'leiloado') and old.status = 'ativo' then
    if new.nome_time_vencedor is null then
      v_tipo := 'sem_lance';
      v_texto := '⏱️ ' || coalesce(new.nome, 'Jogador')
        || ' não recebeu lances e volta pra fila do ADM.';
    else
      v_tipo := 'arremate';
      v_valor := new.valor_atual;
      v_texto := '🏆 ' || coalesce(new.nome, 'Jogador') || ' é do '
        || new.nome_time_vencedor || ' por R$ '
        || trim(to_char(coalesce(new.valor_atual, 0) / 1000000.0, 'FM999999990.0'))
        || ' mi!';
    end if;
  elsif new.status = 'cancelado' and old.status in ('ativo', 'fila') then
    -- finalizar_leilao_sistema também usa 'cancelado' pra expirado sem lance
    -- e pra arremate sem débito (saldo/elenco): narrar cada caso certo.
    if old.status = 'ativo' and new.nome_time_vencedor is null
       and new.fim <= now() then
      v_tipo := 'sem_lance';
      v_texto := '⏱️ ' || coalesce(new.nome, 'Jogador')
        || ' não recebeu lances e sai do martelo.';
    elsif old.status = 'ativo' and new.fim <= now() then
      v_tipo := 'cancelado';
      v_texto := '🚫 O arremate de ' || coalesce(new.nome, 'jogador')
        || ' foi cancelado sem débito (saldo ou elenco do vencedor).';
    else
      v_tipo := 'cancelado';
      v_texto := '🚫 ' || coalesce(new.nome, 'Jogador')
        || ' foi retirado do evento pelo ADM.';
    end if;
  elsif new.status = 'ativo' and old.status = 'ativo'
        and coalesce(new.valor_atual, 0) > coalesce(old.valor_atual, 0) then
    v_tipo := 'lance';
    v_valor := new.valor_atual;
    if old.nome_time_vencedor is not null
       and old.nome_time_vencedor is distinct from new.nome_time_vencedor then
      v_texto := '🔥 ' || coalesce(new.nome_time_vencedor, 'Um clube')
        || ' cobriu ' || old.nome_time_vencedor || ' em '
        || coalesce(new.nome, 'jogador') || ': R$ '
        || trim(to_char(new.valor_atual / 1000000.0, 'FM999999990.0')) || ' mi!';
    else
      v_texto := '🙋 ' || coalesce(new.nome_time_vencedor, 'Um clube')
        || ' abriu os lances em ' || coalesce(new.nome, 'jogador')
        || ': R$ ' || trim(to_char(new.valor_atual / 1000000.0, 'FM999999990.0'))
        || ' mi.';
    end if;
  else
    return new;
  end if;

  insert into public.leilao_evento_feed (evento_id, liga_id, leilao_id, tipo, texto, valor)
  values (new.evento_id, new.liga_id, new.id, v_tipo, v_texto, v_valor);
  return new;
end $fn$;

drop trigger if exists trg_leilao_evento_feed on public.leiloes_sistema;
create trigger trg_leilao_evento_feed
  after update on public.leiloes_sistema
  for each row execute function public.leilao_evento_feed_trigger();

-- 4) RPCs ---------------------------------------------------------------------

-- Agendar (p_evento_id nulo) ou editar título/hora de evento ainda agendado.
create or replace function public.leilao_evento_agendar(
  p_liga_id uuid, p_titulo text, p_inicio timestamptz, p_evento_id uuid default null
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_id uuid; v_status text;
begin
  if not (public._chamada_servidor() or public.dono_liga(p_liga_id)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if coalesce(trim(p_titulo), '') = '' then
    return jsonb_build_object('ok', false, 'erro', 'Informe o título do evento.');
  end if;
  if p_inicio is null then
    return jsonb_build_object('ok', false, 'erro', 'Escolha a data e a hora do evento.');
  end if;

  if p_evento_id is null then
    if p_inicio <= now() then
      return jsonb_build_object('ok', false, 'erro', 'A hora do evento precisa ser no futuro.');
    end if;
    insert into public.leilao_eventos (liga_id, titulo, inicio, criado_por)
    values (p_liga_id, trim(p_titulo), p_inicio, public.sessao_usuario())
    returning id into v_id;
    insert into public.leilao_evento_feed (evento_id, liga_id, tipo, texto)
    values (v_id, p_liga_id, 'agendado',
      '📅 Evento agendado: ' || trim(p_titulo) || ' — '
      || to_char(p_inicio at time zone 'America/Sao_Paulo', 'DD/MM às HH24:MI') || '.');
  else
    select status into v_status from public.leilao_eventos
     where id = p_evento_id and liga_id = p_liga_id for update;
    if not found then
      return jsonb_build_object('ok', false, 'erro', 'Evento não encontrado nesta liga.');
    end if;
    if v_status <> 'agendado' then
      return jsonb_build_object('ok', false, 'erro', 'Só dá pra editar evento ainda agendado.');
    end if;
    update public.leilao_eventos
       set titulo = trim(p_titulo), inicio = p_inicio, atualizado_em = now()
     where id = p_evento_id;
    v_id := p_evento_id;
  end if;
  return jsonb_build_object('ok', true, 'evento_id', v_id);
end $fn$;

-- Cancelar: jogadores da fila voltam a ser fila avulsa (nada é apagado);
-- martelo vigente não é interrompido por aqui (cancele o item se quiser).
create or replace function public.leilao_evento_cancelar(p_evento_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid; v_status text;
begin
  select liga_id, status into v_liga, v_status
    from public.leilao_eventos where id = p_evento_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento não encontrado.');
  end if;
  if not (public._chamada_servidor() or public.dono_liga(v_liga)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if v_status in ('encerrado', 'cancelado') then
    return jsonb_build_object('ok', true, 'ja_' || v_status, true);
  end if;
  update public.leiloes_sistema
     set evento_id = null, ordem_evento = null
   where evento_id = p_evento_id and status = 'fila';
  update public.leilao_eventos
     set status = 'cancelado', atualizado_em = now() where id = p_evento_id;
  insert into public.leilao_evento_feed (evento_id, liga_id, tipo, texto)
  values (p_evento_id, v_liga, 'cancelado', '🚫 O ADM cancelou o evento.');
  return jsonb_build_object('ok', true);
end $fn$;

-- Vincular a fila atual da liga (status='fila', sem evento) a este evento,
-- na ordem em que foram importados/criados. Rodar de novo só pega os novos.
create or replace function public.leilao_evento_vincular_fila(p_evento_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid; v_status text; v_base int; v_n int;
begin
  select liga_id, status into v_liga, v_status
    from public.leilao_eventos where id = p_evento_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento não encontrado.');
  end if;
  if not (public._chamada_servidor() or public.dono_liga(v_liga)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if v_status in ('encerrado', 'cancelado') then
    return jsonb_build_object('ok', false, 'erro', 'Evento já ' || v_status || '.');
  end if;
  select coalesce(max(ordem_evento), 0) into v_base
    from public.leiloes_sistema where evento_id = p_evento_id;
  with novos as (
    select id, row_number() over (order by criado_em, id) as rn
      from public.leiloes_sistema
     where liga_id = v_liga and status = 'fila' and evento_id is null
  )
  update public.leiloes_sistema ls
     set evento_id = p_evento_id, ordem_evento = v_base + novos.rn
    from novos where ls.id = novos.id;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'vinculados', v_n);
end $fn$;

-- Puxar o próximo da fila pro martelo (90s fixos no servidor).
-- Idempotente sob concorrência: trava a linha do evento; se já há martelo
-- vigente, devolve ele; se o martelo expirou, pede pra sala finalizar antes
-- (finalizar_leilao_sistema, que qualquer membro pode chamar) e tentar de novo.
create or replace function public.leilao_evento_iniciar_proximo(p_evento_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare
  v_ev public.leilao_eventos%rowtype;
  v_ativo record;
  v_proximo record;
  v_eh_dono boolean;
begin
  select * into v_ev from public.leilao_eventos where id = p_evento_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento não encontrado.');
  end if;
  v_eh_dono := public._chamada_servidor() or public.dono_liga(v_ev.liga_id);
  if not (v_eh_dono or public.pode_liga(v_ev.liga_id)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if v_ev.status in ('encerrado', 'cancelado') then
    return jsonb_build_object('ok', true, 'encerrado', true);
  end if;
  -- Membro comum só começa na hora marcada; o ADM pode antecipar.
  if not v_eh_dono and now() < v_ev.inicio then
    return jsonb_build_object('ok', false, 'erro', 'ainda_nao_comecou',
      'inicio', v_ev.inicio);
  end if;

  select id, fim into v_ativo from public.leiloes_sistema
   where evento_id = p_evento_id and status = 'ativo'
   order by fim limit 1;
  if found then
    if v_ativo.fim > now() then
      return jsonb_build_object('ok', true, 'ja_no_martelo', v_ativo.id);
    end if;
    return jsonb_build_object('ok', false, 'erro', 'finalizar_antes',
      'leilao_id', v_ativo.id);
  end if;

  select id, nome into v_proximo from public.leiloes_sistema
   where evento_id = p_evento_id and status = 'fila'
   order by ordem_evento nulls last, criado_em, id limit 1
   for update;
  if not found then
    update public.leilao_eventos
       set status = 'encerrado', atualizado_em = now() where id = p_evento_id;
    insert into public.leilao_evento_feed (evento_id, liga_id, tipo, texto)
    values (p_evento_id, v_ev.liga_id, 'encerrado',
      '🎉 Fim do evento! Obrigado a quem participou.');
    return jsonb_build_object('ok', true, 'encerrado', true);
  end if;

  if v_ev.status = 'agendado' then
    update public.leilao_eventos
       set status = 'ao_vivo', atualizado_em = now() where id = p_evento_id;
    insert into public.leilao_evento_feed (evento_id, liga_id, tipo, texto)
    values (p_evento_id, v_ev.liga_id, 'iniciou',
      '🎙️ Começou: ' || v_ev.titulo || '! Boa sorte, presidentes.');
  end if;

  update public.leiloes_sistema
     set status = 'ativo', criado_em = now(), fim = now() + interval '90 seconds',
         id_time_vencedor = null, nome_time_vencedor = null, anterior = null
   where id = v_proximo.id;
  return jsonb_build_object('ok', true, 'leilao_id', v_proximo.id,
    'nome', v_proximo.nome);
end $fn$;

-- Presença simples: heartbeat da sala (a cada ~10s; online = ping < 30s).
create or replace function public.leilao_evento_presenca_ping(
  p_evento_id uuid, p_time_id uuid default null
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $fn$
declare v_liga uuid; v_usuario text; v_nome_time text;
begin
  select liga_id into v_liga from public.leilao_eventos where id = p_evento_id;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento não encontrado.');
  end if;
  if not (public._chamada_servidor() or public.pode_liga(v_liga)) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  v_usuario := coalesce(public.sessao_usuario(), 'servidor');
  if p_time_id is not null then
    -- Clube precisa ser do próprio login e da liga do evento.
    if not (public._chamada_servidor() or public.meu_time(p_time_id)) then
      return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
    end if;
    select nome into v_nome_time from public.times
     where id = p_time_id and liga_id = v_liga;
    if not found then
      return jsonb_build_object('ok', false, 'erro', 'Clube não é desta liga.');
    end if;
  else
    v_nome_time := case when public.dono_liga(v_liga) then 'ADM da liga' else null end;
  end if;
  insert into public.leilao_evento_presenca
    (evento_id, liga_id, usuario, time_id, nome_time, ultimo_ping)
  values (p_evento_id, v_liga, v_usuario, p_time_id, v_nome_time, now())
  on conflict (evento_id, usuario) do update
    set time_id = excluded.time_id, nome_time = excluded.nome_time,
        ultimo_ping = now();
  return jsonb_build_object('ok', true);
end $fn$;

grant execute on function
  public.leilao_evento_agendar(uuid, text, timestamptz, uuid),
  public.leilao_evento_cancelar(uuid),
  public.leilao_evento_vincular_fila(uuid),
  public.leilao_evento_iniciar_proximo(uuid),
  public.leilao_evento_presenca_ping(uuid, uuid)
to anon, authenticated;
