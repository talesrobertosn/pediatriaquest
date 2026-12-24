-- Acesso grátis e pago, pedidos que travavam e aceite das Condições. Vem depois de 20261223210000 e 20261222231000.
-- Nasce com o limite desligado: aplicar não muda nada para o aluno. Do Orto: 202610110100 e 202609270900.
begin;

create table ped_interno.acesso_config(
 unica boolean primary key default true check(unica),
 limite_ativo boolean not null default false,
 questoes integer not null default 20 check(questoes>0),
 flashcards integer not null default 10 check(flashcards>0),
 -- Contas criadas antes de "antigas_antes" seguem sem limite até "antigas_ate".
 antigas_antes timestamptz,
 antigas_ate timestamptz
);
insert into ped_interno.acesso_config default values;
-- cortesia: acesso de assinante. teste: o limite vale mesmo com a chave geral desligada.
create table ped_interno.acesso_especial(
 usuario uuid primary key references auth.users(id) on delete cascade,
 tipo text not null check(tipo in ('cortesia','teste')),
 ate timestamptz
);
create table ped_interno.acesso_janela(
 usuario uuid not null references auth.users(id) on delete cascade,
 tipo text not null check(tipo in ('questao','flashcard')),
 inicio timestamptz not null,
 usadas integer not null default 0 check(usadas>=0),
 primary key(usuario,tipo)
);
create table ped_interno.acesso_autorizadas(
 usuario uuid not null references auth.users(id) on delete cascade,
 tipo text not null,
 chave uuid not null,
 item text not null,
 em timestamptz not null default now(),
 primary key(usuario,tipo,chave)
);
create table ped_interno.mp_aceites(
 pedido uuid not null references ped_interno.mp_pedidos(id) on delete cascade,
 versao text not null,
 plano text not null,
 centavos integer not null,
 meses integer not null,
 aceito timestamptz not null default now(),
 primary key(pedido,versao)
);
alter table ped_interno.acesso_config enable row level security;
alter table ped_interno.acesso_especial enable row level security;
alter table ped_interno.acesso_janela enable row level security;
alter table ped_interno.acesso_autorizadas enable row level security;
alter table ped_interno.mp_aceites enable row level security;
revoke all on ped_interno.acesso_config,ped_interno.acesso_especial,ped_interno.acesso_janela,
 ped_interno.acesso_autorizadas,ped_interno.mp_aceites from public,anon,authenticated;

-- O período pago em vigor. No cartão que ainda renova, 2 dias de folga: a cobrança nova pode chegar com atraso.
create function ped_interno.assinatura_de(u uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('ativa',true,'plano',x.plano,'ate',case when x.fim>now() then x.fim else x.fim+x.folga end,'meio',x.meio,
  'renova',x.renova,'desistir_ate',x.aprovado+interval '7 days')
 from (select p.plano,p.meio,a.aprovado,a.aprovado+make_interval(months=>p.meses) fim,
   p.meio='cartao' and p.estado='authorized' renova,
   case when p.meio='cartao' and p.estado='authorized' then interval '2 days' else interval '0' end folga
  from ped_interno.mp_pedidos p join ped_interno.mp_pagamentos a on a.pedido=p.id
  where p.usuario=u and a.estado='approved' and a.aprovado<=now()) x
 where x.fim+x.folga>now() order by x.fim+x.folga desc limit 1
$$;
create or replace function public.ped_minha_assinatura() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(ped_interno.assinatura_de(auth.uid()),jsonb_build_object('ativa',false,'plano',null,'ate',null,'meio',null,
  -- Cartão autorizado sem cobrança em vigor: ainda dá para cancelar.
  'renova',exists(select 1 from ped_interno.mp_pedidos where usuario=auth.uid() and meio='cartao' and estado in ('authorized','paused'))))
$$;

create function ped_interno.saldo(u uuid,qual text,teto integer) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('limite',teto,'usadas',usadas,'libera_em',case when usadas>0 then inicio+interval '24 hours' end)
  from ped_interno.acesso_janela where usuario=u and tipo=qual and inicio+interval '24 hours'>now()),
  jsonb_build_object('limite',teto,'usadas',0,'libera_em',null))
