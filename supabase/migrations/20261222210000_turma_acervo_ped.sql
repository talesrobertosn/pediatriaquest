-- Reutiliza a primeira resposta por pessoa e a atualização de 20 minutos de turma_ped.
-- As tabelas internas continuam com RLS e sem acesso direto. Um único JSON evita
-- truncar a lista no limite de linhas da API. Nenhuma alternativa sai nesta consulta.
begin;
create function ped_interno.turma_acervo() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Entre na conta para ver a turma';
  end if;
  perform ped_interno.atualizar_turma();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', e.questao, 'respondentes', e.respondentes, 'acertos', e.acertos))
    from ped_interno.turma_estatisticas e
    where e.respondentes >= 3 and round(100.0 * e.acertos / e.respondentes) < 50
  ), '[]'::jsonb);
end;
$$;

create function public.ped_turma_acervo() returns jsonb
language sql volatile security invoker set search_path = '' as $$ select ped_interno.turma_acervo() $$;

revoke all on function ped_interno.turma_acervo(), public.ped_turma_acervo() from public, anon, authenticated;
grant execute on function ped_interno.turma_acervo(), public.ped_turma_acervo() to authenticated;
commit;
