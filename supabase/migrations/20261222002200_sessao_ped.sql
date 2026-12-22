begin;
create schema ped_acesso;
revoke all on schema ped_acesso from public, anon, authenticated;
grant usage on schema ped_acesso to authenticated;
create table ped_acesso.ultima(usuario uuid primary key references auth.users(id) on delete cascade, sessao uuid not null, criada timestamptz not null);
alter table ped_acesso.ultima enable row level security;
revoke all on ped_acesso.ultima from public, anon, authenticated;
create function ped_acesso.atual() returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now())
and not exists(select 1 from auth.sessions n where n.user_id=s.user_id and (n.created_at,n.id)>(s.created_at,s.id))
and not exists(select 1 from ped_acesso.ultima u where u.usuario=s.user_id and (u.criada,u.sessao)>(s.created_at,s.id)));
$$;
create function ped_acesso.registrar() returns boolean language plpgsql security definer set search_path='' as $$
begin
if not ped_acesso.atual() then return false; end if;
insert into ped_acesso.ultima as u select user_id,id,created_at from auth.sessions where user_id=auth.uid() and id=(auth.jwt()->>'session_id')::uuid
on conflict(usuario) do update set sessao=excluded.sessao,criada=excluded.criada where (excluded.criada,excluded.sessao)>(u.criada,u.sessao);
return ped_acesso.atual();
end;
$$;
create function public.ped_sessao_atual(registrar boolean default false) returns boolean language sql security invoker set search_path='' as $$ select case when registrar then ped_acesso.registrar() else ped_acesso.atual() end $$;
revoke all on function ped_acesso.atual(), ped_acesso.registrar(), public.ped_sessao_atual(boolean) from public, anon, authenticated;
grant execute on function ped_acesso.atual(), ped_acesso.registrar(), public.ped_sessao_atual(boolean) to authenticated;
create policy sessao_ativa on public.ped_progresso as restrictive for all to authenticated using ((select ped_acesso.atual())) with check ((select ped_acesso.atual()));
insert into ped_acesso.ultima select distinct on (user_id) user_id,id,created_at from auth.sessions order by user_id,created_at desc,id desc;
commit;
