-- Jogadores Base do ADM: identidade única por jogador/liga e estado derivado.
-- Um jogador nunca está em dois lugares: base, mercado, leilão ou elenco.
begin;

alter table public.mercado_transferencias add column if not exists base_jogador_id uuid;
alter table public.leiloes_sistema add column if not exists base_jogador_id uuid;
alter table public.elenco add column if not exists base_jogador_id uuid;

-- Sincroniza a cópia por liga da base eFootball (jogadores_base_liga) com a
-- base global: atualiza preço/foto/clube e insere quem entrou depois (82).
update public.jogadores_base_liga b
set valor = e.valor, salario = e.salario, foto = coalesce(e.foto, b.foto),
    imagem_url = coalesce(e.imagem_url, b.imagem_url),
    time_origem = e.time_origem, nacionalidade = e.nacionalidade
from public.jogadores_base_efootball e
join public.plataforma_ligas pl on pl.base = 'efootball'
where b.liga_id = pl.id
  and lower(b.nome) = lower(e.nome) and b.overall = e.overall
  and coalesce(b.posicao,'') = coalesce(e.posicao,'');

insert into public.jogadores_base_liga
  (nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,status,time_origem,foto,data_listagem,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
select e.nome,e.posicao,e.overall,e.nacionalidade,e.valor,e.salario,e.imagem_url,e.link_sofifa,'base',e.time_origem,e.foto,e.data_listagem,e.raridade,e.pac,e.sho,e.pas,e.dri,e.def,e.phy,e.pace,e.shooting,e.passing,e.dribbling,e.defending,e.physical,pl.id
from public.jogadores_base_efootball e
join public.plataforma_ligas pl on pl.base = 'efootball'
where not exists (
  select 1 from public.jogadores_base_liga b
  where b.liga_id = pl.id and lower(b.nome) = lower(e.nome)
    and b.overall = e.overall and coalesce(b.posicao,'') = coalesce(e.posicao,'')
);

-- Backfill do vínculo nas cópias existentes (mercado/elenco).
update public.mercado_transferencias m set base_jogador_id = b.id
from public.jogadores_base_liga b
where m.base_jogador_id is null and b.liga_id = m.liga_id
  and lower(b.nome) = lower(m.nome) and b.overall = m.overall
  and coalesce(b.posicao,'') = coalesce(m.posicao,'');

update public.elenco e set base_jogador_id = b.id
from public.jogadores_base_liga b
where e.base_jogador_id is null and b.liga_id = e.liga_id
  and lower(b.nome) = lower(e.nome) and b.overall = e.overall
  and coalesce(b.posicao,'') = coalesce(e.posicao,'');

-- Remove duplicatas pré-existentes do mercado (mesmo jogador 2x).
delete from public.mercado_transferencias m
using public.mercado_transferencias d
where m.liga_id = d.liga_id and m.base_jogador_id = d.base_jogador_id
  and m.base_jogador_id is not null and m.ctid > d.ctid;

-- Travas de unicidade: mesmo jogador uma vez por lugar, por liga.
create unique index if not exists mercado_liga_base_uidx
  on public.mercado_transferencias (liga_id, base_jogador_id)
  where base_jogador_id is not null;
create unique index if not exists leiloes_liga_base_uidx
  on public.leiloes_sistema (liga_id, base_jogador_id)
  where base_jogador_id is not null and status = 'ativo';
create unique index if not exists elenco_liga_base_uidx
  on public.elenco (liga_id, base_jogador_id)
  where base_jogador_id is not null;

-- Resolve o vínculo em qualquer insert futuro (compra, leilão, proposta...).
create or replace function public.resolver_base_jogador()
returns trigger language plpgsql as $$
begin
  if new.base_jogador_id is null and new.liga_id is not null then
    select b.id into new.base_jogador_id
    from public.jogadores_base_liga b
    where b.liga_id = new.liga_id
      and lower(b.nome) = lower(new.nome)
      and b.overall = new.overall
      and coalesce(b.posicao,'') = coalesce(new.posicao,'')
    limit 1;
  end if;
  return new;
end $$;

drop trigger if exists trg_resolver_base_mercado on public.mercado_transferencias;
create trigger trg_resolver_base_mercado before insert on public.mercado_transferencias
  for each row execute function public.resolver_base_jogador();
drop trigger if exists trg_resolver_base_leilao on public.leiloes_sistema;
create trigger trg_resolver_base_leilao before insert on public.leiloes_sistema
  for each row execute function public.resolver_base_jogador();
drop trigger if exists trg_resolver_base_elenco on public.elenco;
create trigger trg_resolver_base_elenco before insert on public.elenco
  for each row execute function public.resolver_base_jogador();

-- Estado derivado: elenco > leilão ativo > mercado > base.
create or replace view public.jogadores_base_estado as
select b.*,
  case
    when exists (select 1 from public.elenco e where e.liga_id = b.liga_id and e.base_jogador_id = b.id) then 'elenco'
    when exists (select 1 from public.leiloes_sistema l where l.liga_id = b.liga_id and l.base_jogador_id = b.id and l.status = 'ativo') then 'leilao'
    when exists (select 1 from public.mercado_transferencias m where m.liga_id = b.liga_id and m.base_jogador_id = b.id) then 'mercado'
    else 'base'
  end as estado,
  translate(lower(b.nome),
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn') as nome_norm,
  translate(lower(coalesce(b.time_origem,'')),
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn') as clube_norm
from public.jogadores_base_liga b;

-- Movimentação atômica pelo ADM: destino = mercado | leilao | base (retirar).
create or replace function public.adm_mover_jogadores_base(
  p_liga uuid, p_ids uuid[], p_destino text, p_duracao int default 90
) returns jsonb language plpgsql as $$
declare
  movidos int := 0; bloqueados int := 0; r record;
begin
  if p_destino not in ('mercado','leilao','base') then
    raise exception 'destino inválido: %', p_destino;
  end if;
  for r in select * from public.jogadores_base_liga
           where liga_id = p_liga and id = any(p_ids) loop
    -- Em elenco nunca se move: draftado não aparece nem é ofertado.
    if exists (select 1 from public.elenco e
               where e.liga_id = p_liga and e.base_jogador_id = r.id) then
      bloqueados := bloqueados + 1; continue;
    end if;
    -- Sai dos outros lugares antes de entrar no destino.
    delete from public.mercado_transferencias
      where liga_id = p_liga and base_jogador_id = r.id;
    delete from public.leiloes_sistema
      where liga_id = p_liga and base_jogador_id = r.id and status = 'ativo';
    if p_destino = 'mercado' then
      insert into public.mercado_transferencias
        (jogador_id,nome,posicao,overall,valor,imagem_url,salario,link_sofifa,status,foto,nacionalidade,time_origem,data_listagem,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id,base_jogador_id)
      values (gen_random_uuid(),r.nome,r.posicao,r.overall,r.valor,coalesce(r.imagem_url,r.foto),r.salario,r.link_sofifa,'disponivel',coalesce(r.foto,r.imagem_url),r.nacionalidade,r.time_origem,now(),r.raridade,r.pac,r.sho,r.pas,r.dri,r.def,r.phy,r.pace,r.shooting,r.passing,r.dribbling,r.defending,r.physical,p_liga,r.id);
    elsif p_destino = 'leilao' then
      insert into public.leiloes_sistema
        (nome,posicao,overall,valor_atual,valor_inicial,imagem_url,link_sofifa,nacionalidade,status,fim,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,time_origem,foto,liga_id,base_jogador_id)
      values (r.nome,r.posicao,r.overall,r.valor,r.valor,coalesce(r.imagem_url,r.foto),r.link_sofifa,r.nacionalidade,'ativo',now() + make_interval(secs => greatest(10,p_duracao)),r.raridade,r.pac,r.sho,r.pas,r.dri,r.def,r.phy,r.pace,r.shooting,r.passing,r.dribbling,r.defending,r.physical,r.time_origem,coalesce(r.foto,r.imagem_url),p_liga,r.id);
    end if;
    update public.jogadores_base_liga
      set status = p_destino, destino = p_destino, enviado_em = now()
      where id = r.id;
    movidos := movidos + 1;
  end loop;
  return jsonb_build_object('movidos', movidos, 'bloqueados_elenco', bloqueados);
end $$;

-- Início de liga: esvazia o mercado (elenco intacto), todos voltam pra base.
create or replace function public.adm_limpar_mercado(p_liga uuid)
returns jsonb language plpgsql as $$
declare removidos int;
begin
  delete from public.mercado_transferencias where liga_id = p_liga;
  get diagnostics removidos = row_count;
  update public.jogadores_base_liga set status = 'base', destino = null
    where liga_id = p_liga and status = 'mercado';
  return jsonb_build_object('removidos', removidos);
end $$;

commit;

create or replace function public.adm_contagens_base(p_liga uuid)
returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb)
  from (select estado, count(*) n from public.jogadores_base_estado
        where liga_id = p_liga group by estado) s
$$;
