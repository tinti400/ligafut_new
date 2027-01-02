-- ============================================================================
-- Correção de economia EA FC (frente A, teste ponta a ponta 2027-01-01)
-- NÃO APLICADA pela frente A — aplicar pelo coordenador, após backup.
-- Idempotente: rodar de novo não reaplica preço nem caixa.
--
-- Diagnóstico (conferido no banco, só leitura, 2027-01-01):
--   * Base EA FC semeada com valor = overall × R$ 1 mi (68–91 mi), FORA da
--     tabela aprovada pelo Bruno (precoOverall.ts, a mesma do eFootball:
--     ≤70: 10 mi; 71: 71; 72: 80; ... 85: 515; 89+: 960 mi; salário 0,75%).
--   * Elenco EA FC: 350 jogadores ov71/71 mi, 2 ov70/70 mi, 1 ov83/36 mi
--     (Rabiot, valor de transação). Mercado EA FC: 3.082 jogadores, 68–71 mi.
--   * Saldos EA FC: 3–47,5 mi (maioria 38 mi = caixa 1,6 bi − draft
--     22 × 71 mi = 1,562 bi). Ninguém comprava o mais barato do mercado
--     (68 mi) e a menor multa possível era 144 mi (Rabiot 4×36 mi).
--   * eFootball está saudável e NÃO é tocado: clubes com 738 mi de saldo,
--     elencos brasileiros de 25, preços já na tabela.
--
-- Decisão (com números): unificar a tabela nas duas bases + compensar o
-- caixa EA FC, em vez de criar uma escala EA FC paralela ~10× menor (que
-- ficaria incoerente com premiações de até 250 mi, empréstimo de 100 mi e
-- incremento de leilão de 2–4 mi).
--   1) Reaplica a tabela onde o valor ainda é o padrão de semeadura
--      (valor = overall × 1 mi) em jogadores_base_liga, mercado e elenco
--      das ligas base='ea_fc'. Valor de transação (ex.: Rabiot 36 mi) e a
--      anomalia ov79/15 mi da base ficam como estão.
--   2) +R$ 700 mi por clube EA FC (uma vez, com movimentação no extrato):
--      clube médio 38 → 738 mi, a mesma liquidez do eFootball; Botafogo
--      3 → 703 mi; Atlético-MG 47,5 → 747,5 mi. Diferenças relativas entre
--      clubes são preservadas (compensação igual pra todos).
--
-- Resultado esperado (clube médio, saldo 738 mi):
--   * Mercado: ov≤70 por 10 mi, ov71 por 71 mi — compra e sobra caixa.
--   * Multa: ov70 = 80 mi; ov71 = 426 mi (58% do caixa: alta, alcançável);
--     Rabiot ov83 (36 mi) = 144 mi. Craque de tabela ov80 (242 mi) tem
--     multa de 968 mi: alcançável após premiações/vendas/empréstimo, não
--     de imediato — mesmo desenho do eFootball aprovado.
--   * Leilão: liquidez pra disputar craque de 242–515 mi entre vários clubes.
--   * Salário recalcula a 0,75% do valor novo onde o preço muda.
--
-- Liga nova EA FC nasce certa porque gerar_mundo_liga copia a base molde
-- (jogadores_base_liga da liga EA FC), que esta migração reprica. Se outra
-- frente redefinir gerar_mundo_liga, manter valor = preco_por_overall(overall)
-- e salario = round(valor × 0,0075) na cópia.
-- O clone de teste (liga_id fora de plataforma_ligas) não é tocado.
-- ============================================================================

begin;

-- 0) Backup das linhas EA FC afetadas (cria só na primeira vez).
--    Restore manual, se precisar: update a partir destas tabelas por id,
--    ou drop das tabelas backup_* depois de validar a correção.
create table if not exists public.backup_economia_eafc_times_20270101 as
  select t.* from public.times t
  join public.plataforma_ligas l on l.id = t.liga_id and l.base = 'ea_fc';
create table if not exists public.backup_economia_eafc_elenco_20270101 as
  select e.* from public.elenco e
  join public.plataforma_ligas l on l.id = e.liga_id and l.base = 'ea_fc';
create table if not exists public.backup_economia_eafc_mercado_20270101 as
  select m.* from public.mercado_transferencias m
  join public.plataforma_ligas l on l.id = m.liga_id and l.base = 'ea_fc';
create table if not exists public.backup_economia_eafc_base_20270101 as
  select b.* from public.jogadores_base_liga b
  join public.plataforma_ligas l on l.id = b.liga_id and l.base = 'ea_fc';

