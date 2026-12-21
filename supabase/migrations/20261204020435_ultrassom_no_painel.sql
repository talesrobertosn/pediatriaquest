begin;

alter table public.sessoes_aparelho
  add column if not exists ultrassom_ultima timestamptz;

create or replace function public.marcar_ultrassom_no_sinal()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.pagina ~ '^/ultrassom/[a-z0-9-]+ · simulador aberto$'
     and (tg_op = 'INSERT' or new.entrou_em = old.entrou_em) then
    new.ultrassom_ultima := new.visto_em;
  end if;
  return new;
end $$;
revoke all on function public.marcar_ultrassom_no_sinal() from public, anon, authenticated;

-- A mesma atualização de presença renova o horário, sem inserir outro evento.
create or replace trigger marcar_ultrassom_no_sinal
before insert or update of visto_em on public.sessoes_aparelho
for each row execute function public.marcar_ultrassom_no_sinal();

create or replace function public.visitas_ultrassom_admin()
returns table (id_usuario uuid, ultrassom_ultima timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return query select s.id_usuario, s.ultrassom_ultima
  from public.sessoes_aparelho s
  where s.ultrassom_ultima > now() - interval '12 hours'
    and s.ultrassom_ultima <= now();
end $$;
revoke all on function public.visitas_ultrassom_admin() from public, anon, authenticated;
grant execute on function public.visitas_ultrassom_admin() to authenticated;

notify pgrst, 'reload schema';
commit;
