-- Cartas do Ped: preferências de e-mail, fatos de cada pessoa, envio do dia com fila e controles do painel.
-- Vem depois de 20261224015000, que traz a chave das vendas. Nasce DESLIGADO: nada sai até um administrador ligar no painel, e o relógio só cuida do
-- que alguém iniciou. A única exceção é o aviso de fim do Pix, que também depende da chave geral.
-- Do Orto: 202610060200, 202610110200, 202610152100, 20261108215621, 20261108225340 e 20261109143037.
-- As regras de quem recebe estão em supabase/functions/_shared/cartas.ts. A instalação está em docs/emails/PED.md.
begin;

create table ped_interno.cartas_config(
 id boolean primary key default true check(id),
 ligado boolean not null default false,
 convites boolean not null default false,
 visto timestamptz,
 mudou_por uuid references auth.users(id) on delete set null,
 mudou_em timestamptz
);
insert into ped_interno.cartas_config default values;

-- Sem linha, valem os padrões: novidades só para quem pediu.
create table ped_interno.preferencias_email(
 usuario uuid primary key references auth.users(id) on delete cascade,
 estudo boolean not null default true,
 conquistas boolean not null default true,
 relatorio boolean not null default true,
 acesso boolean not null default true,
 novidades boolean not null default false,
 atualizado timestamptz not null default now()
);

create table ped_interno.cartas_envios(
 dia date primary key,
 pausado boolean not null default false,
 autor uuid references auth.users(id) on delete set null,
 criado timestamptz not null default now()
);
-- Sem dia: aviso automático de fim do Pix. O texto some depois que o e-mail sai.
create table ped_interno.cartas_fila(
 id uuid primary key default gen_random_uuid(),
 dia date references ped_interno.cartas_envios(dia),
 usuario uuid not null references auth.users(id) on delete cascade,
 chave text not null unique,
 tipo text not null check(tipo ~ '^[a-z0-9_]{3,40}$'),
 versao text not null,
 ref text not null default '',
 assunto text not null check(length(assunto) between 3 and 120),
 corpo text check(length(corpo)<=6000),
 estado text not null default 'pendente' check(estado in ('pendente','processando','enviado','adiado','falhou','incerto')),
 motivo text,
 criado timestamptz not null default now(),
 atualizado timestamptz not null default now(),
 unique(dia,usuario)
);
create index on ped_interno.cartas_fila(usuario,criado desc);
create index on ped_interno.cartas_fila(criado) where estado in ('pendente','processando');

alter table ped_interno.cartas_config enable row level security;
alter table ped_interno.preferencias_email enable row level security;
alter table ped_interno.cartas_envios enable row level security;
alter table ped_interno.cartas_fila enable row level security;
revoke all on ped_interno.cartas_config,ped_interno.preferencias_email,ped_interno.cartas_envios,ped_interno.cartas_fila
 from public,anon,authenticated;

create function ped_interno.hoje_sp() returns date
language sql stable set search_path='' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create function ped_interno.preferencias_de(u uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select to_jsonb(p)-'usuario'-'atualizado' from ped_interno.preferencias_email p where p.usuario=u),
  jsonb_build_object('estudo',true,'conquistas',true,'relatorio',true,'acesso',true,'novidades',false))
