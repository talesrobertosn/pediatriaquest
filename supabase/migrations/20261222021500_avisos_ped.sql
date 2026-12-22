begin;
create table ped_interno.avisos (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(btrim(texto)) between 3 and 240 and texto !~ '[[:cntrl:]]'),
  tom text not null check (tom in ('info','destaque','alerta')),
  destino text check (destino in ('#/treinar','#/resumos','#/cronograma','#/desempenho','#/minha-pagina','#/temas')),
  rotulo text check (char_length(btrim(rotulo)) between 1 and 40 and rotulo !~ '[[:cntrl:]]'),
  criado timestamptz not null default now(),
  fim timestamptz,
  retirado timestamptz,
  check ((destino is null) = (rotulo is null))
);
alter table ped_interno.avisos enable row level security;
revoke all on ped_interno.avisos from public,anon,authenticated;
create unique index aviso_unico on ped_interno.avisos ((true)) where retirado is null;

-- Única leitura pública. Sem acesso ao histórico, aos retirados ou aos vencidos.
create function public.ped_aviso_atual() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',id,'texto',texto,'tom',tom,'destino',destino,'rotulo',rotulo,'fim',fim)
  from ped_interno.avisos where retirado is null and (fim is null or fim>now());
$$;
revoke all on function public.ped_aviso_atual() from public,anon,authenticated;
grant execute on function public.ped_aviso_atual() to anon,authenticated;

create function ped_interno.gerir_avisos(acao text, esperado uuid, mensagem text, cor text, link text, legenda text, dias integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare atual uuid;
begin
  -- Mesma autorização do painel, inclusive para listar e retirar.
  perform ped_interno.indicadores();
  if acao in ('publicar','retirar') then
    lock table ped_interno.avisos in share row exclusive mode;
    select id into atual from ped_interno.avisos where retirado is null and (fim is null or fim>now());
    if esperado is distinct from atual or (acao='retirar' and atual is null) then
      raise exception 'Aviso alterado. Atualize antes de continuar.' using errcode='P0001';
    end if;
    update ped_interno.avisos set retirado=now() where retirado is null;
    if acao='publicar' then
      if dias is not null and dias not in (1,3,7,30) then raise exception 'Duração inválida'; end if;
      insert into ped_interno.avisos(texto,tom,destino,rotulo,fim)
        values (btrim(mensagem),cor,link,btrim(legenda),now()+dias*interval '24 hours');
    end if;
  elsif acao is distinct from 'listar' then raise exception 'Ação inválida';
  end if;
  return (select coalesce(jsonb_agg(t order by t.criado desc),'[]'::jsonb)
    from (select * from ped_interno.avisos order by criado desc limit 50) t);
end;
$$;
create function public.ped_avisos_admin(acao text, esperado uuid default null, mensagem text default null,
  cor text default null, link text default null, legenda text default null, dias integer default null)
returns jsonb language sql security invoker set search_path='' as $$
  select ped_interno.gerir_avisos(acao,esperado,mensagem,cor,link,legenda,dias);
$$;
revoke all on function ped_interno.gerir_avisos(text,uuid,text,text,text,text,integer),
  public.ped_avisos_admin(text,uuid,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function ped_interno.gerir_avisos(text,uuid,text,text,text,text,integer),
  public.ped_avisos_admin(text,uuid,text,text,text,text,integer) to authenticated;
commit;
