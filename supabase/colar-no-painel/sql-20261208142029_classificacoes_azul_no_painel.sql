begin;

create or replace function public.visitas_classificacoes_admin()
returns table (id_usuario uuid, classificacoes_ultima timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query
    select v.usuario_id, max(v.vista_em)
    from public.classificacoes_vistas v
    where v.vista_em > now() - interval '12 hours'
    group by v.usuario_id;
end $$;
revoke all on function public.visitas_classificacoes_admin() from public, anon, authenticated;
grant execute on function public.visitas_classificacoes_admin() to authenticated;
notify pgrst, 'reload schema';

commit;
