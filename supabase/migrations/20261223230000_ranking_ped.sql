-- Ranking entre alunos (do Orto: 202609212300_ranking_publico.sql, 202609221200_ranking_periodo.sql e 202610212330_ranking_cache.sql).
--   ped_interno.ranking_perfis: quem ESCOLHEU aparecer, com o apelido. Sem linha aqui, a pessoa não entra na lista.
--   ped_interno.ranking_pontos: o total de cada participante, refeito no máximo a cada 10 minutos.
--   public.ped_ranking(periodo): os 100 primeiros e a posição de quem pergunta. 'geral' ou 'semana' (últimos 7 dias).
--   public.ped_ranking_participar(participa, apelido): entrar, trocar o apelido ou sair.
-- Conta questões DIFERENTES com resposta corrigida, lidas de public.ped_progresso. Refazer a mesma não soma. Sai daqui só o
-- apelido e o total: nem usuário, nem e-mail, nem nome do cadastro. O histórico vem do navegador, então o total é declarado
-- pela conta, como no Orto: serve de motivação e não deve valer prêmio.
begin;

create table ped_interno.ranking_perfis (
  usuario uuid primary key references auth.users(id) on delete cascade,
  apelido text not null check (apelido ~ '^[[:alnum:]À-ÖØ-öø-ÿ][[:alnum:]À-ÖØ-öø-ÿ .''-]{0,22}[[:alnum:]À-ÖØ-öø-ÿ.]$'),
  desde timestamptz not null default now()
);
create unique index ranking_perfis_apelido on ped_interno.ranking_perfis (lower(apelido));
create table ped_interno.ranking_pontos (
  usuario uuid primary key references ped_interno.ranking_perfis(usuario) on delete cascade,
  geral integer not null,
  semana integer not null
);
create table ped_interno.ranking_estado (
  id boolean primary key default true check (id),
  atualizado timestamptz not null default 'epoch'
);
insert into ped_interno.ranking_estado default values;
alter table ped_interno.ranking_perfis enable row level security;
alter table ped_interno.ranking_pontos enable row level security;
alter table ped_interno.ranking_estado enable row level security;
revoke all on ped_interno.ranking_perfis, ped_interno.ranking_pontos, ped_interno.ranking_estado from public, anon, authenticated;

-- Um registro fora do formato, ou com data no futuro, fica de fora sem derrubar a conta.
create function ped_interno.ranking_contar(dados jsonb, out geral integer, out semana integer)
language sql stable set search_path = '' as $$
  select count(distinct t.item ->> 'id')::integer,
    (count(distinct t.item ->> 'id') filter (where (t.item ->> 'data')::numeric >= extract(epoch from now() - interval '7 days') * 1000))::integer
  from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(dados -> 'historico') = 'array' then dados -> 'historico' else '[]'::jsonb end) as t(item)
  where case when pg_catalog.jsonb_typeof(t.item) = 'object' and pg_catalog.jsonb_typeof(t.item -> 'data') = 'number' then
    t.item ->> 'id' ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'
    and pg_catalog.jsonb_typeof(t.item -> 'certa') = 'boolean'
    and (t.item ->> 'data')::numeric <= extract(epoch from now() + interval '1 day') * 1000
  else false end
$$;

create function ped_interno.ranking_atualizar() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select e.atualizado from ped_interno.ranking_estado e where e.id) > now() - interval '10 minutes' then return; end if;
  -- Quem chega enquanto outra pessoa recalcula usa a lista anterior.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtext('ped_ranking')) then return; end if;
  insert into ped_interno.ranking_pontos (usuario, geral, semana)
  select r.usuario, coalesce(c.geral, 0), coalesce(c.semana, 0)
  from ped_interno.ranking_perfis r
  left join public.ped_progresso p on p.usuario = r.usuario
  left join lateral ped_interno.ranking_contar(p.dados) c on true
  on conflict (usuario) do update set geral = excluded.geral, semana = excluded.semana;
  update ped_interno.ranking_estado set atualizado = now() where id;
