-- Cofre do conteúdo (Tales, 11/12/2026: "pessoas não conseguirem mais copiar as questões").
--
-- Antes: questões com gabarito, comentários, resumos inteiros e flashcards eram arquivos públicos do site
-- (acervo/temas/*.json, acervo/comentarios/*.json, biblioteca/capitulos/*.json, flashcards/*.json). Qualquer
-- pessoa baixava tudo de uma vez, sem conta. A prévia dos resumos era cortada só na tela.
--
-- Agora: o conteúdo fica no esquema privado `conteudo` (fora da API pública) e sai só pelas funções
-- entregar_*, que:
--   * contam quantos itens DIFERENTES cada conta (ou cada IP, sem conta) recebeu na última hora e nas
--     últimas 24 h, e param quem passa do limite (ver conteudo.limites; o painel muda os números);
--   * cortam o resumo no servidor para quem não assina (a prévia de sempre; o resto não sai do banco);
--   * põem uma marca invisível, única por conta, no comentário: um texto vazado mostra de quem veio
--     (painel, Segurança, "De quem é este texto?");
--   * registram o consumo do dia, para o painel mostrar quem baixa demais e bloquear.
-- Repetir a mesma questão não gasta limite. Administrador não tem limite.
--
-- O deploy (scripts/conteudo/sincronizar.mjs) envia o acervo para cá com a chave de serviço; enquanto o
-- envio não acontecer, o site continua lendo os arquivos de antes. Não altera nenhum dado existente.

create schema if not exists conteudo;
revoke all on schema conteudo from public, anon, authenticated;
grant usage on schema conteudo to service_role;

create table if not exists conteudo.itens (
  tipo text not null check (tipo in ('questao', 'comentario', 'capitulo', 'baralho')),
  id text not null check (id ~ '^[A-Za-z0-9._-]{1,160}$'),
  grupo text,
  hash text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (tipo, id)
);
-- O resumão (frases que caem) também mora aqui, como um item só.
alter table conteudo.itens drop constraint if exists itens_tipo_check;
alter table conteudo.itens add constraint itens_tipo_check check (tipo in ('questao', 'comentario', 'capitulo', 'baralho', 'resumao'));

create table if not exists conteudo.limites (
  tipo text primary key check (tipo in ('questao', 'comentario', 'capitulo', 'baralho')),
  conta_hora integer not null check (conta_hora between 0 and 100000),
  conta_dia integer not null check (conta_dia between 0 and 100000),
  anonimo_dia integer not null check (anonimo_dia between 0 and 100000),
  lote integer not null check (lote between 1 and 500),
  atualizado_em timestamptz not null default now()
);
-- Uma pessoa estudando muito faz uns 200 itens num dia (dois simulados de prova inteira = 240 questões).
-- 7.000 questões numa conta levariam 12 dias e apareceriam no painel desde o primeiro.
insert into conteudo.limites (tipo, conta_hora, conta_dia, anonimo_dia, lote) values
  ('questao', 300, 700, 40, 120),
  ('comentario', 250, 600, 25, 120),
  ('capitulo', 60, 120, 8, 1),
  ('baralho', 15, 30, 13, 1)
on conflict (tipo) do nothing;

create table if not exists conteudo.config (
  id boolean primary key default true check (id),
  -- Itens diferentes entregues a todos os visitantes sem conta, por hora (contra quem troca de IP).
  anonimo_global_hora integer not null default 3000 check (anonimo_global_hora between 0 and 1000000),
  marca_dagua boolean not null default true,
  atualizado_em timestamptz not null default now()
);
insert into conteudo.config (id) values (true) on conflict (id) do nothing;

-- Um registro por (quem, tipo, item): `em` é a última entrega que contou. Fica 3 dias.
create table if not exists conteudo.consumo (
  chave text not null,
  tipo text not null,
  item text not null,
  em timestamptz not null,
  primary key (chave, tipo, item)
);
create index if not exists consumo_chave_tipo_em on conteudo.consumo (chave, tipo, em);
create index if not exists consumo_tipo_em on conteudo.consumo (tipo, em);

-- O resumo de cada dia (fuso de São Paulo), para o painel. Fica 180 dias.
create table if not exists conteudo.consumo_dia (
  chave text not null,
  dia date not null,
  tipo text not null,
  itens integer not null default 0,
  recusas integer not null default 0,
  ip text,
  ultimo_em timestamptz not null default now(),
  primary key (chave, dia, tipo)
);
create index if not exists consumo_dia_dia on conteudo.consumo_dia (dia);

create table if not exists conteudo.bloqueios (
  chave text primary key,
  motivo text,
  por uuid,
  criado_em timestamptz not null default now()
);

create table if not exists conteudo.marcas (
  codigo text primary key,
  chave text not null unique,
  criado_em timestamptz not null default now()
);

create table if not exists conteudo.sincronizacoes (
  id bigint generated always as identity primary key,
  tipo text not null,
  gravados integer not null,
  apagados integer not null default 0,
  em timestamptz not null default now()
);

alter table conteudo.itens enable row level security;
alter table conteudo.limites enable row level security;
alter table conteudo.config enable row level security;
alter table conteudo.consumo enable row level security;
alter table conteudo.consumo_dia enable row level security;
alter table conteudo.bloqueios enable row level security;
alter table conteudo.marcas enable row level security;
alter table conteudo.sincronizacoes enable row level security;
revoke all on all tables in schema conteudo from public, anon, authenticated;

-- ---------------------------------------------------------------- ajudantes internos

-- O IP de quem chamou (o primeiro do x-forwarded-for que o Supabase repassa).
create or replace function conteudo.ip_requisicao()
returns text language plpgsql stable set search_path = '' as $$
declare
  v_cabecalhos json;
begin
  begin
    v_cabecalhos := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    v_cabecalhos := null;
  end;
  return coalesce(
    nullif(trim(split_part(coalesce(v_cabecalhos ->> 'x-forwarded-for', ''), ',', 1)), ''),
    nullif(v_cabecalhos ->> 'x-real-ip', ''),
    'desconhecido');
end $$;

-- IP só com o começo, para o painel (sem guardar o endereço inteiro).
create or replace function conteudo.ip_mascarado(p_ip text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_ip ~ '^\d+\.\d+\.\d+\.\d+$' then regexp_replace(p_ip, '\.\d+$', '.x')
    when position(':' in p_ip) > 0 then split_part(p_ip, ':', 1) || ':' || split_part(p_ip, ':', 2) || ':…'
    else p_ip end;
$$;

-- Marca invisível de uma conta: 32 caracteres de largura zero (U+200B = 0, U+200C = 1) entre dois U+2060.
create or replace function conteudo.codigo_marca(p_chave text)
returns text language sql immutable set search_path = '' as $$
  select chr(8288) || string_agg(case t.b when '1' then chr(8204) else chr(8203) end, '' order by t.n) || chr(8288)
  from regexp_split_to_table((('x' || substr(md5(p_chave), 1, 8))::bit(32))::text, '') with ordinality as t(b, n);
$$;

-- Põe a marca no fim da primeira frase (não muda nada do que se vê nem do que se lê em voz alta).
create or replace function conteudo.marcar_texto(p_texto text, p_codigo text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_texto is null or p_texto = '' then p_texto
    when strpos(p_texto, '. ') > 0 then left(p_texto, strpos(p_texto, '. ')) || p_codigo || substr(p_texto, strpos(p_texto, '. ') + 1)
    else p_texto || p_codigo end;
$$;

create or replace function conteudo.eh_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.administradores a where a.id_usuario = auth.uid());
$$;

/**
 * Decide se quem chamou pode receber estes itens agora e registra a entrega.
 * Devolve null quando pode; quando não pode, um jsonb {erro, libera_em} (sem exceção, para o registro da
 * recusa não ser desfeito).
 */
create or replace function conteudo.autorizar(p_tipo text, p_ids text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_agora timestamptz := clock_timestamp();
  v_dia date := (clock_timestamp() at time zone 'America/Sao_Paulo')::date;
  v_ip text := conteudo.ip_requisicao();
  v_chave text;
  v_lim conteudo.limites%rowtype;
  v_cfg conteudo.config%rowtype;
  v_novos text[];
  v_n integer;
  v_hora integer;
  v_24h integer;
  v_global integer;
  v_erro text;
  v_libera timestamptz;
begin
  select * into v_lim from conteudo.limites where tipo = p_tipo;
  if not found then return jsonb_build_object('erro', 'tipo_invalido'); end if;
  if coalesce(cardinality(p_ids), 0) = 0 then return null; end if;
  if cardinality(p_ids) > v_lim.lote then return jsonb_build_object('erro', 'lote_grande', 'lote', v_lim.lote); end if;
  select * into v_cfg from conteudo.config where id;

  v_chave := case when v_uid is null then 'ip:' || md5(v_ip) else 'u:' || v_uid::text end;
  if exists (select 1 from conteudo.bloqueios b where b.chave = v_chave) then
    return jsonb_build_object('erro', 'conteudo_bloqueado');
  end if;
  if conteudo.eh_admin() then return null; end if;

  -- Limpeza de vez em quando (1 chamada em 200).
  if random() < 0.005 then
    delete from conteudo.consumo where em < v_agora - interval '3 days';
    delete from conteudo.consumo_dia where dia < v_dia - 180;
  end if;

  select array_agg(distinct i) into v_novos
  from unnest(p_ids) as i
  where not exists (select 1 from conteudo.consumo c
                    where c.chave = v_chave and c.tipo = p_tipo and c.item = i and c.em > v_agora - interval '24 hours');
  v_n := coalesce(cardinality(v_novos), 0);
  if v_n = 0 then return null; end if;

  select count(*) filter (where c.em > v_agora - interval '1 hour'), count(*)
    into v_hora, v_24h
  from conteudo.consumo c
  where c.chave = v_chave and c.tipo = p_tipo and c.em > v_agora - interval '24 hours';

  if v_uid is null then
    if v_24h + v_n > v_lim.anonimo_dia then
      v_erro := 'conta_necessaria';
    else
      -- Itens DIFERENTES entregues a visitantes na última hora: muitos visitantes vendo a mesma questão do
      -- dia não somam; quem troca de IP para baixar o acervo, sim.
      select count(distinct c.item) into v_global from conteudo.consumo c
      where c.tipo = p_tipo and c.em > v_agora - interval '1 hour' and c.chave like 'ip:%'
        and c.item <> all (v_novos);
      if v_global + v_n > v_cfg.anonimo_global_hora then v_erro := 'conta_necessaria'; end if;
    end if;
  elsif v_hora + v_n > v_lim.conta_hora then
    v_erro := 'limite_conteudo';
    select min(c.em) + interval '1 hour' into v_libera from conteudo.consumo c
    where c.chave = v_chave and c.tipo = p_tipo and c.em > v_agora - interval '1 hour';
  elsif v_24h + v_n > v_lim.conta_dia then
    v_erro := 'limite_conteudo';
    select min(c.em) + interval '24 hours' into v_libera from conteudo.consumo c
    where c.chave = v_chave and c.tipo = p_tipo and c.em > v_agora - interval '24 hours';
  end if;

  if v_erro is not null then
    insert into conteudo.consumo_dia as d (chave, dia, tipo, recusas, ip, ultimo_em)
    values (v_chave, v_dia, p_tipo, 1, conteudo.ip_mascarado(v_ip), v_agora)
    on conflict (chave, dia, tipo) do update set recusas = d.recusas + 1, ip = excluded.ip, ultimo_em = excluded.ultimo_em;
    return jsonb_build_object('erro', v_erro, 'libera_em', v_libera);
  end if;

  insert into conteudo.consumo as c (chave, tipo, item, em)
  select v_chave, p_tipo, i, v_agora from unnest(v_novos) as i
  on conflict (chave, tipo, item) do update set em = excluded.em;
  insert into conteudo.consumo_dia as d (chave, dia, tipo, itens, ip, ultimo_em)
  values (v_chave, v_dia, p_tipo, v_n, conteudo.ip_mascarado(v_ip), v_agora)
  on conflict (chave, dia, tipo) do update set itens = d.itens + excluded.itens, ip = excluded.ip, ultimo_em = excluded.ultimo_em;
  return null;
end $$;

-- ---------------------------------------------------------------- entregas (o site chama estas)

create or replace function public.entregar_questoes(p_ids text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ids text[];
  v_recusa jsonb;
begin
  if coalesce(cardinality(p_ids), 0) > 500 then return jsonb_build_object('erro', 'lote_grande'); end if;
  select array_agg(i.id) into v_ids from conteudo.itens i where i.tipo = 'questao' and i.id = any (p_ids);
  v_recusa := conteudo.autorizar('questao', v_ids);
  if v_recusa is not null then return v_recusa; end if;
  return jsonb_build_object('itens', coalesce((select jsonb_agg(i.dados) from conteudo.itens i where i.tipo = 'questao' and i.id = any (v_ids)), '[]'::jsonb));
end $$;

create or replace function public.entregar_comentarios(p_ids text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ids text[];
  v_recusa jsonb;
  v_codigo text;
  v_chave text;
begin
  if coalesce(cardinality(p_ids), 0) > 500 then return jsonb_build_object('erro', 'lote_grande'); end if;
  select array_agg(i.id) into v_ids from conteudo.itens i where i.tipo = 'comentario' and i.id = any (p_ids);
  v_recusa := conteudo.autorizar('comentario', v_ids);
  if v_recusa is not null then return v_recusa; end if;
  if (select c.marca_dagua from conteudo.config c where c.id) and not conteudo.eh_admin() then
    v_chave := case when auth.uid() is null then 'ip:' || md5(conteudo.ip_requisicao()) else 'u:' || auth.uid()::text end;
    v_codigo := conteudo.codigo_marca(v_chave);
    insert into conteudo.marcas (codigo, chave) values (v_codigo, v_chave) on conflict do nothing;
  end if;
  return jsonb_build_object('itens', coalesce((
    select jsonb_object_agg(i.id, case when v_codigo is null then i.dados else
      i.dados
      || case when jsonb_typeof(i.dados -> 'conceito') = 'string'
              then jsonb_build_object('conceito', conteudo.marcar_texto(i.dados ->> 'conceito', v_codigo)) else '{}'::jsonb end
      || case when jsonb_typeof(i.dados -> 'correta') = 'string'
              then jsonb_build_object('correta', conteudo.marcar_texto(i.dados ->> 'correta', v_codigo)) else '{}'::jsonb end
    end)
    from conteudo.itens i where i.tipo = 'comentario' and i.id = any (v_ids)), '{}'::jsonb));
end $$;

/**
 * Um resumo da Biblioteca. Quem assina recebe inteiro; os demais, a prévia: até o bloco
 * `corte`; dali em diante os blocos vêm vazios (só o id, para os links e o "O que vem a seguir" continuarem
 * funcionando) e as seções fechadas só com id e título.
 */
create or replace function public.entregar_capitulo(p_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_dados jsonb;
  v_recusa jsonb;
  v_corte text;
  v_secoes jsonb := '[]'::jsonb;
  v_blocos jsonb;
  v_secao jsonb;
  v_bloco jsonb;
  v_aberto boolean := true;
  v_n integer;
  v_i integer := 0;
  v_tem_corte boolean;
begin
  select i.dados into v_dados from conteudo.itens i where i.tipo = 'capitulo' and i.id = p_id;
  if v_dados is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  v_recusa := conteudo.autorizar('capitulo', array[p_id]);
  if v_recusa is not null then return v_recusa; end if;
  -- `acesso` 'gratis' é prévia para quem não assina e texto inteiro para o assinante (src/biblioteca/tipos.ts);
  -- 'assinante' é o resumo inteiro fechado. Inteiro, só para assinante (ou cortesia, ou liberado) e administrador.
  if conteudo.eh_admin() or (auth.uid() is not null and public.tem_premium_interno(auth.uid())) then
    return jsonb_build_object('capitulo', v_dados);
  end if;

  v_corte := v_dados ->> 'corte';
  if coalesce(v_dados ->> 'acesso', 'gratis') <> 'gratis' then v_aberto := false; v_corte := null; end if;
  v_n := jsonb_array_length(coalesce(v_dados -> 'secoes', '[]'::jsonb));
  v_tem_corte := v_aberto and v_corte is not null and exists (
    select 1 from jsonb_array_elements(v_dados -> 'secoes') s, jsonb_array_elements(s -> 'blocos') b where b ->> 'id' = v_corte);
  for v_secao in select value from jsonb_array_elements(coalesce(v_dados -> 'secoes', '[]'::jsonb)) loop
    v_i := v_i + 1;
    -- Sem `corte` (capítulo antigo): abre um terço das seções, como o site faz.
    if v_aberto and not v_tem_corte and v_i > greatest(1, ceil(v_n / 3.0)::integer) then v_aberto := false; end if;
    v_blocos := '[]'::jsonb;
    for v_bloco in select value from jsonb_array_elements(coalesce(v_secao -> 'blocos', '[]'::jsonb)) loop
      if v_aberto then
        v_blocos := v_blocos || jsonb_build_array(v_bloco);
        if v_tem_corte and v_bloco ->> 'id' = v_corte then v_aberto := false; end if;
      else
        v_blocos := v_blocos || jsonb_build_array(jsonb_build_object('id', v_bloco -> 'id', 'tipo', 'p', 't', ''));
      end if;
    end loop;
    v_secoes := v_secoes || jsonb_build_array(jsonb_build_object('id', v_secao -> 'id', 'titulo', v_secao -> 'titulo', 'blocos', v_blocos)
      || case when v_secao ? 'radar' then jsonb_build_object('radar', v_secao -> 'radar') else '{}'::jsonb end);
  end loop;
  return jsonb_build_object('capitulo', v_dados || jsonb_build_object('secoes', v_secoes, 'previa', true));
end $$;

create or replace function public.entregar_baralho(p_area text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_dados jsonb;
  v_recusa jsonb;
begin
  select i.dados into v_dados from conteudo.itens i where i.tipo = 'baralho' and i.id = p_area;
  if v_dados is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  v_recusa := conteudo.autorizar('baralho', array[p_area]);
  if v_recusa is not null then return v_recusa; end if;
  return jsonb_build_object('baralho', v_dados);
end $$;

/**
 * O resumão (#/resumos/frases e o adendo "Frases que caem" dos resumos). Quem assina recebe tudo; os demais, a
 * primeira área inteira (a amostra) e as duas primeiras frases de cada foco das outras (o adendo de amostra).
 * Conta no limite dos resumos.
 */
create or replace function public.entregar_resumao()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_dados jsonb;
  v_recusa jsonb;
begin
  select i.dados into v_dados from conteudo.itens i where i.tipo = 'resumao' and i.id = 'resumao';
  if v_dados is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  v_recusa := conteudo.autorizar('capitulo', array['resumao']);
  if v_recusa is not null then return v_recusa; end if;
  if conteudo.eh_admin() or (auth.uid() is not null and public.tem_premium_interno(auth.uid())) then
    return jsonb_build_object('resumao', v_dados);
  end if;
  return jsonb_build_object('resumao', v_dados || jsonb_build_object('previa', true, 'areas', (
    select coalesce(jsonb_agg(case when a.n = 1 then a.area else a.area || jsonb_build_object('focos', (
      select coalesce(jsonb_agg(f.foco || jsonb_build_object('frases', (
        select coalesce(jsonb_agg(fr.frase order by fr.k), '[]'::jsonb)
        from jsonb_array_elements(coalesce(f.foco -> 'frases', '[]'::jsonb)) with ordinality fr(frase, k) where fr.k <= 2))
        order by f.j), '[]'::jsonb)
      from jsonb_array_elements(coalesce(a.area -> 'focos', '[]'::jsonb)) with ordinality f(foco, j))) end order by a.n), '[]'::jsonb)
    from jsonb_array_elements(coalesce(v_dados -> 'areas', '[]'::jsonb)) with ordinality a(area, n))));
end $$;
revoke all on function public.entregar_resumao() from public;
grant execute on function public.entregar_resumao() to anon, authenticated;

-- O site pergunta uma vez se o cofre já tem o acervo (enquanto não tiver, lê os arquivos de antes).
create or replace function public.cofre_conteudo_pronto()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'questoes', (select count(*) from conteudo.itens where tipo = 'questao'),
    'comentarios', (select count(*) from conteudo.itens where tipo = 'comentario'),
    'capitulos', (select count(*) from conteudo.itens where tipo = 'capitulo'),
    'baralhos', (select count(*) from conteudo.itens where tipo = 'baralho'));
$$;

revoke all on function public.entregar_questoes(text[]) from public;
revoke all on function public.entregar_comentarios(text[]) from public;
revoke all on function public.entregar_capitulo(text) from public;
revoke all on function public.entregar_baralho(text) from public;
revoke all on function public.cofre_conteudo_pronto() from public;
grant execute on function public.entregar_questoes(text[]) to anon, authenticated;
grant execute on function public.entregar_comentarios(text[]) to anon, authenticated;
grant execute on function public.entregar_capitulo(text) to anon, authenticated;
grant execute on function public.entregar_baralho(text) to anon, authenticated;
grant execute on function public.cofre_conteudo_pronto() to anon, authenticated;
revoke all on all functions in schema conteudo from public, anon, authenticated;

-- ---------------------------------------------------------------- sincronização (só a chave de serviço do deploy)

-- Um objeto só ({id: hash}): a API limita a 1.000 linhas por resposta, e o acervo tem mais de 10 mil.
drop function if exists public.cofre_hashes(text);
create function public.cofre_hashes(p_tipo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(i.id, i.hash), '{}'::jsonb) from conteudo.itens i where i.tipo = p_tipo;
$$;

-- p_itens: [{"id": "...", "grupo": "...", "hash": "...", "dados": {...}}, ...]
create or replace function public.cofre_gravar(p_tipo text, p_itens jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  insert into conteudo.itens as i (tipo, id, grupo, hash, dados, atualizado_em)
  select p_tipo, e ->> 'id', e ->> 'grupo', e ->> 'hash', e -> 'dados', now()
  from jsonb_array_elements(p_itens) e
  on conflict (tipo, id) do update set grupo = excluded.grupo, hash = excluded.hash, dados = excluded.dados, atualizado_em = now();
  get diagnostics v_n = row_count;
  insert into conteudo.sincronizacoes (tipo, gravados) values (p_tipo, v_n);
  return v_n;
end $$;

create or replace function public.cofre_apagar(p_tipo text, p_ids text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  delete from conteudo.itens i where i.tipo = p_tipo and i.id = any (p_ids);
  get diagnostics v_n = row_count;
  insert into conteudo.sincronizacoes (tipo, gravados, apagados) values (p_tipo, 0, v_n);
  return v_n;
end $$;

revoke all on function public.cofre_hashes(text) from public, anon, authenticated;
revoke all on function public.cofre_gravar(text, jsonb) from public, anon, authenticated;
revoke all on function public.cofre_apagar(text, text[]) from public, anon, authenticated;
grant execute on function public.cofre_hashes(text) to service_role;
grant execute on function public.cofre_gravar(text, jsonb) to service_role;
grant execute on function public.cofre_apagar(text, text[]) to service_role;

-- ---------------------------------------------------------------- painel (Segurança)

create or replace function public.admin_seguranca_resumo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.exigir_administrador();
  return jsonb_build_object(
    'cofre', (select coalesce(jsonb_object_agg(t.tipo, t.n), '{}'::jsonb) from (select tipo, count(*) n from conteudo.itens group by tipo) t),
    'ultima_sincronizacao', (select max(em) from conteudo.sincronizacoes),
    'limites', (select coalesce(jsonb_agg(to_jsonb(l) order by l.tipo), '[]'::jsonb) from conteudo.limites l),
    'config', (select to_jsonb(c) from conteudo.config c where c.id),
    'hoje', (select jsonb_build_object('entregas', coalesce(sum(d.itens), 0), 'recusas', coalesce(sum(d.recusas), 0),
                                       'contas', count(distinct d.chave) filter (where d.chave like 'u:%'),
                                       'visitantes', count(distinct d.chave) filter (where d.chave like 'ip:%'))
             from conteudo.consumo_dia d where d.dia = v_dia),
    -- Quem mais recebeu nos últimos 7 dias (por pessoa ou IP), com as recusas e o bloqueio.
    'maiores', (select coalesce(jsonb_agg(x order by x.total desc), '[]'::jsonb) from (
       select d.chave,
              sum(d.itens) total,
              sum(d.recusas) recusas,
              sum(d.itens) filter (where d.dia = v_dia) hoje,
              max(d.itens) filter (where d.tipo = 'questao') pico_questoes_dia,
              jsonb_object_agg(d.tipo, d.itens) filter (where d.dia = v_dia) hoje_por_tipo,
              max(d.ultimo_em) ultimo_em,
              max(d.ip) ip,
              (select u.email from auth.users u where d.chave = 'u:' || u.id::text) email,
              case when d.chave like 'u:%' then public.tem_premium_interno(substr(d.chave, 3)::uuid) else false end premium,
              exists (select 1 from conteudo.bloqueios b where b.chave = d.chave) bloqueado
       from conteudo.consumo_dia d
       where d.dia >= v_dia - 6
       group by d.chave
       order by sum(d.itens) desc
       limit 40) x),
    'bloqueados', (select coalesce(jsonb_agg(jsonb_build_object('chave', b.chave, 'motivo', b.motivo, 'criado_em', b.criado_em,
                     'email', (select u.email from auth.users u where b.chave = 'u:' || u.id::text)) order by b.criado_em desc), '[]'::jsonb)
                   from conteudo.bloqueios b)
  );
end $$;

create or replace function public.admin_seguranca_historico(p_chave text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  return (select coalesce(jsonb_agg(to_jsonb(d) order by d.dia desc, d.tipo), '[]'::jsonb)
          from conteudo.consumo_dia d where d.chave = p_chave and d.dia >= (now() at time zone 'America/Sao_Paulo')::date - 60);
end $$;

create or replace function public.admin_bloquear_conteudo(p_chave text, p_motivo text, p_bloquear boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  if p_chave is null or p_chave !~ '^(u|ip):' then raise exception 'chave_invalida'; end if;
  if p_bloquear then
    insert into conteudo.bloqueios (chave, motivo, por) values (p_chave, left(p_motivo, 300), auth.uid())
    on conflict (chave) do update set motivo = excluded.motivo, por = excluded.por, criado_em = now();
  else
    delete from conteudo.bloqueios where chave = p_chave;
  end if;
end $$;

create or replace function public.admin_definir_limite_conteudo(p_tipo text, p_conta_hora integer, p_conta_dia integer, p_anonimo_dia integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  update conteudo.limites set conta_hora = p_conta_hora, conta_dia = p_conta_dia, anonimo_dia = p_anonimo_dia, atualizado_em = now()
  where tipo = p_tipo;
  if not found then raise exception 'tipo_invalido'; end if;
end $$;

create or replace function public.admin_definir_config_cofre(p_anonimo_global_hora integer, p_marca_dagua boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_administrador();
  update conteudo.config set anonimo_global_hora = p_anonimo_global_hora, marca_dagua = p_marca_dagua, atualizado_em = now() where id;
end $$;

-- Cola-se um trecho copiado (de outro site, de um PDF, de um grupo): se ele tem a marca, diz de quem veio.
create or replace function public.admin_identificar_marca(p_texto text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_achado text[];
  v_chave text;
begin
  perform public.exigir_administrador();
  v_achado := regexp_match(coalesce(p_texto, ''), chr(8288) || '([' || chr(8203) || chr(8204) || ']{32})' || chr(8288));
  if v_achado is null then return jsonb_build_object('achou', false); end if;
  select m.chave into v_chave from conteudo.marcas m where m.codigo = chr(8288) || v_achado[1] || chr(8288);
  return jsonb_build_object('achou', true, 'chave', v_chave,
    'email', (select u.email from auth.users u where v_chave = 'u:' || u.id::text),
    'bloqueado', exists (select 1 from conteudo.bloqueios b where b.chave = v_chave));
end $$;

revoke all on function public.admin_seguranca_resumo() from public, anon;
revoke all on function public.admin_seguranca_historico(text) from public, anon;
revoke all on function public.admin_bloquear_conteudo(text, text, boolean) from public, anon;
revoke all on function public.admin_definir_limite_conteudo(text, integer, integer, integer) from public, anon;
revoke all on function public.admin_definir_config_cofre(integer, boolean) from public, anon;
revoke all on function public.admin_identificar_marca(text) from public, anon;
grant execute on function public.admin_seguranca_resumo() to authenticated;
grant execute on function public.admin_seguranca_historico(text) to authenticated;
grant execute on function public.admin_bloquear_conteudo(text, text, boolean) to authenticated;
grant execute on function public.admin_definir_limite_conteudo(text, integer, integer, integer) to authenticated;
grant execute on function public.admin_definir_config_cofre(integer, boolean) to authenticated;
grant execute on function public.admin_identificar_marca(text) to authenticated;
