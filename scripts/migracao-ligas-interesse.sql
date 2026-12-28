-- Interesse em liga lotada: jogador manifesta interesse, ADM vê em
-- Minhas Ligas junto das solicitações (tipo distingue os dois).
alter table public.plataforma_solicitacoes
  add column if not exists tipo text not null default 'acesso',
  add column if not exists mensagem text;

alter table public.plataforma_solicitacoes
  drop constraint if exists plataforma_solicitacoes_tipo_check;
alter table public.plataforma_solicitacoes
  add constraint plataforma_solicitacoes_tipo_check
  check (tipo in ('acesso', 'interesse'));
