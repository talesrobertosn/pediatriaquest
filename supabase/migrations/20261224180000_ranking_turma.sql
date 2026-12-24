-- Contas de teste inscritas participam da classificação, sem entrar nos relatórios comerciais.
create or replace function ped_interno.ranking_ordem(semanal boolean)
returns table(usuario uuid, apelido text, total integer, posicao bigint)
language sql stable security definer set search_path = '' as $$
  select r.usuario, r.apelido, case when semanal then t.semana else t.geral end,
    row_number() over (order by case when semanal then t.semana else t.geral end desc, r.desde, r.usuario)
  from ped_interno.ranking_perfis r
  join ped_interno.ranking_pontos t on t.usuario = r.usuario
  join auth.users u on u.id = r.usuario
  where t.geral >= 5 and (not semanal or t.semana > 0)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
    and not exists(select 1 from ped_interno.ranking_ocultos o where o.usuario=r.usuario)
$$;
