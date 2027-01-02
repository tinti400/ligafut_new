-- ============================================================================
-- ProLiga FC — Isolamento total de ligas, POLICIES (PREPARADO, NÃO APLICADO)
-- Gerado 2027-01-01 a partir do inventário real (112 tabelas classificadas).
--
-- ORDEM DE APLICAÇÃO (coordenador, janela curta/madrugada):
--   1. migracao-isolamento-sessoes.sql          (JÁ APLICADA 2027-01-01)
--   2. deploy do cliente que guarda sessao_token e envia o header
--      x-proliga-sessao em REST/RPC/realtime (e rotas /api validando sessão)
--   3. ESTE arquivo (policies)                  <-- quebra cliente sem token
--   4. migracao-isolamento-rpcs.sql (guards)    (logo em seguida, mesma janela)
--   5. reteste A x B + anon + celular do Bruno
-- Rollback: backup-antes-isolamento-2027-01-01.json guarda policies/grants
-- anteriores; restaurar = dropar iso_* e recriar as policies do backup.
--
-- Regras: pode_liga = criador('adm'+administrador) OU dono plataforma_ligas
-- OU vínculo usuario_clubes. liga_id nulo/órfão (rodadas legadas mistas,
-- liga e460cbcd) = só criador. Dentro da própria liga continua valendo a
-- fase 1 (membro escreve na liga; escrita por clube é fase 2).
-- Vitrines logadas (decisão p/ não quebrar descoberta): plataforma_ligas
-- SELECT público; manager_universos SELECT p/ manager logado;
-- manager_clubes SELECT pode_universo OU aberto_humano; torneios SELECT
-- p/ master logado. Escrita sempre dono/criador/inscrito conforme abaixo.
-- ============================================================================

begin;

-- Helper extra: dono do torneio (criado_por) ou criador.
create or replace function public.dono_torneio(p_torneio_id uuid)
returns boolean language plpgsql stable security definer set search_path to 'public'
as $fn$
declare v jsonb := public.sessao_info();
begin
  if v is null or v ->> 'tipo' <> 'master' then return false; end if;
  if (v ->> 'eh_criador')::boolean then return true; end if;
  if p_torneio_id is null then return false; end if;
  return exists (select 1 from public.torneios t
                  where t.id = p_torneio_id
                    and lower(coalesce(t.criado_por,'')) = v ->> 'usuario');
end $fn$;
grant execute on function public.dono_torneio(uuid) to anon, authenticated;

-- 1. Derruba TODAS as policies atuais (as `true` anulam qualquer restritiva)
do $do$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies where schemaname='public' loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $do$;

-- 2. RLS ligada em tudo + revoga o que ignora RLS (TRUNCATE) e afins
do $do$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
            where n.nspname='public' and c.relkind='r' loop
    execute format('alter table public.%I enable row level security', t.relname);
    execute format('revoke truncate, references, trigger on public.%I from public, anon, authenticated', t.relname);
  end loop;
end $do$;


-- 3. Tabelas de liga (62): membro da liga lê/escreve (fase 1)

