-- Vídeos na conta (01/12/2026): o ponto assistido de cada vídeo e os pedidos de "Avise-me" passam a sincronizar
-- pela mesma tabela das respostas (progresso_usuario), com um tipo novo: 'videos'.
--   item 'p.<slug>' → { t: segundos, vistos: [capítulos], em: ms }
--   item 'avisos'   → { lista: ['fila-3', ...], em: ms }
--   (depois de "Reiniciar progresso", os itens ganham o prefixo 'r<n>:', como nos outros tipos)
-- Mesma RLS, mesma trava de versão (sincronizar_progresso) e o mesmo limite de 128 kB por linha.
-- E uma função só para o administrador: quantas pessoas pediram aviso de cada vídeo da fila.
-- Não apaga nada e não muda nenhum dado existente. Pode rodar de novo.
begin;

alter table public.progresso_usuario drop constraint if exists progresso_usuario_tipo_check;
alter table public.progresso_usuario add constraint progresso_usuario_tipo_check
  check (tipo in ('respondidas', 'favoritos', 'notas', 'historico', 'biblioteca', 'sessoes', 'videos'));

-- Conserva a validação dos tipos anteriores (inclusive a das sessões) e acrescenta a dos vídeos.
do $$
declare anterior text;
begin
  select pg_get_expr(conbin, conrelid) into strict anterior
    from pg_constraint where conrelid = 'public.progresso_usuario'::regclass
      and conname = 'forma_documento';
  -- Rodando de novo: a regra dos vídeos já está lá, nada a fazer.
  if anterior like '%''videos''::text%' then return; end if;
  alter table public.progresso_usuario drop constraint forma_documento;
  execute format($sql$
    alter table public.progresso_usuario add constraint forma_documento check (
      (tipo <> 'videos' and (%s)) or
      (tipo = 'videos' and (valor = 'null'::jsonb or coalesce(
        jsonb_typeof(valor) = 'object' and (
          (item ~ '^(r[0-9]+:)?p\.[a-z0-9-]{1,80}$'
            and jsonb_typeof(valor->'t') = 'number'
            and jsonb_typeof(valor->'vistos') = 'array'
            and jsonb_array_length(valor->'vistos') <= 200
            and jsonb_typeof(valor->'em') = 'number')
          or (item ~ '^(r[0-9]+:)?avisos$'
            and jsonb_typeof(valor->'lista') = 'array'
            and jsonb_array_length(valor->'lista') <= 200)
        ), false)))
    )
  $sql$, anterior);
end $$;

-- Painel: pedidos de "Avise-me" por vídeo da fila (só contas com o pedido ainda de pé).
create or replace function public.videos_avisos_admin()
returns table (fila integer, pedidos bigint, ultimo timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query
    select substring(x.chave from 6)::integer as fila, count(distinct p.usuario_id) as pedidos,
      max(to_timestamp((p.valor->>'em')::double precision / 1000)) as ultimo
    from public.progresso_usuario p
    cross join lateral jsonb_array_elements_text(p.valor->'lista') as x(chave)
    where p.tipo = 'videos' and p.item ~ '^(r[0-9]+:)?avisos$' and jsonb_typeof(p.valor->'lista') = 'array'
      and x.chave ~ '^fila-[0-9]{1,4}$'
    group by 1
    order by 2 desc, 1;
end $$;
revoke all on function public.videos_avisos_admin() from public, anon, authenticated;
grant execute on function public.videos_avisos_admin() to authenticated;

notify pgrst, 'reload schema';
commit;
