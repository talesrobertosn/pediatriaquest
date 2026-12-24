-- Ranking completo (do Orto: 202609280001, 202609280100, 202610021900, 202610070300 e 202610110300). Soma a 20261223230000.
--   Setas: ped_interno.ranking_dias guarda a posição de cada participante por dia (30 dias) e a lista diz quanto mudou.
--   Sequência e emblemas: só de quem liga em ped_ranking_vitrine. A sequência sai de public.ped_progresso; os emblemas são
--   conferidos no navegador, como no Orto, então o servidor só guarda até três números.
--   Visitante: ped_ranking_visitante mostra as 50 primeiras posições com as iniciais, sem emblemas nem sequência.
-- ped_ranking e ped_ranking_participar mantêm a assinatura e tudo o que já devolviam. Só há acréscimo.
begin;

alter table ped_interno.ranking_perfis
  add column emblemas integer[] not null default '{}' check (cardinality(emblemas) <= 3 and emblemas <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48]),
  add column mostra_dias boolean not null default false;
alter table ped_interno.ranking_pontos
  add column dias integer not null default 0,
  add column dias_ate date;
-- Sair do ranking apaga também o histórico de posições.
create table ped_interno.ranking_dias (
  dia date not null,
  periodo text not null check (periodo in ('geral', 'semana')),
  usuario uuid not null references ped_interno.ranking_perfis(usuario) on delete cascade,
  posicao bigint not null,
  primary key (usuario, periodo, dia)
);
create index ranking_dias_dia on ped_interno.ranking_dias (periodo, dia);
alter table ped_interno.ranking_dias enable row level security;
revoke all on ped_interno.ranking_dias from public, anon, authenticated;

-- Dias seguidos com pelo menos 5 respostas, no dia de São Paulo, até hoje ou ontem (src/estado/streak.ts).
create function ped_interno.ranking_sequencia(dados jsonb, out dias integer, out ate date)
language sql stable set search_path = '' as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  respostas as materialized (
    select (t.item ->> 'data')::numeric as em
    from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(dados -> 'historico') = 'array' then dados -> 'historico' else '[]'::jsonb end) as t(item)
    where case when pg_catalog.jsonb_typeof(t.item) = 'object' and pg_catalog.jsonb_typeof(t.item -> 'data') = 'number' then
      pg_catalog.btrim(coalesce(t.item ->> 'resposta', '')) <> ''
      and (t.item ->> 'data')::numeric between 1 and extract(epoch from now()) * 1000
    else false end
  ), ativos as (
    select (pg_catalog.to_timestamp((r.em / 1000)::double precision) at time zone 'America/Sao_Paulo')::date as dia
    from respostas r group by 1 having count(*) >= 5
  ), blocos as (
    select a.dia, a.dia + (row_number() over (order by a.dia desc))::integer as bloco from ativos a
  ), ultima as (
    select count(*)::integer as n, max(b.dia) as fim from blocos b group by b.bloco order by max(b.dia) desc limit 1
  )
  select coalesce(max(u.n), 0), max(u.fim) from ultima u, hoje h where u.fim >= h.d - 1
$$;

create function ped_interno.ranking_ordem(semanal boolean)
returns table(usuario uuid, apelido text, total integer, posicao bigint)
language sql stable security definer set search_path = '' as $$
  select r.usuario, r.apelido, case when semanal then t.semana else t.geral end,
    row_number() over (order by case when semanal then t.semana else t.geral end desc, r.desde, r.usuario)
  from ped_interno.ranking_perfis r
  join ped_interno.ranking_pontos t on t.usuario = r.usuario
  join auth.users u on u.id = r.usuario
  where t.geral >= 5 and (not semanal or t.semana > 0)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
$$;

create or replace function ped_interno.ranking_atualizar() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  hoje constant date := (now() at time zone 'America/Sao_Paulo')::date;
  qual text;
