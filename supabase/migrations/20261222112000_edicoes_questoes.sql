-- Editor de questões do administrador (docs/EDITOR-DE-QUESTOES.md).
--   1. ped_interno.questoes_edicoes: só o que mudou em cada questão. O arquivo estático continua sendo a base; o site
--      aplica a edição por cima ao carregar.
--   2. ped_interno.questoes_edicoes_historico: quem salvou ou desfez, quando e o que ficou.
--   3. Bucket "ped-questoes": imagens das questões e dos comentários. Leitura pública, escrita só de administrador.
-- Nenhum usuário recebe privilégio na instalação: administrador é quem está em ped_interno.administradores.
begin;

-- A mesma regra do painel (ped_interno.indicadores), como pergunta de sim ou não. Serve às funções e ao bucket.
create function ped_interno.eh_administrador() returns boolean
language sql stable security definer set search_path = '' as $$
  select ped_acesso.atual() and exists (
    select 1 from ped_interno.administradores a
    join auth.users u on u.id = a.usuario
    where a.usuario = auth.uid() and u.deleted_at is null and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;
create function public.ped_sou_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select ped_interno.eh_administrador() $$;
revoke all on function ped_interno.eh_administrador(), public.ped_sou_admin() from public, anon, authenticated;
grant execute on function ped_interno.eh_administrador(), public.ped_sou_admin() to authenticated;

create table ped_interno.questoes_edicoes (
  questao text primary key check (questao ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$'),
  dados jsonb not null check (
    jsonb_typeof(dados) = 'object' and dados <> '{}'::jsonb
    and dados - array['enunciado','alternativas','gabarito','area','tema','subtema','imagem','figuras','comentario'] = '{}'::jsonb
    and (not dados ? 'comentario' or jsonb_typeof(dados -> 'comentario') = 'object')
    and octet_length(dados::text) <= 120000
  ),
  versao uuid not null default gen_random_uuid(),
  editado timestamptz not null default now(),
  autor uuid references auth.users(id) on delete set null
);
create table ped_interno.questoes_edicoes_historico (
  id bigint generated always as identity primary key,
  questao text not null,
  acao text not null check (acao in ('salvar','desfazer')),
  dados jsonb,
  quando timestamptz not null default now(),
  autor uuid references auth.users(id) on delete set null
);
create index historico_por_questao on ped_interno.questoes_edicoes_historico (questao, id desc);
alter table ped_interno.questoes_edicoes enable row level security;
alter table ped_interno.questoes_edicoes_historico enable row level security;
revoke all on ped_interno.questoes_edicoes, ped_interno.questoes_edicoes_historico from public, anon, authenticated;

-- Leitura pública, como a do acervo: sem autor, sem histórico. O comentário editado não vem na lista (só o aviso de
-- que existe): ele é pedido depois da correção, como os comentários do arquivo.
create function public.ped_edicoes() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.questao, (e.dados - 'comentario') ||
    case when e.dados ? 'comentario' then '{"comentado":true}'::jsonb else '{}'::jsonb end), '{}'::jsonb)
  from ped_interno.questoes_edicoes e;
$$;
create function public.ped_edicao_comentario(item text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select e.dados -> 'comentario' from ped_interno.questoes_edicoes e where e.questao = item;
$$;
revoke all on function public.ped_edicoes(), public.ped_edicao_comentario(text) from public, anon, authenticated;
grant execute on function public.ped_edicoes(), public.ped_edicao_comentario(text) to anon, authenticated;

-- "esperada" é a versão que a pessoa tinha aberto: duas pessoas editando a mesma questão não se sobrescrevem.
create function ped_interno.gerir_edicoes(acao text, item text, esperada uuid, novos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  vigente uuid;
begin
  if ped_interno.eh_administrador() is not true then
    raise insufficient_privilege using message = 'Acesso restrito';
  end if;
  if acao = 'listar' then
    return (select coalesce(jsonb_agg(jsonb_build_object('questao', e.questao, 'dados', e.dados, 'quando', e.editado,
        'quem', u.email) order by e.editado desc), '[]'::jsonb)
      from ped_interno.questoes_edicoes e left join auth.users u on u.id = e.autor);
  end if;
  if acao in ('salvar','desfazer') then
    lock table ped_interno.questoes_edicoes in share row exclusive mode;
    select e.versao into vigente from ped_interno.questoes_edicoes e where e.questao = item;
    if esperada is distinct from vigente or (acao = 'desfazer' and vigente is null) then
      raise exception 'Edição alterada por outra pessoa' using errcode = 'P0001';
    end if;
    if acao = 'salvar' then
      insert into ped_interno.questoes_edicoes as e (questao, dados, autor) values (item, novos, auth.uid())
        on conflict (questao) do update
        set dados = excluded.dados, autor = excluded.autor, versao = gen_random_uuid(), editado = now();
    else
      delete from ped_interno.questoes_edicoes e where e.questao = item;
    end if;
    insert into ped_interno.questoes_edicoes_historico (questao, acao, dados, autor)
      values (item, acao, case when acao = 'salvar' then novos end, auth.uid());
  elsif acao is distinct from 'abrir' then
    raise exception 'Ação inválida';
  end if;
  return jsonb_build_object(
    'versao', (select e.versao from ped_interno.questoes_edicoes e where e.questao = item),
    'dados', (select e.dados from ped_interno.questoes_edicoes e where e.questao = item),
    'historico', (select coalesce(jsonb_agg(jsonb_build_object('acao', h.acao, 'dados', h.dados, 'quando', h.quando,
        'quem', u.email) order by h.id desc), '[]'::jsonb)
      from (select * from ped_interno.questoes_edicoes_historico t where t.questao = item order by t.id desc limit 20) h
      left join auth.users u on u.id = h.autor));
end;
$$;
create function public.ped_edicoes_admin(acao text, item text default null, esperada uuid default null, novos jsonb default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select ped_interno.gerir_edicoes(acao, item, esperada, novos);
$$;
revoke all on function ped_interno.gerir_edicoes(text,text,uuid,jsonb), public.ped_edicoes_admin(text,text,uuid,jsonb)
  from public, anon, authenticated;
grant execute on function ped_interno.gerir_edicoes(text,text,uuid,jsonb), public.ped_edicoes_admin(text,text,uuid,jsonb)
  to authenticated;

-- Bucket público: quem tem o endereço da imagem vê. Listar, enviar e apagar, só administrador. Não há troca de arquivo
-- no lugar (cada envio tem nome próprio), então não há regra de alteração.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ped-questoes', 'ped-questoes', true, 5242880, array['image/jpeg','image/png','image/webp']);
create policy "ped-questoes: administrador lista" on storage.objects for select to authenticated
  using (bucket_id = 'ped-questoes' and (select ped_interno.eh_administrador()));
create policy "ped-questoes: administrador envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'ped-questoes' and (select ped_interno.eh_administrador()));
create policy "ped-questoes: administrador apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'ped-questoes' and (select ped_interno.eh_administrador()));
commit;
