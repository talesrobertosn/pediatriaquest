-- Duas leituras do painel: permanência e horários, e uso do servidor. Só contagens; nenhum dado de pessoa sai daqui.
-- Contrato em docs/admin/CONTRATO-FONTES.md, itens 6 e 7. Não altera tabelas nem dados.
begin;
create function ped_interno.crescimento_admin() returns jsonb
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

create function ped_interno.uso_supabase_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.ped_sou_admin() is not true then
    raise insufficient_privilege using message='Acesso restrito';
  end if;
  return (
    with contas as (
      select last_sign_in_at from auth.users where deleted_at is null and not coalesce(is_anonymous,false)
    ), arquivos as (
      select bucket_id, count(*) as total,
        coalesce(sum(case when metadata->>'size' ~ '^[0-9]{1,15}$' then (metadata->>'size')::bigint end),0)::bigint as bytes
      from storage.objects group by bucket_id
    ), tabelas as (
      select t.schemaname||'.'||t.relname as nome, pg_catalog.pg_total_relation_size(t.relid) as bytes, t.n_live_tup as linhas
      from pg_catalog.pg_stat_all_tables t
      where t.schemaname not in ('pg_catalog','information_schema','pg_toast')
      order by 2 desc, 1 limit 10
    )
    select jsonb_build_object('medido',now(),
      'banco_bytes',pg_catalog.pg_database_size(pg_catalog.current_database()),
      'arquivos_bytes',(select coalesce(sum(bytes),0)::bigint from arquivos),
      'contas',(select count(*) from contas),
      'ativas_30_dias',(select count(*) from contas where last_sign_in_at>=now()-interval '30 days'),
      -- O banco não conhece o plano contratado. A tela mostra o uso sem porcentagem.
      'limites',jsonb_build_object('banco_bytes',null,'arquivos_bytes',null,'ativas',null),
      'tabelas',coalesce((select jsonb_agg(jsonb_build_object('nome',nome,'bytes',bytes,'linhas',linhas) order by bytes desc,nome) from tabelas),'[]'::jsonb),
      'baldes',coalesce((select jsonb_agg(jsonb_build_object('nome',b.id,'arquivos',coalesce(a.total,0),'bytes',coalesce(a.bytes,0)) order by coalesce(a.bytes,0) desc,b.id)
        from storage.buckets b left join arquivos a on a.bucket_id=b.id),'[]'::jsonb))
  );
end;
$$;

create function public.ped_crescimento_admin() returns jsonb
language sql stable security invoker set search_path = '' as $$ select ped_interno.crescimento_admin() $$;
create function public.ped_uso_supabase_admin() returns jsonb
language sql stable security invoker set search_path = '' as $$ select ped_interno.uso_supabase_admin() $$;
revoke all on function public.ped_crescimento_admin(),ped_interno.crescimento_admin(),
  public.ped_uso_supabase_admin(),ped_interno.uso_supabase_admin() from public,anon,authenticated;
grant execute on function public.ped_crescimento_admin(),ped_interno.crescimento_admin(),
  public.ped_uso_supabase_admin(),ped_interno.uso_supabase_admin() to authenticated;
commit;
