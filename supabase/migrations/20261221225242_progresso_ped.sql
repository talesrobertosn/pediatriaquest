create table public.ped_progresso (
  usuario uuid primary key references auth.users(id) on delete cascade,
  versao uuid not null,
  dados jsonb not null check (
    jsonb_typeof(dados) = 'object'
    and dados @> '{"versao":1,"aplicativo":"Ped Questões","historico":[],"favoritas":[],"notas":{}}'
    and octet_length(dados::text) <= 8388608
  )
);
alter table public.ped_progresso enable row level security;
revoke all on public.ped_progresso from public, anon, authenticated;
grant select, insert, update(dados, versao) on public.ped_progresso to authenticated;
create policy ler_propria on public.ped_progresso for select to authenticated using ((select auth.uid()) = usuario);
create policy criar_propria on public.ped_progresso for insert to authenticated with check ((select auth.uid()) = usuario);
create policy atualizar_propria on public.ped_progresso for update to authenticated using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
