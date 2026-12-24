-- O que faltava ao painel: avisos do Mercado Pago (Financeiro) e a configuração comercial (Ajustes). Do Orto
-- (eventos_pagamento, configuracao_comercial e listar_eventos_pagamento_admin). Aditiva, nasce com as vendas fechadas.
begin;
-- A chave das vendas passa a ficar aqui, onde o painel enxerga. PED_VENDAS_ABERTAS, no servidor, continua como segunda trava.
alter table ped_interno.acesso_config add column vendas_abertas boolean not null default false, add column atualizado timestamptz;
create function ped_interno.config_mudou() returns trigger language plpgsql set search_path='' as $$
begin new.atualizado:=now(); return new; end $$;
create trigger config_mudou before update on ped_interno.acesso_config for each row
 when (old.* is distinct from new.*) execute function ped_interno.config_mudou();

-- Só a compra nova depende da chave: renovar no cartão, cancelar e devolver seguem funcionando com as vendas fechadas.
alter function public.ped_mp_pedido(text,jsonb) set schema ped_interno;
revoke all on function ped_interno.ped_mp_pedido(text,jsonb) from public,anon,authenticated,service_role;
create function public.ped_mp_pedido(acao text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if acao='reservar' and not exists(select 1 from ped_interno.acesso_config where vendas_abertas) then
  return '{"erro":"vendas_fechadas"}';
 end if;
 return ped_interno.ped_mp_pedido(acao,d);
end $$;

-- Um registro por aviso. Guarda tipo, número e resultado: nada do corpo, que pode trazer dado de quem pagou.
create table ped_interno.mp_avisos(
 id text primary key,
 tipo text not null,
 recurso text not null,
 recebido timestamptz not null default now(),
 processado timestamptz,
 situacao text not null default 'pendente' check(situacao in ('processado','ignorado','pendente','erro')),
 erro text,
 pedido uuid references ped_interno.mp_pedidos(id) on delete set null
);
create index on ped_interno.mp_avisos(recebido desc);
alter table ped_interno.mp_avisos enable row level security;
revoke all on ped_interno.mp_avisos from public,anon,authenticated;

create function public.ped_mp_registro(d jsonb) returns void
language sql security definer set search_path='' as $$
 insert into ped_interno.mp_avisos as a(id,tipo,recurso,situacao,processado,erro,pedido)
 values(left(d->>'id',120),left(d->>'tipo',60),left(d->>'recurso',100),d->>'situacao',
  case when d->>'situacao'<>'pendente' then now() end,left(d->>'erro',80),(d->>'pedido')::uuid)
 -- O Mercado Pago repete o aviso até dar certo: o que já foi processado não volta a pendente.
 on conflict(id) do update set situacao=excluded.situacao,processado=excluded.processado,erro=excluded.erro,
  pedido=coalesce(excluded.pedido,a.pedido) where not (a.situacao='processado' and excluded.situacao='pendente')
$$;

create function public.ped_avisos_pagamento_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.recebido desc) from (
  select a.id,a.tipo,a.recurso,a.recebido,a.processado,a.situacao,a.erro,p.usuario::text conta,
   case when p.usuario is not null then ped_interno.nome_de(p.usuario) end nome
  from ped_interno.mp_avisos a left join ped_interno.mp_pedidos p on p.id=a.pedido
  order by a.recebido desc limit 1000) x),'[]');
end $$;
create function public.ped_config_comercial_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return (select jsonb_build_object('pagamentos_ativos',vendas_abertas,'limite_ativo',limite_ativo,
  'limite_diario',case when limite_ativo then questoes end,'atualizado',atualizado) from ped_interno.acesso_config);
end $$;

revoke all on function ped_interno.config_mudou(),public.ped_mp_pedido(text,jsonb),public.ped_mp_registro(jsonb),
 public.ped_avisos_pagamento_admin(),public.ped_config_comercial_admin() from public,anon,authenticated;
grant execute on function public.ped_mp_pedido(text,jsonb),public.ped_mp_registro(jsonb) to service_role;
grant execute on function public.ped_avisos_pagamento_admin(),public.ped_config_comercial_admin() to authenticated;
commit;
