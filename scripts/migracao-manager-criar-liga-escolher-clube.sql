-- ProLiga Manager: criar liga escolhendo o clube que o técnico vai
-- representar. O calendário do universo novo starta em 01/01/2026
-- (temporada 2026, fase estadual, rodada 0), com as competições do
-- clube escolhido nas datas reais do calendário.
alter table public.manager_universos
  add column if not exists data_inicio date not null default date '2026-01-01',
  add column if not exists data_atual date not null default date '2026-01-01';

update public.manager_universos
   set data_inicio = date '2026-01-01',
       data_atual = coalesce(data_atual, date '2026-01-01')
 where temporada = 2026;

-- Cria a liga (clona o universo modelo) e já entrega o clube escolhido
-- pro criador, na mesma transação: ou nasce tudo, ou nada.
create or replace function public.manager_criar_liga_com_clube(
  p_nome text, p_ator uuid, p_clube_modelo_id uuid)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_resultado jsonb;
  v_universo uuid;
  v_modelo record;
  v_clube uuid;
  v_usuario text;
  v_nome_tecnico text;
begin
  select usuario, nome into v_usuario, v_nome_tecnico
    from public.manager_usuarios where id = p_ator;
  if v_usuario is null then
    return jsonb_build_object('ok', false, 'erro', 'sem_permissao');
  end if;

  select c.* into v_modelo
    from public.manager_clubes c
    join public.manager_universos u on u.id = c.universo_id
   where c.id = p_clube_modelo_id and u.nome = 'Brasil';
  if v_modelo.id is null then
    return jsonb_build_object('ok', false, 'erro', 'clube_invalido');
  end if;

  v_resultado := public.manager_criar_liga(p_nome, p_ator);
  if coalesce((v_resultado->>'ok')::boolean, false) is not true then
    return v_resultado;
  end if;
  v_universo := (v_resultado->>'universo_id')::uuid;

  -- O clone do clube escolhido: mesmo nome, país, liga e divisão.
  select id into v_clube
    from public.manager_clubes
   where universo_id = v_universo
     and nome = v_modelo.nome
     and coalesce(pais, 'Brasil') = coalesce(v_modelo.pais, 'Brasil')
     and coalesce(liga_pais, '') = coalesce(v_modelo.liga_pais, '')
     and divisao = v_modelo.divisao
   order by id
   limit 1;
  if v_clube is null then
    raise exception 'clube_escolhido_nao_clonado';
  end if;

  update public.manager_clubes
     set dono_manager_id = p_ator, dono_usuario = v_usuario,
         assumido_em = now(), aberto_humano = true
   where id = v_clube;

  update public.manager_universos
     set temporada = 2026, rodada_atual = 0, fase_atual = 'estadual',
         rodada_fase = 0, data_inicio = date '2026-01-01',
         data_atual = date '2026-01-01'
   where id = v_universo;

  insert into public.manager_eventos (universo_id, clube_id, tipo, descricao)
  values (v_universo, v_clube, 'assumiu',
          coalesce(v_nome_tecnico, v_usuario) || ' assumiu o ' || v_modelo.nome ||
          ' em 01/01/2026, no pontapé inicial da temporada.');

  return jsonb_build_object(
    'ok', true, 'universo_id', v_universo, 'nome', v_resultado->>'nome',
    'clube_id', v_clube, 'clube_nome', v_modelo.nome,
    'data_inicio', '2026-01-01', 'temporada', 2026);
end
$function$;
grant execute on function public.manager_criar_liga_com_clube(text, uuid, uuid) to anon, authenticated;
