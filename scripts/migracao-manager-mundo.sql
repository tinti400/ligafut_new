-- ProLiga Manager mundo todo: gravação em lote da rodada simultânea
-- (milhares de clubes/jogadores) sem mil requests individuais.

create or replace function public.manager_atualizar_clubes(p_lote jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_qtd integer := 0;
begin
  for v_item in select * from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  loop
    update public.manager_clubes set
      caixa = coalesce((v_item->>'caixa')::numeric, caixa),
      moral_torcida = coalesce((v_item->>'moral_torcida')::integer, moral_torcida),
      moral_elenco = coalesce((v_item->>'moral_elenco')::integer, moral_elenco),
      forca = coalesce((v_item->>'forca')::integer, forca),
      divisao = coalesce(v_item->>'divisao', divisao),
      divisao_regional = coalesce((v_item->>'divisao_regional')::integer, divisao_regional),
      liga_pais = case when v_item ? 'liga_pais' then v_item->>'liga_pais' else liga_pais end
    where id = (v_item->>'id')::uuid;
    v_qtd := v_qtd + 1;
  end loop;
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
  v_item jsonb;
  v_qtd integer := 0;
begin
  for v_item in select * from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  loop
    update public.manager_elencos
      set gols_temporada = coalesce(gols_temporada, 0) + coalesce((v_item->>'gols')::integer, 0)
      where id = (v_item->>'jogador_id')::uuid;
    v_qtd := v_qtd + 1;
  end loop;
  return jsonb_build_object('ok', true, 'jogadores', v_qtd);
end;
$$;

grant execute on function public.manager_atualizar_clubes(jsonb) to anon, authenticated;
grant execute on function public.manager_somar_gols(jsonb) to anon, authenticated;
