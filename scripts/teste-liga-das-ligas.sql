-- Teste ponta a ponta da Liga das Ligas em clones descartáveis.
-- 2 ligas oficiais + 1 não oficial, técnicos falsos (ids 990001..990004),
-- números conferidos na mão em cada assert. Limpa tudo no fim (resíduo zero)
-- e confere que as ligas reais ficaram intactas. Rodar via sql.py do conector
-- Supabase Management. Se um assert falhar, a transação inteira volta atrás.
begin;

-- pré-limpeza de uma rodada anterior interrompida
delete from public.ldl_pontos where usuario_id between 990001 and 990004;
delete from public.sessoes where usuario_id between 990001 and 990004;
delete from public.plataforma_ligas where nome like 'LDL TESTE%';
delete from public.usuarios where id between 990001 and 990004;

insert into public.usuarios (id, usuario, nome, nome_exibicao, administrador)
values (990001,'ldl_teste_a','Teste A','Téc A',false),
       (990002,'ldl_teste_b','Teste B','Téc B',false),
       (990003,'ldl_teste_c','Teste C','Téc C',false),
       (990004,'ldl_teste_d','Teste D','Téc D',false);

insert into public.plataforma_ligas (id,nome,base,regiao,dono_usuario) values
 ('11111111-1111-4111-8111-111111111111','LDL TESTE Oficial 1','ea_fc','Sudeste','ldl_teste_a'),
 ('22222222-2222-4222-8222-222222222222','LDL TESTE Oficial 2','efootball','Sudeste','ldl_teste_a'),
 ('33333333-3333-4333-8333-333333333333','LDL TESTE Nao Oficial','ea_fc','Sudeste','ldl_teste_a');

insert into public.times (id,nome,liga_id) values
 ('a1111111-1111-4111-8111-111111111111','Clube A1','11111111-1111-4111-8111-111111111111'),
 ('b1111111-1111-4111-8111-111111111111','Clube B1','11111111-1111-4111-8111-111111111111'),
 ('e1111111-1111-4111-8111-111111111111','Clube Sem Tecnico','11111111-1111-4111-8111-111111111111'),
 ('a2222222-2222-4222-8222-222222222222','Clube A2','22222222-2222-4222-8222-222222222222'),
 ('c2222222-2222-4222-8222-222222222222','Clube C2','22222222-2222-4222-8222-222222222222'),
 ('d3333333-3333-4333-8333-333333333333','Clube D1','33333333-3333-4333-8333-333333333333'),
 ('a3333333-3333-4333-8333-333333333333','Clube A3','33333333-3333-4333-8333-333333333333');

insert into public.usuario_clubes (usuario_id,usuario,time_id,liga_id) values
 (990001,'ldl_teste_a','a1111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 (990002,'ldl_teste_b','b1111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 (990001,'ldl_teste_a','a2222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222'),
 (990003,'ldl_teste_c','c2222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222'),
 (990004,'ldl_teste_d','d3333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333'),
 (990001,'ldl_teste_a','a3333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333');

-- sessão real do dono dos clones (triggers existentes da copa/liga exigem)
insert into public.sessoes (token_hash,tipo,usuario_id,expira_em,auth_version)
values (encode(extensions.digest('token-teste-ldl','sha256'),'hex'),
        'master',990001,now()+interval '1 hour',1);
select set_config('request.headers','{"x-proliga-sessao":"token-teste-ldl"}',true);

insert into public.ldl_oficiais (liga_id,oficial,oficializada_por,oficializada_em) values
 ('11111111-1111-4111-8111-111111111111',true,'ldl_teste_a',now()),
 ('22222222-2222-4222-8222-222222222222',true,'ldl_teste_a',now());

insert into public.liga (id,nome,temporada,status,liga_id) values
 ('11111111-aaaa-4aaa-8aaa-111111111111','LDL TESTE Camp 1','2026-27','em_andamento','11111111-1111-4111-8111-111111111111'),
 ('33333333-aaaa-4aaa-8aaa-333333333333','LDL TESTE Camp Nao','2026-27','em_andamento','33333333-3333-4333-8333-333333333333');
insert into public.copa (id,temporada,nome,status,liga_id) values
 ('22222222-bbbb-4bbb-8bbb-222222222222','2026-27','LDL TESTE Copa 2','grupos','22222222-2222-4222-8222-222222222222');

-- helper de assert via função temporária
create or replace function pg_temp.ldl_assert(p_cond boolean, p_msg text)
returns void language plpgsql as $$
begin if not coalesce(p_cond,false) then raise exception 'ASSERT: %', p_msg; end if; end $$;
create or replace function pg_temp.ldl_total(p_usuario bigint)
returns bigint language sql as $$
  select coalesce(sum(pontos),0) from public.ldl_pontos
   where usuario_id = p_usuario and ativo $$;

-- 1) A1 3x1 B1 (liga oficial): A=13, B=1
insert into public.liga_jogos (id,liga_id,rodada,id_time1,id_time2,gols_time1,gols_time2)
values ('10000000-0000-4000-8000-000000000001','11111111-aaaa-4aaa-8aaa-111111111111',1,
 'a1111111-1111-4111-8111-111111111111','b1111111-1111-4111-8111-111111111111',3,1);
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=13 and pg_temp.ldl_total(990002)=1,'jogo1 V10+gol');

