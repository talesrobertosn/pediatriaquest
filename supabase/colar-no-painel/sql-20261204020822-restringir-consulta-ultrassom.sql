begin;

create schema if not exists admin_interno;
revoke all on schema admin_interno from public, anon, authenticated;
grant usage on schema admin_interno to authenticated;

create or replace function admin_interno.visitas_ultrassom_admin()
returns table (id_usuario uuid, ultrassom_ultima timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query select s.id_usuario, s.ultrassom_ultima
  from public.sessoes_aparelho s
  where s.ultrassom_ultima > now() - interval '12 hours'
    and s.ultrassom_ultima <= now();
end $$;
revoke all on function admin_interno.visitas_ultrassom_admin() from public, anon, authenticated;
grant execute on function admin_interno.visitas_ultrassom_admin() to authenticated;

create or replace function public.visitas_ultrassom_admin()
returns table (id_usuario uuid, ultrassom_ultima timestamptz)
language sql stable security invoker set search_path = '' as $$
  select * from admin_interno.visitas_ultrassom_admin();
$$;
revoke all on function public.visitas_ultrassom_admin() from public, anon, authenticated;
grant execute on function public.visitas_ultrassom_admin() to authenticated;

notify pgrst, 'reload schema';
commit;
