-- Executar somente em homologação, após conferir o projeto. Não concede acesso a planos.
begin;
create table public.ped_eventos_mp_teste (
  tipo text not null check (tipo in ('payment','subscription_preapproval','subscription_authorized_payment')),
  evento text not null,
  recurso text not null,
  pagamento text,
  status text not null,
  centavos bigint,
  plano text check (plano in ('mensal','semestral','anual')),
  recebido_em timestamptz not null default now(),
  primary key (tipo,evento)
);
alter table public.ped_eventos_mp_teste enable row level security;
revoke all on public.ped_eventos_mp_teste from public, anon, authenticated, service_role;
grant insert,select on public.ped_eventos_mp_teste to service_role;
commit;
