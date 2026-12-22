-- Nota de 1 a 10 dos comentários (do Orto: 202609230001_avaliacao_comentarios.sql e 20261113040000_nota_comentarios.sql).
--   public.ped_avaliacoes_comentario: uma linha por pessoa e questão. Pela RLS, cada pessoa lê e grava só a própria nota.
--   public.ped_avaliar_comentario(item, nota, motivo, observacao, versao): grava a nota de quem está com a conta aberta.
--   public.ped_avaliacoes_comentario_admin(): as 500 notas mais recentes, só para administrador.
--   public.ped_notas_comentarios_admin(): o resumo por questão, só para administrador.
-- "versao" é a data em que o comentário foi escrito: permite comparar a nota antes e depois de uma reescrita.
-- Depende de ped_acesso.atual() e de ped_interno.eh_administrador() (migração edicoes_questoes).
begin;

create table public.ped_avaliacoes_comentario (
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  questao text not null check (questao ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'),
  nota smallint not null check (nota between 1 and 10),
  motivo text check (motivo in ('confuso','raso','faltou_imagem','outro')),
  observacao text check (char_length(observacao) between 1 and 1000),
  comentario_em text check (char_length(comentario_em) <= 32),
  atualizado timestamptz not null default now(),
  primary key (usuario, questao)
);
create index ped_avaliacoes_por_questao on public.ped_avaliacoes_comentario (questao);
create index ped_avaliacoes_recentes on public.ped_avaliacoes_comentario (atualizado desc);
alter table public.ped_avaliacoes_comentario enable row level security;
revoke all on public.ped_avaliacoes_comentario from public, anon, authenticated;
grant select, insert, update on public.ped_avaliacoes_comentario to authenticated;
create policy "avaliacoes: ler a própria" on public.ped_avaliacoes_comentario for select to authenticated
  using ((select ped_acesso.atual()) and usuario = (select auth.uid()));
create policy "avaliacoes: criar a própria" on public.ped_avaliacoes_comentario for insert to authenticated
  with check ((select ped_acesso.atual()) and usuario = (select auth.uid()));
create policy "avaliacoes: mudar a própria" on public.ped_avaliacoes_comentario for update to authenticated
  using ((select ped_acesso.atual()) and usuario = (select auth.uid()))
  with check ((select ped_acesso.atual()) and usuario = (select auth.uid()));

-- Roda com as permissões de quem chama: a RLS acima vale também aqui. A data é a do servidor.
create function public.ped_avaliar_comentario(item text, nota integer, motivo text default null, observacao text default null, versao text default null)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Entre na conta para avaliar';
  end if;
  insert into public.ped_avaliacoes_comentario as a (usuario, questao, nota, motivo, observacao, comentario_em, atualizado)
  values (auth.uid(), item, ped_avaliar_comentario.nota, case when ped_avaliar_comentario.nota <= 5 then ped_avaliar_comentario.motivo end,
    nullif(btrim(ped_avaliar_comentario.observacao), ''), versao, now())
  on conflict on constraint ped_avaliacoes_comentario_pkey do update
    set nota = excluded.nota, motivo = excluded.motivo, observacao = excluded.observacao,
        comentario_em = excluded.comentario_em, atualizado = excluded.atualizado;
  return true;
end;
$$;

create function ped_interno.avaliacoes_comentario() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if ped_interno.eh_administrador() is not true then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id_questao', r.questao, 'nota', r.nota, 'util', r.nota >= 6, 'motivo', r.motivo,
      'observacao', r.observacao, 'atualizado_em', r.atualizado, 'comentario_em', r.comentario_em, 'usuario', u.email)
      order by r.atualizado desc), '[]'::jsonb)
    from (select * from public.ped_avaliacoes_comentario t order by t.atualizado desc limit 500) r
    left join auth.users u on u.id = r.usuario);
end;
$$;
create function public.ped_avaliacoes_comentario_admin() returns jsonb
language sql stable security invoker set search_path = '' as $$ select ped_interno.avaliacoes_comentario() $$;

create function ped_interno.notas_comentarios() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if ped_interno.eh_administrador() is not true then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  return (
    with por_questao as (
      select a.questao, count(*)::integer as n, round(avg(a.nota), 2) as media, min(a.nota) as minima, max(a.nota) as maxima,
        round(coalesce(stddev_pop(a.nota), 0), 2) as desvio, (count(a.observacao))::integer as mensagens, max(a.atualizado) as ultima
      from public.ped_avaliacoes_comentario a group by a.questao
    ),
    motivos as (
      select m.questao, jsonb_object_agg(m.motivo, m.c) as lista
      from (select a.questao, a.motivo, count(*) as c from public.ped_avaliacoes_comentario a
        where a.motivo is not null group by a.questao, a.motivo) m group by m.questao
    ),
    versoes as (
      select v.questao, jsonb_agg(jsonb_build_object('comentario_em', v.comentario_em, 'n', v.c, 'media', v.media)
        order by v.comentario_em nulls first) as lista
      from (select a.questao, a.comentario_em, count(*) as c, round(avg(a.nota), 2) as media
        from public.ped_avaliacoes_comentario a group by a.questao, a.comentario_em) v group by v.questao
    )
    select coalesce(jsonb_agg(jsonb_build_object('id_questao', q.questao, 'n', q.n, 'media', q.media, 'minima', q.minima,
      'maxima', q.maxima, 'desvio', q.desvio, 'mensagens', q.mensagens, 'legado', 0, 'ultima_em', q.ultima,
      'motivos', coalesce(m.lista, '{}'::jsonb), 'versoes', coalesce(v.lista, '[]'::jsonb))), '[]'::jsonb)
    from por_questao q left join motivos m on m.questao = q.questao left join versoes v on v.questao = q.questao
  );
end;
$$;
create function public.ped_notas_comentarios_admin() returns jsonb
language sql stable security invoker set search_path = '' as $$ select ped_interno.notas_comentarios() $$;

revoke all on function public.ped_avaliar_comentario(text,integer,text,text,text), ped_interno.avaliacoes_comentario(),
  public.ped_avaliacoes_comentario_admin(), ped_interno.notas_comentarios(), public.ped_notas_comentarios_admin()
  from public, anon, authenticated;
grant execute on function public.ped_avaliar_comentario(text,integer,text,text,text), ped_interno.avaliacoes_comentario(),
  public.ped_avaliacoes_comentario_admin(), ped_interno.notas_comentarios(), public.ped_notas_comentarios_admin()
  to authenticated;
commit;
