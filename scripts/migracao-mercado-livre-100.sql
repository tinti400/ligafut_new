-- Regra (Bruno, 2026-12-28): jogador livre só dá pra comprar 100% dos direitos.
-- Percentual fracionado só em negociação com clube dono, máximo 2 donos.
-- Fecha a brecha de API: proposta de percentual pra jogador sem clube
-- (mercado livre) é recusada no banco, não só escondida na tela.

-- 1) Proposta de percentual exige jogador em elenco de clube dono.
create or replace function public.validar_proposta_percentual()
returns trigger
language plpgsql
as $$
declare
  v_tipo text := lower(coalesce(new.tipo_proposta, ''));
  v_perc numeric := coalesce(nullif(new.percentual_desejado, 0), new.percentual, 0);
begin
  if v_tipo in ('comprar_percentual', 'percentual') then
    if v_perc <= 0 or v_perc > 100 then
      raise exception 'Percentual inválido (%): precisa ser de 1 a 100.', v_perc;
    end if;
    if not exists (
      select 1 from public.elenco e
      where e.id = new.jogador_id
        and e.id_time = new.id_time_alvo::text
    ) then
      raise exception 'Jogador livre só pode ser comprado por 100%% dos direitos: percentual só em negociação com o clube dono.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_proposta_percentual on public.propostas_app;
create trigger trg_validar_proposta_percentual
  before insert or update of tipo_proposta, percentual, percentual_desejado, jogador_id, id_time_alvo
  on public.propostas_app
  for each row execute function public.validar_proposta_percentual();

-- 2) Direitos federativos: máximo 2 donos, soma nunca passa de 100%.
create or replace function public.validar_direitos_max2()
returns trigger
language plpgsql
as $$
declare
  v_donos int;
  v_soma numeric;
begin
  select count(*), coalesce(sum(percentual), 0)
    into v_donos, v_soma
    from public.direitos_federativos
   where elenco_id = new.elenco_id
     and id <> new.id;
  if v_donos >= 2 then
    raise exception 'Direitos federativos: máximo de 2 clubes donos, nunca 3.';
  end if;
  if v_soma + new.percentual > 100 then
    raise exception 'Direitos federativos: soma dos percentuais passa de 100%% (% + %).', v_soma, new.percentual;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validar_direitos_max2 on public.direitos_federativos;
create trigger trg_validar_direitos_max2
  before insert or update of elenco_id, percentual
  on public.direitos_federativos
  for each row execute function public.validar_direitos_max2();

-- 3) Percentual do elenco sempre entre 1 e 100.
alter table public.elenco drop constraint if exists elenco_percentual_check;
alter table public.elenco
  add constraint elenco_percentual_check
  check (percentual is null or (percentual > 0 and percentual <= 100));
