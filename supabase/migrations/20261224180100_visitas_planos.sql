begin;
create table if not exists ped_interno.visitas_planos (
  usuario uuid primary key references auth.users(id) on delete cascade,
  ultima timestamptz not null default now(),
  aberturas bigint not null default 1
);
alter table ped_interno.visitas_planos enable row level security;
revoke all on ped_interno.visitas_planos from public,anon,authenticated;
create or replace function public.ped_vi_planos() returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or ped_acesso.atual() is not true then raise insufficient_privilege; end if;
  insert into ped_interno.visitas_planos as v(usuario) values(auth.uid())
  on conflict(usuario) do update set ultima=now(),aberturas=v.aberturas+1
  where v.ultima<=now()-interval '30 seconds';
end;
$$;
create or replace function public.ped_visitas_planos_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if public.ped_sou_admin() is not true then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('conta',usuario,'ultima',ultima,'aberturas',aberturas)),'[]'::jsonb) from ped_interno.visitas_planos);
end;
$$;
revoke all on function public.ped_vi_planos(), public.ped_visitas_planos_admin() from public,anon,authenticated;
grant execute on function public.ped_vi_planos(), public.ped_visitas_planos_admin() to authenticated;
commit;