$$;
create function ped_interno.meu_acesso(u uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 c ped_interno.acesso_config;
 pago jsonb:=ped_interno.assinatura_de(u);
 e ped_interno.acesso_especial;
 teste boolean;
begin
 if u is null or ped_acesso.atual() is not true then raise insufficient_privilege using message='Entre na sua conta'; end if;
 select * into c from ped_interno.acesso_config;
 select * into e from ped_interno.acesso_especial where usuario=u and coalesce(ate,'infinity')>now();
 teste:=coalesce(e.tipo='teste',false);
 return jsonb_build_object(
  'limite_ativo',teste or (c.limite_ativo and not (coalesce(c.antigas_ate>now(),false)
    and exists(select 1 from auth.users x where x.id=u and x.created_at<c.antigas_antes))),
  'assinante',pago is not null or coalesce(e.tipo='cortesia',false)
    or (not teste and exists(select 1 from ped_interno.administradores where usuario=u)),
  'ate',coalesce(pago->'ate',to_jsonb(case when e.tipo='cortesia' then e.ate end)),
  'questoes',ped_interno.saldo(u,'questao',c.questoes),
  'flashcards',ped_interno.saldo(u,'flashcard',c.flashcards));
end $$;
create function public.ped_meu_acesso() returns jsonb
language sql stable security definer set search_path='' as $$ select ped_interno.meu_acesso(auth.uid()) $$;

create function public.ped_autorizar(tipo text,itens jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
declare
 u uuid:=auth.uid();
 qual text:=$1;
 a jsonb:=ped_interno.meu_acesso(u);
 teto integer;
 j ped_interno.acesso_janela;
 i jsonb;
 k uuid;
 agora timestamptz:=clock_timestamp();
 permitidas jsonb:='[]';
begin
 if qual is null or qual not in ('questao','flashcard') or itens is null or jsonb_typeof(itens)<>'array'
  or jsonb_array_length(itens) not between 1 and 200 then raise invalid_parameter_value using message='Pedido inválido'; end if;
 for i in select value from jsonb_array_elements(itens) loop
  if jsonb_typeof(i)<>'object' or coalesce(i->>'chave','')!~*'^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
   or length(coalesce(i->>'id','')) not between 1 and 160 then raise invalid_parameter_value using message='Pedido inválido'; end if;
 end loop;
 teto:=(a->case qual when 'questao' then 'questoes' else 'flashcards' end->>'limite')::int;
 if not (a->>'limite_ativo')::boolean or (a->>'assinante')::boolean then
  return jsonb_build_object('permitidas',(select jsonb_agg(value->'chave') from jsonb_array_elements(itens)),
   'limite',teto,'usadas',0,'libera_em',null);
 end if;
 -- A linha é travada antes da leitura: duas abas não passam juntas do limite.
 insert into ped_interno.acesso_janela(usuario,tipo,inicio) values(u,qual,agora) on conflict do nothing;
 select * into j from ped_interno.acesso_janela w where w.usuario=u and w.tipo=qual for update;
 if j.usadas=0 or j.inicio+interval '24 hours'<=agora then
  j.inicio:=agora; j.usadas:=0;
  delete from ped_interno.acesso_autorizadas w where w.usuario=u and w.tipo=qual and w.em<agora-interval '30 days';
 end if;
 for i in select value from jsonb_array_elements(itens) loop
  k:=(i->>'chave')::uuid;
  if not exists(select 1 from ped_interno.acesso_autorizadas w where w.usuario=u and w.tipo=qual and w.chave=k) then
   continue when j.usadas>=teto;
   insert into ped_interno.acesso_autorizadas values(u,qual,k,i->>'id',agora);
   j.usadas:=j.usadas+1;
  end if;
  permitidas:=permitidas||jsonb_build_array(i->'chave');
 end loop;
 update ped_interno.acesso_janela w set inicio=j.inicio,usadas=j.usadas where w.usuario=u and w.tipo=qual;
 return jsonb_build_object('permitidas',permitidas,'limite',teto,'usadas',j.usadas,
  'libera_em',case when j.usadas>0 then j.inicio+interval '24 hours' end);
end $$;

-- Pedidos. Muda só "reservar" (repetir o mesmo plano usa o mesmo pedido; outro plano pede a troca) e entram
-- "encerrar" e "gerir". O Pix passa a valer 24 horas, como no Orto.
create or replace function public.ped_mp_pedido(acao text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 p ped_interno.mp_pedidos;
 u uuid:=(d->>'usuario')::uuid;
 t timestamptz:=(d->>'atualizado')::timestamptz;
 g ped_interno.mp_pagamentos;
begin
 if acao='reservar' then
  if u is null then raise exception 'sem conta'; end if;
  if coalesce(d->>'versao','')!~'^[0-9a-z.-]{1,40}$' then raise exception 'sem aceite'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if exists(select 1 from ped_interno.mp_pedidos x left join ped_interno.mp_pagamentos a on a.pedido=x.id
    where x.usuario=u and ((a.estado='approved' and a.aprovado+make_interval(months=>x.meses)>now())
    or (x.meio='cartao' and x.estado in ('authorized','paused')))) then return '{"erro":"plano_existente"}'; end if;
  select * into p from ped_interno.mp_pedidos where usuario=u and estado in ('criando','pending','in_process')
   and (meio='cartao' or expira>now()) order by criado desc limit 1;
  if found and (p.meio<>d->>'meio' or p.plano<>d->>'plano' or p.centavos<>(d->>'centavos')::int) then
   -- Sem vínculo, a pessoa nunca recebeu código nem endereço para pagar. O minuto protege a chamada em andamento.
   if p.externo is null and p.criado>now()-interval '1 minute' then return '{"erro":"pedido_em_andamento"}'; end if;
   return to_jsonb(p)-'usuario'||'{"trocar":true}';
  elsif not found then
   if (select count(*) from ped_interno.mp_pedidos where usuario=u and criado>now()-interval '1 hour')>=6
    then return '{"erro":"limite"}'; end if;
   insert into ped_interno.mp_pedidos(usuario,meio,plano,centavos,meses,expira)
   values(u,d->>'meio',d->>'plano',(d->>'centavos')::int,(d->>'meses')::int,now()+interval '24 hours') returning * into p;
  end if;
  insert into ped_interno.mp_aceites(pedido,versao,plano,centavos,meses)
   values(p.id,d->>'versao',p.plano,p.centavos,p.meses) on conflict do nothing;
 elsif acao='gerir' then
  if u is null then raise exception 'sem conta'; end if;
  -- O cartão que ainda renova vem antes; depois, a cobrança aprovada mais recente.
  select x.* into p from ped_interno.mp_pedidos x
   where x.usuario=u and x.externo is not null and (x.estado in ('authorized','paused')
    or exists(select 1 from ped_interno.mp_pagamentos a where a.pedido=x.id and a.estado='approved'))
   order by (x.meio='cartao' and x.estado in ('authorized','paused')) desc,
    (select max(a.aprovado) from ped_interno.mp_pagamentos a where a.pedido=x.id and a.estado='approved') desc nulls last limit 1;
  if not found then return null; end if;
  select * into g from ped_interno.mp_pagamentos where pedido=p.id and estado='approved' order by aprovado desc limit 1;
  return to_jsonb(p)-'usuario'||jsonb_build_object('pagamento',g.pagamento,'aprovado',g.aprovado);
 else
  select * into p from ped_interno.mp_pedidos where id=(d->>'id')::uuid for update;
  if not found or (u is not null and p.usuario is distinct from u) then return null; end if;
  if acao='vincular' then
   if p.externo is not null and p.externo<>d->>'externo' then raise exception 'vinculo divergente'; end if;
   update ped_interno.mp_pedidos set externo=d->>'externo',estado=case when estado='criando' then 'pending' else estado end
   where id=p.id returning * into p;
  elsif acao='recusado' and p.externo is null then
   update ped_interno.mp_pedidos set estado='rejected' where id=p.id returning * into p;
  elsif acao='encerrar' then
   update ped_interno.mp_pedidos set estado='cancelled' where id=p.id and estado in ('criando','pending','in_process')
    and not exists(select 1 from ped_interno.mp_pagamentos a where a.pedido=p.id and a.estado='approved');
   if not found then return '{"erro":"pedido_em_andamento"}'; end if;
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

-- Excluir a conta com o cartão renovando deixaria a cobrança sem dono.
create function ped_interno.barrar_exclusao_com_cartao() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from ped_interno.mp_pedidos where usuario=old.id and meio='cartao' and estado in ('authorized','paused'))
  then raise exception using errcode='55000',message='Cancele a renovação do cartão antes de excluir a conta'; end if;
 return old;
end $$;
create trigger ped_barrar_exclusao_com_cartao before delete on auth.users for each row execute function ped_interno.barrar_exclusao_com_cartao();

revoke all on function ped_interno.assinatura_de(uuid),ped_interno.saldo(uuid,text,integer),ped_interno.meu_acesso(uuid),
 ped_interno.barrar_exclusao_com_cartao(),public.ped_meu_acesso(),public.ped_autorizar(text,jsonb),
 public.ped_minha_assinatura(),public.ped_mp_pedido(text,jsonb) from public,anon,authenticated;
grant execute on function public.ped_meu_acesso(),public.ped_autorizar(text,jsonb),public.ped_minha_assinatura() to authenticated;
grant execute on function public.ped_mp_pedido(text,jsonb) to service_role;
commit;
