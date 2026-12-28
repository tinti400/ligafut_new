-- ProLiga Manager: elencos reais dos 100 clubes do universo Brasil.
-- Fonte: jogadores_base_efootball + jogadores_base_liga (EA FC), sem
-- inventar nome. Clube com elenco na base entra com os jogadores reais
-- dele (origem_tipo='clube_real'); quem falta é completado com jogador
-- real sul-americano da base (origem_tipo='complemento_regional'),
-- mantendo clube de origem visível. 23 por clube: GOL 2, DEF 8, MEI 7,
-- ATA 6 (posição real preservada). Nenhum jogador repete no universo.
-- Idempotente: preserva gols_temporada ao reaplicar.

create table if not exists public.manager_elencos (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  clube_id uuid not null references public.manager_clubes(id) on delete cascade,
  fonte text not null check (fonte in ('efootball','eafc')),
  base_jogador_id uuid not null,
  nome text not null,
  nome_chave text not null,
  posicao text not null,
  setor text not null check (setor in ('GOL','DEF','MEI','ATA')),
  overall int not null,
  nacionalidade text,
  valor numeric,
  salario numeric,
  imagem_url text,
  clube_origem text,
  origem_tipo text not null check (origem_tipo in ('clube_real','complemento_regional')),
  titular boolean not null default false,
  gols_temporada int not null default 0,
  created_at timestamptz not null default now(),
  unique (universo_id, fonte, base_jogador_id),
  unique (universo_id, nome_chave)
);

create index if not exists manager_elencos_clube_idx
  on public.manager_elencos(universo_id, clube_id, overall desc);

alter table public.manager_jogos
  add column if not exists artilheiros jsonb not null default '[]'::jsonb;

alter table public.manager_elencos enable row level security;
drop policy if exists manager_elencos_acesso_total on public.manager_elencos;
create policy manager_elencos_acesso_total on public.manager_elencos
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_elencos to anon, authenticated;
grant all on public.manager_elencos to service_role;

