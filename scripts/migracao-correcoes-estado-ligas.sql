-- ============================================================================
-- ProLiga FC — correções do teste ponta a ponta EA FC (2027-01-01), frente C
-- Estado completo de liga nova/existente + roubo validado no servidor +
-- premiação de temporada atômica + trava de renovação no banco.
--
-- IDEMPOTENTE: pode rodar mais de uma vez. NÃO apaga dados de jogo; a única
-- limpeza é direitos_federativos órfãos (sem elenco/time correspondente),
-- contada no retorno de inicializar_estado_liga.
-- Aplicar com backup, ANTES do deploy do código que chama as RPCs novas
-- (roubar_jogador_evento, creditar_premio_temporada).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1) inicializar_estado_liga: semeia o que uma liga precisa no dia 1.
--    - configuracoes 'estado_mercado' (janela) aberta
--    - configuracoes do Evento Roubo (id fixo) com defaults das regras 3/3/3
--    - mercado_transferencias a partir da base da liga (se vazio)
--    - linha `liga` (campeonato) + participantes (clubes da liga, se vazio)
--    - catálogo de patrocínios (cópia do molde; fallback catálogo padrão)
--    - direitos federativos órfãos removidos (escopo: só esta liga)
-- ----------------------------------------------------------------------------
create or replace function public.inicializar_estado_liga(p_liga_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_liga plataforma_ligas%rowtype;
  v_ovr int;
  v_mercado int := 0;
  v_campeonato uuid;
  v_participantes int := 0;
  v_patrocinios int := 0;
  v_molde uuid;
  v_orfaos int := 0;
begin
  select * into v_liga from plataforma_ligas where id = p_liga_id;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'liga nao encontrada');
  end if;

  -- Janela de transferências: nasce aberta, toggle do admin faz upsert.
  insert into configuracoes (id, liga_id, aberto, valor)
  values ('estado_mercado', p_liga_id, true, '')
  on conflict (id, liga_id) do nothing;

  -- Evento Roubo: defaults das regras (perda 3, roubos/time 3, bloqueios 3).
  -- limite_roubo (legado) e limite_roubos_por_time (efetivo) nascem iguais e
  -- são sincronizados pelo admin; aqui só completa o que estiver nulo.
  insert into configuracoes (
    id, liga_id, aberto, ativo, fase, ordem, vez, roubos, bloqueios,
    ultimos_bloqueios, ja_perderam, concluidos, limite_bloqueios,
    limite_perda, limite_roubo, limite_roubos_por_time, roubo_evento_num,
    bloqueios_persistentes, pausado, pausa_acumulada
  ) values (
    '56f3af29-a4ac-4a76-aeb3-35400aa2a773', p_liga_id, false, false, 'inativa',
    '[]'::jsonb, '0', '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb,
    '[]'::jsonb, 3, 3, 3, 3, 0, '{}'::jsonb, false, 0
  )
  on conflict (id, liga_id) do update set
    limite_bloqueios = coalesce(configuracoes.limite_bloqueios, 3),
    limite_perda = coalesce(configuracoes.limite_perda, 3),
    limite_roubo = coalesce(configuracoes.limite_roubo, configuracoes.limite_roubos_por_time, 3),
    limite_roubos_por_time = coalesce(configuracoes.limite_roubos_por_time, configuracoes.limite_roubo, 3),
    roubo_evento_num = coalesce(configuracoes.roubo_evento_num, 0),
    bloqueios_persistentes = coalesce(configuracoes.bloqueios_persistentes, '{}'::jsonb);

  -- Mercado semeado a partir da base copiada da liga (se ainda vazio).
  if not exists (select 1 from mercado_transferencias where liga_id = p_liga_id)
     and exists (select 1 from jogadores_base_liga where liga_id = p_liga_id) then
    v_ovr := least(85, greatest(65, coalesce(
      (v_liga.regras->>'mercadoOverallMax')::int,
      (v_liga.regras->>'mercado_overall_max')::int, 71)));
    insert into mercado_transferencias (
      nome, posicao, overall, valor, imagem_url, salario, link_sofifa, status,
      foto, nacionalidade, time_origem, percentual, data_listagem, raridade,
      pac, sho, pas, dri, def, phy, pace, shooting, passing, dribbling,
      defending, physical, liga_id)
    select nome, posicao, overall, valor, imagem_url, coalesce(salario, 0)::bigint,
           link_sofifa, 'disponivel', foto, nacionalidade, time_origem, 100, now(),
           raridade, pac, sho, pas, dri, def, phy, pace, shooting, passing,
           dribbling, defending, physical, p_liga_id
    from jogadores_base_liga
    where liga_id = p_liga_id and overall <= v_ovr;
    get diagnostics v_mercado = row_count;
  end if;

  -- Campeonato (linha `liga`) + participantes.
  select id into v_campeonato from liga
  where liga_id = p_liga_id order by criado_em desc limit 1;
  if v_campeonato is null then
    insert into liga (nome, temporada, status, campeao_id, liga_id)
    values (v_liga.nome || ' Brasileirão', '2025-26', 'preparacao', null, p_liga_id)
    returning id into v_campeonato;
  end if;
  if not exists (select 1 from liga_participantes where liga_id = v_campeonato) then
    insert into liga_participantes (liga_id, id_time)
    select v_campeonato, t.id from times t where t.liga_id = p_liga_id;
    get diagnostics v_participantes = row_count;
  end if;

  -- Catálogo de patrocínios: cópia do molde (primeira liga com catálogo),
  -- ids novos; sem molde, catálogo padrão conhecido.
  if not exists (select 1 from patrocinios where liga_id = p_liga_id) then
    select pl.id into v_molde
    from plataforma_ligas pl
    where pl.id <> p_liga_id
      and exists (select 1 from patrocinios p where p.liga_id = pl.id)
    order by pl.created_at limit 1;
    if v_molde is not null then
      insert into patrocinios (
        id, nome, categoria, divisao, valor_fixo, beneficio,
        descricao_beneficio, tipo_pagamento, regra, ativo, temporada, liga_id)
      select gen_random_uuid()::text, nome, categoria, divisao, valor_fixo,
             beneficio, descricao_beneficio, tipo_pagamento, regra, ativo,
             temporada, p_liga_id
      from patrocinios where liga_id = v_molde;
      get diagnostics v_patrocinios = row_count;
    else
      insert into patrocinios (
        id, nome, categoria, divisao, valor_fixo, beneficio,
        descricao_beneficio, tipo_pagamento, regra, ativo, liga_id)
      values
        (gen_random_uuid()::text,'GlobalBank','master',1,55000000,'Fixo maior + bônus por desempenho no campeonato','Fixo alto, sem bônus','misto','{"perfil":"A","por_lider":1000000,"por_posicao_top4":1500000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'Titan Energy','master',1,30000000,'Fixo médio + bônus grande por vitória e gol','Fixo + bônus por vitória e gol','misto','{"perfil":"B","por_gol":500000,"por_vitoria":3500000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'PrimeTel','master',1,20000000,'Fixo menor + desempenho e bônus forte por título','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","bonus_titulo":40000000,"por_posicao_top4":1000000}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'SportMax','fornecedor',1,18000000,'Protege +1 jogador no Evento Roubo (4 protegidos)','Fixo alto, sem bônus','misto','{"perfil":"A","protecao_roubo_extra":1}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'VictoryWear','fornecedor',1,15000000,'Moral do elenco +6 e bônus por clean sheet','Fixo + bônus por vitória e clean sheet','misto','{"perfil":"B","por_clean_sheet":500000,"moral_elenco_bonus":6}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'ProGear','fornecedor',1,12000000,'Desconto de 25% no upgrade do estádio','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","desconto_upgrade_estadio_pct":0.25}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'FastDelivery','secundario',1,14000000,'Bilheteria +15% nos jogos em casa','Fixo alto, sem bônus','misto','{"perfil":"A","bilheteria_pct":0.15}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'MediaPlus','secundario',1,10000000,'Moral da torcida +8 permanente','Fixo + bônus por gol e vitória','misto','{"perfil":"B","moral_torcida_bonus":8}'::jsonb,true,p_liga_id),
        (gen_random_uuid()::text,'EcoFoods','secundario',1,8000000,'Desconto de 10% na folha salarial por jogo','Fixo + bônus por posição e moral da torcida','misto','{"perfil":"C","desconto_salario_pct":0.1}'::jsonb,true,p_liga_id);
      get diagnostics v_patrocinios = row_count;
    end if;
  end if;

  -- Direitos órfãos desta liga: sem elenco, elenco de outra liga ou sem time.
  delete from direitos_federativos d
  where d.liga_id = p_liga_id
    and (not exists (select 1 from elenco e where e.id = d.elenco_id and e.liga_id = p_liga_id)
         or not exists (select 1 from times t where t.id = d.id_time));
  get diagnostics v_orfaos = row_count;

  return jsonb_build_object(
    'ok', true, 'liga_id', p_liga_id, 'mercado_semeado', v_mercado,
    'campeonato_id', v_campeonato, 'participantes_semeados', v_participantes,
    'patrocinios_semeados', v_patrocinios, 'direitos_orfaos_removidos', v_orfaos);
end $function$;

-- Sem grant pra anon: quem chama é gerar_mundo_liga (security definer) e o
-- coordenador na migração. Cliente não inicializa estado de liga alheia.

-- ----------------------------------------------------------------------------
-- 2) gerar_mundo_liga: mesmo corpo de produção + estado completo no fim
--    (e também quando o mundo já existia, pra corrigir liga antiga).
-- ----------------------------------------------------------------------------
create or replace function public.gerar_mundo_liga(p_liga_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_liga plataforma_ligas%rowtype;
  v_molde uuid;
  v_clubes int; v_base int; v_mercado int; v_qtd int; v_caixa bigint; v_ovr int;
begin
  select * into v_liga from plataforma_ligas where id=p_liga_id;
  if not found then return jsonb_build_object('ok',false,'erro','liga nao encontrada'); end if;
  if v_liga.mundo_gerado then
    perform public.inicializar_estado_liga(p_liga_id);
    return jsonb_build_object('ok',true,'ja_existia',true);
  end if;
  v_ovr := least(85, greatest(65, coalesce((v_liga.regras->>'mercadoOverallMax')::int,(v_liga.regras->>'mercado_overall_max')::int,71)));
  v_qtd := least(32, greatest(4, coalesce(nullif(v_liga.total_clubes,0),16)));
  if v_qtd % 2 = 1 then v_qtd := v_qtd + 1; end if;
  v_caixa := greatest(1, coalesce(v_liga.caixa_inicial,1600000000));
  select id into v_molde from plataforma_ligas where base='ea_fc' and mundo_gerado and id<>p_liga_id order by created_at limit 1;
  insert into times (nome,saldo,divisao,liga_id,logo_url,logo)
  select nome,v_caixa,divisao,p_liga_id,logo_url,logo from times where liga_id=v_molde order by nome limit v_qtd;
  get diagnostics v_clubes=row_count;
  while v_clubes < v_qtd loop
    v_clubes := v_clubes + 1;
    insert into times (nome,saldo,divisao,liga_id) values ('Clube '||v_clubes, v_caixa, 1, p_liga_id);
  end loop;
  if v_liga.base = 'efootball' then
    insert into jogadores_base_liga (nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,status,destino,time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
    select nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,
           case when overall<=v_ovr then 'mercado' else 'base' end,
           case when overall<=v_ovr then 'mercado_transferencias' else destino end,
           time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
    from jogadores_base_efootball;
  else
    insert into jogadores_base_liga (nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,status,destino,time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
    select nome,posicao,overall,nacionalidade,valor,salario,imagem_url,link_sofifa,
           case when overall<=v_ovr then 'mercado' else 'base' end,
           case when overall<=v_ovr then 'mercado_transferencias' else destino end,
           time_origem,foto,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
    from jogadores_base_liga where liga_id=v_molde;
  end if;
  get diagnostics v_base=row_count;
  insert into mercado_transferencias (nome,posicao,overall,valor,imagem_url,salario,link_sofifa,status,foto,nacionalidade,time_origem,percentual,data_listagem,raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,liga_id)
  select nome,posicao,overall,valor,imagem_url,coalesce(salario,0)::bigint,link_sofifa,'disponivel',foto,nacionalidade,time_origem,100,now(),raridade,pac,sho,pas,dri,def,phy,pace,shooting,passing,dribbling,defending,physical,p_liga_id
  from jogadores_base_liga where liga_id=p_liga_id and overall<=v_ovr;
  get diagnostics v_mercado=row_count;
  update plataforma_ligas set mundo_gerado=true,total_clubes=v_qtd,vagas=v_qtd where id=p_liga_id;
  update plataforma_bases set total_jogadores=v_base where id=v_liga.base_id;
  -- Estado completo: janela, roubo, campeonato/participantes, patrocínios.
  perform public.inicializar_estado_liga(p_liga_id);
  return jsonb_build_object('ok',true,'clubes',v_qtd,'caixa',v_caixa,'base',v_base,'mercado',v_mercado);
end $function$;

-- ----------------------------------------------------------------------------
-- 3) roubar_jogador_evento: o roubo inteiro no servidor, atômico.
--    Valida ativo/fase='acao'/pausa/vez, PROTEÇÃO (bloqueio + persistente),
--    limites (perda, por alvo 2, total), elenco cheio e saldo — tudo com
--    lock na linha de estado da liga. Preço 50% dividido entre donos dos
--    direitos. Retorna {ok:false, erro} sem mexer em nada quando bloqueia.
-- ----------------------------------------------------------------------------
create or replace function public.roubar_jogador_evento(
  p_liga_id uuid, p_id_time uuid, p_elenco_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_cfg configuracoes%rowtype;
  v_jogador elenco%rowtype;
  v_alvo uuid;
  v_vez_id text;
  v_limite_perda int;
  v_limite_roubos int;
  v_limite_elenco int;
  v_perdas int := 0;
  v_contra int := 0;
  v_total int := 0;
  v_preco bigint;
  v_saldo_ladrao bigint;
  v_saldo_alvo_antes bigint;
  v_nome_ladrao text;
  v_nome_alvo text;
  v_logo_ladrao text;
  v_logo_alvo text;
  v_qtd_elenco int;
  v_protegido boolean := false;
  v_evento int;
  v_roubos jsonb;
  v_bloqueios jsonb;
  v_persist jsonb;
  v_lista jsonb;
  v_donos record;
  v_partes jsonb := '[]'::jsonb;
  v_restante bigint;
  v_i int := 0;
  v_n_donos int := 0;
  v_parte_valor bigint;
begin
  if p_liga_id is null or p_id_time is null or p_elenco_id is null then
    return jsonb_build_object('ok', false, 'erro', 'liga_id, time e jogador são obrigatórios.');
  end if;
  if not exists (select 1 from plataforma_ligas where id = p_liga_id) then
    return jsonb_build_object('ok', false, 'erro', 'Liga não encontrada.');
  end if;

  select * into v_cfg from configuracoes
  where id = '56f3af29-a4ac-4a76-aeb3-35400aa2a773' and liga_id = p_liga_id
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Evento Roubo sem estado nesta liga. O administrador precisa iniciar o evento.');
  end if;
  if coalesce(v_cfg.ativo, false) is not true or coalesce(v_cfg.fase, '') <> 'acao' then
    return jsonb_build_object('ok', false, 'erro', 'O Evento Roubo não está na fase de ação.');
  end if;
  if coalesce(v_cfg.pausado, false) then
    return jsonb_build_object('ok', false, 'erro', 'Evento está pausado.');
  end if;

  v_vez_id := v_cfg.ordem ->> coalesce(nullif(v_cfg.vez, '')::int, 0);
  if v_vez_id is null or v_vez_id <> p_id_time::text then
    return jsonb_build_object('ok', false, 'erro', 'Não é a sua vez.');
  end if;

  select * into v_jogador from elenco
  where id = p_elenco_id and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Jogador não encontrado nesta liga.');
  end if;
  v_alvo := nullif(v_jogador.id_time, '')::uuid;
  if v_alvo is null then
    return jsonb_build_object('ok', false, 'erro', 'Jogador sem clube dono.');
  end if;
  if v_alvo = p_id_time then
    return jsonb_build_object('ok', false, 'erro', 'Não dá pra roubar de si mesmo.');
  end if;

  -- Proteção: bloqueio do alvo neste evento + bloqueio persistente vigente.
  v_evento := coalesce(v_cfg.roubo_evento_num, 0);
  select exists (
    select 1 from jsonb_array_elements(coalesce(v_cfg.bloqueios -> v_alvo::text, '[]'::jsonb)) b
    where (b ->> 'id') = p_elenco_id::text
       or ((b ->> 'id') is null and (b ->> 'nome') = v_jogador.nome)
  ) into v_protegido;
  if not v_protegido then
    v_protegido := coalesce((v_cfg.bloqueios_persistentes ->> p_elenco_id::text)::int, -1) >= v_evento
                   and (v_cfg.bloqueios_persistentes ? p_elenco_id::text);
  end if;
  if v_protegido then
    return jsonb_build_object('ok', false, 'erro', 'Esse jogador está protegido no bloqueio e não pode ser roubado.');
  end if;

  -- Contadores e limites.
  v_limite_perda := coalesce(v_cfg.limite_perda, 3);
  v_limite_roubos := coalesce(v_cfg.limite_roubos_por_time, v_cfg.limite_roubo, 3);
  select coalesce(sum((r.value ->> v_alvo::text)::int), 0) into v_perdas
  from jsonb_each(coalesce(v_cfg.roubos, '{}'::jsonb)) r;
  v_contra := coalesce((v_cfg.roubos -> p_id_time::text ->> v_alvo::text)::int, 0);
  select coalesce(sum(v.value::int), 0) into v_total
  from jsonb_each_text(coalesce(v_cfg.roubos -> p_id_time::text, '{}'::jsonb)) v;
  if v_perdas >= v_limite_perda then
    return jsonb_build_object('ok', false, 'erro', 'Esse time não pode perder mais jogadores neste evento.');
  end if;
  if v_contra >= 2 then
    return jsonb_build_object('ok', false, 'erro', 'Você já atingiu o limite contra esse alvo (2).');
  end if;
  if v_total >= v_limite_roubos then
    return jsonb_build_object('ok', false, 'erro', 'Você atingiu o limite total de roubos neste evento.');
  end if;

  select coalesce((regras->>'limiteElenco')::int, (regras->>'limite_elenco')::int, 25)
  into v_limite_elenco from plataforma_ligas where id = p_liga_id;
  select count(*) into v_qtd_elenco from elenco
  where liga_id = p_liga_id and id_time = p_id_time::text;
  if v_qtd_elenco >= coalesce(v_limite_elenco, 25) then
    return jsonb_build_object('ok', false, 'erro', 'Seu elenco está cheio (' || coalesce(v_limite_elenco, 25) || '). Venda alguém antes de roubar.');
  end if;

  select saldo, nome, logo_url into v_saldo_ladrao, v_nome_ladrao, v_logo_ladrao
  from times where id = p_id_time and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Seu clube não pertence a esta liga.');
  end if;
  select saldo, nome, logo_url into v_saldo_alvo_antes, v_nome_alvo, v_logo_alvo
  from times where id = v_alvo and liga_id = p_liga_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Clube alvo não pertence a esta liga.');
  end if;

  v_preco := floor(greatest(0, coalesce(v_jogador.valor, 0)) * 0.5)::bigint;
  if v_preco > coalesce(v_saldo_ladrao, 0) then
    return jsonb_build_object('ok', false, 'erro', 'Saldo insuficiente para pagar o roubo.');
  end if;

  -- Divisão entre donos dos direitos (máx. 2); sem direitos, vítima recebe tudo.
  select count(*) into v_n_donos from direitos_federativos
  where elenco_id = p_elenco_id and liga_id = p_liga_id and percentual > 0;
  v_restante := v_preco;
  if v_n_donos = 0 then
    v_partes := jsonb_build_array(jsonb_build_object('id_time', v_alvo, 'valor', v_preco));
  else
    for v_donos in
      select id_time, percentual from direitos_federativos
      where elenco_id = p_elenco_id and liga_id = p_liga_id and percentual > 0
      order by percentual desc
    loop
      v_i := v_i + 1;
      if v_i = v_n_donos then
        v_parte_valor := v_restante;
      else
        v_parte_valor := floor(v_preco * v_donos.percentual / 100)::bigint;
      end if;
      v_restante := v_restante - v_parte_valor;
      v_partes := v_partes || jsonb_build_object('id_time', v_donos.id_time, 'valor', v_parte_valor);
    end loop;
  end if;

  -- Dinheiro e transferência (mesma transação).
  update times set saldo = saldo - v_preco where id = p_id_time;
  for v_donos in select * from jsonb_to_recordset(v_partes) as x(id_time uuid, valor bigint)
  loop
    if v_donos.valor > 0 then
      update times set saldo = saldo + v_donos.valor
      where id = v_donos.id_time and liga_id = p_liga_id;
    end if;
  end loop;
  update elenco set id_time = p_id_time::text, percentual = 100 where id = p_elenco_id;
  delete from direitos_federativos where elenco_id = p_elenco_id and liga_id = p_liga_id;

  -- Contadores, proteção do ladrão sobre o recém-roubado e persistente.
  v_roubos := coalesce(v_cfg.roubos, '{}'::jsonb);
  v_roubos := jsonb_set(v_roubos, array[p_id_time::text],
    coalesce(v_roubos -> p_id_time::text, '{}'::jsonb), true);
  v_roubos := jsonb_set(v_roubos, array[p_id_time::text, v_alvo::text],
    to_jsonb(v_contra + 1), true);
  v_bloqueios := coalesce(v_cfg.bloqueios, '{}'::jsonb);
  v_lista := coalesce(v_bloqueios -> p_id_time::text, '[]'::jsonb);
  if not exists (select 1 from jsonb_array_elements(v_lista) b
                 where (b ->> 'id') = p_elenco_id::text) then
    v_lista := v_lista || jsonb_build_object(
      'id', p_elenco_id, 'nome', v_jogador.nome, 'posicao', v_jogador.posicao);
  end if;
  v_bloqueios := jsonb_set(v_bloqueios, array[p_id_time::text], v_lista, true);
  v_persist := jsonb_set(coalesce(v_cfg.bloqueios_persistentes, '{}'::jsonb),
    array[p_elenco_id::text], to_jsonb(v_evento + 1), true);
  update configuracoes
  set roubos = v_roubos, bloqueios = v_bloqueios, bloqueios_persistentes = v_persist
  where id = v_cfg.id and liga_id = p_liga_id;

  -- BID, extrato dos dois lados e aviso à vítima.
  insert into bid (tipo_evento, descricao, id_time1, id_time2, valor, data_evento, liga_id)
  values ('roubo',
    v_jogador.nome || ' foi roubado por ' || coalesce(v_nome_ladrao, 'clube') ||
    ' de ' || coalesce(v_nome_alvo, 'clube') || ' por R$ ' || v_preco,
    p_id_time, v_alvo, v_preco, now(), p_liga_id);
  insert into movimentacoes (id_time, tipo, descricao, valor, origem, data, liga_id,
                             saldo_antes, saldo_depois)
  values (p_id_time, 'saida',
    'Evento Roubo: ' || v_jogador.nome || ' roubado de ' || coalesce(v_nome_alvo, 'clube'),
    v_preco, 'evento_roubo', now(), p_liga_id,
    v_saldo_ladrao, v_saldo_ladrao - v_preco);
  for v_donos in select * from jsonb_to_recordset(v_partes) as x(id_time uuid, valor bigint)
  loop
    if v_donos.valor > 0 then
      insert into movimentacoes (id_time, tipo, descricao, valor, origem, data, liga_id)
      values (v_donos.id_time, 'entrada',
        'Evento Roubo: ' || v_jogador.nome || ' roubado por ' || coalesce(v_nome_ladrao, 'clube'),
        v_donos.valor, 'evento_roubo', now(), p_liga_id);
    end if;
  end loop;
  insert into notificacoes (id_time, titulo, mensagem, liga_id)
  values (v_alvo, '⚔️ Seu jogador foi roubado!',
    coalesce(v_nome_ladrao, 'Um clube') || ' roubou ' || v_jogador.nome ||
    ' no Evento Roubo e pagou R$ ' || v_preco || ' (50% do valor). Veja no BID.',
    p_liga_id);

  return jsonb_build_object(
    'ok', true, 'preco', v_preco,
    'jogador', jsonb_build_object('id', v_jogador.id, 'nome', v_jogador.nome,
                                  'posicao', v_jogador.posicao, 'valor', v_jogador.valor),
    'de', jsonb_build_object('id', v_alvo, 'nome', v_nome_alvo, 'logo_url', v_logo_alvo,
      'saldo_antes', v_saldo_alvo_antes,
      'saldo_depois', (select saldo from times where id = v_alvo)),
    'para', jsonb_build_object('id', p_id_time, 'nome', v_nome_ladrao, 'logo_url', v_logo_ladrao,
      'saldo_antes', v_saldo_ladrao,
      'saldo_depois', (select saldo from times where id = p_id_time)),
    'roubos', v_roubos);
end $function$;

grant execute on function public.roubar_jogador_evento(uuid, uuid, uuid) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4) Premiação por posição: claim único + crédito atômico.
--    O índice parcial impede pagar a mesma posição/temporada duas vezes na
--    mesma liga (duas abas, clique duplo); a RPC só credita quem reivindicou.
-- ----------------------------------------------------------------------------
create unique index if not exists movimentacoes_financeiras_premio_temporada_uidx
  on public.movimentacoes_financeiras (liga_id, descricao)
  where descricao like 'Premiação Divisão %'
     or descricao like '%Bônus de título do patrocinador master%';

create or replace function public.creditar_premio_temporada(
  p_liga_id uuid, p_id_time uuid, p_valor bigint, p_descricao text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_claim uuid;
  v_saldo bigint;
begin
  if p_liga_id is null or p_id_time is null or coalesce(p_valor, 0) <= 0
     or nullif(trim(p_descricao), '') is null then
    return jsonb_build_object('ok', false, 'erro', 'liga_id, time, valor e descrição são obrigatórios.');
  end if;
  if not exists (select 1 from times where id = p_id_time and liga_id = p_liga_id) then
    return jsonb_build_object('ok', false, 'erro', 'Clube não pertence a esta liga.');
  end if;

  insert into movimentacoes_financeiras (id, id_time, tipo, valor, descricao, liga_id)
  values (gen_random_uuid(), p_id_time, 'entrada', p_valor, p_descricao, p_liga_id)
  on conflict (liga_id, descricao)
    where descricao like 'Premiação Divisão %'
       or descricao like '%Bônus de título do patrocinador master%'
  do nothing
  returning id into v_claim;

  if v_claim is null then
    return jsonb_build_object('ok', true, 'ja_pago', true, 'valor', 0);
  end if;

  update times set saldo = coalesce(saldo, 0) + p_valor
  where id = p_id_time and liga_id = p_liga_id
  returning saldo into v_saldo;

  return jsonb_build_object('ok', true, 'ja_pago', false, 'valor', p_valor, 'saldo', v_saldo);
end $function$;

grant execute on function public.creditar_premio_temporada(uuid, uuid, bigint, text)
  to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5) Renovação: trava no banco (janela aberta, % válido, máx. 3/temporada).
--    A contagem da tela não basta: duas abas furavam o limite.
-- ----------------------------------------------------------------------------
create or replace function public.validar_renovacao_contrato()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_cfg configuracoes%rowtype;
  v_usadas int;
begin
  if new.liga_id is null then
    select liga_id into new.liga_id from elenco where id = new.elenco_id;
  end if;
  if new.percentual not in (5, 10, 15, 20, 25) then
    raise exception 'Escolha +5%%, +10%%, +15%%, +20%% ou +25%%.';
  end if;
  select * into v_cfg from configuracoes
  where id = 'estado_mercado' and liga_id = new.liga_id;
  if not found or coalesce(v_cfg.aberto, false) is not true
     or (v_cfg.abre_em is not null and now() < v_cfg.abre_em)
     or (v_cfg.fecha_em is not null and now() > v_cfg.fecha_em) then
    raise exception 'Renovação só com a janela de transferências aberta.';
  end if;
  select count(*) into v_usadas from renovacoes_contrato
  where liga_id = new.liga_id and id_time = new.id_time and temporada = new.temporada;
  if v_usadas >= 3 then
    raise exception 'Limite de 3 renovações por temporada atingido.';
  end if;
  return new;
end $function$;

drop trigger if exists trg_validar_renovacao_contrato on public.renovacoes_contrato;
create trigger trg_validar_renovacao_contrato
  before insert on public.renovacoes_contrato
  for each row execute function public.validar_renovacao_contrato();

-- ----------------------------------------------------------------------------
-- 6) Sinal do salário da copa no extrato: débito é valor negativo.
-- ----------------------------------------------------------------------------
update public.movimentacoes
set valor = -abs(valor)
where tipo = 'salario_copa' and valor > 0;

-- ----------------------------------------------------------------------------
-- 7) Corrige as ligas existentes (estado completo em todas).
-- ----------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select id from plataforma_ligas order by created_at loop
    perform public.inicializar_estado_liga(r.id);
  end loop;
end $$;

commit;
