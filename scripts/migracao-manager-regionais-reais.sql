-- ProLiga Manager: regionais com os clubes reais de cada divisão
-- (Paulistão A1/A2/A3 com 16 cada, Carioca/Mineiro/Gauchão com 12 na
-- elite etc.). A carga dos clubes/elencos é feita por
-- scripts/importar-manager-regionais.py a partir de
-- scripts/manager-regionais-*.json (pesquisa clube a clube, fonte_url
-- registrada, nenhum nome inventado; complemento regional marcado
-- onde a fonte não fechou 23). Idempotente.
--
-- Ajustes que acompanham a carga:
-- 1) Divisão regional dos clubes já existentes corrigida pra divisão
--    real de 2026 (ex.: Portuguesa e Guarani na A1, Vasco na Série A
--    do Carioca, Santa Cruz no Pernambucano A1).
-- 2) Central-PE ficou sem divisão estadual em 2026 (Pernambucano só
--    teve A1); no universo ele joga a A1 pra não ficar sem calendário.
update public.manager_clubes c
set divisao_regional = 1
from public.manager_universos u
where u.id = c.universo_id and u.nome = 'Brasil' and c.nome = 'Central';

update public.manager_clube_competicoes cc
set competicao = 'Pernambucano A1'
from public.manager_clubes c
join public.manager_universos u on u.id = c.universo_id and u.nome = 'Brasil'
where cc.clube_id = c.id and c.nome = 'Central'
  and cc.competicao like 'Pernambucano%';