$$;
create function ped_interno.mudar_preferencias(u uuid,novas jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if jsonb_typeof(novas) is distinct from 'object' or exists(select 1 from jsonb_each(novas) x
  where x.key not in ('estudo','conquistas','relatorio','acesso','novidades') or jsonb_typeof(x.value)<>'boolean')
  then raise invalid_parameter_value using message='Preferência inválida'; end if;
 insert into ped_interno.preferencias_email(usuario) values(u) on conflict do nothing;
 update ped_interno.preferencias_email p set estudo=coalesce((novas->>'estudo')::boolean,p.estudo),
  conquistas=coalesce((novas->>'conquistas')::boolean,p.conquistas),relatorio=coalesce((novas->>'relatorio')::boolean,p.relatorio),
  acesso=coalesce((novas->>'acesso')::boolean,p.acesso),novidades=coalesce((novas->>'novidades')::boolean,p.novidades),atualizado=now()
  where p.usuario=u;
 return ped_interno.preferencias_de(u);
end $$;
-- A própria pessoa lê (sem argumento) ou muda.
create function public.ped_preferencias_email(novas jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or ped_acesso.atual() is not true then raise insufficient_privilege using message='Entre na sua conta'; end if;
 if novas is null then return ped_interno.preferencias_de(auth.uid()); end if;
 return ped_interno.mudar_preferencias(auth.uid(),novas);
end $$;

-- Só o que o banco sabe de verdade. Registro fora do formato, ou com data no futuro, fica de fora sem derrubar a conta.
create function ped_interno.fatos_da_carta(u uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 c auth.users;
 dados jsonb:='{}';
 h jsonb;
 sub jsonb:=ped_interno.assinatura_de(u);
 z record;
 hoje date:=ped_interno.hoje_sp();
 mes date:=date_trunc('month',ped_interno.hoje_sp()::timestamp)::date;
 estudo jsonb;
 prova text;
 bloqueio text;
begin
 select * into c from auth.users where id=u;
 if not found or c.deleted_at is not null then return null; end if;
 select p.dados into dados from public.ped_progresso p where p.usuario=u;
 h:=case when jsonb_typeof(dados->'historico')='array' then dados->'historico' else '[]'::jsonb end;
 -- A conversão fica dentro do case: o banco pode avaliar os filtros em outra ordem.
 with r as (
  select x->>'id' id,case when jsonb_typeof(x->'certa')='boolean' then (x->>'certa')::boolean end certa,
   case when jsonb_typeof(x->'data')='number' and x->>'data' ~ '^[0-9]{1,13}$' then to_timestamp((x->>'data')::numeric/1000) end quando
  from jsonb_array_elements(h) x where x->>'id' ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'),
 s as (select *,(quando at time zone 'America/Sao_Paulo')::date dia from r where quando<=now())
 select jsonb_build_object('questoes',count(distinct id),'avaliadas',count(certa),'certas',count(*) filter(where certa),
  'primeira',min(dia),'ultima',max(dia),'semana',count(*) filter(where dia>hoje-7),
  'anterior',max(dia) filter(where dia<hoje-1),'retomada',min(dia) filter(where dia>=hoje-1),
  'mes',jsonb_build_object('respostas',count(*) filter(where dia>=mes-interval '1 month' and dia<mes),
   'avaliadas',count(certa) filter(where dia>=mes-interval '1 month' and dia<mes),
   'certas',count(*) filter(where certa and dia>=mes-interval '1 month' and dia<mes),
   'dias',count(distinct dia) filter(where dia>=mes-interval '1 month' and dia<mes),
   'antes',count(*) filter(where dia>=mes-interval '2 months' and dia<mes-interval '1 month')))
 into estudo from s;
 prova:=dados->'ritmo'->>'dataProva';
 if prova !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then prova:=null; end if;
 select * into z from ped_interno.periodos(u) x order by x.fim desc limit 1;
 bloqueio:=case when nullif(trim(c.email),'') is null or c.is_anonymous then 'sem_email'
  when c.email_confirmed_at is null then 'sem_confirmar'
  when c.banned_until>now() then 'suspensa'
  when exists(select 1 from ped_interno.administradores a where a.usuario=u) then 'equipe'
  when exists(select 1 from ped_interno.acesso_especial e where e.usuario=u and e.tipo='teste') then 'teste' end;
 return estudo||jsonb_build_object('id',u,'nome',ped_interno.nome_de(u),'email',c.email,'bloqueio',bloqueio,
  'criada',(c.created_at at time zone 'America/Sao_Paulo')::date,
  'data_prova',prova,
  'cronograma',coalesce(jsonb_typeof(dados->'ritmo'->'folgas')='array' and (dados->'ritmo' ? 'minutos' or dados->'ritmo' ? 'limite'),false),
  'assinante',sub is not null or exists(select 1 from ped_interno.acesso_especial e where e.usuario=u and e.tipo='cortesia' and coalesce(e.ate,'infinity')>now()),
  'acesso',case when z.fim is not null then jsonb_build_object('plano',z.plano,'meio',z.meio,'fim',z.fim,'renova',coalesce((sub->>'renova')::boolean,false)) end,
  'simulado',(select jsonb_build_object('edicao',e.edicao,'titulo',e.titulo,'abre',e.abre_em,'fecha',e.fecha_em,
    'entregue',p.entregue_em is not null,'acertos',p.acertos,'total',p.total)
   from ped_sn.sn_edicoes e left join ped_sn.sn_participacoes p on p.edicao=e.edicao and p.usuario_id=u
   where e.publicado and now() between e.abre_em-interval '2 days' and e.fecha_em+interval '3 days'
    and (p.edicao is not null or exists(select 1 from ped_sn.sn_inscricoes i where i.edicao=e.edicao and i.usuario_id=u))
   order by e.fecha_em desc limit 1),
  'preferencias',ped_interno.preferencias_de(u),'no_envio',exists(select 1 from ped_interno.cartas_fila f where f.usuario=u and f.dia=hoje),
  'cartas',coalesce((select jsonb_agg(jsonb_build_object('tipo',f.tipo,'versao',f.versao,'ref',f.ref,'em',f.atualizado) order by f.atualizado desc)
   from ped_interno.cartas_fila f where f.usuario=u and f.estado in ('enviado','incerto')),'[]'));
end $$;

-- Só o serviço chama. As regras de quem recebe moram na função "cartas"; aqui ficam as travas da fila.
create function public.ped_cartas_servico(acao text,d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 c ped_interno.cartas_config;
 f ped_interno.cartas_fila;
 hoje date:=ped_interno.hoje_sp();
 n integer;
begin
 if acao='pessoas' then
  -- Em páginas: a função pede a seguinte com o último id.
  return coalesce((select jsonb_agg(ped_interno.fatos_da_carta(x.id) order by x.id) from (
   select u.id from auth.users u where u.deleted_at is null and (d->>'apos' is null or u.id>(d->>'apos')::uuid)
    and (d->'quem' is null or d->'quem' ? u.id::text)
    and (coalesce((d->>'pix')::boolean,false) is false or exists(select 1 from ped_interno.mp_pedidos p join ped_interno.mp_pagamentos a on a.pedido=p.id
     where p.usuario=u.id and p.meio='pix' and a.estado='approved' and ped_interno.assinatura_de(u.id)->>'renova'='false'
      and (ped_interno.assinatura_de(u.id)->>'ate')::timestamptz<now()+interval '4 days'))
   order by u.id limit 200) x),'[]');
 elsif acao='config' then
  select * into c from ped_interno.cartas_config;
  return jsonb_build_object('ligado',c.ligado,'convites',c.convites,'visto',c.visto,'vendas',(select vendas_abertas from ped_interno.acesso_config));
 elsif acao='descadastrar' then
  if not exists(select 1 from auth.users where id=(d->>'usuario')::uuid) then return null; end if;
  return ped_interno.mudar_preferencias((d->>'usuario')::uuid,case when d->>'categoria'='tudo'
   then '{"estudo":false,"conquistas":false,"relatorio":false,"acesso":false,"novidades":false}'::jsonb
   else jsonb_build_object(d->>'categoria',false) end);
 end if;

 -- Daqui para baixo, uma chamada por vez: a trava da linha de configuração é a trava da fila inteira.
 select * into c from ped_interno.cartas_config for update;
 if acao='visto' then
  update ped_interno.cartas_config set visto=now();
  return jsonb_build_object('ligado',c.ligado,'convites',c.convites,'vendas',(select vendas_abertas from ped_interno.acesso_config));
 elsif acao='concluir' then
  update ped_interno.cartas_fila set estado=d->>'estado',motivo=left(d->>'motivo',200),atualizado=now(),
   corpo=case when d->>'estado'='enviado' then null else corpo end
   where id=(d->>'id')::uuid and estado='processando';
  return to_jsonb(found);
 end if;
 if not c.ligado then
  if acao='iniciar' then raise exception 'desligado' using errcode='22023'; end if;
  return null;
 end if;
 if acao in ('iniciar','automaticas') then
  if acao='iniciar' then
   if not exists(select 1 from ped_interno.administradores where usuario=(d->>'autor')::uuid) then raise insufficient_privilege; end if;
   -- O mesmo dia recebe mais cenários no mesmo envio. O que está pausado continua pausado.
   insert into ped_interno.cartas_envios(dia,autor) values(hoje,(d->>'autor')::uuid) on conflict do nothing;
  elsif exists(select 1 from jsonb_array_elements(d->'itens') x where x->>'tipo' not in ('pix_3','pix_hoje')) then
   raise exception 'automatica' using errcode='22023';
  end if;
  insert into ped_interno.cartas_fila(dia,usuario,chave,tipo,versao,ref,assunto,corpo)
   select case when acao='iniciar' then hoje end,(x->>'usuario')::uuid,x->>'chave',x->>'tipo',x->>'versao',coalesce(x->>'ref',''),x->>'assunto',x->>'corpo'
   from jsonb_array_elements(d->'itens') x on conflict do nothing;
  get diagnostics n=row_count;
  return to_jsonb(n);
 elsif acao='proximo' then
  -- Parou no meio do caminho: pode ter saído. Não tenta de novo sozinho.
  update ped_interno.cartas_fila set estado='incerto',motivo='sem_confirmacao',atualizado=now()
   where estado='processando' and atualizado<now()-interval '10 minutes';
  update ped_interno.cartas_fila set estado='adiado',motivo='dia_encerrado',atualizado=now()
   where estado='pendente' and coalesce(dia<hoje,criado<now()-interval '3 days');
  update ped_interno.cartas_fila set estado='processando',atualizado=now() where id=(
   select x.id from ped_interno.cartas_fila x left join ped_interno.cartas_envios e on e.dia=x.dia
   where x.estado='pendente' and e.pausado is not true order by x.dia nulls first,x.criado,x.id limit 1 for update of x skip locked)
   returning * into f;
  if f.id is null then return null; end if;
  return to_jsonb(f)||jsonb_build_object('pessoa',ped_interno.fatos_da_carta(f.usuario));
 end if;
 raise exception 'acao' using errcode='22023';
end $$;

-- O painel lê e comanda por aqui. Iniciar um envio passa pela função "cartas", que refaz a seleção.
create function public.ped_cartas_admin(acao text default 'estado') returns jsonb
language plpgsql security definer set search_path='' as $$
declare hoje date:=ped_interno.hoje_sp();
begin
 perform ped_interno.so_admin();
 if acao in ('ligar','desligar') then
  update ped_interno.cartas_config set ligado=acao='ligar',mudou_por=auth.uid(),mudou_em=now();
 elsif acao in ('convites_ligar','convites_desligar') then
  update ped_interno.cartas_config set convites=acao='convites_ligar',mudou_por=auth.uid(),mudou_em=now();
 elsif acao in ('pausar','retomar') then
  update ped_interno.cartas_envios set pausado=acao='pausar' where dia=hoje;
 elsif acao='repetir' then
  -- Só o que falhou com certeza. O que ficou incerto pode ter chegado.
  update ped_interno.cartas_fila set estado='pendente',motivo=null,criado=case when dia is null then now() else criado end,atualizado=now()
   where estado='falhou' and corpo is not null and coalesce(dia=hoje,atualizado>now()-interval '3 days');
 elsif acao is distinct from 'estado' then raise invalid_parameter_value using message='Ação inválida';
 end if;
 return (select jsonb_build_object('ligado',c.ligado,'convites',c.convites,'visto',c.visto,'mudou',c.mudou_em) from ped_interno.cartas_config c)
  ||jsonb_build_object('hoje',hoje,
   'envios',coalesce((select jsonb_agg(to_jsonb(x) order by x.dia desc) from (
    select e.dia,e.pausado,e.criado,(select coalesce(jsonb_object_agg(t.estado,t.n),'{}') from (
     select estado,count(*) n from ped_interno.cartas_fila where dia=e.dia group by estado) t) contagem
    from ped_interno.cartas_envios e order by e.dia desc limit 14) x),'[]'),
   'itens',coalesce((select jsonb_agg(to_jsonb(x) order by x.atualizado desc) from (
    select f.id::text id,f.usuario::text conta,ped_interno.nome_de(f.usuario) nome,f.tipo,f.assunto,f.estado,f.motivo,f.dia is null automatica,f.atualizado
    from ped_interno.cartas_fila f where f.dia=hoje or (f.dia is null and f.atualizado>now()-interval '3 days')
     or (f.estado in ('falhou','incerto') and f.atualizado>now()-interval '7 days') order by f.atualizado desc limit 500) x),'[]'));
end $$;

revoke all on function ped_interno.hoje_sp(),ped_interno.preferencias_de(uuid),ped_interno.mudar_preferencias(uuid,jsonb),
 ped_interno.fatos_da_carta(uuid),public.ped_preferencias_email(jsonb),public.ped_cartas_servico(text,jsonb),public.ped_cartas_admin(text)
 from public,anon,authenticated;
grant execute on function public.ped_preferencias_email(jsonb),public.ped_cartas_admin(text) to authenticated;
grant execute on function public.ped_cartas_servico(text,jsonb) to service_role;
commit;
