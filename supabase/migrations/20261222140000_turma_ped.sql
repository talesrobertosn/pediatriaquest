-- Como a turma respondeu cada questão (do Orto: 202609300100_recursos_pagos.sql, seção 1, sem a parte de assinatura).
--   ped_interno.turma_estatisticas: por questão, quantas pessoas responderam, quantas acertaram e quantas marcaram cada letra.
--   ped_interno.turma_estado: quando o agregado foi refeito pela última vez.
--   public.ped_turma_da_questao(item): o agregado de uma questão, só para quem está com a conta aberta.
-- Conta a PRIMEIRA resposta corrigida de cada pessoa em cada questão, lida de public.ped_progresso (histórico que a conta
-- já sincroniza). O agregado é refeito no máximo a cada 20 minutos, quando alguém consulta. Nada identifica quem respondeu,
-- e com menos de 3 pessoas só sai o número de respondentes.
begin;

create table ped_interno.turma_estatisticas (
  questao text primary key,
  respondentes integer not null,
  acertos integer not null,
  com_letra integer not null,
  letras jsonb not null default '{}'::jsonb
);
create table ped_interno.turma_estado (
  id boolean primary key default true check (id),
  atualizado timestamptz not null default 'epoch'
);
insert into ped_interno.turma_estado default values;
alter table ped_interno.turma_estatisticas enable row level security;
alter table ped_interno.turma_estado enable row level security;
revoke all on ped_interno.turma_estatisticas, ped_interno.turma_estado from public, anon, authenticated;

create function ped_interno.atualizar_turma(forcar boolean default false) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not forcar and (select e.atualizado from ped_interno.turma_estado e where e.id) > now() - interval '20 minutes' then return; end if;
  -- Quem chega enquanto outra pessoa recalcula usa o agregado anterior.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtext('ped_turma')) then return; end if;
  delete from ped_interno.turma_estatisticas where true;
  -- O histórico vem do navegador: só entra o que tem o formato esperado, e um registro estranho não derruba a conta.
  insert into ped_interno.turma_estatisticas (questao, respondentes, acertos, com_letra, letras)
  with primeiras as (
    select distinct on (p.usuario, t.item ->> 'id')
      t.item ->> 'id' as questao, t.item -> 'certa' = 'true'::jsonb as acertou, t.item ->> 'resposta' as letra
    from public.ped_progresso p
    cross join lateral pg_catalog.jsonb_array_elements(p.dados -> 'historico') with ordinality as t(item, ordem)
    where pg_catalog.jsonb_typeof(t.item) = 'object'
      and t.item ->> 'id' ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'
      and pg_catalog.jsonb_typeof(t.item -> 'certa') = 'boolean'
      and pg_catalog.jsonb_typeof(t.item -> 'data') = 'number'
    order by p.usuario, t.item ->> 'id', t.item -> 'data', t.ordem
  ),
  letras as (
    select v.questao, pg_catalog.jsonb_object_agg(v.letra, v.n) as letras, sum(v.n)::integer as com_letra
    from (select f.questao, f.letra, count(*) as n from primeiras f where f.letra ~ '^[A-Z]$' group by f.questao, f.letra) v
    group by v.questao
  )
  select f.questao, count(*)::integer, (count(*) filter (where f.acertou))::integer,
    coalesce(max(l.com_letra), 0), coalesce((pg_catalog.array_agg(l.letras))[1], '{}'::jsonb)
  from primeiras f left join letras l on l.questao = f.questao
  group by f.questao;
  update ped_interno.turma_estado set atualizado = now() where id;
end;
$$;

create function ped_interno.turma_da_questao(item text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para ver a turma';
  end if;
  perform ped_interno.atualizar_turma();
  return coalesce((
    select case when e.respondentes >= 3
      then jsonb_build_object('respondentes', e.respondentes, 'acertos', e.acertos, 'com_letra', e.com_letra,
        'letras', case when e.com_letra >= 3 then e.letras end)
      else jsonb_build_object('respondentes', e.respondentes) end
    from ped_interno.turma_estatisticas e where e.questao = item
  ), '{"respondentes":0}'::jsonb);
end;
$$;
create function public.ped_turma_da_questao(item text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select ped_interno.turma_da_questao(item) $$;

revoke all on function ped_interno.atualizar_turma(boolean), ped_interno.turma_da_questao(text), public.ped_turma_da_questao(text)
  from public, anon, authenticated;
grant execute on function ped_interno.turma_da_questao(text), public.ped_turma_da_questao(text) to authenticated;
commit;
