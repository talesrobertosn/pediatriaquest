-- Jornada de cada conta, desempenho por questão e nota da equipe nos relatos. Do Orto: jornada_crescimento_admin e
-- estatisticas_questoes_admin. A permanência passa a deixar de fora as contas marcadas em 20261224070000. Nenhum texto de resposta sai daqui.
begin;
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
        and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id)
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

create function public.ped_jornada_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 perform ped_interno.so_admin();
 return (
  with contas as materialized (
   select u.id,p.dados from auth.users u left join public.ped_progresso p on p.usuario=u.id
   where u.deleted_at is null and not coalesce(u.is_anonymous,false)
    and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id)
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

-- "Primeira" é a primeira resposta de cada pessoa à questão; "agora" é a mais recente. Só respostas com correção.
create function public.ped_desempenho_questoes_admin() returns jsonb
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
    and not exists(select 1 from ped_interno.administradores a where a.usuario=p.usuario)
  ), o as (
   select questao,certa,row_number() over(partition by usuario,questao order by em,ordem) primeira,
    row_number() over(partition by usuario,questao order by em desc,ordem desc) agora from t where em is not null
  )
  select jsonb_agg(to_jsonb(r) order by r.questao) from (
   select questao,count(*) filter(where primeira=1) pessoas,count(*) filter(where primeira=1 and certa='true') acertos,
    count(*) filter(where agora=1 and certa='true') agora from o group by questao) r),'[]');
end $$;

create table ped_interno.relatos_notas(
 relato bigint primary key references ped_interno.relatos_erro(id) on delete cascade,
 nota text not null check(char_length(nota) between 1 and 500),
 mudou timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null
);
alter table ped_interno.relatos_notas enable row level security;
revoke all on ped_interno.relatos_notas from public,anon,authenticated;
-- Nota interna: quem relatou não vê. Texto vazio apaga.
create function public.ped_relatos_notas_admin(relato bigint default null,nota text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
declare limpa text:=btrim(coalesce($2,''));
begin
 perform ped_interno.so_admin();
 if $1 is not null then
  if limpa='' then delete from ped_interno.relatos_notas x where x.relato=$1;
  else insert into ped_interno.relatos_notas(relato,nota,autor) values($1,limpa,auth.uid())
   on conflict(relato) do update set nota=excluded.nota,mudou=now(),autor=excluded.autor;
  end if;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('relato',x.relato,'nota',x.nota,'mudou',x.mudou) order by x.mudou desc) from ped_interno.relatos_notas x),'[]');
end $$;
revoke all on function public.ped_jornada_admin(),public.ped_desempenho_questoes_admin(),public.ped_relatos_notas_admin(bigint,text) from public,anon,authenticated;
grant execute on function public.ped_jornada_admin(),public.ped_desempenho_questoes_admin(),public.ped_relatos_notas_admin(bigint,text) to authenticated;
commit;
