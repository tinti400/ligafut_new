-- ProLiga Manager: modo simulação estilo Brasfoot.
-- Universo em camadas (Brasil primeiro), clubes online/offline,
-- humano assume time no meio da temporada. Idempotente.
-- RLS permissivo: padrão atual do site; segurança é fase posterior.

create table if not exists public.manager_universos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  temporada int not null default 2026,
  rodada_atual int not null default 0,
  status text not null default 'ativo',
  criado_por text,
  created_at timestamptz not null default now(),
  unique (nome)
);

create table if not exists public.manager_competicoes (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  nome text not null,
  tipo text not null default 'liga' check (tipo in ('liga','copa','estadual','continental','selecao')),
  pais text not null default 'Brasil',
  divisao text,
  ativa boolean not null default true,
  ordem int not null default 0,
  unique (universo_id, nome)
);

create table if not exists public.manager_clubes (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  nome text not null,
  divisao text not null default 'SEM' check (divisao in ('A','B','C','D','SEM')),
  forca int not null default 65,
  caixa numeric not null default 50,
  moral_torcida int not null default 50,
  moral_elenco int not null default 50,
  formacao text not null default '4-4-2',
  tatica text not null default 'equilibrada',
  dono_usuario text,
  aberto_humano boolean not null default true,
  assumido_em timestamptz,
  created_at timestamptz not null default now(),
  unique (universo_id, nome)
);

create table if not exists public.manager_jogos (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  competicao text not null default 'liga',
  divisao text,
  temporada int not null default 2026,
  rodada int not null,
  mandante_id uuid not null references public.manager_clubes(id),
  visitante_id uuid not null references public.manager_clubes(id),
  gols_mandante int,
  gols_visitante int,
  status text not null default 'jogado',
  created_at timestamptz not null default now(),
  unique (universo_id, competicao, temporada, rodada, mandante_id, visitante_id)
);

create table if not exists public.manager_eventos (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid references public.manager_universos(id) on delete cascade,
  clube_id uuid references public.manager_clubes(id) on delete set null,
  tipo text not null,
  descricao text not null,
  created_at timestamptz not null default now()
);

create index if not exists manager_clubes_universo_divisao_idx on public.manager_clubes(universo_id, divisao);
create index if not exists manager_jogos_universo_rodada_idx on public.manager_jogos(universo_id, temporada, rodada);

alter table public.manager_universos enable row level security;
alter table public.manager_competicoes enable row level security;
alter table public.manager_clubes enable row level security;
alter table public.manager_jogos enable row level security;
alter table public.manager_eventos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['manager_universos','manager_competicoes','manager_clubes','manager_jogos','manager_eventos'] loop
    execute format('drop policy if exists %I on public.%I', t || '_acesso_total', t);
    execute format('create policy %I on public.%I for all to anon, authenticated using (true) with check (true)', t || '_acesso_total', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Universo Brasil (camada 1). América do Sul, Europa e seleções entram
-- como competições inativas, prontas pro ADM ligar depois.
insert into public.manager_universos (nome, temporada, criado_por)
values ('Brasil', 2026, 'adm')
on conflict (nome) do nothing;

insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem)
select u.id, c.nome, c.tipo, c.pais, c.divisao, c.ativa, c.ordem
from public.manager_universos u
cross join (values
  ('Brasileirão Série A','liga','Brasil','A',true,1),
  ('Brasileirão Série B','liga','Brasil','B',true,2),
  ('Brasileirão Série C','liga','Brasil','C',true,3),
  ('Brasileirão Série D','liga','Brasil','D',true,4),
  ('Sem divisão','liga','Brasil','SEM',true,5),
  ('Copa do Brasil','copa','Brasil',null,true,6),
  ('Paulistão','estadual','Brasil',null,true,7),
  ('Carioca','estadual','Brasil',null,true,8),
  ('Mineiro','estadual','Brasil',null,true,9),
  ('Gaúcho','estadual','Brasil',null,true,10),
  ('Libertadores','continental','América do Sul',null,false,20),
  ('Sul-Americana','continental','América do Sul',null,false,21),
  ('Champions League','continental','Europa',null,false,30),
  ('Premier League','liga','Inglaterra',null,false,31),
  ('La Liga','liga','Espanha',null,false,32),
  ('Copa do Mundo','selecao','Mundo',null,false,40)
) as c(nome,tipo,pais,divisao,ativa,ordem)
where u.nome = 'Brasil'
on conflict (universo_id, nome) do nothing;

