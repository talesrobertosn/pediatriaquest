-- Um sinal por conta, sem histórico de páginas. Como no Orto, expira em três minutos.
begin;
create table ped_interno.presenca (
 usuario uuid primary key references auth.users(id) on delete cascade,
 sessao uuid not null references auth.sessions(id) on delete cascade,
 visto timestamptz not null
);
alter table ped_interno.presenca enable row level security;
revoke all on ped_interno.presenca from public, anon, authenticated;
create index presenca_visto on ped_interno.presenca(visto);
create function public.ped_presenca(listar boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if ped_acesso.atual() is not true or (listar and public.ped_sou_admin() is not true) then
  raise insufficient_privilege using message='Acesso restrito';
 end if;
 insert into ped_interno.presenca as p(usuario,sessao,visto) values(u,s,now())
 on conflict(usuario) do update set sessao=excluded.sessao,visto=excluded.visto
 where p.sessao<>excluded.sessao or p.visto<now()-interval '15 seconds';
 if listar is not true then return null; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',p.usuario,'eu',p.usuario=u,
    'equipe',a.usuario is not null,'nome',coalesce(nullif(btrim(x.raw_user_meta_data->>'nome'),''),
    nullif(btrim(x.raw_user_meta_data->>'full_name'),''),split_part(x.email,'@',1),'Conta'))
    order by (p.usuario=u) desc,p.visto desc),'[]'::jsonb)
 from ped_interno.presenca p join auth.users x on x.id=p.usuario
 join auth.sessions t on t.id=p.sessao and t.user_id=p.usuario
 left join ped_interno.administradores a on a.usuario=p.usuario
 where p.visto>now()-interval '3 minutes' and x.deleted_at is null
 and (x.banned_until is null or x.banned_until<=now()) and (t.not_after is null or t.not_after>now())
 and not exists(select 1 from auth.sessions n where n.user_id=p.usuario and (n.created_at,n.id)>(t.created_at,t.id)));
end $$;
revoke all on function public.ped_presenca(boolean) from public,anon,authenticated;
grant execute on function public.ped_presenca(boolean) to authenticated;
commit;
