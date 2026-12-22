-- Cada versão recebe um UUID próprio. Apenas a publicação interna poderá
-- cadastrar o gabarito. Não há acesso direto às tabelas pelo aplicativo.
begin;
create table ped_interno.edicoes_tep (
  id uuid primary key default gen_random_uuid(),
  abre timestamptz not null,
  fecha timestamptz not null,
  minutos integer not null check (minutos between 1 and 1440),
  gabarito jsonb not null check (jsonb_typeof(gabarito)='object' and gabarito<>'{}'::jsonb),
  check (fecha >= abre + minutos * interval '1 minute')
);
create table ped_interno.tentativas_tep (
  edicao uuid references ped_interno.edicoes_tep(id),
  usuario uuid references auth.users(id) on delete cascade,
  inicio timestamptz not null default now(),
  entrega timestamptz,
  respostas jsonb,
  apelido text,
  primary key(edicao,usuario),
  unique(edicao,apelido),
  check ((entrega is null)=(respostas is null))
);
alter table ped_interno.edicoes_tep enable row level security;
alter table ped_interno.tentativas_tep enable row level security;
revoke all on ped_interno.edicoes_tep,ped_interno.tentativas_tep from public,anon,authenticated;

create function ped_interno.classificar_tep(versao uuid,acao text,escolhas jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  aluno uuid:=auth.uid();
  prova ped_interno.edicoes_tep%rowtype;
  tentativa ped_interno.tentativas_tep%rowtype;
  limite timestamptz;
  resultado jsonb;
begin
  if not ped_acesso.atual() or not exists(
    select 1 from auth.users where id=aluno and deleted_at is null and email_confirmed_at is not null
      and is_anonymous is not true and (banned_until is null or banned_until<=now())
  ) then raise insufficient_privilege using message='Acesso restrito'; end if;
  select * into prova from ped_interno.edicoes_tep where id=versao and abre<=now() for share;
  if not found then raise exception 'Edição indisponível'; end if;
  if exists(select 1 from jsonb_each(prova.gabarito) g
      where g.key !~ '^tep-[0-9]{4}:[0-9]+$' or g.value not in ('"A"','"B"','"C"','"D"','"E"','null')) then
    raise exception 'Edição inválida';
  end if;
  if acao='iniciar' then
    if now()>=prova.fecha then raise exception 'Edição encerrada'; end if;
    insert into ped_interno.tentativas_tep(edicao,usuario) values(versao,aluno)
      on conflict(edicao,usuario) do nothing;
  end if;
  select * into tentativa from ped_interno.tentativas_tep where edicao=versao and usuario=aluno for update;
  if acao is null or acao not in ('iniciar','consultar','entregar','participar','sair') then
    raise exception 'Ação inválida';
  end if;
  if tentativa.inicio is null and acao<>'consultar' then raise exception 'Inicie a prova'; end if;
  if tentativa.inicio is not null then
    limite:=least(prova.fecha,tentativa.inicio+prova.minutos*interval '1 minute');
  end if;
  if acao='entregar' then
    if tentativa.entrega is not null or now()>=limite then raise exception 'Tentativa encerrada'; end if;
    if escolhas is null or jsonb_typeof(escolhas)<>'object' or escolhas='{}'::jsonb then
      raise exception 'Respostas inválidas';
    end if;
    if exists(select 1 from jsonb_each(escolhas) r where not (prova.gabarito ? r.key)
        or r.value not in ('"A"','"B"','"C"','"D"','"E"')) then
      raise exception 'Respostas inválidas';
    end if;
    update ped_interno.tentativas_tep set entrega=now(),respostas=escolhas
      where edicao=versao and usuario=aluno returning * into tentativa;
  elsif acao='participar' and tentativa.apelido is null then
    -- Sem campo livre para nomes, e-mails ou dados de pacientes.
    update ped_interno.tentativas_tep set apelido='Gigi '||left(gen_random_uuid()::text,8)
      where edicao=versao and usuario=aluno returning * into tentativa;
  elsif acao='sair' then
    update ped_interno.tentativas_tep set apelido=null
      where edicao=versao and usuario=aluno returning * into tentativa;
  end if;
  -- A posição não dá pistas sobre as respostas durante a prova.
  if now()>=prova.fecha then
    with pontos as (
      select t.apelido,t.usuario=aluno as minha,
        count(*) filter(where t.respostas->g.key=g.value) as acertos
      from ped_interno.tentativas_tep t cross join jsonb_each(prova.gabarito) g
      where t.edicao=versao and t.apelido is not null and t.entrega is not null and g.value<>'null'::jsonb
      group by t.apelido,t.usuario
    ), lista as (
      select *,rank() over(order by acertos desc) as posicao,
        row_number() over(order by acertos desc,apelido) as linha from pontos
    ), faixa as (select linha from lista where minha)
    select jsonb_build_object('total',(select count(*) from lista),
      'validas',(select count(*) from jsonb_each(prova.gabarito) where value<>'null'::jsonb),
      'lista',coalesce(jsonb_agg(jsonb_build_object('apelido',apelido,'posicao',posicao,
        'acertos',acertos,'minha',minha) order by linha),'[]'::jsonb))
      into resultado from lista where linha<=10 or abs(linha-(select linha from faixa))<=2;
  end if;
  return jsonb_build_object('fecha',prova.fecha,'limite',limite,'entregue',tentativa.entrega is not null,
    'apelido',tentativa.apelido,'resultado',resultado);
end;
$$;
create function public.ped_classificacao_tep(versao uuid,acao text default 'consultar',escolhas jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
  select ped_interno.classificar_tep(versao,acao,escolhas);
$$;
revoke all on function public.ped_classificacao_tep(uuid,text,jsonb),
  ped_interno.classificar_tep(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ped_classificacao_tep(uuid,text,jsonb),
  ped_interno.classificar_tep(uuid,text,jsonb) to authenticated;
commit;
