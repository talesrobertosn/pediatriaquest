-- A conta marcada como teste na Ficha (ped_interno.acesso_especial) sai de toda contagem: cadastros, atividade, acerto,
-- crescimento, assinantes, receita e ranking dos alunos. O acesso não muda: segue sem administração e com o limite do gratuito.
-- As funções abaixo são as instaladas, com uma condição a mais. Nada é apagado, e tirar a marca devolve a conta às leituras.
-- Quem marca é a equipe, pela Ficha. Nenhuma conta é citada aqui.
begin;
create function ped_interno.conta_teste(conta uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from ped_interno.acesso_especial e where e.usuario=conta and e.tipo='teste')
$$;
revoke all on function ped_interno.conta_teste(uuid) from public,anon,authenticated;

-- Crescimento: semanas e horas.
create or replace function ped_interno.crescimento_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  segunda date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date;
begin
  if public.ped_sou_admin() is not true then
    raise insufficient_privilege using message='Acesso restrito';
  end if;
  return (
    with contas as (
      select u.id, date_trunc('week', u.created_at at time zone 'America/Sao_Paulo')::date as inicio, p.dados
      from auth.users u left join public.ped_progresso p on p.usuario=u.id
      where u.deleted_at is null and not coalesce(u.is_anonymous,false)
        and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id) and not ped_interno.conta_teste(u.id)
        and not exists(select 1 from ped_interno.fora_publico f where f.usuario=u.id)
    ), brutas as (
      select c.id, c.inicio,
        case when (t.item->>'data') ~ '^[0-9]{1,13}$' then to_timestamp((t.item->>'data')::double precision/1000) end as instante
      from contas c cross join lateral jsonb_array_elements(c.dados->'historico') t(item)
      where t.item->>'id' ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'
    ), respostas as (
      select id, inicio, instante at time zone 'America/Sao_Paulo' as quando from brutas where instante <= now()
    ), estudo as (
      select distinct id, inicio, (quando::date-inicio)/7 as depois from respostas where quando::date>=inicio+7
    ), semanas as (
      select segunda-7*n as inicio from generate_series(1,12) n
    )
    select jsonb_build_object(
      'semanas', coalesce((
        select jsonb_agg(jsonb_build_object('inicio',s.inicio,
          'contas',(select count(*) from contas c where c.inicio=s.inicio),
          'voltaram',(select jsonb_agg(case when s.inicio+7*k+7<=hoje
              then (select count(*) from estudo e where e.inicio=s.inicio and e.depois=k) end order by k)
            from generate_series(1,8) k)) order by s.inicio desc)
        from semanas s where s.inicio>=(select min(inicio) from contas)
      ),'[]'::jsonb),
      -- O site ainda não registra por onde a pessoa chegou.
      'origens','[]'::jsonb,
      'horas', coalesce((
        select jsonb_agg(jsonb_build_object('dia',h.dia,'hora',h.hora,'respostas',h.total) order by h.dia,h.hora)
        from (select extract(dow from quando)::int as dia, extract(hour from quando)::int as hora, count(*) as total
          from respostas group by 1,2) h
      ),'[]'::jsonb))
  );
end;
$$;