-- 2) B1 2x2 A1: B+=6, A+=6 -> A=19 B=7
insert into public.liga_jogos (id,liga_id,rodada,id_time1,id_time2,gols_time1,gols_time2)
values ('10000000-0000-4000-8000-000000000002','11111111-aaaa-4aaa-8aaa-111111111111',2,
 'b1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',2,2);
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=19 and pg_temp.ldl_total(990002)=7,'jogo2 empate4+gol');

-- 3) contra clube sem técnico humano: não pontua
insert into public.liga_jogos (id,liga_id,rodada,id_time1,id_time2,gols_time1,gols_time2)
values ('10000000-0000-4000-8000-000000000003','11111111-aaaa-4aaa-8aaa-111111111111',3,
 'a1111111-1111-4111-8111-111111111111','e1111111-1111-4111-8111-111111111111',5,0);
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=19,'sem tecnico nao pontua');

-- 4) liga não oficial: não pontua
insert into public.liga_jogos (id,liga_id,rodada,id_time1,id_time2,gols_time1,gols_time2)
values ('10000000-0000-4000-8000-000000000004','33333333-aaaa-4aaa-8aaa-333333333333',1,
 'd3333333-3333-4333-8333-333333333333','a3333333-3333-4333-8333-333333333333',4,0);
select pg_temp.ldl_assert(pg_temp.ldl_total(990004)=0 and pg_temp.ldl_total(990001)=19,'nao oficial nao pontua');

-- 5) copa oficial 2: A2 1x0 C2 -> A+=11 (30), C=0
insert into public.copa_jogos (id,copa_id,fase,grupo,id_time1,id_time2,gols_time1,gols_time2,liga_id)
values ('20000000-0000-4000-8000-000000000001','22222222-bbbb-4bbb-8bbb-222222222222','grupos','A',
 'a2222222-2222-4222-8222-222222222222','c2222222-2222-4222-8222-222222222222',1,0,
 '22222222-2222-4222-8222-222222222222');
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=30 and pg_temp.ldl_total(990003)=0,'copa jogo');

-- 6) editar jogo1 pra 1x1: A jogo1 13->5 (total 22), B jogo1 1->5 (total 11)
update public.liga_jogos set gols_time1=1,gols_time2=1
 where id='10000000-0000-4000-8000-000000000001';
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=22 and pg_temp.ldl_total(990002)=11,'editar recalcula');
-- relançar o mesmo placar não duplica
update public.liga_jogos set gols_time1=1,gols_time2=1
 where id='10000000-0000-4000-8000-000000000001';
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=22
  and (select count(*) from public.ldl_pontos where usuario_id=990001 and ativo)=3,'relancar nao duplica');

-- 7) apagar placar do jogo2: A 22-6=16, B 11-6=5
update public.liga_jogos set gols_time1=null,gols_time2=null
 where id='10000000-0000-4000-8000-000000000002';
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=16 and pg_temp.ldl_total(990002)=5,'apagar reverte');

