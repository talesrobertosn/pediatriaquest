-- "Relatar erro nesta questão" (do Orto: 202609290200_painel_admin_2.sql).
--   ped_interno.relatos_erro: o que a pessoa contou, em que questão, e a situação do relato.
--   public.ped_relatar_erro(item, tipo, texto): envio, só com a conta aberta, até 30 por pessoa por dia.
--   public.ped_relatos_admin(acao, relato, nova): lista e muda a situação, só para administrador (a tela fica no painel).
begin;

create table ped_interno.relatos_erro (
  id bigint generated always as identity primary key,
  usuario uuid references auth.users(id) on delete set null,
  questao text not null check (questao ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'),
  tipo text not null check (tipo in ('gabarito','enunciado','imagem','comentario','outro')),
  texto text not null check (char_length(texto) between 3 and 1500),
  situacao text not null default 'aberto' check (situacao in ('aberto','resolvido','descartado')),
  criado timestamptz not null default now(),
  fechado timestamptz
);
create index relatos_por_situacao on ped_interno.relatos_erro (situacao, id desc);
create index relatos_por_usuario on ped_interno.relatos_erro (usuario, criado desc);
alter table ped_interno.relatos_erro enable row level security;
revoke all on ped_interno.relatos_erro from public, anon, authenticated;

create function ped_interno.relatar_erro(item text, tipo text, texto text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para relatar';
  end if;
  if (select count(*) from ped_interno.relatos_erro r where r.usuario = auth.uid() and r.criado > now() - interval '1 day') >= 30 then
    raise exception 'Limite de relatos por dia' using errcode = '54000';
  end if;
  insert into ped_interno.relatos_erro (usuario, questao, tipo, texto) values (auth.uid(), item, relatar_erro.tipo, btrim(relatar_erro.texto));
  return true;
end;
$$;
create function public.ped_relatar_erro(item text, tipo text, texto text) returns boolean
language sql volatile security invoker set search_path = '' as $$ select ped_interno.relatar_erro(item, tipo, texto) $$;

create function ped_interno.gerir_relatos(acao text, relato bigint, nova text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if ped_interno.eh_administrador() is not true then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  if acao = 'situacao' then
    update ped_interno.relatos_erro r set situacao = nova, fechado = case when nova <> 'aberto' then now() end where r.id = relato;
  elsif acao is distinct from 'listar' then
    raise exception 'Ação inválida';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'questao', r.questao, 'tipo', r.tipo, 'texto', r.texto,
      'situacao', r.situacao, 'criado', r.criado, 'quem', u.email) order by r.id desc), '[]'::jsonb)
    from (select * from ped_interno.relatos_erro t order by t.situacao <> 'aberto', t.id desc limit 200) r
    left join auth.users u on u.id = r.usuario);
end;
$$;
create function public.ped_relatos_admin(acao text default 'listar', relato bigint default null, nova text default null) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select ped_interno.gerir_relatos(acao, relato, nova) $$;

revoke all on function ped_interno.relatar_erro(text,text,text), public.ped_relatar_erro(text,text,text),
  ped_interno.gerir_relatos(text,bigint,text), public.ped_relatos_admin(text,bigint,text) from public, anon, authenticated;
grant execute on function ped_interno.relatar_erro(text,text,text), public.ped_relatar_erro(text,text,text),
  ped_interno.gerir_relatos(text,bigint,text), public.ped_relatos_admin(text,bigint,text) to authenticated;
commit;