insert into public.manager_clubes (universo_id, nome, divisao, forca, caixa)
select u.id, c.nome, c.divisao, c.forca, c.caixa
from public.manager_universos u
cross join (values
    ('Flamengo', 'A', 88, 500),
    ('Palmeiras', 'A', 88, 498),
    ('São Paulo', 'A', 87, 496),
    ('Corinthians', 'A', 87, 494),
    ('Atlético-MG', 'A', 86, 492),
    ('Grêmio', 'A', 86, 490),
    ('Internacional', 'A', 85, 488),
    ('Fluminense', 'A', 85, 486),
    ('Botafogo', 'A', 84, 484),
    ('Santos', 'A', 84, 482),
    ('Bahia', 'A', 84, 480),
    ('Fortaleza', 'A', 83, 478),
    ('Vasco', 'A', 83, 476),
    ('Cruzeiro', 'A', 82, 474),
    ('Bragantino', 'A', 82, 472),
    ('Vitória', 'A', 81, 470),
    ('Juventude', 'A', 81, 468),
    ('Ceará', 'A', 80, 466),
    ('Sport', 'A', 80, 464),
    ('Mirassol', 'A', 79, 462),
    ('América-MG', 'B', 79, 220),
    ('Athletico-PR', 'B', 79, 218),
    ('Atlético-GO', 'B', 78, 216),
    ('Avaí', 'B', 78, 214),
    ('Botafogo-SP', 'B', 77, 212),
    ('Chapecoense', 'B', 77, 210),
    ('Coritiba', 'B', 76, 208),
    ('CRB', 'B', 76, 206),
    ('Criciúma', 'B', 75, 204),
    ('Cuiabá', 'B', 75, 202),
    ('Ferroviária', 'B', 75, 200),
    ('Goiás', 'B', 74, 198),
    ('Grêmio Novorizontino', 'B', 74, 196),
    ('Operário-PR', 'B', 73, 194),
    ('Paysandu', 'B', 73, 192),
    ('Remo', 'B', 72, 190),
    ('Vila Nova', 'B', 72, 188),
    ('Volta Redonda', 'B', 71, 186),
    ('Athletic Club', 'B', 71, 184),
    ('Amazonas', 'B', 70, 182),
    ('ABC', 'C', 73, 110),
    ('Anápolis', 'C', 73, 108),
    ('Botafogo-PB', 'C', 72, 106),
    ('Brusque', 'C', 72, 104),
    ('Caxias', 'C', 71, 102),
    ('Confiança', 'C', 71, 100),
    ('CSA', 'C', 70, 98),
    ('Figueirense', 'C', 70, 96),
    ('Floresta', 'C', 69, 94),
    ('Guarani', 'C', 69, 92),
    ('Itabaiana', 'C', 69, 90),
    ('Ituano', 'C', 68, 88),
    ('Londrina', 'C', 68, 86),
    ('Maringá', 'C', 67, 84),
    ('Náutico', 'C', 67, 82),
    ('Ponte Preta', 'C', 66, 80),
    ('Retrô', 'C', 66, 78),
    ('São Bernardo', 'C', 65, 76),
    ('Tombense', 'C', 65, 74),
    ('Ypiranga', 'C', 64, 72),
    ('Água Santa', 'D', 68, 55),
    ('Aparecidense', 'D', 68, 53),
    ('ASA', 'D', 67, 51),
    ('Barra-SC', 'D', 67, 49),
    ('Brasil de Pelotas', 'D', 66, 47),
    ('Capital-DF', 'D', 66, 45),
    ('Ceilândia', 'D', 65, 43),
    ('Central', 'D', 65, 41),
    ('Goianésia', 'D', 64, 39),
    ('Hercílio Luz', 'D', 64, 37),
    ('Imperatriz', 'D', 64, 35),
    ('Joinville', 'D', 63, 33),
    ('Lagarto', 'D', 63, 31),
    ('Luverdense', 'D', 62, 29),
    ('Manauara', 'D', 62, 27),
    ('Maranhão', 'D', 61, 25),
    ('Mixto', 'D', 61, 23),
    ('Monte Azul', 'D', 60, 21),
    ('Parnahyba', 'D', 60, 19),
    ('Sampaio Corrêa', 'D', 59, 17),
    ('Bangu', 'SEM', 64, 30),
    ('Boavista', 'SEM', 64, 28),
    ('Campinense', 'SEM', 63, 26),
    ('Cianorte', 'SEM', 63, 24),
    ('Ferroviário', 'SEM', 62, 22),
    ('Gama', 'SEM', 62, 20),
    ('Inter de Limeira', 'SEM', 61, 18),
    ('Juventus-SP', 'SEM', 61, 16),
    ('Madureira', 'SEM', 60, 14),
    ('Moto Club', 'SEM', 60, 12),
    ('Nacional-AM', 'SEM', 60, 10),
    ('Pouso Alegre', 'SEM', 59, 8),
    ('Portuguesa', 'SEM', 59, 6),
    ('Rio Branco-AC', 'SEM', 58, 4),
    ('Santa Cruz', 'SEM', 58, 2),
    ('São José-RS', 'SEM', 57, 0),
    ('Sergipe', 'SEM', 57, -2),
    ('Treze', 'SEM', 56, -4),
    ('Uberlândia', 'SEM', 56, -6),
    ('XV de Piracicaba', 'SEM', 55, -8)
) as c(nome, divisao, forca, caixa)
where u.nome = 'Brasil'
on conflict (universo_id, nome) do nothing;
