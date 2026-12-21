-- Cofre do conteúdo, parte 2 (11/12/2026): as edições do painel deixam de sair inteiras para qualquer visitante.
--
-- Antes: edicoes_questoes() devolvia a qualquer pessoa, sem conta, a questão editada inteira (enunciado,
-- alternativas, gabarito e comentário).
-- Agora:
--   * enquanto o cofre estiver vazio (o deploy ainda não enviou o acervo), nada muda;
--   * com o cofre cheio, quem não é administrador recebe só o que o índice usa (prova, ano, anulada,
--     escondida/apagada, imagens e se tem comentário); o texto editado vai junto da própria questão, por
--     entregar_questoes, que conta no limite de cada conta.
-- Não altera nenhum dado existente.

create or replace function public.edicoes_questoes()
returns table (id_questao text, dados jsonb, editado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id_questao,
         case
           when conteudo.eh_admin() or not exists (select 1 from conteudo.itens i where i.tipo = 'questao') then e.dados
           else (e.dados - 'enunciado' - 'alternativas' - 'gabarito' - 'respostaEsperada' - 'comentario' - 'comentarioIA')
                || jsonb_build_object(
                     '_c', (nullif(e.dados ->> 'comentario', '') is not null or jsonb_typeof(e.dados -> 'comentarioIA') = 'object'),
                     '_semc', (e.dados ? 'comentario' and e.dados ? 'comentarioIA'
                               and nullif(e.dados ->> 'comentario', '') is null
                               and jsonb_typeof(e.dados -> 'comentarioIA') is distinct from 'object'))
                || case when e.dados ? 'comentarioIA'
                        then jsonb_build_object('_cia', jsonb_typeof(e.dados -> 'comentarioIA') = 'object') else '{}'::jsonb end
         end,
         e.editado_em
  from public.questoes_edicoes e;
$$;
revoke all on function public.edicoes_questoes() from public;
grant execute on function public.edicoes_questoes() to anon, authenticated;

-- A questão sai do cofre já com a sua edição (campo _edicao), para o site aplicar por cima.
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
  return jsonb_build_object('itens', coalesce((
    select jsonb_agg(case when e.dados is null then i.dados else i.dados || jsonb_build_object('_edicao', e.dados) end)
    from conteudo.itens i
    left join public.questoes_edicoes e on e.id_questao = i.id
    where i.tipo = 'questao' and i.id = any (v_ids)), '[]'::jsonb));
end $$;
revoke all on function public.entregar_questoes(text[]) from public;
grant execute on function public.entregar_questoes(text[]) to anon, authenticated;