-- Seleção completa numa tabela temporária, depois sincroniza.
drop table if exists pg_temp.manager_elenco_selecao;
create temp table manager_elenco_selecao as
with mapa(clube, origem) as (values
  ('Flamengo','CR Flamengo'), ('Palmeiras','Palmeiras'),
  ('São Paulo','São Paulo F.C.'), ('Corinthians','Corinthians'),
  ('Atlético-MG','Atlético-MG'), ('Grêmio','Grêmio FBPA'),
  ('Internacional','SC Internacional'), ('Fluminense','Fluminense FC'),
  ('Botafogo','Botafogo FR'), ('Santos','Santos FC'),
  ('Bahia','EC Bahia'), ('Fortaleza','Fortaleza'),
  ('Vasco','CR Vasco da Gama'), ('Cruzeiro','Cruzeiro'),
  ('Bragantino','Red Bull Bragantino'), ('Vitória','EC Vitória'),
  ('Mirassol','Mirassol FC'), ('Athletico-PR','Athletico Paranaense'),
  ('Chapecoense','Chapecoense AF'), ('Coritiba','Coritiba FBC')
),
pool_bruto as (
  select id, nome,
    case posicao when 'GL' then 'GOL' when 'CA' then 'ATA'
                 when 'MD' then 'PD' when 'ME' then 'PE' else posicao end as posicao,
    overall, nacionalidade, valor, salario,
    coalesce(nullif(imagem_url,''), foto) as imagem_url,
    time_origem, 'efootball'::text as fonte, lower(nome) as nome_chave
  from public.jogadores_base_efootball
  union all
  select id, nome,
    case posicao when 'GL' then 'GOL' when 'CA' then 'ATA'
                 when 'MD' then 'PD' when 'ME' then 'PE' else posicao end,
    overall, nacionalidade, valor, salario,
    coalesce(nullif(imagem_url,''), foto),
    time_origem, 'eafc'::text, lower(nome)
  from public.jogadores_base_liga l
  where not exists (
    select 1 from public.jogadores_base_efootball e
    where lower(e.nome) = lower(l.nome)
  )
),
pool_dedupe as (
  -- Homônimo não entra duas vezes: fica a linha do clube mapeado,
  -- depois a de maior overall/foto.
  select *,
         row_number() over (
           partition by nome_chave
           order by (time_origem in (select origem from mapa)) desc,
                    overall desc, (imagem_url is not null) desc, fonte, id
         ) as rn_nome
  from pool_bruto
),
pool as (
  select *,
    case when posicao = 'GOL' then 'GOL'
         when posicao in ('LD','LE','ZAG') then 'DEF'
         when posicao in ('VOL','MC','MEI') then 'MEI'
         else 'ATA' end as setor
  from pool_dedupe
  where rn_nome = 1
),
quotas(setor, qtd) as (values ('GOL',2),('DEF',8),('MEI',7),('ATA',6)),
universo as (select id from public.manager_universos where nome = 'Brasil'),
-- 1) Jogadores reais do próprio clube, melhores por setor.
own_rank as (
  select c.universo_id, c.id as clube_id, c.divisao, c.forca as forca_antiga,
         p.*, q.qtd, 'clube_real'::text as origem_tipo,
         row_number() over (
           partition by c.id, p.setor
           order by p.overall desc, (p.imagem_url is not null) desc, p.nome
         ) as rn
  from public.manager_clubes c
  join mapa m on m.clube = c.nome
  join pool p on p.time_origem = m.origem
  join quotas q on q.setor = p.setor
  where c.universo_id = (select id from universo)
),
own as (select * from own_rank where rn <= qtd),
-- 2) Vagas restantes por clube/setor.
needs as (
  select c.universo_id, c.id as clube_id, c.divisao, c.forca as forca_antiga,
         q.setor, q.qtd - coalesce(o.n,0) as faltam
  from public.manager_clubes c
  cross join quotas q
  left join (
    select clube_id, setor, count(*) as n from own group by 1,2
  ) o on o.clube_id = c.id and o.setor = q.setor
  where c.universo_id = (select id from universo)
    and q.qtd - coalesce(o.n,0) > 0
),
need_slots as (
  select n.*,
         row_number() over (
           partition by n.setor
           order by case n.divisao when 'A' then 1 when 'B' then 2
                                   when 'C' then 3 when 'D' then 4 else 5 end,
                    n.forca_antiga desc, n.clube_id
         ) as slot
  from needs n
  cross join lateral generate_series(1, n.faltam) as g
),
-- 3) Complemento regional: sul-americano real da base, overall até 76,
--    escolhendo os mais modestos (brasileiro tem preferência no empate)
--    e entregando os melhores complementos pras divisões de cima.
candidatos as (
  select p.*,
         row_number() over (
           partition by p.setor
           order by p.overall - case when p.nacionalidade = 'Brasil' then 0.6 else 0 end,
                    (p.imagem_url is not null) desc, p.nome
         ) as rn_escolha
  from pool p
  where p.nacionalidade in ('Brasil','Argentina','Colômbia','Chile','Uruguai',
                            'Paraguai','Peru','Equador','Venezuela','Bolívia')
    and p.overall <= 76
    and not exists (select 1 from own o where o.nome_chave = p.nome_chave)
),
candidatos_escolhidos as (
  select c.*,
         row_number() over (
           partition by c.setor order by c.overall desc, c.nome
         ) as slot
  from candidatos c
  join (select setor, sum(faltam) as total from needs group by setor) t
    on t.setor = c.setor
  where c.rn_escolha <= t.total
),
complemento as (
  select s.universo_id, s.clube_id, s.divisao, s.forca_antiga,
         c.id, c.nome, c.posicao, c.overall, c.nacionalidade, c.valor,
         c.salario, c.imagem_url, c.time_origem, c.fonte, c.nome_chave,
         c.setor, 'complemento_regional'::text as origem_tipo
  from need_slots s
  join candidatos_escolhidos c on c.setor = s.setor and c.slot = s.slot
),
selecao as (
  select universo_id, clube_id, divisao, id, nome, posicao, overall,
         nacionalidade, valor, salario, imagem_url, time_origem, fonte,
         nome_chave, setor, origem_tipo
  from own
  union all
  select universo_id, clube_id, divisao, id, nome, posicao, overall,
         nacionalidade, valor, salario, imagem_url, time_origem, fonte,
         nome_chave, setor, origem_tipo
  from complemento
),
-- 4) Titulares: melhor XI (1 GOL, 4 DEF, 3 MEI, 3 ATA).
titular_rank as (
  select s.*,
         row_number() over (
           partition by s.clube_id, s.setor
           order by s.overall desc, s.nome
         ) as rn_setor
  from selecao s
)
select universo_id, clube_id, divisao, id as base_jogador_id, nome, posicao,
       overall, nacionalidade, valor, salario, imagem_url,
       time_origem as clube_origem, fonte, nome_chave, setor, origem_tipo,
       (case setor when 'GOL' then rn_setor <= 1
                   when 'DEF' then rn_setor <= 4
                   when 'MEI' then rn_setor <= 3
                   else rn_setor <= 3 end) as titular
from titular_rank;

-- Remove quem saiu da seleção e sincroniza preservando gols.
delete from public.manager_elencos e
where e.universo_id = (select id from public.manager_universos where nome = 'Brasil')
  and not exists (
    select 1 from pg_temp.manager_elenco_selecao s
    where s.fonte = e.fonte and s.base_jogador_id = e.base_jogador_id
  );

insert into public.manager_elencos (
  universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
  setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
  origem_tipo, titular
)
select universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
       setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
       origem_tipo, titular
from pg_temp.manager_elenco_selecao
on conflict (universo_id, fonte, base_jogador_id) do update set
  clube_id = excluded.clube_id, nome = excluded.nome,
  nome_chave = excluded.nome_chave, posicao = excluded.posicao,
  setor = excluded.setor, overall = excluded.overall,
  nacionalidade = excluded.nacionalidade, valor = excluded.valor,
  salario = excluded.salario, imagem_url = excluded.imagem_url,
  clube_origem = excluded.clube_origem, origem_tipo = excluded.origem_tipo,
  titular = excluded.titular;

-- Força do clube deriva do elenco real: média dos 11 titulares.
update public.manager_clubes c
set forca = round(f.media)::int
from (
  select clube_id, avg(overall) as media
  from public.manager_elencos
  where titular
  group by clube_id
) f
where f.clube_id = c.id
  and c.universo_id = (select id from public.manager_universos where nome = 'Brasil');
