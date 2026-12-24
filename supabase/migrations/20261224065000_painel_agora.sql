-- O dia de hoje, os sinais de cada conta e a conferência dos avisos do Mercado Pago. Do Orto: painel_agora_admin,
-- listar_decisoes_eventos_admin, registrar_decisao_evento_admin e auditoria_pagamentos_admin. Vem depois de 20261224064000.
begin;

-- Hoje contra ontem até a mesma hora, a curva por hora e quem estudou. A equipe fica de fora.
create function public.ped_agora_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 hoje date:=ped_interno.hoje_sp();
 inicio timestamptz:=ped_interno.hoje_sp()::timestamp at time zone 'America/Sao_Paulo';
begin
 perform ped_interno.so_admin();
 return (with contas as (select u.id,u.created_at from auth.users u where u.deleted_at is null
   and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id)),
  r as materialized (select c.id conta,x.id questao,x.certa,x.quando,(x.quando at time zone 'America/Sao_Paulo') local
   from contas c join public.ped_progresso p on p.usuario=c.id
   cross join lateral ped_interno.respostas_de(c.id) x where x.quando>=inicio-interval '7 days'),
  pessoas as (select conta,min(quando) inicio,max(quando) fim,count(*) respostas,count(distinct questao) questoes,count(certa) avaliadas,
   count(*) filter(where certa) certas from r where local::date=hoje group by conta)
 select jsonb_build_object('dia',hoje,
  'horas',(select jsonb_agg(jsonb_build_object('hora',g,'hoje',(select count(*) from r where local::date=hoje and extract(hour from local)=g),
    'ontem',(select count(*) from r where local::date=hoje-1 and extract(hour from local)=g),
    'semana',(select count(*) from r where local::date<hoje and extract(hour from local)=g)) order by g) from generate_series(0,23) g),
  'ontem',jsonb_build_object('estudaram',(select count(distinct conta) from r where local::date=hoje-1 and quando<=now()-interval '1 day'),
   'respostas',(select count(*) from r where local::date=hoje-1 and quando<=now()-interval '1 day'),
   'cadastros',(select count(*) from contas where created_at>=inicio-interval '1 day' and created_at<=now()-interval '1 day')),
  'estudaram',(select coalesce(jsonb_agg(to_jsonb(p) order by p.fim desc),'[]') from pessoas p)));
end $$;

-- Uma linha por conta: plano, cortesia, limite de hoje, compra aberta e ritmo. Junta com a lista de pessoas que o painel já tem.
create function public.ped_sinais_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare k ped_interno.acesso_config;
begin
 perform ped_interno.so_admin();
 select * into k from ped_interno.acesso_config;
 return coalesce((select jsonb_agg(jsonb_build_object('conta',u.id,'plano',s.a->>'plano','ate',s.a->>'ate','renova',coalesce((s.a->>'renova')::boolean,false),
   -- Já pagou e hoje não tem plano: quando acabou.
   'venceu',case when s.a is null then (select max(f.fim) from ped_interno.periodos(u.id) f) end,
   'especial',e.tipo,'especial_ate',e.ate,'visto',v.visto,'oculto',o.usuario is not null,
   'usadas',coalesce(j.usadas,0),'bateu',coalesce(j.usadas>=k.questoes and (k.limite_ativo or e.tipo='teste'),false),
   'compra',c.criado,'compra_meio',c.meio,'compra_plano',c.plano,'compra_centavos',c.centavos,'compra_estado',c.estado,'compra_expira',c.expira,
   'semana',coalesce(q.semana,0),'anterior',coalesce(q.anterior,0),'mes',coalesce(q.mes,0)) order by u.created_at desc)
  from auth.users u
  left join ped_interno.acesso_especial e on e.usuario=u.id and coalesce(e.ate,'infinity')>now()
  left join ped_interno.presenca v on v.usuario=u.id
  left join ped_interno.ranking_ocultos o on o.usuario=u.id
  left join ped_interno.acesso_janela j on j.usuario=u.id and j.tipo='questao' and j.inicio>now()-interval '24 hours'
  left join lateral (select case when exists(select 1 from ped_interno.mp_pedidos p where p.usuario=u.id) then ped_interno.assinatura_de(u.id) end a) s on true
  -- A última compra que não chegou a ser paga, nos últimos 30 dias.
  left join lateral (select p.* from ped_interno.mp_pedidos p where p.usuario=u.id and p.criado>now()-interval '30 days'
   and not exists(select 1 from ped_interno.mp_pagamentos g where g.pedido=p.id and g.estado in ('approved','refunded','charged_back'))
   and p.estado<>'authorized' order by p.criado desc limit 1) c on true
  -- O ritmo só interessa em quem tem acesso pago: é ele que entra no aviso de risco.
  left join lateral (select count(distinct x.id) filter(where x.quando>now()-interval '7 days') semana,
    count(distinct x.id) filter(where x.quando<=now()-interval '7 days' and x.quando>now()-interval '14 days') anterior,
    count(distinct x.id) filter(where x.quando>now()-interval '30 days') mes
   from ped_interno.respostas_de(u.id) x where s.a is not null) q on true
  where u.deleted_at is null),'[]');
