-- Renovação antecipada do Pix, registro de e-mails, avisos de venda, suporte e as leituras de cobrança do painel.
-- Vem depois de 20261224000000. Não liga venda nem limite. Do Orto: 202610110200, 202610151600 e 202610212300.
begin;

-- Os períodos pagos, em ordem. Cada um começa quando o anterior termina: renovar antes não perde nenhum dia.
-- Pagamento devolvido ou contestado sai da conta, e os seguintes se ajustam sozinhos.
create function ped_interno.periodos(u uuid)
returns table(pagamento text,pedido uuid,plano text,meio text,centavos integer,aprovado timestamptz,inicio timestamptz,fim timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare
 r record;
 ate timestamptz;
begin
 for r in select a.pagamento pg,a.aprovado ap,p.* from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido
  where p.usuario=u and a.estado='approved' and a.aprovado<=now() order by a.aprovado,a.pagamento loop
  inicio:=greatest(r.ap,ate); fim:=inicio+make_interval(months=>r.meses); ate:=fim;
  pagamento:=r.pg; pedido:=r.id; plano:=r.plano; meio:=r.meio; centavos:=r.centavos; aprovado:=r.ap;
  return next;
 end loop;
end $$;

-- "ate" é o fim de tudo o que já foi pago. "renovar": Pix nos 7 dias finais. "desistir_resta": o que sobra depois da
-- devolução do último pagamento. Com o cartão renovando, 2 dias de folga para a cobrança nova chegar.
create or replace function ped_interno.assinatura_de(u uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 agora ped_interno.mp_pedidos;
 a record;
 z record;
 cartao boolean:=exists(select 1 from ped_interno.mp_pedidos where usuario=u and meio='cartao' and estado='authorized');
 folga interval:=case when cartao then interval '2 days' else interval '0' end;
begin
 select * into z from ped_interno.periodos(u) x order by x.fim desc limit 1;
 if not found or z.fim+folga<=now() then return null; end if;
 select * into a from ped_interno.periodos(u) x where x.inicio<=now() order by x.fim desc limit 1;
 return jsonb_build_object('ativa',true,'plano',a.plano,'ate',case when z.fim>now() then z.fim else z.fim+folga end,'meio',a.meio,
  'renova',cartao,'desistir_ate',z.aprovado+interval '7 days','desistir_centavos',z.centavos,
  'desistir_resta',case when z.inicio>now() then z.inicio end,
  'renovar',not cartao and a.meio='pix' and z.meio='pix' and z.fim<=now()+interval '7 days','renovar_desde',
   case when not cartao and a.meio='pix' and z.meio='pix' then z.fim-interval '7 days' end);
end $$;

create or replace function public.ped_mp_pedido(acao text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 p ped_interno.mp_pedidos;
 u uuid:=(d->>'usuario')::uuid;
 t timestamptz:=(d->>'atualizado')::timestamptz;
 g ped_interno.mp_pagamentos;
 fim timestamptz;
begin
 if acao='reservar' then
  if u is null then raise exception 'sem conta'; end if;
  if coalesce(d->>'versao','')!~'^[0-9a-z.-]{1,40}$' then raise exception 'sem aceite'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  -- Nos 7 dias finais de um Pix, dá para pagar o período seguinte. Fora disso, um plano em vigor barra outra compra.
  select max(x.fim) into fim from ped_interno.periodos(u) x where x.fim>now();
  if exists(select 1 from ped_interno.mp_pedidos x where x.usuario=u and x.meio='cartao' and x.estado in ('authorized','paused'))
   or fim>now()+interval '7 days'
   or exists(select 1 from ped_interno.periodos(u) x where x.fim>now() and x.meio<>'pix') then return '{"erro":"plano_existente"}'; end if;
  select * into p from ped_interno.mp_pedidos where usuario=u and estado in ('criando','pending','in_process')
   and (meio='cartao' or expira>now()) order by criado desc limit 1;
  if found and (p.meio<>d->>'meio' or p.plano<>d->>'plano' or p.centavos<>(d->>'centavos')::int) then
   -- Sem vínculo, a pessoa nunca recebeu código nem endereço para pagar. O minuto protege a chamada em andamento.
   if p.externo is null and p.criado>now()-interval '1 minute' then return '{"erro":"pedido_em_andamento"}'; end if;
   return to_jsonb(p)-'usuario'||'{"trocar":true}'::jsonb;
  elsif not found then
   if (select count(*) from ped_interno.mp_pedidos where usuario=u and criado>now()-interval '1 hour')>=6
    then return '{"erro":"limite"}'; end if;
   insert into ped_interno.mp_pedidos(usuario,meio,plano,centavos,meses,expira)
   values(u,d->>'meio',d->>'plano',(d->>'centavos')::int,(d->>'meses')::int,now()+interval '24 hours') returning * into p;
  end if;
  insert into ped_interno.mp_aceites(pedido,versao,plano,centavos,meses)
   values(p.id,d->>'versao',p.plano,p.centavos,p.meses) on conflict do nothing;
  -- No cartão, a primeira cobrança espera o Pix acabar.
  if p.meio='cartao' and fim is not null then return to_jsonb(p)-'usuario'||jsonb_build_object('comeca',fim); end if;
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

-- Registro de todo e-mail que o site manda. A chave é única: o mesmo acontecimento nunca vira dois e-mails.
create table ped_interno.emails(
 id uuid primary key default gen_random_uuid(),
 chave text not null unique,
 modelo text not null,
 assunto text not null,
 usuario uuid references auth.users(id) on delete set null,
 equipe boolean not null default false,
 estado text not null default 'enviando' check(estado in ('enviando','enviado','falhou')),
 externo text,
 erro text,
 criado timestamptz not null default now(),
 tentado timestamptz not null default now()
);
create index on ped_interno.emails(criado desc);
create index on ped_interno.emails(usuario,criado desc);
alter table ped_interno.emails enable row level security;
revoke all on ped_interno.emails from public,anon,authenticated;

create function public.ped_correio(acao text,d jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare k text:=d->>'chave';
begin
 if coalesce(length(k),0) not between 3 and 200 then raise exception 'sem chave'; end if;
 if acao='reservar' then
  insert into ped_interno.emails(chave,modelo,assunto,usuario,equipe)
   values(k,d->>'modelo',left(d->>'assunto',200),(d->>'usuario')::uuid,coalesce((d->>'equipe')::boolean,false)) on conflict do nothing;
  if found then return true; end if;
  -- Falhou antes, ou ficou no meio do caminho: tenta de novo. O Resend reconhece a mesma chave por 24 horas.
  update ped_interno.emails set estado='enviando',erro=null,tentado=now() where chave=k
   and (estado='falhou' or (estado='enviando' and tentado<now()-interval '2 minutes' and criado>now()-interval '23 hours'));
  return found;
 elsif acao='enviado' then
  update ped_interno.emails set estado='enviado',externo=left(d->>'externo',100),erro=null where chave=k;
 elsif acao='falhou' then
  update ped_interno.emails set estado='falhou',erro=left(d->>'erro',200) where chave=k and estado<>'enviado';
 else raise exception 'acao'; end if;
 return found;
end $$;

create function ped_interno.nome_de(u uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare m jsonb;
begin
 select raw_user_meta_data into m from auth.users where id=u;
 return left(coalesce(nullif(trim(concat_ws(' ',m->>'nome',m->>'sobrenome')),''),nullif(trim(m->>'full_name'),''),nullif(trim(m->>'name'),'')),120);
end $$;

-- O que os e-mails de cobrança precisam dizer. Só para o serviço. Nunca traz CPF: ele não é guardado.
create function public.ped_mp_aviso(pedido uuid,pagamento text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 p ped_interno.mp_pedidos;
 g ped_interno.mp_pagamentos;
 e text;
begin
 select * into p from ped_interno.mp_pedidos x where x.id=$1;
 if not found then return null; end if;
 select * into g from ped_interno.mp_pagamentos x where x.pagamento=$2 and x.pedido=$1;
 select email into e from auth.users where id=p.usuario;
 return jsonb_build_object('pedido',p.id,'usuario',p.usuario,'nome',ped_interno.nome_de(p.usuario),'email',e,
  'plano',p.plano,'meio',p.meio,'centavos',p.centavos,'situacao',p.estado,'pagamento',g.pagamento,'estado',g.estado,'aprovado',g.aprovado,
  'renovacao',exists(select 1 from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos x on x.id=a.pedido
    where x.usuario=p.usuario and a.pagamento<>g.pagamento and a.aprovado<g.aprovado and a.estado='approved'),
  'ate',(select max(x.fim) from ped_interno.periodos(p.usuario) x where x.fim>now()));
end $$;

-- Quem escreveu ao suporte: nome e situação da assinatura, em uma leitura só.
create function public.ped_suporte_conta(u uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('nome',ped_interno.nome_de(u),'assinatura',ped_interno.assinatura_de(u),
  'ultimo',(select jsonb_build_object('plano',plano,'meio',meio,'estado',estado) from ped_interno.mp_pedidos where usuario=u order by criado desc limit 1))
$$;

-- Leituras do painel (docs/admin/CONTRATO-FONTES.md, itens 1, 2, 4 e 5). Só administrador.
create function ped_interno.so_admin() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if public.ped_sou_admin() is not true then raise insufficient_privilege using message='Acesso restrito'; end if;
end $$;

create function public.ped_assinantes_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.inicio desc) from (
  select p.id::text id,p.usuario::text conta,ped_interno.nome_de(p.usuario) nome,u.email::text email,p.plano,
   case when f.fim>now() then case when p.meio='cartao' and p.estado<>'authorized' then 'cancelada' else 'ativa' end
    when f.fim is null then case when p.estado in ('rejected') then 'recusada' else 'pendente' end
    when p.meio='cartao' and p.estado='authorized' then 'atrasada' else 'vencida' end situacao,
   p.meio,p.centavos,coalesce(f.inicio,p.criado) inicio,f.fim vence,p.meio='cartao' and p.estado='authorized' renova,
   case when p.meio='cartao' and p.estado='cancelled' then p.atualizado end cancelada,null::text motivo
  from ped_interno.mp_pedidos p join auth.users u on u.id=p.usuario
  left join lateral (select min(y.inicio) inicio,max(y.fim) fim from ped_interno.periodos(p.usuario) y where y.pedido=p.id) f on true
  where f.fim is not null or (p.meio='cartao' and p.estado in ('authorized','paused')) or p.estado='rejected'
   or (p.estado in ('pending','in_process') and p.externo is not null and p.expira>now())) x),'[]');
end $$;

create function public.ped_cobrancas_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.criada desc) from (
  select a.pagamento id,p.usuario::text conta,ped_interno.nome_de(p.usuario) nome,u.email::text email,p.plano,p.centavos,
   case when a.estado in ('refunded','charged_back') then p.centavos else 0 end devolvidos,
   case a.estado when 'approved' then 'aprovada' when 'refunded' then 'estornada' when 'charged_back' then 'contestada'
    when 'rejected' then 'recusada' when 'cancelled' then 'recusada' else 'pendente' end situacao,
   p.meio,coalesce(a.aprovado,a.atualizado) criada,a.aprovado paga,
   not exists(select 1 from ped_interno.mp_pagamentos b join ped_interno.mp_pedidos q on q.id=b.pedido
    where q.usuario=p.usuario and b.aprovado<a.aprovado) primeira,null::text motivo
  from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido left join auth.users u on u.id=p.usuario) x),'[]');
end $$;

create function public.ped_emails_admin(modo text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 if modo is null or modo not in ('hoje','historico') then raise invalid_parameter_value using message='Consulta inválida'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.criado desc) from (
  select e.id::text id,e.modelo,e.assunto,case when e.equipe then 'Equipe' else u.email::text end para,e.usuario::text conta,e.criado,
   case e.estado when 'enviando' then 'fila' else e.estado end situacao,e.erro
  from ped_interno.emails e left join auth.users u on u.id=e.usuario
  where modo='historico' or (e.criado at time zone 'America/Sao_Paulo')::date=(now() at time zone 'America/Sao_Paulo')::date
  order by e.criado desc limit 1000) x),'[]');
end $$;

revoke all on function ped_interno.periodos(uuid),ped_interno.assinatura_de(uuid),ped_interno.nome_de(uuid),ped_interno.so_admin(),
 public.ped_mp_pedido(text,jsonb),public.ped_correio(text,jsonb),public.ped_mp_aviso(uuid,text),public.ped_suporte_conta(uuid),
 public.ped_assinantes_admin(),public.ped_cobrancas_admin(),public.ped_emails_admin(text) from public,anon,authenticated;
grant execute on function public.ped_mp_pedido(text,jsonb),public.ped_correio(text,jsonb),public.ped_mp_aviso(uuid,text),
 public.ped_suporte_conta(uuid) to service_role;
grant execute on function public.ped_assinantes_admin(),public.ped_cobrancas_admin(),public.ped_emails_admin(text) to authenticated;
commit;
