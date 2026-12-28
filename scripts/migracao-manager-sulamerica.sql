-- ProLiga Manager: universo sul-americano. Clubes dos 9 países da
-- CONMEBOL além do Brasil, cada um na sua liga nacional, classificando
-- pra Libertadores e Sul-Americana pelas cotas reais. Idempotente.
alter table public.manager_clubes add column if not exists pais text not null default 'Brasil';
alter table public.manager_clubes add column if not exists liga_pais text;
alter table public.manager_clubes drop constraint if exists manager_clubes_divisao_check;
alter table public.manager_clubes add constraint manager_clubes_divisao_check
  check (divisao in ('A','B','C','D','SEM','EXT'));
create index if not exists manager_clubes_universo_pais_idx
  on public.manager_clubes(universo_id, pais);

-- Competições sul-americanas em todo universo; continentais ligadas.
insert into public.manager_competicoes (universo_id, nome, tipo, pais, divisao, ativa, ordem, periodo, criterio)
select u.id, c.nome, 'liga', c.pais, 'EXT', true, c.ordem, 'fevereiro a dezembro', c.criterio
from public.manager_universos u
cross join (values
  ('Liga Profesional (Argentina)','Argentina',50,'Apertura/Clausura em zonas com playoffs; tabela anual: 6 Libertadores, 6 Sul-Americana'),
  ('Primera División (Uruguai)','Uruguai',51,'Apertura/Intermedio/Clausura; tabela anual: 4 Libertadores, 4 Sul-Americana'),
  ('Primera División (Paraguai)','Paraguai',52,'Apertura/Clausura pontos corridos; acumulada: 4 Libertadores, 4 Sul-Americana'),
  ('Primera División (Chile)','Chile',53,'Pontos corridos ida e volta; tabela: 4 Libertadores, 4 Sul-Americana'),
  ('Primera A (Colômbia)','Colômbia',54,'Apertura/Clausura com quadrangulares; reclasificación: 4 Libertadores, 4 Sul-Americana'),
  ('Liga 1 (Peru)','Peru',55,'Apertura/Clausura com playoffs; acumulado: 4 Libertadores, 4 Sul-Americana'),
  ('LigaPro (Equador)','Equador',56,'Fase inicial + hexagonais; 4 Libertadores, 4 Sul-Americana'),
  ('División Profesional (Bolívia)','Bolívia',57,'Pontos corridos ida e volta; acumulada: 4 Libertadores, 4 Sul-Americana'),
  ('Liga FUTVE (Venezuela)','Venezuela',58,'Apertura/Clausura com hexagonal; acumulada: 4 Libertadores, 4 Sul-Americana')
) as c(nome,pais,ordem,criterio)
on conflict (universo_id, nome) do update set ativa=true, criterio=excluded.criterio;
update public.manager_competicoes set ativa=true,
  criterio='Cotas reais CONMEBOL: BRA 7, ARG 6, demais países 4 (+ campeões vigentes)'
  where nome='Libertadores';
update public.manager_competicoes set ativa=true,
  criterio='Cotas reais CONMEBOL: ARG/BRA 6, demais países 4'
  where nome='Sul-Americana';

-- Clonar liga nova leva também os clubes sul-americanos.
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
     formacao, tatica, dono_usuario, aberto_humano, assumido_em, dono_manager_id, uf, divisao_regional, pais, liga_pais)
  select m.novo, v_novo, c.nome, c.divisao, c.forca, c.caixa, 50, 50,
         c.formacao, c.tatica, null, true, null, null, c.uf, c.divisao_regional, c.pais, c.liga_pais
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
