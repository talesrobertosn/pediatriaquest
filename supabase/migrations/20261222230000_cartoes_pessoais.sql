-- Preparação para sincronização futura. O progresso usa o mesmo id em ped_progresso.
create table public.ped_cartoes_pessoais (
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^meu-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  assunto text,
  frente text,
  verso text,
  alterado_em timestamptz not null default now(),
  apagado boolean not null default false,
  primary key (usuario, id),
  -- Uma exclusão pode ser propagada sem guardar o texto.
  check (case when apagado then assunto is null and frente is null and verso is null
    else assunto is not null and frente is not null and verso is not null
      and length(trim(assunto)) between 1 and 200
      and length(trim(frente)) between 1 and 20000
      and length(trim(verso)) between 1 and 20000 end)
);
alter table public.ped_cartoes_pessoais enable row level security;
revoke all on public.ped_cartoes_pessoais from public, anon, authenticated;
grant select, insert, update, delete on public.ped_cartoes_pessoais to authenticated;
create policy "Cada pessoa cuida dos próprios cartões" on public.ped_cartoes_pessoais
  for all to authenticated using (usuario = (select auth.uid()))
  with check (usuario = (select auth.uid()));
