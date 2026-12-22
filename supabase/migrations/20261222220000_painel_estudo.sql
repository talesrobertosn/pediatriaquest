-- Consultas administrativas. Nenhum texto de nota, resposta livre ou cópia é devolvido.
begin;
create function ped_interno.estudo_admin(modo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if public.ped_sou_admin() is not true then
    raise insufficient_privilege using message='Acesso restrito';
  end if;
  if modo='dias' then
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
  end if;
  if modo is distinct from 'pessoas' then raise exception 'Consulta inválida'; end if;
  return (
    with contas as (
      select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at,
        u.raw_user_meta_data as meta, p.dados, p.dados #> '{pessoal,perfil}' as perfil,
        a.usuario is not null as equipe
      from auth.users u left join public.ped_progresso p on p.usuario=u.id
      left join ped_interno.administradores a on a.usuario=u.id
      where u.deleted_at is null and not coalesce(u.is_anonymous,false)
    ), tentativas as (
      select c.id, t.item->>'id' as questao, t.item->'certa' as certa, t.ordem,
        case when (t.item->>'data') ~ '^[0-9]{1,13}$' then to_timestamp((t.item->>'data')::double precision/1000) end as instante
      from contas c cross join lateral jsonb_array_elements(c.dados->'historico') with ordinality t(item,ordem)
      where t.item->>'id' ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'
    ), registros as (
      select *, (instante at time zone 'America/Sao_Paulo')::date as dia,
        row_number() over(partition by id,questao order by instante,ordem) as vez
      from tentativas where instante <= now()
    ), resumo as (
      select id, count(*) as tentativas, count(*) filter(where vez=1) as questoes,
        count(*) filter(where vez=1 and certa='true') as acertos,
        count(*) filter(where vez=1 and certa in ('true','false')) as corrigidas,
        count(*) filter(where certa='true') as certas,
        count(*) filter(where certa in ('true','false')) as avaliadas,
        count(*) filter(where dia=hoje) as dia, count(*) filter(where dia>=hoje-6) as semana,
        count(distinct dia) as dias,max(instante) as ultima
      from registros group by id
    )
    select coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',c.id,'email',c.email,'nome',left(coalesce(
          nullif(trim(concat_ws(' ',c.meta->>'nome',c.meta->>'sobrenome')),''),
          nullif(trim(c.meta->>'full_name'),''),nullif(trim(c.meta->>'name'),''),
          nullif(trim(c.perfil->>'nome'),'')),120),
        'etapa',left(c.perfil->>'etapa',80),'prova',left(c.perfil->>'prova',80),
        'cadastro',c.created_at,'login',c.last_sign_in_at,'confirmado',c.email_confirmed_at is not null,
        'equipe',c.equipe,'copia',c.dados is not null,'ultima',r.ultima,
        'questoes',coalesce(r.questoes,0),'tentativas',coalesce(r.tentativas,0),
        'acertos',coalesce(r.acertos,0),'corrigidas',coalesce(r.corrigidas,0),
        'certas',coalesce(r.certas,0),'avaliadas',coalesce(r.avaliadas,0),
        'hoje',coalesce(r.dia,0),'semana',coalesce(r.semana,0),'dias',coalesce(r.dias,0)
      ) order by c.created_at desc,c.id) from contas c left join resumo r using(id)
    ),'[]'::jsonb)
  );
end;
$$;
create function public.ped_estudo_admin(modo text) returns jsonb
language sql stable security invoker set search_path = '' as $$ select ped_interno.estudo_admin(modo) $$;
revoke all on function public.ped_estudo_admin(text),ped_interno.estudo_admin(text) from public,anon,authenticated;
grant execute on function public.ped_estudo_admin(text),ped_interno.estudo_admin(text) to authenticated;


-- Aberto corresponde a Novo. Visto continua na fila até a conclusão.
alter table ped_interno.relatos_erro drop constraint relatos_erro_situacao_check,
  add constraint relatos_erro_situacao_check check (situacao in ('aberto','visto','resolvido','descartado'));
create or replace function ped_interno.gerir_relatos(acao text, relato bigint, nova text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if ped_interno.eh_administrador() is not true then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  if acao = 'situacao' then
    update ped_interno.relatos_erro r set situacao = nova, fechado = case when nova in ('resolvido','descartado') then now() end where r.id = relato;
    if not found then raise exception 'Relato inexistente'; end if;
  elsif acao is distinct from 'listar' then
    raise exception 'Ação inválida';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'questao', r.questao, 'tipo', r.tipo, 'texto', r.texto,
      'aceita_visto', true, 'situacao', r.situacao, 'criado', r.criado, 'quem', u.email) order by r.situacao not in ('aberto','visto'), r.id desc), '[]'::jsonb)
    from (select * from ped_interno.relatos_erro t order by t.situacao not in ('aberto','visto'), t.id desc limit 200) r
    left join auth.users u on u.id = r.usuario);
end;
$$;
commit;
