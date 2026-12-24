-- Mudar o limite gratuito e a chave das vendas pelo painel, com registro de quem mudou, e o plano contratado no Supabase.
-- Do Orto: definir_config_comercial_admin. Aplicar não muda nenhum valor. As contas antigas (antigas_antes e antigas_ate) só são lidas aqui.
begin;
create table ped_interno.acesso_mudancas(
 id bigint generated always as identity primary key,
 em timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null,
 antes jsonb not null,
 depois jsonb not null
);
alter table ped_interno.acesso_mudancas enable row level security;
revoke all on ped_interno.acesso_mudancas from public,anon,authenticated;

create function public.ped_acesso_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 return (select jsonb_build_object('vendas',c.vendas_abertas,'limite',c.limite_ativo,'questoes',c.questoes,'flashcards',c.flashcards,
  'atualizado',c.atualizado,'antigas_antes',c.antigas_antes,'antigas_ate',c.antigas_ate,
  'antigas',(select count(*) from auth.users u where u.deleted_at is null and not coalesce(u.is_anonymous,false) and u.created_at<c.antigas_antes
   and not exists(select 1 from ped_interno.administradores a where a.usuario=u.id)),
  'mudancas',coalesce((select jsonb_agg(jsonb_build_object('em',m.em,'autor',case when m.autor is not null then ped_interno.nome_de(m.autor) end,
   'antes',m.antes,'depois',m.depois) order by m.id desc) from (select * from ped_interno.acesso_mudancas order by id desc limit 20) m),'[]'))
  from ped_interno.acesso_config c where c.unica);
end $$;

-- "esperado" é a data da configuração que a pessoa estava vendo. Se outra mudança entrou antes, nada é gravado.
create function public.ped_acesso_mudar_admin(vendas boolean,limite boolean,questoes integer,flashcards integer,esperado timestamptz) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
declare c ped_interno.acesso_config; antes jsonb; depois jsonb;
begin
 perform ped_interno.so_admin();
 if $1 is null or $2 is null or $3 is null or $4 is null or $3 not between 1 and 10000 or $4 not between 1 and 10000
  then raise invalid_parameter_value using message='Valores inválidos'; end if;
 select * into c from ped_interno.acesso_config x where x.unica for update;
 if c.atualizado is distinct from $5 then raise exception 'A configuração mudou' using errcode='40001'; end if;
 antes:=jsonb_build_object('vendas',c.vendas_abertas,'limite',c.limite_ativo,'questoes',c.questoes,'flashcards',c.flashcards);
 depois:=jsonb_build_object('vendas',$1,'limite',$2,'questoes',$3,'flashcards',$4);
 if antes<>depois then
  update ped_interno.acesso_config x set vendas_abertas=$1,limite_ativo=$2,questoes=$3,flashcards=$4 where x.unica;
  insert into ped_interno.acesso_mudancas(autor,antes,depois) values(auth.uid(),antes,depois);
 end if;
 return public.ped_acesso_admin();
end $$;

-- O banco não sabe qual plano foi contratado. Alguém da equipe diz, e a tela compara o uso com os limites publicados.
create table ped_interno.servidor_plano(
 unica boolean primary key default true check(unica),
 plano text not null check(plano in ('free','pro')),
 mudou timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null
);
alter table ped_interno.servidor_plano enable row level security;
revoke all on ped_interno.servidor_plano from public,anon,authenticated;
create function public.ped_servidor_plano_admin(novo text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
begin
 perform ped_interno.so_admin();
 if novo is not null then
  if novo not in ('free','pro') then raise invalid_parameter_value using message='Plano inválido'; end if;
  insert into ped_interno.servidor_plano(plano,autor) values(novo,auth.uid())
  on conflict(unica) do update set plano=excluded.plano,mudou=now(),autor=excluded.autor;
 end if;
 return coalesce((select jsonb_build_object('plano',s.plano,'mudou',s.mudou) from ped_interno.servidor_plano s where s.unica),'{"plano":null,"mudou":null}');
end $$;
revoke all on function public.ped_acesso_admin(),public.ped_acesso_mudar_admin(boolean,boolean,integer,integer,timestamptz),
 public.ped_servidor_plano_admin(text) from public,anon,authenticated;
grant execute on function public.ped_acesso_admin(),public.ped_acesso_mudar_admin(boolean,boolean,integer,integer,timestamptz),
 public.ped_servidor_plano_admin(text) to authenticated;
commit;
