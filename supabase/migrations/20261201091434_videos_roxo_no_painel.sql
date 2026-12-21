-- Última reprodução no player do site em 12 h, a partir do sinal de navegação existente.
begin;

create or replace function public.visitas_videos_admin()
returns table (id_usuario uuid, videos_ultima timestamptz, videos_pagina text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query
    select distinct on (v.id_usuario) v.id_usuario, v.em, v.pagina
    from public.visitas_usuario v
    where v.em > now() - interval '12 hours'
      and v.em <= now()
      and v.pagina ~ '^/videos/[a-z0-9-]+ · assistindo capítulo [1-9][0-9]*$'
    order by v.id_usuario, v.em desc, v.id desc;
end $$;
revoke all on function public.visitas_videos_admin() from public, anon, authenticated;
grant execute on function public.visitas_videos_admin() to authenticated;

notify pgrst, 'reload schema';
commit;