create or replace function public.ped_jornada_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 perform ped_interno.so_admin();
 return (
  with contas as materialized (
   select u.id,p.dados from auth.users u left join public.ped_progresso p on p.usuario=u.id
   where u.deleted_at is null and not coalesce(u.is_anonymous,false)
    and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id) and not ped_interno.conta_teste(u.id)
    and not exists(select 1 from ped_interno.fora_publico f where f.usuario=u.id)
  ), respostas as materialized (
   select id,questao,em from (
    select c.id,t.item->>'id' questao,
     case when t.item->>'data'~'^[0-9]{1,13}$' then to_timestamp((t.item->>'data')::double precision/1000) end em
    from contas c cross join lateral jsonb_array_elements(c.dados->'historico') t(item)
    where t.item->>'id'~'^[a-z0-9-]{3,80}:[0-9]{1,4}$') b where em<=now()
  ), questoes as (
   select id,em,row_number() over(partition by id order by em) n from (select id,questao,min(em) em from respostas group by id,questao) q
  ), marcos as (
   select id,min(em) primeira,min(em) filter(where n=10) decima from questoes group by id
  ), fim as (select id,max(em) ultima from respostas group by id
  ), cartoes as (
   select c.id,count(*) total from contas c cross join lateral jsonb_each(
    case when jsonb_typeof(c.dados#>'{flashcards,cartoes}')='object' then c.dados#>'{flashcards,cartoes}' else '{}' end) k
   where jsonb_typeof(k.value->'r')='object' group by c.id
  ), dias as (
   select (em at time zone 'America/Sao_Paulo')::date dia,count(distinct id) pessoas,count(*) respostas from respostas
   where em>=(hoje-89)::timestamp at time zone 'America/Sao_Paulo' group by 1
  )
  select jsonb_build_object(
   'dias',(select jsonb_agg(jsonb_build_object('dia',hoje-n,'pessoas',coalesce(d.pessoas,0),'respostas',coalesce(d.respostas,0)) order by n desc)
    from generate_series(0,89) n left join dias d on d.dia=hoje-n),
   'contas',coalesce((select jsonb_agg(jsonb_build_object('conta',c.id,'primeira',m.primeira,'decima',m.decima,'ultima',f.ultima,
    'cartoes',coalesce(k.total,0))) from contas c left join marcos m using(id) left join fim f using(id) left join cartoes k using(id)
    where m.id is not null or k.id is not null),'[]')));
end $$;

create or replace function public.ped_desempenho_questoes_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((
  with t as (
   select p.usuario,x.item->>'id' questao,x.item->'certa' certa,x.ordem,
    case when x.item->>'data'~'^[0-9]{1,13}$' then (x.item->>'data')::bigint end em
   from public.ped_progresso p join auth.users u on u.id=p.usuario
   cross join lateral jsonb_array_elements(p.dados->'historico') with ordinality x(item,ordem)
   where u.deleted_at is null and x.item->>'id'~'^[a-z0-9-]{3,80}:[0-9]{1,4}$' and x.item->'certa' in ('true','false')
    and not exists(select 1 from ped_interno.administradores a where a.usuario=p.usuario) and not ped_interno.conta_teste(p.usuario)
  ), o as (
   select questao,certa,row_number() over(partition by usuario,questao order by em,ordem) primeira,
    row_number() over(partition by usuario,questao order by em desc,ordem desc) agora from t where em is not null
  )
  select jsonb_agg(to_jsonb(r) order by r.questao) from (
   select questao,count(*) filter(where primeira=1) pessoas,count(*) filter(where primeira=1 and certa='true') acertos,
    count(*) filter(where agora=1 and certa='true') agora from o group by questao) r),'[]');
end $$;

-- Agora e cadastros por dia.
create or replace function public.ped_agora_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 hoje date:=ped_interno.hoje_sp();
 inicio timestamptz:=ped_interno.hoje_sp()::timestamp at time zone 'America/Sao_Paulo';
begin
 perform ped_interno.so_admin();
 return (with contas as (select u.id,u.created_at from auth.users u where u.deleted_at is null
   and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id) and not ped_interno.conta_teste(u.id)),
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

create or replace function ped_interno.dias_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if public.ped_sou_admin() is not true then
    raise insufficient_privilege using message='Acesso restrito';
  end if;
  return (
    with contas as (
      select id,created_at,last_sign_in_at from auth.users
      where deleted_at is null and not coalesce(is_anonymous,false) and not ped_interno.conta_teste(id)
    ), eventos as (
      select id,created_at as instante,true as cadastro from contas
      union all select id,last_sign_in_at,false from contas
      union all select c.id,s.created_at,false from auth.sessions s join contas c on c.id=s.user_id
    ), totais as (
      select (instante at time zone 'America/Sao_Paulo')::date as dia,
        count(*) filter(where cadastro) as cadastros,
        count(distinct id) filter(where not cadastro) as acessos
      from eventos where instante between ((hoje-29)::timestamp at time zone 'America/Sao_Paulo') and now()
      group by 1
    )
    select jsonb_agg(jsonb_build_object('dia',hoje-n,'cadastros',coalesce(t.cadastros,0),
      'acessos',coalesce(t.acessos,0)) order by n desc)
    from generate_series(0,29) n left join totais t on t.dia=hoje-n
  );
end;
$$;

-- Assinantes e receita. A compra continua inteira na Ficha, onde dá para devolver.
create or replace function public.ped_assinantes_admin() returns jsonb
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
  where not ped_interno.conta_teste(p.usuario) and (f.fim is not null or (p.meio='cartao' and p.estado in ('authorized','paused')) or p.estado='rejected'
   or (p.estado in ('pending','in_process') and p.externo is not null and p.expira>now()))) x),'[]');
end $$;

create or replace function public.ped_cobrancas_admin() returns jsonb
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
  from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido left join auth.users u on u.id=p.usuario where not ped_interno.conta_teste(p.usuario)) x),'[]');
end $$;

-- Ranking dos alunos.
create or replace function ped_interno.ranking_ordem(semanal boolean)
returns table(usuario uuid, apelido text, total integer, posicao bigint)
language sql stable security definer set search_path = '' as $$
  select r.usuario, r.apelido, case when semanal then t.semana else t.geral end,
    row_number() over (order by case when semanal then t.semana else t.geral end desc, r.desde, r.usuario)
  from ped_interno.ranking_perfis r
  join ped_interno.ranking_pontos t on t.usuario = r.usuario
  join auth.users u on u.id = r.usuario
  where t.geral >= 5 and not ped_interno.conta_teste(r.usuario) and (not semanal or t.semana > 0)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
$$;

-- A lista de pessoas ganha "teste": a conta aparece com o selo, fora das somas.
create or replace function ped_interno.pessoas_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return coalesce((select jsonb_agg(x.p||jsonb_build_object('teste',ped_interno.conta_teste((x.p->>'id')::uuid)) order by x.n)
  from jsonb_array_elements(ped_interno.estudo_admin('pessoas')) with ordinality x(p,n)),'[]');
end $$;
create or replace function public.ped_estudo_admin(modo text) returns jsonb
language sql stable security invoker set search_path='' as $$
  select case modo when 'dias' then ped_interno.dias_admin() when 'pessoas' then ped_interno.pessoas_admin() else ped_interno.estudo_admin(modo) end
$$;
revoke all on function ped_interno.pessoas_admin() from public,anon,authenticated;
grant execute on function ped_interno.pessoas_admin() to authenticated;
update ped_interno.ranking_estado set atualizado='epoch' where id;
notify pgrst,'reload schema';
commit;