begin
  if (select e.atualizado from ped_interno.ranking_estado e where e.id) > now() - interval '10 minutes' then return; end if;
  -- Quem chega enquanto outra pessoa recalcula usa a lista anterior.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtext('ped_ranking')) then return; end if;
  insert into ped_interno.ranking_pontos (usuario, geral, semana, dias, dias_ate)
  select r.usuario, coalesce(c.geral, 0), coalesce(c.semana, 0), coalesce(s.dias, 0), s.ate
  from ped_interno.ranking_perfis r
  left join public.ped_progresso p on p.usuario = r.usuario
  left join lateral ped_interno.ranking_contar(p.dados) c on true
  left join lateral (select q.dias, q.ate from ped_interno.ranking_sequencia(case when r.mostra_dias then p.dados end) q) s on true
  on conflict (usuario) do update set geral = excluded.geral, semana = excluded.semana, dias = excluded.dias, dias_ate = excluded.dias_ate;
  foreach qual in array array['geral', 'semana'] loop
    insert into ped_interno.ranking_dias as d (dia, periodo, usuario, posicao)
    select hoje, qual, o.usuario, o.posicao from ped_interno.ranking_ordem(qual = 'semana') o
    on conflict (usuario, periodo, dia) do update set posicao = excluded.posicao;
  end loop;
  delete from ped_interno.ranking_dias d where d.dia < hoje - 30;
  update ped_interno.ranking_estado set atualizado = now() where id;
end;
$$;

-- As cem primeiras linhas e a de quem pergunta. "dia" compara com o último dia registrado antes de hoje, "semana" com o
-- registro mais antigo dos últimos 7 dias. Positivo é subida.
create function ped_interno.ranking_linhas(periodo text, eu uuid)
returns table(posicao bigint, participantes bigint, minha boolean, linha jsonb)
language sql stable security definer set search_path = '' as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  ordem as (select o.*, count(*) over () as n from ped_interno.ranking_ordem(ranking_linhas.periodo = 'semana') o),
  antes as (select exists (select 1 from ped_interno.ranking_dias h, hoje where h.periodo = ranking_linhas.periodo and h.dia < hoje.d) as ha)
  select o.posicao, o.n, coalesce(o.usuario = ranking_linhas.eu, false), jsonb_build_object(
    'posicao', o.posicao, 'apelido', o.apelido, 'total', o.total, 'voce', coalesce(o.usuario = ranking_linhas.eu, false),
    'dia', ontem.posicao - o.posicao, 'semana', semana.posicao - o.posicao, 'desde', ontem.dia,
    'novo', antes.ha and ontem.dia is null,
    'emblemas', to_jsonb(r.emblemas),
    'dias', case when r.mostra_dias and t.dias_ate >= hoje.d - 1 then t.dias else 0 end)
  from ordem o
  cross join hoje cross join antes
  join ped_interno.ranking_perfis r on r.usuario = o.usuario
  join ped_interno.ranking_pontos t on t.usuario = o.usuario
  left join lateral (
    select h.posicao, h.dia from ped_interno.ranking_dias h
    where h.usuario = o.usuario and h.periodo = ranking_linhas.periodo and h.dia < hoje.d
    order by h.dia desc limit 1
  ) ontem on true
  left join lateral (
    select h.posicao from ped_interno.ranking_dias h
    where h.usuario = o.usuario and h.periodo = ranking_linhas.periodo and h.dia < hoje.d and h.dia >= hoje.d - 7
    order by h.dia limit 1
  ) semana on true
  where o.posicao <= 100 or o.usuario = ranking_linhas.eu
$$;