end;
$$;

create function ped_interno.ranking(periodo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  eu constant uuid := auth.uid();
  minimo constant integer := 5;  -- questões diferentes para entrar na lista
  gente constant integer := 3;    -- participantes para a lista aparecer
  semanal constant boolean := periodo = 'semana';
  saida jsonb;
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para ver o ranking';
  end if;
  if periodo is null or periodo not in ('geral', 'semana') then
    raise invalid_parameter_value using message = 'Período inválido';
  end if;
  perform ped_interno.ranking_atualizar();
  with ordem as (
    select r.usuario, r.apelido, case when semanal then t.semana else t.geral end as total,
      row_number() over (order by case when semanal then t.semana else t.geral end desc, r.desde, r.usuario) as posicao
    from ped_interno.ranking_perfis r
    join ped_interno.ranking_pontos t on t.usuario = r.usuario
    join auth.users u on u.id = r.usuario
    where t.geral >= minimo and (not semanal or t.semana > 0)
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
  ), resumo as (select count(*) as n from ordem)
  select jsonb_build_object(
    'minimo', minimo, 'gente', gente, 'participantes', s.n,
    'atualizado', (select e.atualizado from ped_interno.ranking_estado e where e.id),
    'lista', case when s.n < gente then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('posicao', o.posicao, 'apelido', o.apelido, 'total', o.total, 'voce', o.usuario = eu) order by o.posicao), '[]'::jsonb)
      from ordem o where o.posicao <= 100) end,
    'voce', jsonb_build_object(
      'apelido', (select r.apelido from ped_interno.ranking_perfis r where r.usuario = eu),
      'posicao', case when s.n >= gente then (select o.posicao from ordem o where o.usuario = eu) end,
      'geral', coalesce((select c.geral from public.ped_progresso p, ped_interno.ranking_contar(p.dados) c where p.usuario = eu), 0),
      'semana', coalesce((select c.semana from public.ped_progresso p, ped_interno.ranking_contar(p.dados) c where p.usuario = eu), 0))
  ) into saida from resumo s;
  return saida;
end;
$$;

create function ped_interno.ranking_participar(participa boolean, apelido text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  eu constant uuid := auth.uid();
  nome constant text := pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(ranking_participar.apelido, '')), '\s+', ' ', 'g');
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para participar';
  end if;
  if participa is not true then
    delete from ped_interno.ranking_perfis r where r.usuario = eu;
    return false;
  end if;
  insert into ped_interno.ranking_perfis as r (usuario, apelido) values (eu, nome)
  on conflict (usuario) do update set apelido = excluded.apelido;
  -- Quem entra agora já conta, sem esperar a próxima atualização da lista.
  insert into ped_interno.ranking_pontos (usuario, geral, semana)
  select eu, coalesce(c.geral, 0), coalesce(c.semana, 0)
  from (select 1) base
  left join public.ped_progresso p on p.usuario = eu
  left join lateral ped_interno.ranking_contar(p.dados) c on true
  on conflict (usuario) do update set geral = excluded.geral, semana = excluded.semana;
  return true;
end;
$$;

create function public.ped_ranking(periodo text default 'geral') returns jsonb
language sql volatile security invoker set search_path = '' as $$ select ped_interno.ranking(periodo) $$;
create function public.ped_ranking_participar(participa boolean, apelido text default null) returns boolean
language sql volatile security invoker set search_path = '' as $$ select ped_interno.ranking_participar(participa, apelido) $$;

revoke all on function ped_interno.ranking_contar(jsonb), ped_interno.ranking_atualizar(), ped_interno.ranking(text),
  ped_interno.ranking_participar(boolean, text), public.ped_ranking(text), public.ped_ranking_participar(boolean, text)
  from public, anon, authenticated;
grant execute on function ped_interno.ranking(text), ped_interno.ranking_participar(boolean, text),
  public.ped_ranking(text), public.ped_ranking_participar(boolean, text) to authenticated;
commit;
