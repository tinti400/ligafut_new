-- Convite por técnico da Migração em 1 clique (2027-01-01)
create or replace function public.consultar_convite_migracao(p_token text)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v record;
begin
  select c.clube, c.tecnico, c.convite_usado_por, r.nome as liga, r.fonte, r.status
    into v
    from public.migracao_clubes c
    join public.migracao_rascunhos r on r.id = c.rascunho_id
   where c.convite_token = trim(coalesce(p_token,''));
  if not found then return jsonb_build_object('ok',false,'erro','convite_invalido'); end if;
  return jsonb_build_object('ok',true,'clube',v.clube,'tecnico',v.tecnico,
    'liga',v.liga,'fonte',v.fonte,'status',v.status,
    'usado', v.convite_usado_por is not null);
end $function$;
revoke all on function public.consultar_convite_migracao(text) from public;
grant execute on function public.consultar_convite_migracao(text) to anon, authenticated;

create or replace function public.aceitar_convite_migracao(
  p_token text, p_usuario text, p_senha text)
returns jsonb language plpgsql security definer set search_path to 'public','extensions'
as $function$
declare v_u public.usuarios%rowtype; v_c record;
begin
  select * into v_u from public.usuarios
   where lower(usuario)=lower(trim(coalesce(p_usuario,'')));
  if not found or not public.senha_confere(v_u.senha_hash,p_senha) then
    return jsonb_build_object('ok',false,'erro','credenciais');
  end if;
  select c.id, c.clube, c.convite_usado_por, r.nome as liga into v_c
    from public.migracao_clubes c
    join public.migracao_rascunhos r on r.id=c.rascunho_id
   where c.convite_token=trim(coalesce(p_token,'')) for update of c;
  if not found then return jsonb_build_object('ok',false,'erro','convite_invalido'); end if;
  if v_c.convite_usado_por is not null
     and lower(v_c.convite_usado_por) <> lower(v_u.usuario) then
    return jsonb_build_object('ok',false,'erro','convite_usado');
  end if;
  update public.migracao_clubes
     set convite_usado_por=lower(v_u.usuario), convite_usado_em=now()
   where id=v_c.id;
  return jsonb_build_object('ok',true,'clube',v_c.clube,'liga',v_c.liga,
    'usuario',lower(v_u.usuario));
end $function$;
revoke all on function public.aceitar_convite_migracao(text,text,text) from public;
grant execute on function public.aceitar_convite_migracao(text,text,text) to anon, authenticated;
