-- ProLiga Manager: gravação da rodada rápida (start -> ao vivo).
-- Antes: manager_atualizar_clubes/manager_somar_gols faziam UPDATE linha
-- a linha em loop plpgsql (3.400 clubes / ~2.500 artilheiros por rodada;
-- somar_gols media ~1,6s no banco). Agora: um UPDATE só, via
-- jsonb_to_recordset. Mesma assinatura e mesmo retorno.

create or replace function public.manager_atualizar_clubes(p_lote jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qtd integer := 0;
begin
  update public.manager_clubes c set
    caixa = coalesce(l.caixa, c.caixa),
    moral_torcida = coalesce(l.moral_torcida, c.moral_torcida),
    moral_elenco = coalesce(l.moral_elenco, c.moral_elenco),
    forca = coalesce(l.forca, c.forca),
    divisao = coalesce(l.divisao, c.divisao),
    divisao_regional = coalesce(l.divisao_regional, c.divisao_regional),
    liga_pais = case when l.tem_liga_pais then l.liga_pais else c.liga_pais end
  from (
    select
      (item->>'id')::uuid as id,
      (item->>'caixa')::numeric as caixa,
      (item->>'moral_torcida')::integer as moral_torcida,
      (item->>'moral_elenco')::integer as moral_elenco,
      (item->>'forca')::integer as forca,
      item->>'divisao' as divisao,
      (item->>'divisao_regional')::integer as divisao_regional,
      item->>'liga_pais' as liga_pais,
      (item ? 'liga_pais') as tem_liga_pais
    from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb)) as item
  ) l
  where c.id = l.id;
  get diagnostics v_qtd = row_count;
  return jsonb_build_object('ok', true, 'clubes', v_qtd);
end;
$$;

create or replace function public.manager_somar_gols(p_lote jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qtd integer := 0;
begin
  update public.manager_elencos e set
    gols_temporada = coalesce(e.gols_temporada, 0) + l.gols
  from (
    select
      (item->>'jogador_id')::uuid as jogador_id,
      coalesce((item->>'gols')::integer, 0) as gols
    from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb)) as item
  ) l
  where e.id = l.jogador_id;
  get diagnostics v_qtd = row_count;
  return jsonb_build_object('ok', true, 'jogadores', v_qtd);
end;
$$;

grant execute on function public.manager_atualizar_clubes(jsonb) to anon, authenticated;
grant execute on function public.manager_somar_gols(jsonb) to anon, authenticated;