-- 8) rodadas (/jogos): A1 2x0 B1 -> A+=12 (28), B+=0 (5)
insert into public.rodadas (id,numero,temporada,divisao,liga_id,jogos)
values ('40000000-0000-4000-8000-000000000001',9,99,1,'11111111-1111-4111-8111-111111111111',
 '[{"mandante":"a1111111-1111-4111-8111-111111111111","visitante":"b1111111-1111-4111-8111-111111111111","gols_mandante":2,"gols_visitante":0}]'::jsonb);
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=28 and pg_temp.ldl_total(990002)=5,'rodadas pontua');
-- mesmo confronto lançado em liga_jogos: não duplica (rodadas sai, liga_jogos fica)
insert into public.liga_jogos (id,liga_id,rodada,id_time1,id_time2,gols_time1,gols_time2)
values ('10000000-0000-4000-8000-000000000009','11111111-aaaa-4aaa-8aaa-111111111111',9,
 'a1111111-1111-4111-8111-111111111111','b1111111-1111-4111-8111-111111111111',2,0);
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=28 and pg_temp.ldl_total(990002)=5,'rodadas x liga_jogos sem duplicar');

-- 9) títulos: liga oficial A +100 (128); copa oficial C +60; não oficial D +0
update public.liga set status='finalizada',
  campeao_id='a1111111-1111-4111-8111-111111111111'
 where id='11111111-aaaa-4aaa-8aaa-111111111111';
update public.copa set status='finalizada',
  campeao_id='c2222222-2222-4222-8222-222222222222'
 where id='22222222-bbbb-4bbb-8bbb-222222222222';
update public.liga set status='finalizada',
  campeao_id='d3333333-3333-4333-8333-333333333333'
 where id='33333333-aaaa-4aaa-8aaa-333333333333';
select pg_temp.ldl_assert(pg_temp.ldl_total(990001)=128 and pg_temp.ldl_total(990003)=60
  and pg_temp.ldl_total(990004)=0,'titulos 100/60/nao-oficial');

-- 10) teto diário: C já tem 1 jogo hoje (derrota copa). 7 vitórias C2 1x0 A2:
-- jogos 2..6 pontuam (5x11=55), 7º e 8º do dia entram com 0. C=60+55=115.
insert into public.copa_jogos (copa_id,fase,grupo,id_time1,id_time2,gols_time1,gols_time2,liga_id)
select '22222222-bbbb-4bbb-8bbb-222222222222','grupos','A',
 'c2222222-2222-4222-8222-222222222222','a2222222-2222-4222-8222-222222222222',1,0,
 '22222222-2222-4222-8222-222222222222' from generate_series(1,7);
select pg_temp.ldl_assert(pg_temp.ldl_total(990003)=115,'teto 6 jogos/dia');
select pg_temp.ldl_assert(
  (select count(*) from public.ldl_pontos where usuario_id=990003 and ativo
     and origem in ('jogo_liga','jogo_copa') and pontuou)=6,'teto: 6 pontuando');
-- apagar um placar que pontuava: o próximo do dia volta a valer, total igual
update public.copa_jogos set gols_time1=null,gols_time2=null
 where id = (select cj.id from public.copa_jogos cj
              join public.ldl_pontos p on p.chave='jogo:copa_jogos:'||cj.id||':990003'
             where p.ativo and p.pontuou and p.resultado='V' limit 1);
select pg_temp.ldl_assert(pg_temp.ldl_total(990003)=115
  and (select count(*) from public.ldl_pontos where usuario_id=990003 and ativo
         and origem in ('jogo_liga','jogo_copa') and pontuou)=6,'teto recalcula ao apagar');

-- 11) ranking + card + overall conferidos
-- A: 128 pts, overall 70+floor(128/12)=80, forma últimos5 = DDDDD -> 75
-- C: 115 pts, overall 70+9=79, forma VVVVV -> 84. B: 5 pts. D fora.
select pg_temp.ldl_assert(
  (public.ldl_ranking()->'ranking'->0->>'tecnico')='Téc A'
  and (public.ldl_ranking()->'ranking'->0->>'pontos')::int=128
  and (public.ldl_ranking()->'ranking'->0->>'overall')::int=75
  and (public.ldl_ranking()->'ranking'->1->>'tecnico')='Téc C'
  and (public.ldl_ranking()->'ranking'->1->>'pontos')::int=115
  and (public.ldl_ranking()->'ranking'->1->>'overall')::int=84
  and (public.ldl_ranking()->'ranking'->2->>'tecnico')='Téc B'
  and jsonb_array_length(public.ldl_ranking()->'ranking')=3,'ranking/overall');
