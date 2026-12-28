-- ProLiga Manager: Libertadores e Copa Sul-Americana com os
-- classificados REAIS de 2026 no pontapé inicial do universo (47 + 44),
-- por país e fase de entrada. Da temporada seguinte em diante cada liga
-- classifica pelos pré-requisitos do país (motor em managerContinental.ts).
-- Idempotente: só ressemeia universo na temporada 2026 sem jogos continentais.
alter table public.manager_clube_competicoes
  add column if not exists fase_entrada text;

update public.manager_competicoes set ativa=true,
  periodo='fevereiro a novembro',
  criterio='47 clubes: preliminares ida e volta, grupos, mata-mata e final única. Classificados reais de 2026 no pontapé inicial; depois, vagas pelos critérios de cada país'
  where nome='Libertadores';
update public.manager_competicoes set ativa=true,
  periodo='março a novembro',
  criterio='44 clubes: 1ª fase por país, grupos, playoffs contra terceiros da Libertadores, mata-mata e final única. Classificados reais de 2026 no pontapé inicial'
  where nome='Sul-Americana';

-- Ressemeia as inscrições continentais de 2026 (universo ainda sem jogos).
delete from public.manager_clube_competicoes cc
using public.manager_universos u
where cc.universo_id=u.id and u.temporada=2026
  and cc.temporada=2026 and cc.competicao in ('Libertadores','Sul-Americana')
  and not exists (select 1 from public.manager_jogos j
    where j.universo_id=u.id and j.competicao in ('Libertadores','Sul-Americana'));

insert into public.manager_clube_competicoes
  (universo_id, clube_id, competicao, temporada, status, fase_entrada, criterio)
select u.id, c.id, v.competicao, 2026, 'classificado', v.fase,
       v.vaga || ' · ' || v.criterio || ' (classificado real de 2026)'
