-- Apenas funções autenticadas e o serviço de cobrança acessam os pedidos.
begin;
create schema if not exists ped_interno;
create table ped_interno.mp_pedidos(
 id uuid primary key default gen_random_uuid(),
 usuario uuid references auth.users(id) on delete set null,
 meio text not null check(meio in ('pix','cartao')),
 plano text not null check(plano in ('mensal','semestral','anual')),
 centavos integer not null check(centavos>0),
 meses integer not null check(meses in (1,6,12)),
 criado timestamptz not null default now(),
 externo text unique,
 estado text not null default 'criando',
 atualizado timestamptz,
 expira timestamptz not null default now()+interval '30 minutes'
);
create index on ped_interno.mp_pedidos(usuario,criado desc);
create table ped_interno.mp_pagamentos(
 pagamento text primary key,
 pedido uuid not null references ped_interno.mp_pedidos(id),
 estado text not null,
 aprovado timestamptz,
 atualizado timestamptz not null
);
create index on ped_interno.mp_pagamentos(pedido);
alter table ped_interno.mp_pedidos enable row level security;
alter table ped_interno.mp_pagamentos enable row level security;
revoke all on ped_interno.mp_pedidos,ped_interno.mp_pagamentos from public,anon,authenticated;

create function public.ped_minha_assinatura() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('ativa',true,'plano',p.plano,'ate',a.aprovado+make_interval(months=>p.meses))
 from ped_interno.mp_pedidos p join ped_interno.mp_pagamentos a on a.pedido=p.id
 where p.usuario=auth.uid() and a.estado='approved' and a.aprovado<=now()
 and a.aprovado+make_interval(months=>p.meses)>now()
 order by a.aprovado+make_interval(months=>p.meses) desc limit 1),
 '{"ativa":false,"plano":null,"ate":null}'::jsonb)
$$;
revoke all on function public.ped_minha_assinatura() from public,anon;
grant execute on function public.ped_minha_assinatura() to authenticated;

create function public.ped_mp_pedido(acao text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 p ped_interno.mp_pedidos;
 u uuid:=(d->>'usuario')::uuid;
 t timestamptz:=(d->>'atualizado')::timestamptz;
begin
 if acao='reservar' then
  if u is null then raise exception 'sem conta'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if exists(select 1 from ped_interno.mp_pedidos x left join ped_interno.mp_pagamentos a on a.pedido=x.id
    where x.usuario=u and ((a.estado='approved' and a.aprovado+make_interval(months=>x.meses)>now())
    or (x.meio='cartao' and x.estado in ('authorized','paused')))) then return '{"erro":"plano_existente"}'; end if;
  select * into p from ped_interno.mp_pedidos where usuario=u and
   ((estado in ('criando','pending','in_process') and expira>now()) or
   (meio='cartao' and estado in ('criando','pending'))) order by criado desc limit 1;
  if found then
   if p.meio<>d->>'meio' or p.plano<>d->>'plano' or p.externo is null then return '{"erro":"pedido_em_andamento"}'; end if;
  else
   if (select count(*) from ped_interno.mp_pedidos where usuario=u and criado>now()-interval '1 hour')>=6
    then return '{"erro":"limite"}'; end if;
   insert into ped_interno.mp_pedidos(usuario,meio,plano,centavos,meses)
   values(u,d->>'meio',d->>'plano',(d->>'centavos')::int,(d->>'meses')::int) returning * into p;
  end if;
 else
  select * into p from ped_interno.mp_pedidos where id=(d->>'id')::uuid for update;
  if not found or (u is not null and p.usuario is distinct from u) then return null; end if;
  if acao='vincular' then
   if p.externo is not null and p.externo<>d->>'externo' then raise exception 'vinculo divergente'; end if;
   update ped_interno.mp_pedidos set externo=d->>'externo',estado=case when estado='criando' then 'pending' else estado end
   where id=p.id returning * into p;
  elsif acao='recusado' and p.externo is null then
   update ped_interno.mp_pedidos set estado='rejected' where id=p.id returning * into p;
  elsif acao='evento' then
   if p.externo is null or p.externo is distinct from d->>'externo' or t is null then raise exception 'vinculo ausente'; end if;
   if d->>'pagamento' is not null then
    insert into ped_interno.mp_pagamentos as a(pagamento,pedido,estado,aprovado,atualizado)
    values(d->>'pagamento',p.id,d->>'estado',(d->>'aprovado')::timestamptz,t)
    on conflict(pagamento) do update set estado=excluded.estado,atualizado=t,aprovado=excluded.aprovado
    where a.pedido=excluded.pedido and a.atualizado<t and a.estado not in ('refunded','charged_back');
    if exists(select 1 from ped_interno.mp_pagamentos where pagamento=d->>'pagamento' and pedido<>p.id)
     then raise exception 'pagamento de outro pedido'; end if;
   end if;
   if p.meio='pix' or d->>'pagamento' is null then
    update ped_interno.mp_pedidos set estado=d->>'estado',atualizado=t
    where id=p.id and (atualizado is null or atualizado<t) and estado not in ('refunded','charged_back');
   end if;
  end if;
 end if;
 return to_jsonb(p)-'usuario';
end $$;
revoke all on function public.ped_mp_pedido(text,jsonb) from public,anon,authenticated;
grant execute on function public.ped_mp_pedido(text,jsonb) to service_role;
commit;