select pg_temp.ldl_assert(
  (public.ldl_card(990001)->'card'->>'posicao')::int=1
  and (public.ldl_card(990001)->'card'->>'overall')::int=75
  and (public.ldl_card(990004)->>'ok')::boolean=false,'card A e D sem card');

-- 12) oficializar: sem sessão nega; com sessão do dono oficializa e desoficializa
select set_config('request.headers','',true);
select pg_temp.ldl_assert(
  (public.ldl_oficializar_liga('33333333-3333-4333-8333-333333333333',true)->>'ok')::boolean=false,
  'oficializar sem sessao nega');
select set_config('request.headers','{"x-proliga-sessao":"token-teste-ldl"}',true);
select pg_temp.ldl_assert(
  (public.ldl_oficializar_liga('33333333-3333-4333-8333-333333333333',true)->>'oficial')::boolean=true,
  'dono oficializa com 1 toque');
-- oficializar não pontua retroativo o jogo antigo da liga
select pg_temp.ldl_assert(pg_temp.ldl_total(990004)=0,'oficializar nao retroage');
select pg_temp.ldl_assert(
  (public.ldl_oficializar_liga('33333333-3333-4333-8333-333333333333',false)->>'oficial')::boolean=false,
  'dono desoficializa');
select set_config('request.headers','',true);

-- 13) virada de temporada simulada (savepoint, volta atrás): fim no passado
-- fecha a temporada 1 com campeão Téc A 128 e abre a 2 zerada.
savepoint antes_virada;
update public.ldl_temporadas set inicio=now()-interval '31 days', fim=now()-interval '1 day'
 where encerrada_em is null;
select pg_temp.ldl_assert(
  (public.ldl_ranking()->'temporada'->>'numero')::int=2
  and jsonb_array_length(public.ldl_ranking()->'ranking')=0
  and (public.ldl_ranking()->'temporada'->'campeao_anterior'->>'tecnico')='Téc A'
  and (public.ldl_ranking()->'temporada'->'campeao_anterior'->>'pontos')::int=128,
  'virada de temporada');
rollback to savepoint antes_virada;

-- 14) limpeza total dos clones + ligas reais intactas
select set_config('request.headers','{"x-proliga-sessao":"token-teste-ldl"}',true);
delete from public.ldl_pontos where usuario_id between 990001 and 990004;
delete from public.liga_jogos where liga_id in
 ('11111111-aaaa-4aaa-8aaa-111111111111','33333333-aaaa-4aaa-8aaa-333333333333');
delete from public.copa_classificacao where copa_id='22222222-bbbb-4bbb-8bbb-222222222222';
delete from public.copa_jogos where copa_id='22222222-bbbb-4bbb-8bbb-222222222222';
delete from public.rodadas where liga_id='11111111-1111-4111-8111-111111111111';
delete from public.sessoes where usuario_id between 990001 and 990004;
delete from public.liga where nome like 'LDL TESTE%';
delete from public.copa where nome like 'LDL TESTE%';
delete from public.usuario_clubes where usuario_id between 990001 and 990004;
delete from public.times where nome like 'Clube %'
  and liga_id in ('11111111-1111-4111-8111-111111111111',
                  '22222222-2222-4222-8222-222222222222',
                  '33333333-3333-4333-8333-333333333333');
delete from public.plataforma_ligas where nome like 'LDL TESTE%';
delete from public.usuarios where id between 990001 and 990004;

select jsonb_build_object(
  'teste','LIGA DAS LIGAS E2E OK',
  'residuo_pontos',(select count(*) from public.ldl_pontos),
  'residuo_oficiais',(select count(*) from public.ldl_oficiais),
  'residuo_clones',(select count(*) from public.plataforma_ligas where nome like 'LDL TESTE%'),
  'residuo_usuarios',(select count(*) from public.usuarios where id between 990001 and 990004),
  'ligas_reais',(select count(*) from public.plataforma_ligas),
  'rodadas_reais',(select count(*) from public.rodadas),
  'liga_jogos_reais',(select count(*) from public.liga_jogos),
  'copa_jogos_reais',(select count(*) from public.copa_jogos),
  'temporada',(select numero from public.ldl_temporadas where encerrada_em is null)
) as resultado;

commit;
