-- ProLiga Manager: formatos reais (mata-mata estadual jogo a jogo,
-- Copa do Brasil por fases, Brasileirão pelo regulamento).
-- Empate em jogo decisivo de mata-mata vai pros pênaltis: o vencedor
-- fica registrado sem adulterar o placar.
alter table public.manager_jogos
  add column if not exists vencedor_penaltis_id uuid references public.manager_clubes(id);
comment on column public.manager_jogos.vencedor_penaltis_id is
  'Vencedor nos pênaltis em jogo decisivo de mata-mata empatado (estadual/Copa/continental).';
