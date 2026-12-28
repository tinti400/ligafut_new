-- Torneios rápidos ProLiga (2026-12-28): cancela FIFANIACOS e adiciona
-- formato/jogo/liga/clubes ao torneio e clube sorteado à inscrição.
-- Dados do torneio cancelado são preservados (status='cancelado').
alter table public.torneios add column if not exists formato text;
alter table public.torneios add column if not exists jogo text;
alter table public.torneios add column if not exists liga_nome text;
alter table public.torneios add column if not exists clubes_liga jsonb;
alter table public.torneio_inscricoes add column if not exists clube_sorteado text;
update public.torneios set status = 'cancelado', fase = 'encerrado'
where organizacao ilike '%fifaniacos%';