end $$;

-- A decisão sobre um aviso com erro, com nota. Cada uma fica no histórico. Uma falha mais nova que a decisão volta para a fila.
create table ped_interno.mp_avisos_decisoes(
 id bigint generated always as identity primary key,
 aviso text not null references ped_interno.mp_avisos(id) on delete cascade,
 decisao text not null check(decisao in ('conferido','ignorado','reaberto')),
 nota text,
 autor uuid references auth.users(id) on delete set null,
 quando timestamptz not null default now()
);
create index on ped_interno.mp_avisos_decisoes(aviso,id desc);
create index on ped_interno.mp_avisos_decisoes(autor);
alter table ped_interno.mp_avisos_decisoes enable row level security;
revoke all on ped_interno.mp_avisos_decisoes from public,anon,authenticated;

create function public.ped_avisos_decisoes_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'aviso',x.aviso,'decisao',x.decisao,'nota',x.nota,'quando',x.quando,
   'autor',case when x.autor is not null then coalesce(ped_interno.nome_de(x.autor),(select split_part(u.email,'@',1) from auth.users u where u.id=x.autor)) end) order by x.id desc)
  from (select * from ped_interno.mp_avisos_decisoes order by id desc limit 1000) x),'[]');
end $$;
create function public.ped_aviso_decidir_admin(aviso text,decisao text,nota text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n text:=nullif(btrim($3),'');
begin
 perform ped_interno.so_admin();
 if $2 is null or $2 not in ('conferido','ignorado','reaberto') then raise invalid_parameter_value using message='Decisão inválida'; end if;
 if length(n)>1000 then return '{"erro":"Use até 1.000 letras na nota."}'; end if;
 if $2='ignorado' and n is null then return '{"erro":"Escreva por que este aviso pode ser ignorado."}'; end if;
 if not exists(select 1 from ped_interno.mp_avisos a where a.id=$1) then return '{"erro":"Este aviso não existe mais."}'; end if;
 insert into ped_interno.mp_avisos_decisoes(aviso,decisao,nota,autor) values($1,$2,n,auth.uid());
 return '{"ok":true}';
end $$;

-- O que não fecha entre pagamento e acesso. Vazio quer dizer que está tudo de acordo.
create function public.ped_auditoria_pagamentos_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.em desc nulls last) from (
  select 'dois_cartoes' tipo,p.usuario::text conta,ped_interno.nome_de(p.usuario) nome,null::text referencia,max(p.criado) em
   from ped_interno.mp_pedidos p where p.usuario is not null and p.meio='cartao' and p.estado='authorized' group by p.usuario having count(*)>1
  union all
  select 'cartao_sem_pagamento',p.usuario::text,ped_interno.nome_de(p.usuario),p.id::text,p.criado
   from ped_interno.mp_pedidos p where p.usuario is not null and p.meio='cartao' and p.estado='authorized' and coalesce(p.atualizado,p.criado)<now()-interval '2 days'
   and not exists(select 1 from ped_interno.periodos(p.usuario) f where f.fim>now()-interval '2 days')
  union all
  select 'pago_em_dobro',p.usuario::text,ped_interno.nome_de(p.usuario),max(a.pagamento),max(a.aprovado)
   from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido where p.usuario is not null and a.estado='approved'
   group by p.usuario,p.plano,(a.aprovado at time zone 'America/Sao_Paulo')::date having count(*)>1
  union all
  select 'aviso_parado',p.usuario::text,case when p.usuario is not null then ped_interno.nome_de(p.usuario) end,v.id,v.recebido
   from ped_interno.mp_avisos v left join ped_interno.mp_pedidos p on p.id=v.pedido where v.situacao='pendente' and v.recebido<now()-interval '1 hour'
  union all
  select 'pago_sem_conta',null,null,a.pagamento,a.aprovado
   from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido where p.usuario is null and a.estado='approved' and a.aprovado>now()-interval '60 days') x),'[]');
end $$;

revoke all on function public.ped_agora_admin(),public.ped_sinais_admin(),public.ped_avisos_decisoes_admin(),
 public.ped_aviso_decidir_admin(text,text,text),public.ped_auditoria_pagamentos_admin() from public,anon,authenticated;
grant execute on function public.ped_agora_admin(),public.ped_sinais_admin(),public.ped_avisos_decisoes_admin(),
 public.ped_aviso_decidir_admin(text,text,text),public.ped_auditoria_pagamentos_admin() to authenticated;
commit;