create or replace function ped_interno.ranking(periodo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  eu constant uuid := auth.uid();
  minimo constant integer := 5;  -- questões diferentes para entrar na lista (o mesmo de ranking_ordem)
  gente constant integer := 3;    -- participantes para a lista aparecer
  n bigint; todas jsonb; minha jsonb; saida jsonb;
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para ver o ranking';
  end if;
  if periodo is null or periodo not in ('geral', 'semana') then
    raise invalid_parameter_value using message = 'Período inválido';
  end if;
  perform ped_interno.ranking_atualizar();
  select coalesce(max(l.participantes), 0), coalesce(jsonb_agg(l.linha order by l.posicao) filter (where l.posicao <= 100), '[]'::jsonb),
    (jsonb_agg(l.linha) filter (where l.minha)) -> 0
  into n, todas, minha from ped_interno.ranking_linhas(ranking.periodo, eu) l;
  if n < gente then todas := '[]'::jsonb; minha := null; end if;
  select jsonb_build_object(
    'minimo', minimo, 'gente', gente, 'participantes', n, 'movimento', true,
    'atualizado', (select e.atualizado from ped_interno.ranking_estado e where e.id),
    'lista', todas,
    'voce', jsonb_build_object(
      'apelido', r.apelido, 'posicao', minha -> 'posicao', 'linha', minha,
      'geral', coalesce(c.geral, 0), 'semana', coalesce(c.semana, 0),
      'emblemas', to_jsonb(coalesce(r.emblemas, '{}')), 'mostra_dias', coalesce(r.mostra_dias, false), 'dias', coalesce(s.dias, 0))
  ) into saida
  from (select 1) base
  left join ped_interno.ranking_perfis r on r.usuario = eu
  left join public.ped_progresso p on p.usuario = eu
  left join lateral ped_interno.ranking_contar(p.dados) c on true
  left join lateral ped_interno.ranking_sequencia(p.dados) s on true;
  return saida;
end;
$$;

-- O que aparece ao lado do apelido. Devolve falso para quem não participa.
create function ped_interno.ranking_vitrine(emblemas integer[], mostra_dias boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  eu constant uuid := auth.uid();
  escolhidos constant integer[] := coalesce(ranking_vitrine.emblemas, '{}');
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para participar';
  end if;
  if cardinality(escolhidos) <> (select count(distinct e) from unnest(escolhidos) e) then
    raise check_violation using message = 'Emblema repetido';
  end if;
  update ped_interno.ranking_perfis as r set emblemas = escolhidos, mostra_dias = coalesce(ranking_vitrine.mostra_dias, false) where r.usuario = eu;
  if not found then return false; end if;
  update ped_interno.ranking_pontos as t set dias = coalesce(s.dias, 0), dias_ate = s.ate
  from ped_interno.ranking_sequencia(case when ranking_vitrine.mostra_dias then (select p.dados from public.ped_progresso p where p.usuario = eu) end) s
  where t.usuario = eu;
  return true;
end;
$$;

-- Aberta a quem não tem conta: por isso só saem as iniciais, a posição, o total e as setas.
create function public.ped_ranking_visitante(periodo text default 'geral') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare saida jsonb;
begin
  if periodo is null or periodo not in ('geral', 'semana') then
    raise invalid_parameter_value using message = 'Período inválido';
  end if;
  perform ped_interno.ranking_atualizar();
  select jsonb_build_object('minimo', 5, 'gente', 3, 'participantes', coalesce(max(l.participantes), 0), 'movimento', true,
    'atualizado', (select e.atualizado from ped_interno.ranking_estado e where e.id),
    'lista', case when coalesce(max(l.participantes), 0) < 3 then '[]'::jsonb else
      jsonb_agg((l.linha - 'emblemas' - 'dias') || jsonb_build_object('apelido', coalesce((
        select string_agg(upper(i.letra) || '.', ' ' order by i.ordem) from (
          select substring(x.palavra from '[[:alnum:]À-ÖØ-öø-ÿ]') as letra, x.ordem
          from pg_catalog.regexp_split_to_table(l.linha ->> 'apelido', '\s+') with ordinality as x(palavra, ordem)
          where x.palavra ~ '[[:alnum:]À-ÖØ-öø-ÿ]' order by x.ordem limit 2) i), '?')) order by l.posicao) filter (where l.posicao <= 50) end)
  into saida from ped_interno.ranking_linhas(ped_ranking_visitante.periodo, null) l;
  return saida;
end;
$$;

create function public.ped_ranking_vitrine(emblemas integer[], mostra_dias boolean) returns boolean
language sql volatile security invoker set search_path = '' as $$ select ped_interno.ranking_vitrine(emblemas, mostra_dias) $$;

revoke all on function ped_interno.ranking_sequencia(jsonb), ped_interno.ranking_ordem(boolean), ped_interno.ranking_atualizar(),
  ped_interno.ranking_linhas(text, uuid), ped_interno.ranking(text), ped_interno.ranking_vitrine(integer[], boolean),
  public.ped_ranking_visitante(text), public.ped_ranking_vitrine(integer[], boolean)
  from public, anon, authenticated;
grant execute on function ped_interno.ranking(text), ped_interno.ranking_vitrine(integer[], boolean),
  public.ped_ranking_vitrine(integer[], boolean) to authenticated;
grant execute on function public.ped_ranking_visitante(text) to anon, authenticated;

-- A próxima abertura já grava as posições de hoje, a referência das setas de amanhã.
update ped_interno.ranking_estado set atualizado = 'epoch' where id;
notify pgrst, 'reload schema';
commit;