from public.manager_universos u
cross join (values
  ('Brasil', 'Flamengo', 'Libertadores', 'grupos', 'Campeão vigente', 'Campeão da Libertadores 2025'),
  ('Argentina', 'Lanús', 'Libertadores', 'grupos', 'Campeão Sul-Americana', 'Campeão da Sul-Americana 2025'),
  ('Argentina', 'Platense', 'Libertadores', 'grupos', 'Argentina 1', 'Campeão do Apertura 2025'),
  ('Argentina', 'Estudiantes La Plata', 'Libertadores', 'grupos', 'Argentina 2', 'Campeão do Clausura 2025'),
  ('Argentina', 'Independiente Rivadavia', 'Libertadores', 'grupos', 'Argentina 3', 'Campeão da Copa Argentina 2025'),
  ('Argentina', 'Rosario Central', 'Libertadores', 'grupos', 'Argentina 4', 'Melhor da tabela anual 2025 não classificado'),
  ('Argentina', 'Boca Juniors', 'Libertadores', 'grupos', 'Argentina 5', '2º melhor da tabela anual 2025 não classificado'),
  ('Argentina', 'Argentinos Juniors', 'Libertadores', 'pre2', 'Argentina 6', '3º melhor da tabela anual 2025 não classificado'),
  ('Brasil', 'Corinthians', 'Libertadores', 'grupos', 'Brasil 1', 'Campeão da Copa do Brasil 2025'),
  ('Brasil', 'Palmeiras', 'Libertadores', 'grupos', 'Brasil 2', 'Vice-campeão do Brasileirão 2025'),
  ('Brasil', 'Cruzeiro', 'Libertadores', 'grupos', 'Brasil 3', '3º do Brasileirão 2025'),
  ('Brasil', 'Mirassol', 'Libertadores', 'grupos', 'Brasil 4', '4º do Brasileirão 2025'),
  ('Brasil', 'Fluminense', 'Libertadores', 'grupos', 'Brasil 5', '5º do Brasileirão 2025'),
  ('Brasil', 'Botafogo', 'Libertadores', 'pre2', 'Brasil 6', '6º do Brasileirão 2025'),
  ('Brasil', 'Bahia', 'Libertadores', 'pre2', 'Brasil 7', '7º do Brasileirão 2025'),
  ('Bolívia', 'Always Ready', 'Libertadores', 'grupos', 'Bolívia 1', 'Campeão boliviano 2025'),
  ('Bolívia', 'Bolívar', 'Libertadores', 'grupos', 'Bolívia 2', 'Vice-campeão boliviano 2025'),
  ('Bolívia', 'Nacional Potosí', 'Libertadores', 'pre2', 'Bolívia 3', 'Campeão da Copa Bolívia 2025'),
  ('Bolívia', 'The Strongest', 'Libertadores', 'pre1', 'Bolívia 4', 'Melhor não classificado do campeonato 2025'),
  ('Chile', 'Coquimbo Unido', 'Libertadores', 'grupos', 'Chile 1', 'Campeão chileno 2025'),
  ('Chile', 'Universidad Católica', 'Libertadores', 'grupos', 'Chile 2', 'Vice-campeão chileno 2025'),
  ('Chile', 'O''Higgins', 'Libertadores', 'pre2', 'Chile 3', '3º do campeonato chileno 2025'),
  ('Chile', 'Huachipato', 'Libertadores', 'pre2', 'Chile 4', 'Campeão da Copa Chile 2025'),
  ('Colômbia', 'Santa Fe', 'Libertadores', 'grupos', 'Colômbia 1', 'Campeão do Apertura 2025'),
  ('Colômbia', 'Junior', 'Libertadores', 'grupos', 'Colômbia 2', 'Campeão do Finalización 2025'),
  ('Colômbia', 'Deportes Tolima', 'Libertadores', 'pre2', 'Colômbia 3', 'Melhor da reclasificación não classificado'),
  ('Colômbia', 'Independiente Medellín', 'Libertadores', 'pre2', 'Colômbia 4', '2º melhor da reclasificación não classificado'),
  ('Equador', 'Independiente del Valle', 'Libertadores', 'grupos', 'Equador 1', 'Campeão equatoriano 2025'),
  ('Equador', 'LDU Quito', 'Libertadores', 'grupos', 'Equador 2', 'Vice-campeão equatoriano 2025'),
  ('Equador', 'Barcelona SC', 'Libertadores', 'pre2', 'Equador 3', 'Melhor não classificado do campeonato 2025'),
  ('Equador', 'Universidad Católica (Equador)', 'Libertadores', 'pre1', 'Equador 4', 'Campeão da Copa Equador 2025'),
  ('Paraguai', 'Cerro Porteño', 'Libertadores', 'grupos', 'Paraguai 1', 'Campeão paraguaio com melhor campanha acumulada'),
  ('Paraguai', 'Libertad', 'Libertadores', 'grupos', 'Paraguai 2', 'Campeão paraguaio com 2ª campanha acumulada'),
  ('Paraguai', 'Guaraní (Paraguai)', 'Libertadores', 'pre2', 'Paraguai 3', 'Melhor da acumulada não classificado'),
  ('Paraguai', '2 de Mayo', 'Libertadores', 'pre1', 'Paraguai 4', 'Vice-campeão da Copa Paraguai 2025'),
  ('Peru', 'Universitario', 'Libertadores', 'grupos', 'Peru 1', 'Campeão peruano 2025'),
  ('Peru', 'Cusco', 'Libertadores', 'grupos', 'Peru 2', 'Vice-campeão peruano 2025'),
  ('Peru', 'Sporting Cristal', 'Libertadores', 'pre2', 'Peru 3', '3º do campeonato peruano 2025'),
  ('Peru', 'Alianza Lima', 'Libertadores', 'pre1', 'Peru 4', '4º do campeonato peruano 2025'),
  ('Uruguai', 'Nacional', 'Libertadores', 'grupos', 'Uruguai 1', 'Campeão uruguaio 2025'),
  ('Uruguai', 'Peñarol', 'Libertadores', 'grupos', 'Uruguai 2', 'Vice-campeão uruguaio 2025'),
  ('Uruguai', 'Liverpool', 'Libertadores', 'pre2', 'Uruguai 3', 'Melhor da tabela anual não classificado'),
  ('Uruguai', 'Juventud', 'Libertadores', 'pre1', 'Uruguai 4', '2º melhor da tabela anual não classificado'),
  ('Venezuela', 'Universidad Central (UCV)', 'Libertadores', 'grupos', 'Venezuela 1', 'Campeão venezuelano 2025'),
  ('Venezuela', 'Deportivo La Guaira', 'Libertadores', 'grupos', 'Venezuela 2', '1º da tabela acumulada 2025'),
  ('Venezuela', 'Carabobo', 'Libertadores', 'pre2', 'Venezuela 3', 'Vice-campeão venezuelano 2025'),
  ('Venezuela', 'Deportivo Táchira', 'Libertadores', 'pre1', 'Venezuela 4', 'Melhor da acumulada não classificado'),
  ('Argentina', 'River Plate', 'Sul-Americana', 'grupos', 'Argentina 1', 'Melhor da tabela anual 2025 fora da Libertadores'),
  ('Argentina', 'Racing Club', 'Sul-Americana', 'grupos', 'Argentina 2', '2º melhor da tabela anual 2025 fora da Libertadores'),
  ('Argentina', 'Deportivo Riestra', 'Sul-Americana', 'grupos', 'Argentina 3', '3º melhor da tabela anual 2025 fora da Libertadores'),
  ('Argentina', 'San Lorenzo', 'Sul-Americana', 'grupos', 'Argentina 4', '4º melhor da tabela anual 2025 fora da Libertadores'),
  ('Argentina', 'Tigre', 'Sul-Americana', 'grupos', 'Argentina 5', '5º melhor da tabela anual 2025 fora da Libertadores'),
  ('Argentina', 'Barracas Central', 'Sul-Americana', 'grupos', 'Argentina 6', '6º melhor da tabela anual 2025 fora da Libertadores'),
  ('Brasil', 'São Paulo', 'Sul-Americana', 'grupos', 'Brasil 1', 'Melhor do Brasileirão 2025 fora da Libertadores'),
  ('Brasil', 'Grêmio', 'Sul-Americana', 'grupos', 'Brasil 2', '2º melhor do Brasileirão 2025 fora da Libertadores'),
  ('Brasil', 'Bragantino', 'Sul-Americana', 'grupos', 'Brasil 3', '3º melhor do Brasileirão 2025 fora da Libertadores'),
  ('Brasil', 'Atlético-MG', 'Sul-Americana', 'grupos', 'Brasil 4', '4º melhor do Brasileirão 2025 fora da Libertadores'),
  ('Brasil', 'Santos', 'Sul-Americana', 'grupos', 'Brasil 5', '5º melhor do Brasileirão 2025 fora da Libertadores'),
  ('Brasil', 'Vasco', 'Sul-Americana', 'grupos', 'Brasil 6', '6º melhor do Brasileirão 2025 fora da Libertadores'),
  ('Bolívia', 'San Antonio Bulo Bulo', 'Sul-Americana', 'primeira', 'Bolívia 1', 'Melhor boliviano fora da Libertadores'),
  ('Bolívia', 'Blooming', 'Sul-Americana', 'primeira', 'Bolívia 2', '2º melhor boliviano fora da Libertadores'),
  ('Bolívia', 'Independiente Petrolero', 'Sul-Americana', 'primeira', 'Bolívia 3', '3º melhor boliviano fora da Libertadores'),
  ('Bolívia', 'Guabirá', 'Sul-Americana', 'primeira', 'Bolívia 4', '4º melhor boliviano fora da Libertadores'),
  ('Chile', 'Universidad de Chile', 'Sul-Americana', 'primeira', 'Chile 1', 'Melhor chileno fora da Libertadores'),
  ('Chile', 'Audax Italiano', 'Sul-Americana', 'primeira', 'Chile 2', '2º melhor chileno fora da Libertadores'),
  ('Chile', 'Palestino', 'Sul-Americana', 'primeira', 'Chile 3', '3º melhor chileno fora da Libertadores'),
  ('Chile', 'Cobresal', 'Sul-Americana', 'primeira', 'Chile 4', '4º melhor chileno fora da Libertadores'),
  ('Colômbia', 'Atlético Nacional', 'Sul-Americana', 'primeira', 'Colômbia 1', 'Campeão da Copa Colômbia 2025'),
  ('Colômbia', 'América de Cali', 'Sul-Americana', 'primeira', 'Colômbia 2', '2º melhor da reclasificación fora da Libertadores'),
  ('Colômbia', 'Atlético Bucaramanga', 'Sul-Americana', 'primeira', 'Colômbia 3', '3º melhor da reclasificación fora da Libertadores'),
  ('Colômbia', 'Millonarios', 'Sul-Americana', 'primeira', 'Colômbia 4', '4º melhor da reclasificación fora da Libertadores'),
  ('Equador', 'Orense SC', 'Sul-Americana', 'primeira', 'Equador 1', 'Melhor equatoriano fora da Libertadores'),
  ('Equador', 'Libertad FC', 'Sul-Americana', 'primeira', 'Equador 2', '2º melhor equatoriano fora da Libertadores'),
  ('Equador', 'Macará', 'Sul-Americana', 'primeira', 'Equador 3', 'Vencedor do hexagonal da Sul-Americana'),
  ('Equador', 'Deportivo Cuenca', 'Sul-Americana', 'primeira', 'Equador 4', 'Vice do hexagonal da Sul-Americana'),
  ('Paraguai', 'Sportivo Trinidense', 'Sul-Americana', 'primeira', 'Paraguai 1', 'Melhor da acumulada fora da Libertadores'),
  ('Paraguai', 'Nacional (Paraguai)', 'Sul-Americana', 'primeira', 'Paraguai 2', '2º melhor da acumulada fora da Libertadores'),
  ('Paraguai', 'Recoleta', 'Sul-Americana', 'primeira', 'Paraguai 3', '3º melhor da acumulada fora da Libertadores'),
  ('Paraguai', 'Olimpia', 'Sul-Americana', 'primeira', 'Paraguai 4', '4º melhor da acumulada fora da Libertadores'),
  ('Peru', 'Alianza Atlético', 'Sul-Americana', 'primeira', 'Peru 1', 'Melhor do acumulado fora da Libertadores'),
  ('Peru', 'Melgar', 'Sul-Americana', 'primeira', 'Peru 2', '2º melhor do acumulado fora da Libertadores'),
  ('Peru', 'Deportivo Garcilaso', 'Sul-Americana', 'primeira', 'Peru 3', '3º melhor do acumulado fora da Libertadores'),
  ('Peru', 'Cienciano', 'Sul-Americana', 'primeira', 'Peru 4', '4º melhor do acumulado fora da Libertadores'),
  ('Uruguai', 'Defensor Sporting', 'Sul-Americana', 'primeira', 'Uruguai 1', 'Melhor da tabela anual fora da Libertadores'),
  ('Uruguai', 'Boston River', 'Sul-Americana', 'primeira', 'Uruguai 2', '2º melhor da tabela anual fora da Libertadores'),
  ('Uruguai', 'Racing Montevideo', 'Sul-Americana', 'primeira', 'Uruguai 3', '3º melhor da tabela anual fora da Libertadores'),
  ('Uruguai', 'Montevideo City Torque', 'Sul-Americana', 'primeira', 'Uruguai 4', '4º melhor da tabela anual fora da Libertadores'),
  ('Venezuela', 'Academia Puerto Cabello', 'Sul-Americana', 'primeira', 'Venezuela 1', 'Vice-campeão do Clausura 2025'),
  ('Venezuela', 'Monagas', 'Sul-Americana', 'primeira', 'Venezuela 2', '2º melhor da acumulada fora da Libertadores'),
  ('Venezuela', 'Caracas', 'Sul-Americana', 'primeira', 'Venezuela 3', '3º melhor da acumulada fora da Libertadores'),
  ('Venezuela', 'Metropolitanos', 'Sul-Americana', 'primeira', 'Venezuela 4', '4º melhor da acumulada fora da Libertadores')
) as v(pais, clube, competicao, fase, vaga, criterio)
join public.manager_clubes c
  on c.universo_id=u.id and c.nome=v.clube and coalesce(c.pais,'Brasil')=v.pais
where u.temporada=2026
on conflict (universo_id, clube_id, competicao, temporada)
do update set status='classificado', fase_entrada=excluded.fase_entrada, criterio=excluded.criterio;

-- Clonar liga nova leva a fase de entrada continental junto.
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
    (universo_id, clube_id, competicao, temporada, status, criterio, fase_entrada)
  select v_novo, mc.novo, cc.competicao, cc.temporada, cc.status, cc.criterio, cc.fase_entrada
    from public.manager_clube_competicoes cc
    join _mapa_clubes mc on mc.antigo = cc.clube_id
   where cc.universo_id = v_modelo;

  insert into public.manager_eventos (universo_id, tipo, descricao)
  values (v_novo, 'liga', 'Liga ' || v_nome || ' criada: temporada começa pelos estaduais.');
  return jsonb_build_object('ok', true, 'universo_id', v_novo, 'nome', v_nome);
end
$function$;
grant execute on function public.manager_criar_liga(text, uuid) to anon, authenticated;
