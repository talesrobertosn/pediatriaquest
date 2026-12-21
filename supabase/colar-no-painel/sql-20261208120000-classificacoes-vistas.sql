-- Classificações (Tales, 08/12/2026: "colocar no painel do admin quem viu as classificações").
-- Guarda, por pessoa e por classificação, a primeira e a última vez que ela abriu a página e quantas vezes abriu.
-- O site chama registrar_vista_classificacao ao abrir uma classificação (só com conta). O painel lê
-- classificacoes_vistas_admin. Só cria uma tabela e duas funções; não altera nem apaga nada. Pode rodar de novo.
begin;

create table if not exists public.classificacoes_vistas (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  classificacao text not null check (classificacao ~ '^[a-z0-9-]{2,60}$'),
  primeira_em timestamptz not null default now(),
  vista_em timestamptz not null default now(),
  vezes integer not null default 1,
  primary key (usuario_id, classificacao)
);
alter table public.classificacoes_vistas enable row level security;
create index if not exists classificacoes_vistas_recentes on public.classificacoes_vistas (vista_em desc);

create or replace function public.registrar_vista_classificacao(p_classificacao text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_usuario uuid := auth.uid();
begin
  if v_usuario is null then raise exception 'autenticacao_necessaria' using errcode = '42501'; end if;
  if p_classificacao is null or p_classificacao !~ '^[a-z0-9-]{2,60}$' then return; end if;
  insert into public.classificacoes_vistas (usuario_id, classificacao) values (v_usuario, p_classificacao)
    on conflict (usuario_id, classificacao) do update
      set vista_em = now(), vezes = public.classificacoes_vistas.vezes + 1;
end $$;
revoke all on function public.registrar_vista_classificacao(text) from public, anon;
grant execute on function public.registrar_vista_classificacao(text) to authenticated;

-- Painel: cada abertura por pessoa e classificação, da mais recente para a mais antiga.
create or replace function public.classificacoes_vistas_admin()
returns table (id_usuario uuid, usuario text, classificacao text, primeira_em timestamptz, vista_em timestamptz,
               vezes integer, assinante boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query
    select v.usuario_id, u.email::text, v.classificacao, v.primeira_em, v.vista_em, v.vezes,
      public.tem_premium_interno(v.usuario_id)
    from public.classificacoes_vistas v
    left join auth.users u on u.id = v.usuario_id
    order by v.vista_em desc
    limit 2000;
end $$;
revoke all on function public.classificacoes_vistas_admin() from public, anon, authenticated;
grant execute on function public.classificacoes_vistas_admin() to authenticated;

notify pgrst, 'reload schema';
commit;
