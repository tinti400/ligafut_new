-- Torneios FIFANIACOS.
-- Migração idempotente: pode ser executada mais de uma vez sem erro
-- (add column if not exists / create table if not exists /
--  create index if not exists / drop policy if exists + create policy /
--  create or replace function).
--
-- RLS segue o padrão atual do site: anon lê/escreve via policies
-- permissivas (using true / with check true). O fechamento de
-- segurança (RLS restritivo, auth real) é fase posterior conhecida.

-- Papel do usuário nos torneios: jogador comum ou admin FIFANIACOS.
alter table public.usuarios
  add column if not exists papel_torneio text not null default 'jogador'
    check (papel_torneio in ('jogador', 'admin_fifaniacos'));

create table if not exists public.torneios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  organizacao text not null default 'FIFANIACOS',
  modo text not null default 'ultimate_team'
    check (modo in ('ultimate_team', 'times_normais')),
  vagas int not null default 64,
  taxa numeric not null default 35,
  whatsapp_pagamento text,
  prazo_inscricao timestamptz,
  prazo_fase1 timestamptz,
  prazo_fase2 timestamptz,
  prazo_fase3 timestamptz,
  fase text not null default 'inscricoes',
  status text not null default 'aberto',
  criado_por text,
  created_at timestamptz not null default now()
);

create table if not exists public.torneio_inscricoes (
  id uuid primary key default gen_random_uuid(),
  torneio_id uuid not null references public.torneios (id) on delete cascade,
  usuario text not null,
  nome text,
  gamertag text,
  contato text,
  codigo text not null,
  status text not null default 'pendente'
    check (status in ('pendente', 'confirmada', 'recusada')),
  pote int,
  bloco int,
  grupo text,
  created_at timestamptz not null default now(),
  unique (torneio_id, usuario)
);

create table if not exists public.torneio_jogos (
  id uuid primary key default gen_random_uuid(),
  torneio_id uuid not null references public.torneios (id) on delete cascade,
  fase text not null,
  bloco int,
  grupo text,
  confronto text,
  etapa text,
  mandante_id uuid references public.torneio_inscricoes (id),
  visitante_id uuid references public.torneio_inscricoes (id),
  gols_mandante int,
  gols_visitante int,
  foto_url text,
  status text not null default 'agendado'
    check (status in ('agendado', 'jogado', 'wo', '0x0')),
  prazo timestamptz,
  wo_manifestacao_por text,
  wo_motivo text,
  wo_vencedor_id uuid,
  wo_decisao text,
  historico jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.torneio_sorteios (
  id uuid primary key default gen_random_uuid(),
  torneio_id uuid not null references public.torneios (id) on delete cascade,
  tipo text,
  resultado jsonb,
  criado_por text,
  created_at timestamptz not null default now()
);

-- Índices úteis para as consultas do site.
create index if not exists torneios_status_fase_idx
  on public.torneios (status, fase);
create index if not exists torneios_created_at_idx
  on public.torneios (created_at desc);

create index if not exists torneio_inscricoes_torneio_status_idx
  on public.torneio_inscricoes (torneio_id, status);
create index if not exists torneio_inscricoes_torneio_bloco_grupo_idx
  on public.torneio_inscricoes (torneio_id, bloco, grupo);
create index if not exists torneio_inscricoes_usuario_idx
  on public.torneio_inscricoes (usuario);
create index if not exists torneio_inscricoes_codigo_idx
  on public.torneio_inscricoes (codigo);

create index if not exists torneio_jogos_torneio_fase_idx
  on public.torneio_jogos (torneio_id, fase, bloco, grupo);
create index if not exists torneio_jogos_torneio_status_idx
  on public.torneio_jogos (torneio_id, status);
create index if not exists torneio_jogos_mandante_idx
  on public.torneio_jogos (mandante_id);
create index if not exists torneio_jogos_visitante_idx
  on public.torneio_jogos (visitante_id);

create index if not exists torneio_sorteios_torneio_created_at_idx
  on public.torneio_sorteios (torneio_id, created_at desc);
create index if not exists torneio_sorteios_torneio_tipo_idx
  on public.torneio_sorteios (torneio_id, tipo);

-- RLS permissivo (padrão atual do site; segurança é fase posterior).
alter table public.torneios enable row level security;
alter table public.torneio_inscricoes enable row level security;
alter table public.torneio_jogos enable row level security;
alter table public.torneio_sorteios enable row level security;

drop policy if exists torneios_acesso_total on public.torneios;
create policy torneios_acesso_total
  on public.torneios
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists torneio_inscricoes_acesso_total on public.torneio_inscricoes;
create policy torneio_inscricoes_acesso_total
  on public.torneio_inscricoes
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists torneio_jogos_acesso_total on public.torneio_jogos;
create policy torneio_jogos_acesso_total
  on public.torneio_jogos
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists torneio_sorteios_acesso_total on public.torneio_sorteios;
create policy torneio_sorteios_acesso_total
  on public.torneio_sorteios
  for all
  to anon, authenticated
  using (true)
  with check (true);

grant select, insert, update, delete
  on public.torneios, public.torneio_inscricoes,
     public.torneio_jogos, public.torneio_sorteios
  to anon, authenticated;
grant all
  on public.torneios, public.torneio_inscricoes,
     public.torneio_jogos, public.torneio_sorteios
  to service_role;

-- Mesma versão de scripts/migracao-reset-senha-adm.sql,
-- retornando também 'papel_torneio'.
create or replace function public.autenticar_usuario(p_usuario text, p_senha text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_u public.usuarios%rowtype;
  v_clubes jsonb;
begin
  select * into v_u
    from public.usuarios
   where lower(usuario) = lower(trim(coalesce(p_usuario, '')))
     and senha = p_senha;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'credenciais');
  end if;

  if coalesce(v_u.senha_temporaria, false)
     and (v_u.senha_temporaria_expira_em is null
          or v_u.senha_temporaria_expira_em <= now()) then
    return jsonb_build_object('ok', false, 'erro', 'senha_temporaria_expirada');
  end if;

  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'time_id', uc.time_id,
               'clube', t.nome,
               'liga_id', uc.liga_id,
               'liga', pl.nome,
               'base', pl.base
             ) order by pl.nome
           ),
           '[]'::jsonb
         )
    into v_clubes
    from public.usuario_clubes uc
    join public.times t on t.id = uc.time_id
    left join public.plataforma_ligas pl on pl.id = uc.liga_id
   where uc.usuario_id = v_u.id;

  return jsonb_build_object(
    'ok', true,
    'usuario_id', v_u.id,
    'usuario', lower(v_u.usuario),
    'nome', coalesce(v_u.nome, v_u.usuario),
    'administrador', coalesce(v_u.administrador, false),
    'papel_torneio', coalesce(v_u.papel_torneio, 'jogador'),
    'clubes', v_clubes,
    'precisa_trocar_senha', coalesce(v_u.senha_temporaria, false),
    'senha_temporaria_expira_em', v_u.senha_temporaria_expira_em,
    'auth_version', coalesce(v_u.auth_version, 1)
  );
end
$function$;