-- admins
create policy iso_select on public.admins for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.admins for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.admins for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.admins for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.admins to anon, authenticated;
-- amistosos
create policy iso_select on public.amistosos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.amistosos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.amistosos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.amistosos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.amistosos to anon, authenticated;
-- artilharia_copa
create policy iso_select on public.artilharia_copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.artilharia_copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.artilharia_copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.artilharia_copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.artilharia_copa to anon, authenticated;
-- auditoria_transacoes
create policy iso_select on public.auditoria_transacoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.auditoria_transacoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.auditoria_transacoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.auditoria_transacoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.auditoria_transacoes to anon, authenticated;
-- bid
create policy iso_select on public.bid for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.bid for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.bid for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.bid for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.bid to anon, authenticated;
-- bid_comentarios
create policy iso_select on public.bid_comentarios for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.bid_comentarios for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.bid_comentarios for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.bid_comentarios for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.bid_comentarios to anon, authenticated;
-- bid_reacoes
create policy iso_select on public.bid_reacoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.bid_reacoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.bid_reacoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.bid_reacoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.bid_reacoes to anon, authenticated;
-- bloqueios_anteriores
create policy iso_select on public.bloqueios_anteriores for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.bloqueios_anteriores for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.bloqueios_anteriores for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.bloqueios_anteriores for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.bloqueios_anteriores to anon, authenticated;
-- chat
create policy iso_select on public.chat for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.chat for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.chat for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.chat for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.chat to anon, authenticated;
-- classificacao
create policy iso_select on public.classificacao for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.classificacao for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.classificacao for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.classificacao for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.classificacao to anon, authenticated;
-- classificacao_copa
create policy iso_select on public.classificacao_copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.classificacao_copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.classificacao_copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.classificacao_copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.classificacao_copa to anon, authenticated;
-- competicao_classificacao
create policy iso_select on public.competicao_classificacao for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.competicao_classificacao for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.competicao_classificacao for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.competicao_classificacao for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.competicao_classificacao to anon, authenticated;
-- competicao_jogos
create policy iso_select on public.competicao_jogos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.competicao_jogos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.competicao_jogos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.competicao_jogos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.competicao_jogos to anon, authenticated;
-- competicao_players
create policy iso_select on public.competicao_players for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.competicao_players for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.competicao_players for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.competicao_players for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.competicao_players to anon, authenticated;
-- competicao_times
create policy iso_select on public.competicao_times for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.competicao_times for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.competicao_times for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.competicao_times for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.competicao_times to anon, authenticated;
-- competicoes
create policy iso_select on public.competicoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.competicoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.competicoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.competicoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.competicoes to anon, authenticated;
-- configuracoes
create policy iso_select on public.configuracoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.configuracoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.configuracoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.configuracoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.configuracoes to anon, authenticated;
-- copa
create policy iso_select on public.copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.copa to anon, authenticated;
-- copa_classificacao
create policy iso_select on public.copa_classificacao for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.copa_classificacao for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.copa_classificacao for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.copa_classificacao for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.copa_classificacao to anon, authenticated;
-- copa_jogos
create policy iso_select on public.copa_jogos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.copa_jogos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.copa_jogos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.copa_jogos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.copa_jogos to anon, authenticated;
-- copa_participantes
create policy iso_select on public.copa_participantes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.copa_participantes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.copa_participantes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.copa_participantes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.copa_participantes to anon, authenticated;
-- direitos_federativos
create policy iso_select on public.direitos_federativos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.direitos_federativos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.direitos_federativos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.direitos_federativos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.direitos_federativos to anon, authenticated;
-- elenco
create policy iso_select on public.elenco for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.elenco for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.elenco for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.elenco for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.elenco to anon, authenticated;
-- emprestimos
create policy iso_select on public.emprestimos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.emprestimos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.emprestimos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.emprestimos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.emprestimos to anon, authenticated;
-- estadios
create policy iso_select on public.estadios for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.estadios for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.estadios for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.estadios for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.estadios to anon, authenticated;
-- estatisticas
create policy iso_select on public.estatisticas for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.estatisticas for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.estatisticas for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.estatisticas for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.estatisticas to anon, authenticated;
-- evento_roubo_ordem
create policy iso_select on public.evento_roubo_ordem for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.evento_roubo_ordem for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.evento_roubo_ordem for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.evento_roubo_ordem for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.evento_roubo_ordem to anon, authenticated;
-- extrato_financeiro
create policy iso_select on public.extrato_financeiro for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.extrato_financeiro for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.extrato_financeiro for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.extrato_financeiro for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.extrato_financeiro to anon, authenticated;
-- fila_leilao
create policy iso_select on public.fila_leilao for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.fila_leilao for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.fila_leilao for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.fila_leilao for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.fila_leilao to anon, authenticated;
-- fundos
create policy iso_select on public.fundos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.fundos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.fundos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.fundos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.fundos to anon, authenticated;
-- grupos_copa
create policy iso_select on public.grupos_copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.grupos_copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.grupos_copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.grupos_copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.grupos_copa to anon, authenticated;
-- historico_copa
create policy iso_select on public.historico_copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.historico_copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.historico_copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.historico_copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.historico_copa to anon, authenticated;
-- historico_temporadas
create policy iso_select on public.historico_temporadas for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.historico_temporadas for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.historico_temporadas for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.historico_temporadas for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.historico_temporadas to anon, authenticated;
-- jogadores_base
create policy iso_select on public.jogadores_base for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.jogadores_base for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.jogadores_base for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.jogadores_base for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.jogadores_base to anon, authenticated;
-- jogadores_base_liga
create policy iso_select on public.jogadores_base_liga for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.jogadores_base_liga for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.jogadores_base_liga for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.jogadores_base_liga for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.jogadores_base_liga to anon, authenticated;
-- jogadores_bloqueados_roubo
create policy iso_select on public.jogadores_bloqueados_roubo for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.jogadores_bloqueados_roubo for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.jogadores_bloqueados_roubo for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.jogadores_bloqueados_roubo for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.jogadores_bloqueados_roubo to anon, authenticated;
-- leiloes
create policy iso_select on public.leiloes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.leiloes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.leiloes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.leiloes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.leiloes to anon, authenticated;
-- leiloes_escuros
create policy iso_select on public.leiloes_escuros for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.leiloes_escuros for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.leiloes_escuros for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.leiloes_escuros for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.leiloes_escuros to anon, authenticated;
-- leiloes_escuros_lances
create policy iso_select on public.leiloes_escuros_lances for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.leiloes_escuros_lances for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.leiloes_escuros_lances for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.leiloes_escuros_lances for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.leiloes_escuros_lances to anon, authenticated;
-- leiloes_finalizados
create policy iso_select on public.leiloes_finalizados for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.leiloes_finalizados for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.leiloes_finalizados for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.leiloes_finalizados for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.leiloes_finalizados to anon, authenticated;
-- leiloes_sistema
create policy iso_select on public.leiloes_sistema for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.leiloes_sistema for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.leiloes_sistema for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.leiloes_sistema for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.leiloes_sistema to anon, authenticated;
-- liga
create policy iso_select on public.liga for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.liga for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.liga for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.liga for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.liga to anon, authenticated;
-- match_goals
create policy iso_select on public.match_goals for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.match_goals for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.match_goals for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.match_goals for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.match_goals to anon, authenticated;
-- match_photos
create policy iso_select on public.match_photos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.match_photos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.match_photos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.match_photos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.match_photos to anon, authenticated;
-- mercado_transferencias
create policy iso_select on public.mercado_transferencias for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.mercado_transferencias for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.mercado_transferencias for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.mercado_transferencias for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.mercado_transferencias to anon, authenticated;
-- movimentacoes
create policy iso_select on public.movimentacoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.movimentacoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.movimentacoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.movimentacoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.movimentacoes to anon, authenticated;
-- movimentacoes_financeiras
create policy iso_select on public.movimentacoes_financeiras for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.movimentacoes_financeiras for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.movimentacoes_financeiras for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.movimentacoes_financeiras for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.movimentacoes_financeiras to anon, authenticated;
-- naming_rights
create policy iso_select on public.naming_rights for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.naming_rights for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.naming_rights for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.naming_rights for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.naming_rights to anon, authenticated;
-- negociacoes
create policy iso_select on public.negociacoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.negociacoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.negociacoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.negociacoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.negociacoes to anon, authenticated;
-- notificacoes
create policy iso_select on public.notificacoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.notificacoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.notificacoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.notificacoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.notificacoes to anon, authenticated;
-- pagamentos_realizados
create policy iso_select on public.pagamentos_realizados for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.pagamentos_realizados for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.pagamentos_realizados for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.pagamentos_realizados for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.pagamentos_realizados to anon, authenticated;
-- patrocinios
create policy iso_select on public.patrocinios for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.patrocinios for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.patrocinios for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.patrocinios for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.patrocinios to anon, authenticated;
-- patrocinios_escolhidos
create policy iso_select on public.patrocinios_escolhidos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.patrocinios_escolhidos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.patrocinios_escolhidos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.patrocinios_escolhidos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.patrocinios_escolhidos to anon, authenticated;
-- profiles
create policy iso_select on public.profiles for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.profiles for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.profiles for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.profiles for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.profiles to anon, authenticated;
-- propostas
create policy iso_select on public.propostas for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.propostas for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.propostas for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.propostas for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.propostas to anon, authenticated;
-- propostas_app
create policy iso_select on public.propostas_app for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.propostas_app for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.propostas_app for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.propostas_app for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.propostas_app to anon, authenticated;
-- punicoes
create policy iso_select on public.punicoes for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.punicoes for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.punicoes for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.punicoes for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.punicoes to anon, authenticated;
-- renovacoes_contrato
create policy iso_select on public.renovacoes_contrato for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.renovacoes_contrato for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.renovacoes_contrato for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.renovacoes_contrato for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.renovacoes_contrato to anon, authenticated;
-- resultados_copa
create policy iso_select on public.resultados_copa for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.resultados_copa for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.resultados_copa for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.resultados_copa for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.resultados_copa to anon, authenticated;
-- rodadas
create policy iso_select on public.rodadas for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.rodadas for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.rodadas for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.rodadas for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.rodadas to anon, authenticated;
-- taticos
create policy iso_select on public.taticos for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.taticos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.taticos for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.taticos for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.taticos to anon, authenticated;
-- times
create policy iso_select on public.times for select to anon, authenticated using (public.pode_liga(liga_id));
create policy iso_insert on public.times for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.times for update to anon, authenticated using (public.pode_liga(liga_id)) with check (public.pode_liga(liga_id));
create policy iso_delete on public.times for delete to anon, authenticated using (public.pode_liga(liga_id));
grant select, insert, update, delete on public.times to anon, authenticated;

