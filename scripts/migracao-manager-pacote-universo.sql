-- ProLiga Manager: pacote do universo numa requisição só.
-- Problema (Bruno, 2026-12-29 06:15, Liga Tinti rodada 4): a tela ao
-- vivo ficou travada em "Carregando o universo…" porque o cliente
-- baixava 3.400 clubes + 41.551 jogadores + 41.551 direitos +
-- 4.558 clube_competicoes em páginas de 1.000 (limite do PostgREST),
-- dezenas de requisições em lotes sequenciais — cada página de
-- elencos levava ~2s até de datacenter; no 4G, dezenas de segundos
-- antes do start conseguir reivindicar a rodada.
-- Esta RPC devolve o que a página precisa pra simular/exibir num
-- JSON só, em arrays compactos (clube referenciado pelo índice na
-- lista de clubes, sem repetir UUID de 36 chars 41 mil vezes).
-- Medido na Liga Tinti: ~2,0 MB gzip numa requisição, contra
-- ~5,7 MB e 60+ requisições do caminho paginado.
-- Fora do pacote, sob demanda no cliente: direitos federativos e
-- detalhes do elenco (foto/valor/salário/origem) — só as telas de
-- elenco/transferências usam, poucos jogadores por vez.
-- Idempotente.

create or replace function public.manager_pacote_universo(p_universo uuid)
returns jsonb
language plpgsql stable security definer set search_path to 'public'
as $function$
declare
  v_u public.manager_universos%rowtype;
  v_rodada_aberta uuid;
begin
  select * into v_u from public.manager_universos where id = p_universo;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'universo');
  end if;
  select id into v_rodada_aberta
    from public.manager_rodadas
   where universo_id = p_universo and status in ('aberta', 'simulando')
   order by aberta_em desc limit 1;
  return (
    with clubes_ordenados as (
      select c.*, (row_number() over (order by c.forca desc, c.id) - 1) as idx
        from public.manager_clubes c
       where c.universo_id = p_universo
    )
    select jsonb_build_object(
      'ok', true,
      'universo', to_jsonb(v_u),
      'competicoes', coalesce((
        select jsonb_agg(to_jsonb(c) order by c.ordem)
          from public.manager_competicoes c where c.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clubes: [id, nome, divisao, forca, caixa, moral_torcida,
      -- moral_elenco, formacao, tatica, dono_usuario, dono_manager_id,
      -- aberto_humano, uf, divisao_regional, pais, liga_pais,
      -- substituicoes] — a posição no array é o índice referenciado
      -- por elencos/jogos/clube_competicoes.
      'clubes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.id, c.nome, c.divisao, c.forca, c.caixa,
                 c.moral_torcida, c.moral_elenco, c.formacao, c.tatica,
                 c.dono_usuario, c.dono_manager_id, c.aberto_humano,
                 c.uf, c.divisao_regional, c.pais, c.liga_pais,
                 c.substituicoes) order by c.idx)
          from clubes_ordenados c
      ), '[]'::jsonb),
      -- Jogos: [id, competicao, divisao, rodada, mandante_idx,
      -- visitante_idx, gols_mandante, gols_visitante,
      -- vencedor_penaltis_id, artilheiros, status]
      'jogos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 j.id, j.competicao, j.divisao, j.rodada,
                 m.idx, v.idx, j.gols_mandante, j.gols_visitante,
                 j.vencedor_penaltis_id, j.artilheiros, j.status)
               order by j.rodada, j.id)
          from public.manager_jogos j
          join clubes_ordenados m on m.id = j.mandante_id
          join clubes_ordenados v on v.id = j.visitante_id
         where j.universo_id = p_universo and j.temporada = v_u.temporada
      ), '[]'::jsonb),
      -- Elencos: [id, clube_idx, nome, posicao, overall, titular,
      -- reserva, posicao_escalacao, gols_temporada,
      -- complemento_regional] (setor deriva da posição no cliente)
      'elencos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 e.id, c.idx, e.nome, e.posicao, e.overall,
                 e.titular, e.reserva, e.posicao_escalacao,
                 e.gols_temporada,
                 e.origem_tipo = 'complemento_regional')
               order by e.overall desc, e.id)
          from public.manager_elencos e
          join clubes_ordenados c on c.id = e.clube_id
         where e.universo_id = p_universo
      ), '[]'::jsonb),
      -- Clube-competições: [clube_idx, competicao, status, criterio,
      -- fase_entrada]
      'clube_competicoes', coalesce((
        select jsonb_agg(jsonb_build_array(
                 c.idx, cc.competicao, cc.status, cc.criterio,
                 cc.fase_entrada) order by cc.id)
          from public.manager_clube_competicoes cc
          join clubes_ordenados c on c.id = cc.clube_id
         where cc.universo_id = p_universo and cc.temporada = v_u.temporada
      ), '[]'::jsonb),
      'calendario', coalesce((
        select jsonb_agg(to_jsonb(a) order by a.ordem)
          from public.manager_calendario_anual a
         where a.universo_id = p_universo and a.temporada = v_u.temporada
      ), '[]'::jsonb),
      'rodadas', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.created_at desc)
          from (
            select * from public.manager_rodadas
             where universo_id = p_universo
             order by created_at desc limit 5
          ) r
      ), '[]'::jsonb),
      'confirmacoes', coalesce((
        select jsonb_agg(to_jsonb(cf))
          from public.manager_confirmacoes cf
         where cf.rodada_id = v_rodada_aberta
      ), '[]'::jsonb),
      'propostas', coalesce((
        select jsonb_agg(to_jsonb(p) order by p.created_at desc)
          from (
            select * from public.manager_propostas
             where universo_id = p_universo
             order by created_at desc limit 200
          ) p
      ), '[]'::jsonb),
      'eventos', coalesce((
        select jsonb_agg(to_jsonb(ev) order by ev.created_at desc)
          from (
            select * from public.manager_eventos
             where universo_id = p_universo
               and tipo in ('transferencia', 'proposta', 'janela')
             order by created_at desc limit 80
          ) ev
      ), '[]'::jsonb)
    )
  );
end
$function$;
grant execute on function public.manager_pacote_universo(uuid)
  to anon, authenticated;
-- Agregar 41 mil elencos passa dos 3s do papel anon.
alter function public.manager_pacote_universo(uuid)
  set statement_timeout = '60s';
notify pgrst, 'reload schema';
