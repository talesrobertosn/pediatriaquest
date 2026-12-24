-- Metas por mês, anotações de contexto e contas fora do público. Do Orto: 202611050100_metas_e_publico.sql e
-- 20261109014647_inteligencia_crescimento_financeiro.sql. Aditiva: nenhuma meta nasce preenchida e nenhuma conta nasce marcada.
begin;
create table ped_interno.metas(
 mes date primary key check(extract(day from mes)=1),
 cadastros integer check(cadastros between 0 and 1000000),
 assinaturas integer check(assinaturas between 0 and 1000000),
 recebido bigint check(recebido between 0 and 100000000000),
 ativos integer check(ativos between 0 and 1000000),
 mensal bigint check(mensal between 0 and 100000000000),
 editado timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null
);
create table ped_interno.anotacoes(
 id bigint generated always as identity primary key,
 dia date not null,
 texto text not null check(char_length(texto) between 3 and 200),
 criada timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null
);
create index on ped_interno.anotacoes(dia desc,id desc);
create table ped_interno.fora_publico(
 usuario uuid primary key references auth.users(id) on delete cascade,
 motivo text check(char_length(motivo)<=200),
 marcada timestamptz not null default now(),
 autor uuid references auth.users(id) on delete set null
);
alter table ped_interno.metas enable row level security;
alter table ped_interno.anotacoes enable row level security;
alter table ped_interno.fora_publico enable row level security;
revoke all on ped_interno.metas,ped_interno.anotacoes,ped_interno.fora_publico from public,anon,authenticated;

-- Dinheiro em centavos. Os meses que já terminaram ficam como estavam: a meta não muda depois do resultado.
create function public.ped_metas_admin(acao text default 'listar',mes text default null,meta jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
declare m date; atual date:=date_trunc('month',now() at time zone 'America/Sao_Paulo')::date;
begin
 perform ped_interno.so_admin();
 if $1 in ('salvar','remover') then
  if coalesce($2,'')!~'^[0-9]{4}-(0[1-9]|1[0-2])$' then raise invalid_parameter_value using message='Mês inválido'; end if;
  m:=($2||'-01')::date;
  if m<atual or m>(atual+interval '23 months')::date then raise invalid_parameter_value using message='Só o mês atual e os próximos'; end if;
  if $1='remover' then
   delete from ped_interno.metas x where x.mes=m;
  else
   if $3 is null or jsonb_typeof($3)<>'object' then raise invalid_parameter_value using message='Meta inválida'; end if;
   insert into ped_interno.metas(mes,cadastros,assinaturas,recebido,ativos,mensal,autor)
   values(m,($3->>'cadastros')::int,($3->>'assinaturas')::int,($3->>'recebido')::bigint,($3->>'ativos')::int,($3->>'mensal')::bigint,auth.uid())
   on conflict(mes) do update set cadastros=excluded.cadastros,assinaturas=excluded.assinaturas,recebido=excluded.recebido,
    ativos=excluded.ativos,mensal=excluded.mensal,editado=now(),autor=excluded.autor;
  end if;
 elsif $1 is distinct from 'listar' then raise invalid_parameter_value using message='Ação inválida';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('mes',to_char(x.mes,'YYYY-MM'),'cadastros',x.cadastros,'assinaturas',x.assinaturas,
  'recebido',x.recebido,'ativos',x.ativos,'mensal',x.mensal,'editado',x.editado) order by x.mes) from ped_interno.metas x),'[]');
end $$;

create function public.ped_anotacoes_admin(acao text default 'listar',anotacao bigint default null,dia date default null,texto text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
begin
 perform ped_interno.so_admin();
 if $1='salvar' then
  if $3 is null or $3<date '2026-01-01' or $3>current_date+366 or char_length(btrim(coalesce($4,''))) not between 3 and 200
   then raise invalid_parameter_value using message='Anotação inválida'; end if;
  insert into ped_interno.anotacoes(dia,texto,autor) values($3,btrim($4),auth.uid());
 elsif $1='remover' then delete from ped_interno.anotacoes x where x.id=$2;
 elsif $1 is distinct from 'listar' then raise invalid_parameter_value using message='Ação inválida';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'dia',x.dia,'texto',x.texto) order by x.dia desc,x.id desc)
  from (select * from ped_interno.anotacoes order by dia desc,id desc limit 500) x),'[]');
end $$;

-- A conta marcada continua com acesso, histórico e receita. Só sai das contas de crescimento.
create function public.ped_fora_publico_admin(acao text default 'listar',contas uuid[] default null,motivo text default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
#variable_conflict use_column
begin
 perform ped_interno.so_admin();
 if $1 in ('marcar','desmarcar') then
  if coalesce(cardinality($2),0) not between 1 and 500 then raise invalid_parameter_value using message='Escolha de 1 a 500 contas'; end if;
  if $1='marcar' then
   insert into ped_interno.fora_publico(usuario,motivo,autor)
   select u.id,nullif(left(btrim($3),200),''),auth.uid() from auth.users u where u.id=any($2)
   on conflict(usuario) do update set motivo=excluded.motivo,marcada=now(),autor=excluded.autor;
  else delete from ped_interno.fora_publico x where x.usuario=any($2);
  end if;
 elsif $1 is distinct from 'listar' then raise invalid_parameter_value using message='Ação inválida';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('conta',x.usuario,'motivo',x.motivo,'marcada',x.marcada) order by x.marcada desc)
  from ped_interno.fora_publico x),'[]');
end $$;
revoke all on function public.ped_metas_admin(text,text,jsonb),public.ped_anotacoes_admin(text,bigint,date,text),
 public.ped_fora_publico_admin(text,uuid[],text) from public,anon,authenticated;
grant execute on function public.ped_metas_admin(text,text,jsonb),public.ped_anotacoes_admin(text,bigint,date,text),
 public.ped_fora_publico_admin(text,uuid[],text) to authenticated;
commit;
