-- ProLiga Manager: energia dos jogadores + salário mensal com extrato.
-- Espelha src/utils/managerEnergia.ts:
--   energia 0–100, começa em 100; desgaste/recuperação calculados no app.
--   salario mensal em R$ mi = 2% do valor de mercado do Manager
--   (8 * 1,25^(overall-70)); descontado do caixa no dia 5 do calendário.
-- ATENÇÃO à unidade: manager_elencos.salario já existia, mas copiado da
-- base da Master Liga em R$ cheio (ex.: 1815000). No Manager o caixa é
-- em R$ mi, então esta migração redefine a coluna pra R$ mi/mês e faz
-- backfill de quem está na escala antiga (salario > 50 ou null).
-- Idempotente: reaplicar não sobrescreve salário já em R$ mi.
-- RLS permissivo: padrão atual do site.

alter table public.manager_elencos
  add column if not exists energia int not null default 100,
  add column if not exists salario numeric;

-- Check de faixa da energia (só cria se ainda não existir).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'manager_elencos_energia_check'
      and conrelid = 'public.manager_elencos'::regclass
  ) then
    alter table public.manager_elencos
      add constraint manager_elencos_energia_check
      check (energia between 0 and 100);
  end if;
end $$;

update public.manager_elencos set energia = 100 where energia is null;

comment on column public.manager_elencos.energia is
  'Energia 0-100 do jogador (managerEnergia.ts): 100 descansado, desgasta por minutos jogados, recupera +12/dia.';
comment on column public.manager_elencos.salario is
  'Salário mensal em R$ mi (unidade do caixa do Manager), descontado no dia 5. Padrão: 2% do valor de mercado.';

-- Backfill do salário pra R$ mi (só escala antiga/ausente).
update public.manager_elencos
   set salario = round((0.02 * 8 * power(1.25, overall - 70))::numeric, 2)
 where salario is null or salario > 50;

-- Extrato financeiro do clube (não havia padrão no Manager: o feed é
-- manager_eventos, sem valor/saldo). valor negativo = saída do caixa.
-- referencia = chave do lançamento; pra salário é o mês 'YYYY-MM' do
-- dia 5 cruzado, com unicidade por clube = nunca cobra 2x o mesmo mês.
create table if not exists public.manager_extrato (
  id uuid primary key default gen_random_uuid(),
  universo_id uuid not null references public.manager_universos(id) on delete cascade,
  clube_id uuid not null references public.manager_clubes(id) on delete cascade,
  tipo text not null check (tipo in
    ('salario','bonus_artilheiro','premiacao','transferencia','outro')),
  descricao text not null,
  valor numeric not null,
  saldo_apos numeric,
  referencia text,
  data_calendario date,
  created_at timestamptz not null default now()
);
create unique index if not exists manager_extrato_salario_unico
  on public.manager_extrato(clube_id, referencia)
  where tipo = 'salario';
create index if not exists manager_extrato_clube_idx
  on public.manager_extrato(clube_id, created_at desc);
create index if not exists manager_extrato_universo_idx
  on public.manager_extrato(universo_id, tipo, referencia);

alter table public.manager_extrato enable row level security;
drop policy if exists manager_extrato_acesso_total on public.manager_extrato;
create policy manager_extrato_acesso_total on public.manager_extrato
  for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.manager_extrato to anon, authenticated;
grant all on public.manager_extrato to service_role;

-- Desconta a folha mensal de TODOS os clubes do universo referente ao
-- mês p_referencia ('YYYY-MM', o do dia 5 cruzado — ver
-- mesesSalarioDevidos em managerEnergia.ts). Idempotente: clube que já
-- tem o lançamento do mês não é cobrado de novo. Caixa pode ficar
-- negativo (dívida); a consequência na moral é regra do app.
-- Retorna {ok, referencia, clubes_pagos, total_mi}.
create or replace function public.manager_pagar_folha(
  p_universo uuid,
  p_referencia text,
  p_data date default null
) returns jsonb language plpgsql as $$
declare
  clube record;
  folha numeric;
  saldo numeric;
  inseridos int;
  pagos int := 0;
  total numeric := 0;
begin
  if p_referencia !~ '^\d{4}-\d{2}$' then
    return jsonb_build_object('ok', false, 'erro', 'referencia_invalida');
  end if;
  for clube in
    select id, nome from public.manager_clubes
     where universo_id = p_universo
     order by nome
     for update
  loop
    select coalesce(round(sum(
      case when salario is not null and salario > 0 and salario <= 50
           then salario
           else round((0.02 * 8 * power(1.25, overall - 70))::numeric, 2)
      end), 2), 0)
      into folha
      from public.manager_elencos
     where clube_id = clube.id;
    if folha <= 0 then continue; end if;

    insert into public.manager_extrato
      (universo_id, clube_id, tipo, descricao, valor, referencia, data_calendario)
    values
      (p_universo, clube.id, 'salario',
       format('💸 Folha salarial de %s: R$ %s mi', p_referencia,
              trim(to_char(folha, 'FM999990.00'))),
       -folha, p_referencia, p_data)
    on conflict (clube_id, referencia) where tipo = 'salario' do nothing;
    get diagnostics inseridos = row_count;
    if inseridos = 0 then continue; end if; -- mês já cobrado deste clube

    update public.manager_clubes
       set caixa = caixa - folha
     where id = clube.id
    returning caixa into saldo;
    update public.manager_extrato
       set saldo_apos = saldo
     where clube_id = clube.id and tipo = 'salario' and referencia = p_referencia;

    pagos := pagos + 1;
    total := total + folha;
  end loop;
  return jsonb_build_object('ok', true, 'referencia', p_referencia,
                            'clubes_pagos', pagos, 'total_mi', round(total, 2));
end $$;

grant execute on function public.manager_pagar_folha(uuid, text, date)
  to anon, authenticated;

-- Pacote do universo passa a levar energia (e[10]) e nacionalidade
-- (e[11]) de cada jogador: energia pra tela/campinho, nacionalidade
-- pro filtro de transferências sem buscar detalhe um a um.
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
      -- vencedor_penaltis_id, artilheiros, status, eventos_partida]
      'jogos', coalesce((
        select jsonb_agg(jsonb_build_array(
                 j.id, j.competicao, j.divisao, j.rodada,
                 m.idx, v.idx, j.gols_mandante, j.gols_visitante,
                 j.vencedor_penaltis_id, j.artilheiros, j.status, coalesce(j.eventos_partida, '[]'::jsonb))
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
                 e.origem_tipo = 'complemento_regional',
                 e.energia, e.nacionalidade)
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

-- Atualização de energia em lote (desgaste pós-jogo + recuperação),
-- mesmo padrão de manager_atualizar_clubes/manager_somar_gols.
create or replace function public.manager_atualizar_energia(p_lote jsonb)
returns jsonb language plpgsql as $$
declare
  item jsonb;
  atualizados int := 0;
begin
  for item in select * from jsonb_array_elements(coalesce(p_lote, '[]'::jsonb))
  loop
    update public.manager_elencos
       set energia = least(100, greatest(0, (item->>'energia')::int))
     where id = (item->>'jogador_id')::uuid;
    atualizados := atualizados + 1;
  end loop;
  return jsonb_build_object('ok', true, 'atualizados', atualizados);
end $$;

grant execute on function public.manager_atualizar_energia(jsonb)
  to anon, authenticated;
