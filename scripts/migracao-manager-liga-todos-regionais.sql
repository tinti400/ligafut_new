-- ProLiga Manager: todo usuário cria a própria liga + divisões regionais
-- de acesso persistidas (maiores 3, pequenos 2 onde há clubes). Idempotente.
alter table public.manager_clubes add column if not exists divisao_regional int;
-- Semeia por força dentro do estado onde ainda não há divisão regional.
with ranked as (
  select id, uf,
    row_number() over (partition by universo_id, uf order by forca desc, nome) rn,
    count(*) over (partition by universo_id, uf) total
  from public.manager_clubes where divisao_regional is null
), calc as (
  select id, case when total < 4 then 1
    when uf in ('SP','RJ','MG','RS','PR','SC','BA','CE','PE','GO','PA')
      then least(3, floor((rn-1)*3.0/total)::int + 1)
    else least(2, floor((rn-1)*2.0/total)::int + 1) end nivel
  from ranked
)
update public.manager_clubes c set divisao_regional = calc.nivel
from calc where calc.id = c.id;

create or replace function public.manager_criar_liga(p_nome text, p_ator uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_modelo uuid;
  v_novo uuid;
  v_temporada int;
begin
  -- Todo usuário do Manager pode criar a própria liga (amigos ou solo).
  if not exists (select 1 from public.manager_usuarios where id = p_ator) then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;
  if length(v_nome) < 3 then return jsonb_build_object('ok', false, 'erro', 'nome_curto'); end if;
  if exists (select 1 from public.manager_universos where lower(nome) = lower(v_nome)) then
    return jsonb_build_object('ok', false, 'erro', 'liga_existe');
  end if;
  select id, temporada into v_modelo, v_temporada
    from public.manager_universos where nome = 'Brasil' limit 1;
  if v_modelo is null then return jsonb_build_object('ok', false, 'erro', 'sem_modelo'); end if;

  insert into public.manager_universos
    (nome, temporada, rodada_atual, status, fase_atual, rodada_fase,
     janela_aberta, criado_por_manager, descricao)
  values (v_nome, v_temporada, 0, 'ativo', 'estadual', 0, false, p_ator,
          'Liga criada no ProLiga Manager: calendário real, clubes reais.')
  returning id into v_novo;

  insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
  select v_novo, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio
    from public.manager_competicoes where universo_id = v_modelo;

  create temp table _mapa_clubes (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_clubes (antigo, novo)
  select id, gen_random_uuid() from public.manager_clubes where universo_id = v_modelo;

  insert into public.manager_clubes
    (id, universo_id, nome, divisao, forca, caixa, moral_torcida, moral_elenco,
     formacao, tatica, dono_usuario, aberto_humano, assumido_em, dono_manager_id, uf, divisao_regional)
  select m.novo, v_novo, c.nome, c.divisao, c.forca, c.caixa, 50, 50,
         c.formacao, c.tatica, null, true, null, null, c.uf, c.divisao_regional
    from public.manager_clubes c join _mapa_clubes m on m.antigo = c.id
   where c.universo_id = v_modelo;

  create temp table _mapa_jogadores (antigo uuid primary key, novo uuid not null) on commit drop;
  insert into _mapa_jogadores (antigo, novo)
  select id, gen_random_uuid() from public.manager_elencos where universo_id = v_modelo;

  insert into public.manager_elencos
    (id, universo_id, clube_id, fonte, base_jogador_id, nome, nome_chave, posicao,
     setor, overall, nacionalidade, valor, salario, imagem_url, clube_origem,
     origem_tipo, titular, gols_temporada, reserva, posicao_escalacao)
  select mj.novo, v_novo, mc.novo, e.fonte, e.base_jogador_id, e.nome, e.nome_chave,
         e.posicao, e.setor, e.overall, e.nacionalidade, e.valor, e.salario,
         e.imagem_url, e.clube_origem, e.origem_tipo, e.titular, 0,
         e.reserva, e.posicao_escalacao
    from public.manager_elencos e
    join _mapa_clubes mc on mc.antigo = e.clube_id
    join _mapa_jogadores mj on mj.antigo = e.id
   where e.universo_id = v_modelo;

  insert into public.manager_direitos (universo_id, jogador_id, clube_id, percentual)
  select v_novo, mj.novo, mc.novo, 100
    from public.manager_direitos d
    join _mapa_jogadores mj on mj.antigo = d.jogador_id
    join _mapa_clubes mc on mc.antigo = d.clube_id
   where d.universo_id = v_modelo and d.percentual = 100;

  insert into public.manager_clube_competicoes
    (universo_id, clube_id, competicao, temporada, status, criterio)
  select v_novo, mc.novo, cc.competicao, cc.temporada, cc.status, cc.criterio
    from public.manager_clube_competicoes cc
    join _mapa_clubes mc on mc.antigo = cc.clube_id
   where cc.universo_id = v_modelo;

  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (v_novo, 'liga', 'Liga ' || v_nome || ' criada: temporada começa pelos estaduais.');
  return jsonb_build_object('ok', true, 'universo_id', v_novo, 'nome', v_nome);
end
$function$;
grant execute on function public.manager_criar_liga(text, uuid) to anon, authenticated;
