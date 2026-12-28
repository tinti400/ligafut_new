-- ProLiga Manager: calendário real do futebol brasileiro.
-- Temporada começa pelos estaduais; clube sem divisão nacional joga só
-- o regional e busca a Série D pelo critério federativo (campanha no
-- estadual). Idempotente.

alter table public.manager_clubes add column if not exists uf text;
alter table public.manager_universos add column if not exists fase_atual text not null default 'estadual';
alter table public.manager_universos add column if not exists rodada_fase int not null default 0;
alter table public.manager_competicoes add column if not exists periodo text;
alter table public.manager_competicoes add column if not exists criterio text;

create table if not exists public.manager_clube_competicoes (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  clube_id uuid not null references public.manager_clubes(id) on delete cascade,
  competicao text not null,
  temporada int not null,
  status text not null default 'classificado' check (status in ('classificado','a_definir','eliminado','campeao','fora')),
  criterio text,
  created_at timestamptz not null default now(),
  unique (universo_id, clube_id, competicao, temporada)
);
alter table public.manager_clube_competicoes enable row level security;
drop policy if exists manager_clube_competicoes_acesso_total on public.manager_clube_competicoes;
create policy manager_clube_competicoes_acesso_total on public.manager_clube_competicoes
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_clube_competicoes to anon, authenticated;
grant all on public.manager_clube_competicoes to service_role;

-- UF real de cada clube.
update public.manager_clubes c set uf = v.uf
from (values
    ('Flamengo','RJ'),
    ('Palmeiras','SP'),
    ('São Paulo','SP'),
    ('Corinthians','SP'),
    ('Atlético-MG','MG'),
    ('Grêmio','RS'),
    ('Internacional','RS'),
    ('Fluminense','RJ'),
    ('Botafogo','RJ'),
    ('Santos','SP'),
    ('Bahia','BA'),
    ('Fortaleza','CE'),
    ('Vasco','RJ'),
    ('Cruzeiro','MG'),
    ('Bragantino','SP'),
    ('Vitória','BA'),
    ('Juventude','RS'),
    ('Ceará','CE'),
    ('Sport','PE'),
    ('Mirassol','SP'),
    ('América-MG','MG'),
    ('Athletico-PR','PR'),
    ('Atlético-GO','GO'),
    ('Avaí','SC'),
    ('Botafogo-SP','SP'),
    ('Chapecoense','SC'),
    ('Coritiba','PR'),
    ('CRB','AL'),
    ('Criciúma','SC'),
    ('Cuiabá','MT'),
    ('Ferroviária','SP'),
    ('Goiás','GO'),
    ('Grêmio Novorizontino','SP'),
    ('Operário-PR','PR'),
    ('Paysandu','PA'),
    ('Remo','PA'),
    ('Vila Nova','GO'),
    ('Volta Redonda','RJ'),
    ('Athletic Club','MG'),
    ('Amazonas','AM'),
    ('ABC','RN'),
    ('Anápolis','GO'),
    ('Botafogo-PB','PB'),
    ('Brusque','SC'),
    ('Caxias','RS'),
    ('Confiança','SE'),
    ('CSA','AL'),
    ('Figueirense','SC'),
    ('Floresta','CE'),
    ('Guarani','SP'),
    ('Itabaiana','SE'),
    ('Ituano','SP'),
    ('Londrina','PR'),
    ('Maringá','PR'),
    ('Náutico','PE'),
    ('Ponte Preta','SP'),
    ('Retrô','PE'),
    ('São Bernardo','SP'),
    ('Tombense','MG'),
    ('Ypiranga','RS'),
    ('Água Santa','SP'),
    ('Aparecidense','GO'),
    ('ASA','AL'),
    ('Barra-SC','SC'),
    ('Brasil de Pelotas','RS'),
    ('Capital-DF','DF'),
    ('Ceilândia','DF'),
    ('Central','PE'),
    ('Goianésia','GO'),
    ('Hercílio Luz','SC'),
    ('Imperatriz','MA'),
    ('Joinville','SC'),
    ('Lagarto','SE'),
    ('Luverdense','MT'),
    ('Manauara','AM'),
    ('Maranhão','MA'),
    ('Mixto','MT'),
    ('Monte Azul','SP'),
    ('Parnahyba','PI'),
    ('Sampaio Corrêa','MA'),
    ('Bangu','RJ'),
    ('Boavista','RJ'),
    ('Campinense','PB'),
    ('Cianorte','PR'),
    ('Ferroviário','CE'),
    ('Gama','DF'),
    ('Inter de Limeira','SP'),
    ('Juventus-SP','SP'),
    ('Madureira','RJ'),
    ('Moto Club','MA'),
    ('Nacional-AM','AM'),
    ('Pouso Alegre','MG'),
    ('Portuguesa','SP'),
    ('Rio Branco-AC','AC'),
    ('Santa Cruz','PE'),
    ('São José-RS','RS'),
    ('Sergipe','SE'),
    ('Treze','PB'),
    ('Uberlândia','MG'),
    ('XV de Piracicaba','SP')
) as v(nome, uf)
where c.nome = v.nome and (c.uf is null or c.uf <> v.uf);

-- Estaduais de todos os estados presentes no universo, ativos,
-- na frente do calendário (ordem 0). Continentais ligadas: vaga é por
-- classificação, não por interruptor.
insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
select u.id, c.nome, 'estadual', 'Brasil', c.uf, true, 0, 'janeiro a março',
       'Clubes do estado disputam o regional no início do ano'
from public.manager_universos u
cross join (values
  ('Paulistão','SP'),('Carioca','RJ'),('Mineiro','MG'),('Gaúcho','RS'),
  ('Paranaense','PR'),('Catarinense','SC'),('Baiano','BA'),('Cearense','CE'),
  ('Pernambucano','PE'),('Goiano','GO'),('Paraense','PA'),('Amazonense','AM'),
  ('Alagoano','AL'),('Paraibano','PB'),('Potiguar','RN'),('Sergipano','SE'),
  ('Maranhense','MA'),('Piauiense','PI'),('Mato-grossense','MT'),
  ('Candango','DF'),('Acreano','AC')
) as c(nome, uf)
where u.nome = 'Brasil'
on conflict (universo_id, nome) do update
  set ativa = true, ordem = 0, periodo = excluded.periodo, criterio = excluded.criterio;

update public.manager_competicoes set periodo = 'abril a dezembro',
  criterio = 'Divisão nacional conquistada em campo; 4 sobem, 4 caem'
where nome like 'Brasileirão%';
update public.manager_competicoes set periodo = 'fevereiro a novembro',
  criterio = 'Séries A e B diretas; demais vagas pelo estadual'
where nome = 'Copa do Brasil';
update public.manager_competicoes set ativa = true, periodo = 'abril a novembro',
  criterio = 'Vaga pela posição no Brasileirão da temporada anterior'
where nome in ('Libertadores','Sul-Americana');
-- Sem divisão não é competição: clube SEM joga só o regional.
update public.manager_competicoes set ativa = false,
  criterio = 'Clube sem divisão nacional joga só o estadual; acesso à Série D pela campanha no regional'
where nome = 'Sem divisão';

-- Temporada que ainda não começou entra no calendário real.
update public.manager_universos
set fase_atual = 'estadual', rodada_fase = 0
where nome = 'Brasil' and rodada_atual = 0;