-- 1) Tabela única de preço por overall (espelha src/utils/precoOverall.ts).
create or replace function public.preco_por_overall(p_overall int)
returns bigint
language sql
immutable
as $$
  select case
    when coalesce(p_overall, 0) <= 70 then 10000000::bigint
    when p_overall >= 89 then 960000000::bigint
    else (case p_overall
      when 71 then 71 when 72 then 80 when 73 then 92 when 74 then 105
      when 75 then 120 when 76 then 138 when 77 then 158 when 78 then 182
      when 79 then 210 when 80 then 242 when 81 then 280 when 82 then 325
      when 83 then 378 when 84 then 440 when 85 then 515 when 86 then 600
      when 87 then 700 when 88 then 820
    end)::bigint * 1000000
  end;
$$;

-- 2a) Base EA FC (molde das ligas novas): só onde ainda é overall × 1 mi.
update public.jogadores_base_liga b
   set valor = public.preco_por_overall(b.overall),
       salario = round(public.preco_por_overall(b.overall) * 0.0075)
  from public.plataforma_ligas l
 where l.id = b.liga_id and l.base = 'ea_fc'
   and b.valor = b.overall::numeric * 1000000
   and b.valor <> public.preco_por_overall(b.overall);

-- 2b) Mercado EA FC: ov68–70 de 68–70 mi para 10 mi (ov71 já é 71 mi).
update public.mercado_transferencias m
   set valor = public.preco_por_overall(m.overall),
       salario = round(public.preco_por_overall(m.overall) * 0.0075)::bigint
  from public.plataforma_ligas l
 where l.id = m.liga_id and l.base = 'ea_fc'
   and m.valor = m.overall::numeric * 1000000
   and m.valor <> public.preco_por_overall(m.overall);

-- 2c) Elenco EA FC: ov70 de 70 mi para 10 mi (salário 525 mil → 75 mil).
--     ov71 (71 mi) já está na tabela; Rabiot (36 mi) é transação, fica.
update public.elenco e
   set valor = public.preco_por_overall(e.overall)::int,
       salario = round(public.preco_por_overall(e.overall) * 0.0075)
  from public.plataforma_ligas l
 where l.id = e.liga_id and l.base = 'ea_fc'
   and e.valor = e.overall * 1000000
   and e.valor <> public.preco_por_overall(e.overall);

-- 3) Compensação de caixa +R$ 700 mi por clube EA FC, uma única vez
--    (trava de idempotência: movimentação com origem da correção).
with alvo as (
  select t.id, t.liga_id, t.saldo
    from public.times t
    join public.plataforma_ligas l on l.id = t.liga_id and l.base = 'ea_fc'
   where not exists (
     select 1 from public.movimentacoes mv
      where mv.id_time = t.id
        and mv.origem = 'correcao_economia_eafc_2027'
   )
),
atualizados as (
  update public.times t
     set saldo = t.saldo + 700000000
    from alvo a
   where t.id = a.id
  returning t.id, t.liga_id, a.saldo as saldo_antes, t.saldo as saldo_depois
)
insert into public.movimentacoes
  (id_time, tipo, valor, origem, descricao, saldo_antes, saldo_depois, liga_id)
select id, 'entrada', 700000000, 'correcao_economia_eafc_2027',
       'Compensação de caixa da correção de economia EA FC (+R$ 700 mi por clube)',
       saldo_antes, saldo_depois, liga_id
  from atualizados;

commit;

-- 4) B6 (frente A): proposta pendente duplicada barrada no banco, não só na
--    tela (espelha ehDuplicada: mesmo clube, jogador e tipo, status pendente).
--    Fora da transação da economia: se já houver duplicadas pendentes, este
--    índice falha sem desfazer a correção acima — resolver as duplicadas
--    (cancelar as extras) e rodar de novo.
create unique index if not exists uq_propostas_pendente_duplicada
  on public.propostas_app (id_time_origem, jogador_id, tipo_proposta)
  where status = 'pendente';

-- 5) Conferência pós-aplicação (só leitura; esperado entre parênteses):
-- select l.base, min(m.valor) as mercado_min, max(m.valor) as mercado_max
--   from public.mercado_transferencias m
--   join public.plataforma_ligas l on l.id = m.liga_id group by l.base;
--   -- ea_fc: 10000000 / 71000000 · efootball inalterado: 10000000 / 960000000
-- select l.base, min(t.saldo), max(t.saldo), sum(t.saldo)
--   from public.times t join public.plataforma_ligas l on l.id = t.liga_id
--  group by l.base;
--   -- ea_fc: 703000000 / 747500000 / 11774000000 (574 mi + 16×700 mi)
-- select min(e.valor * case when e.overall<=70 then 8 when e.overall<=74 then 6
--                           when e.overall<=79 then 5 else 4 end) as menor_multa
--   from public.elenco e join public.plataforma_ligas l on l.id = e.liga_id
--  where l.base = 'ea_fc';
--   -- 80000000 (ov70: 8×10 mi), contra saldo mínimo de 703 mi