-- 4. Manager por universo (12)

-- manager_calendario_anual
create policy iso_select on public.manager_calendario_anual for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_calendario_anual for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_calendario_anual for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_calendario_anual for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_calendario_anual to anon, authenticated;
-- manager_clube_competicoes
create policy iso_select on public.manager_clube_competicoes for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_clube_competicoes for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_clube_competicoes for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_clube_competicoes for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_clube_competicoes to anon, authenticated;
-- manager_competicoes
create policy iso_select on public.manager_competicoes for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_competicoes for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_competicoes for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_competicoes for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_competicoes to anon, authenticated;
-- manager_direitos
create policy iso_select on public.manager_direitos for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_direitos for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_direitos for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_direitos for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_direitos to anon, authenticated;
-- manager_elencos
create policy iso_select on public.manager_elencos for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_elencos for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_elencos for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_elencos for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_elencos to anon, authenticated;
-- manager_eventos
create policy iso_select on public.manager_eventos for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_eventos for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_eventos for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_eventos for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_eventos to anon, authenticated;
-- manager_extrato
create policy iso_select on public.manager_extrato for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_extrato for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_extrato for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_extrato for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_extrato to anon, authenticated;
-- manager_jogos
create policy iso_select on public.manager_jogos for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_jogos for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_jogos for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_jogos for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_jogos to anon, authenticated;
-- manager_presenca
create policy iso_select on public.manager_presenca for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_presenca for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_presenca for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_presenca for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_presenca to anon, authenticated;
-- manager_propostas
create policy iso_select on public.manager_propostas for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_propostas for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_propostas for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_propostas for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_propostas to anon, authenticated;
-- manager_rodadas
create policy iso_select on public.manager_rodadas for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_rodadas for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_rodadas for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_rodadas for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_rodadas to anon, authenticated;
-- manager_universo_versoes
create policy iso_select on public.manager_universo_versoes for select to anon, authenticated using (public.pode_universo_manager(universo_id));
create policy iso_insert on public.manager_universo_versoes for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_universo_versoes for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_universo_versoes for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_universo_versoes to anon, authenticated;

