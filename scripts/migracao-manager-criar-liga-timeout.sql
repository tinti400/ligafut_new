-- ProLiga Manager: botão "Startar em 01/01/2026" não ia (Bruno,
-- 2026-12-28). Causa reproduzida via REST como anon: HTTP 500,
-- código 57014 "canceling statement due to statement timeout" em
-- ~3,8s. O papel anon tem statement_timeout=3s e clonar o universo
-- (3.400 clubes + 41.551 jogadores + direitos + competições) leva
-- ~11s. O teste anterior rodou pela Management API (postgres, sem
-- timeout), por isso passou e em produção não.
-- Correção: timeout maior só nas funções pesadas, sem afrouxar o
-- papel anon inteiro. As de lote da rodada entram preventivamente:
-- mesma classe de bug, gravação em massa com milhares de clubes.
alter function public.manager_criar_liga_com_clube(text, uuid, uuid)
  set statement_timeout = '180s';
alter function public.manager_criar_liga(text, uuid)
  set statement_timeout = '180s';
alter function public.manager_atualizar_clubes(jsonb)
  set statement_timeout = '60s';
alter function public.manager_somar_gols(jsonb)
  set statement_timeout = '60s';
alter function public.manager_rodar_mercado_maquina(uuid, integer)
  set statement_timeout = '60s';
alter function public.manager_concluir_rodada(uuid, text, uuid)
  set statement_timeout = '60s';
alter function public.manager_abrir_rodada(uuid, numeric, timestamptz, boolean, uuid)
  set statement_timeout = '60s';
