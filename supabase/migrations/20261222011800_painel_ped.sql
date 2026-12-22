-- Exclusivo do Ped. Nenhum usuário recebe privilégios na instalação.
create schema ped_interno;
revoke all on schema ped_interno from public, anon, authenticated;
grant usage on schema ped_interno to authenticated;

create table ped_interno.administradores (
  usuario uuid primary key references auth.users(id) on delete cascade
);
alter table ped_interno.administradores enable row level security;
revoke all on ped_interno.administradores from public, anon, authenticated;

-- O papel é conferido a cada leitura. Nenhum dado da cópia ou identificador sai da função.
create function ped_interno.indicadores() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not ped_acesso.atual() or not exists (
    select 1 from ped_interno.administradores a
    join auth.users u on u.id = a.usuario
    where a.usuario = auth.uid() and u.deleted_at is null and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until <= now())
  ) then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  return (
    select jsonb_build_object(
      'cadastros', count(*),
      'recentes', count(*) filter (where u.last_sign_in_at >= now() - interval '7 days'),
      'copias', count(p.usuario),
      'atualizado', now()
    )
    from auth.users u left join public.ped_progresso p on p.usuario = u.id
    where u.deleted_at is null and not coalesce(u.is_anonymous, false)
  );
end;
$$;
revoke all on function ped_interno.indicadores() from public, anon, authenticated;
grant execute on function ped_interno.indicadores() to authenticated;

create function public.ped_painel() returns jsonb
language sql stable security invoker set search_path = ''
as $$ select ped_interno.indicadores() $$;
revoke all on function public.ped_painel() from public, anon, authenticated;
grant execute on function public.ped_painel() to authenticated;