-- 5. Especiais ---------------------------------------------------------------
-- Catálogo global eFootball: leitura pública, escrita só criador.

-- jogadores_base_efootball
create policy iso_select on public.jogadores_base_efootball for select to anon, authenticated using (true);
create policy iso_insert on public.jogadores_base_efootball for insert to anon, authenticated with check (public.eh_criador());
create policy iso_update on public.jogadores_base_efootball for update to anon, authenticated using (public.eh_criador()) with check (public.eh_criador());
create policy iso_delete on public.jogadores_base_efootball for delete to anon, authenticated using (public.eh_criador());
grant select, insert, update, delete on public.jogadores_base_efootball to anon, authenticated;

-- liga_jogos/liga_participantes: liga_id aponta p/ liga.id (campeonato), join.

-- liga_jogos
create policy iso_select on public.liga_jogos for select to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_insert on public.liga_jogos for insert to anon, authenticated with check (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_update on public.liga_jogos for update to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id))) with check (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_delete on public.liga_jogos for delete to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
grant select, insert, update, delete on public.liga_jogos to anon, authenticated;
-- liga_participantes
create policy iso_select on public.liga_participantes for select to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_insert on public.liga_participantes for insert to anon, authenticated with check (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_update on public.liga_participantes for update to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id))) with check (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
create policy iso_delete on public.liga_participantes for delete to anon, authenticated using (exists (select 1 from public.liga l where l.id = liga_id and public.pode_liga(l.liga_id)));
grant select, insert, update, delete on public.liga_participantes to anon, authenticated;

-- usuario_clubes: lê o próprio ou dono da liga; escreve só dono/criador
-- (aceite de solicitação é RPC SECURITY DEFINER e bypassa).

-- usuario_clubes
create policy iso_select on public.usuario_clubes for select to anon, authenticated using (usuario_id = public.sessao_usuario_id() or public.dono_liga(liga_id));
create policy iso_insert on public.usuario_clubes for insert to anon, authenticated with check (public.dono_liga(liga_id));
create policy iso_update on public.usuario_clubes for update to anon, authenticated using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy iso_delete on public.usuario_clubes for delete to anon, authenticated using (public.dono_liga(liga_id));
grant select, insert, update, delete on public.usuario_clubes to anon, authenticated;

-- plataforma_ligas: vitrine pública; cria a própria; edita/apaga dono/criador.
-- ATENÇÃO: select público expõe whatsapp_pagamento (decisão registrada;
-- mover a coluna p/ tabela trancada é o endurecimento seguinte).

-- plataforma_ligas
create policy iso_select on public.plataforma_ligas for select to anon, authenticated using (true);
create policy iso_insert on public.plataforma_ligas for insert to anon, authenticated with check (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario());
create policy iso_update on public.plataforma_ligas for update to anon, authenticated using (public.dono_liga(id)) with check (public.dono_liga(id));
create policy iso_delete on public.plataforma_ligas for delete to anon, authenticated using (public.dono_liga(id));
grant select, insert, update, delete on public.plataforma_ligas to anon, authenticated;

-- plataforma_admins: lê o próprio/criador; insert próprio só plano basico;
-- update próprio não sobe plano (with check basico); criador tudo.

-- plataforma_admins
create policy iso_select on public.plataforma_admins for select to anon, authenticated using (public.eh_criador() or lower(usuario) = public.sessao_usuario());
create policy iso_insert on public.plataforma_admins for insert to anon, authenticated with check (public.eh_criador() or (lower(usuario) = public.sessao_usuario() and plano = 'basico'));
create policy iso_update on public.plataforma_admins for update to anon, authenticated using (public.eh_criador() or lower(usuario) = public.sessao_usuario()) with check (public.eh_criador() or (lower(usuario) = public.sessao_usuario() and plano = 'basico'));
create policy iso_delete on public.plataforma_admins for delete to anon, authenticated using (public.eh_criador() or lower(usuario) = public.sessao_usuario());
grant select, insert, update, delete on public.plataforma_admins to anon, authenticated;

-- plataforma_bases: dono/criador.

-- plataforma_bases
create policy iso_select on public.plataforma_bases for select to anon, authenticated using (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario());
create policy iso_insert on public.plataforma_bases for insert to anon, authenticated with check (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario());
create policy iso_update on public.plataforma_bases for update to anon, authenticated using (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario()) with check (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario());
create policy iso_delete on public.plataforma_bases for delete to anon, authenticated using (public.eh_criador() or lower(dono_usuario) = public.sessao_usuario());
grant select, insert, update, delete on public.plataforma_bases to anon, authenticated;

-- plataforma_solicitacoes: insere o próprio solicitante logado; lê
-- solicitante/dono/criador; decide (update) dono/criador; apaga solicitante/dono.

-- plataforma_solicitacoes
create policy iso_select on public.plataforma_solicitacoes for select to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_insert on public.plataforma_solicitacoes for insert to anon, authenticated with check (lower(usuario) = public.sessao_usuario());
create policy iso_update on public.plataforma_solicitacoes for update to anon, authenticated using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy iso_delete on public.plataforma_solicitacoes for delete to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
grant select, insert, update, delete on public.plataforma_solicitacoes to anon, authenticated;

-- moedas_pedidos: dono do pedido ou dono da liga (validar é RPC com guard).

-- moedas_pedidos
create policy iso_select on public.moedas_pedidos for select to anon, authenticated using (usuario_id = public.sessao_usuario_id() or lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_insert on public.moedas_pedidos for insert to anon, authenticated with check (lower(usuario) = public.sessao_usuario() and (usuario_id is null or usuario_id = public.sessao_usuario_id()));
create policy iso_update on public.moedas_pedidos for update to anon, authenticated using (usuario_id = public.sessao_usuario_id() or lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id)) with check (usuario_id = public.sessao_usuario_id() or lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_delete on public.moedas_pedidos for delete to anon, authenticated using (usuario_id = public.sessao_usuario_id() or lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
grant select, insert, update, delete on public.moedas_pedidos to anon, authenticated;

-- pix_pedidos: escrita real é via /api service_role (bypassa); cliente
-- direto só dono da liga/criador lê e mexe; membro pode inserir o próprio fluxo.

-- pix_pedidos
create policy iso_select on public.pix_pedidos for select to anon, authenticated using (public.dono_liga(liga_id));
create policy iso_insert on public.pix_pedidos for insert to anon, authenticated with check (public.pode_liga(liga_id));
create policy iso_update on public.pix_pedidos for update to anon, authenticated using (public.dono_liga(liga_id)) with check (public.dono_liga(liga_id));
create policy iso_delete on public.pix_pedidos for delete to anon, authenticated using (public.dono_liga(liga_id));
grant select, insert, update, delete on public.pix_pedidos to anon, authenticated;

-- carteiras/carteira_mov: dono (usuario) ou dono da liga.

-- carteiras
create policy iso_select on public.carteiras for select to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_insert on public.carteiras for insert to anon, authenticated with check (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_update on public.carteiras for update to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id)) with check (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_delete on public.carteiras for delete to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
grant select, insert, update, delete on public.carteiras to anon, authenticated;
-- carteira_mov
create policy iso_select on public.carteira_mov for select to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_insert on public.carteira_mov for insert to anon, authenticated with check (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_update on public.carteira_mov for update to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id)) with check (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
create policy iso_delete on public.carteira_mov for delete to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_liga(liga_id));
grant select, insert, update, delete on public.carteira_mov to anon, authenticated;

-- manager_universos: vitrine p/ manager logado; cria o próprio;
-- edita/apaga quem pode no universo (criador/dono clube/criador universo).

-- manager_universos
create policy iso_select on public.manager_universos for select to anon, authenticated using (public.sessao_manager_id() is not null);
create policy iso_insert on public.manager_universos for insert to anon, authenticated with check (public.eh_criador_manager() or criado_por_manager = public.sessao_manager_id() or lower(coalesce(criado_por,'')) = public.sessao_usuario());
create policy iso_update on public.manager_universos for update to anon, authenticated using (public.pode_universo_manager(id)) with check (public.pode_universo_manager(id));
create policy iso_delete on public.manager_universos for delete to anon, authenticated using (public.pode_universo_manager(id));
grant select, insert, update, delete on public.manager_universos to anon, authenticated;

-- manager_clubes: pode_universo, ou clube aberto a humano (vitrine p/ assumir).

-- manager_clubes
create policy iso_select on public.manager_clubes for select to anon, authenticated using (public.pode_universo_manager(universo_id) or coalesce(aberto_humano,false));
create policy iso_insert on public.manager_clubes for insert to anon, authenticated with check (public.pode_universo_manager(universo_id));
create policy iso_update on public.manager_clubes for update to anon, authenticated using (public.pode_universo_manager(universo_id)) with check (public.pode_universo_manager(universo_id));
create policy iso_delete on public.manager_clubes for delete to anon, authenticated using (public.pode_universo_manager(universo_id));
grant select, insert, update, delete on public.manager_clubes to anon, authenticated;

-- manager_confirmacoes: via rodada -> universo.

-- manager_confirmacoes
create policy iso_select on public.manager_confirmacoes for select to anon, authenticated using (exists (select 1 from public.manager_rodadas r where r.id = rodada_id and public.pode_universo_manager(r.universo_id)));
create policy iso_insert on public.manager_confirmacoes for insert to anon, authenticated with check (exists (select 1 from public.manager_rodadas r where r.id = rodada_id and public.pode_universo_manager(r.universo_id)));
create policy iso_update on public.manager_confirmacoes for update to anon, authenticated using (exists (select 1 from public.manager_rodadas r where r.id = rodada_id and public.pode_universo_manager(r.universo_id))) with check (exists (select 1 from public.manager_rodadas r where r.id = rodada_id and public.pode_universo_manager(r.universo_id)));
create policy iso_delete on public.manager_confirmacoes for delete to anon, authenticated using (exists (select 1 from public.manager_rodadas r where r.id = rodada_id and public.pode_universo_manager(r.universo_id)));
grant select, insert, update, delete on public.manager_confirmacoes to anon, authenticated;

-- torneios: vitrine p/ master logado; cria o próprio; edita/apaga dono/criador.

-- torneios
create policy iso_select on public.torneios for select to anon, authenticated using (public.sessao_usuario_id() is not null);
create policy iso_insert on public.torneios for insert to anon, authenticated with check (public.eh_criador() or lower(coalesce(criado_por,'')) = public.sessao_usuario());
create policy iso_update on public.torneios for update to anon, authenticated using (public.dono_torneio(id)) with check (public.dono_torneio(id));
create policy iso_delete on public.torneios for delete to anon, authenticated using (public.dono_torneio(id));
grant select, insert, update, delete on public.torneios to anon, authenticated;

-- torneio_inscricoes: lê quem pode no torneio; inscreve a si mesmo em
-- qualquer torneio; edita/apaga o próprio ou dono do torneio/criador
-- (admin do torneio confirma/recusa/sorteia via update).

-- torneio_inscricoes
create policy iso_select on public.torneio_inscricoes for select to anon, authenticated using (public.pode_torneio(torneio_id));
create policy iso_insert on public.torneio_inscricoes for insert to anon, authenticated with check (lower(usuario) = public.sessao_usuario());
create policy iso_update on public.torneio_inscricoes for update to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_torneio(torneio_id)) with check (lower(usuario) = public.sessao_usuario() or public.dono_torneio(torneio_id));
create policy iso_delete on public.torneio_inscricoes for delete to anon, authenticated using (lower(usuario) = public.sessao_usuario() or public.dono_torneio(torneio_id));
grant select, insert, update, delete on public.torneio_inscricoes to anon, authenticated;

-- torneio_jogos: lê inscrito/dono/criador; lança resultado quem pode no
-- torneio (fase 1); cria/apaga dono/criador.

-- torneio_jogos
create policy iso_select on public.torneio_jogos for select to anon, authenticated using (public.pode_torneio(torneio_id));
create policy iso_insert on public.torneio_jogos for insert to anon, authenticated with check (public.dono_torneio(torneio_id));
create policy iso_update on public.torneio_jogos for update to anon, authenticated using (public.pode_torneio(torneio_id)) with check (public.pode_torneio(torneio_id));
create policy iso_delete on public.torneio_jogos for delete to anon, authenticated using (public.dono_torneio(torneio_id));
grant select, insert, update, delete on public.torneio_jogos to anon, authenticated;

-- torneio_sorteios: lê quem pode; escreve dono/criador.

-- torneio_sorteios
create policy iso_select on public.torneio_sorteios for select to anon, authenticated using (public.pode_torneio(torneio_id));
create policy iso_insert on public.torneio_sorteios for insert to anon, authenticated with check (public.dono_torneio(torneio_id));
create policy iso_update on public.torneio_sorteios for update to anon, authenticated using (public.dono_torneio(torneio_id)) with check (public.dono_torneio(torneio_id));
create policy iso_delete on public.torneio_sorteios for delete to anon, authenticated using (public.dono_torneio(torneio_id));
grant select, insert, update, delete on public.torneio_sorteios to anon, authenticated;

-- 6. Trancadas e backups: sem grant, sem policy (só service_role/dono)

revoke all on public.usuarios from public, anon, authenticated;
revoke all on public.manager_usuarios from public, anon, authenticated;
revoke all on public.senha_resets_admin from public, anon, authenticated;
revoke all on public.migracao_clubes from public, anon, authenticated;
revoke all on public.migracao_rascunhos from public, anon, authenticated;
revoke all on public.sessoes from public, anon, authenticated;
revoke all on public.backup_copa from public, anon, authenticated;
revoke all on public.backup_copa_fase_grupos from public, anon, authenticated;
revoke all on public.backup_copa_final from public, anon, authenticated;
revoke all on public.backup_copa_ligafut from public, anon, authenticated;
revoke all on public.backup_copa_oitavas from public, anon, authenticated;
revoke all on public.backup_copa_playoff from public, anon, authenticated;
revoke all on public.backup_copa_quartas from public, anon, authenticated;
revoke all on public.backup_copa_semi from public, anon, authenticated;
revoke all on public.backup_economia_eafc_base_20270101 from public, anon, authenticated;
revoke all on public.backup_economia_eafc_elenco_20270101 from public, anon, authenticated;
revoke all on public.backup_economia_eafc_mercado_20270101 from public, anon, authenticated;
revoke all on public.backup_economia_eafc_times_20270101 from public, anon, authenticated;
revoke all on public.backup_elenco_valores_antes_retroativo from public, anon, authenticated;

-- 7. Views: security_invoker (RLS da tabela-base vale p/ quem consulta) e
-- só SELECT p/ anon/authenticated. Nenhuma expõe liga_id, mas o invoker
-- filtra pelas policies de classificacao/elenco/movimentacoes/punicoes/
-- jogadores_base_efootball.

alter view public.classificacao_ajustada set (security_invoker = true);
revoke all on public.classificacao_ajustada from public, anon, authenticated;
grant select on public.classificacao_ajustada to anon, authenticated;
alter view public.elenco_com_nome_time set (security_invoker = true);
revoke all on public.elenco_com_nome_time from public, anon, authenticated;
grant select on public.elenco_com_nome_time to anon, authenticated;
alter view public.jogadores_base_estado set (security_invoker = true);
revoke all on public.jogadores_base_estado from public, anon, authenticated;
grant select on public.jogadores_base_estado to anon, authenticated;
alter view public.v_movimentacoes_com_saldos set (security_invoker = true);
revoke all on public.v_movimentacoes_com_saldos from public, anon, authenticated;
grant select on public.v_movimentacoes_com_saldos to anon, authenticated;
alter view public.v_movs_bid_normalizadas set (security_invoker = true);
revoke all on public.v_movs_bid_normalizadas from public, anon, authenticated;
grant select on public.v_movs_bid_normalizadas to anon, authenticated;
alter view public.vw_movimentacoes_com_times set (security_invoker = true);
revoke all on public.vw_movimentacoes_com_times from public, anon, authenticated;
grant select on public.vw_movimentacoes_com_times to anon, authenticated;
alter view public.vw_punicoes_com_times set (security_invoker = true);
revoke all on public.vw_punicoes_com_times from public, anon, authenticated;
grant select on public.vw_punicoes_com_times to anon, authenticated;

-- 8. Conferência rápida (rodar após aplicar; esperado: 0 policies `true`
-- fora da vitrine, 0 grants TRUNCATE p/ anon)
-- select tablename, policyname, cmd, qual, with_check from pg_policies
--  where schemaname='public' and (qual='true' or with_check='true');
-- select table_name, privilege_type from information_schema.role_table_grants
--  where table_schema='public' and grantee='anon' and privilege_type='TRUNCATE';

commit;
