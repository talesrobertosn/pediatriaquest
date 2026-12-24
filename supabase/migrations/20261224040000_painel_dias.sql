-- A versão instalada de ped_interno.estudo_admin não conhece o modo "dias", e a parte Agora do painel falhava com P0001.
-- Ela fica como está, porque atende outros modos. A consulta dos dias entra ao lado e a função pública escolhe entre as duas.
begin;
create function ped_interno.dias_admin() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if public.ped_sou_admin() is not true then
    raise insufficient_privilege using message='Acesso restrito';
  end if;
  return (
    with contas as (
      select id,created_at,last_sign_in_at from auth.users
      where deleted_at is null and not coalesce(is_anonymous,false)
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
create or replace function public.ped_estudo_admin(modo text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when modo='dias' then ped_interno.dias_admin() else ped_interno.estudo_admin(modo) end
$$;
revoke all on function ped_interno.dias_admin() from public,anon,authenticated;
grant execute on function ped_interno.dias_admin() to authenticated;
commit;
