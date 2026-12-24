-- Correção de 20261224020000: o Supabase recusa update sem where nas chamadas pela API (safeupdate, erro 21000).
-- O relógio e as chaves do painel respondiam com falha. Só entrou "where id" em três updates de cartas_config, que tem uma linha.
-- As permissões continuam as mesmas: "create or replace" não mexe nelas.
begin;

create or replace function public.ped_cartas_servico(acao text,d jsonb default '{}') returns jsonb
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
  update ped_interno.cartas_config set visto=now() where id;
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

create or replace function public.ped_cartas_admin(acao text default 'estado') returns jsonb
language plpgsql security definer set search_path='' as $$
declare hoje date:=ped_interno.hoje_sp();
begin
 perform ped_interno.so_admin();
 if acao in ('ligar','desligar') then
  update ped_interno.cartas_config set ligado=acao='ligar',mudou_por=auth.uid(),mudou_em=now() where id;
 elsif acao in ('convites_ligar','convites_desligar') then
  update ped_interno.cartas_config set convites=acao='convites_ligar',mudou_por=auth.uid(),mudou_em=now() where id;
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
commit;
