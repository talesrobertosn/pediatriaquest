-- Revisar antes de aplicar. A conta exibida serve só para detectar uma troca de sessão.
begin;
create function ped_interno.excluir_minha_conta(conta_exibida uuid, confirmacao text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  titular uuid := auth.uid();
begin
  if titular is null or conta_exibida is distinct from titular
    or confirmacao is distinct from 'EXCLUIR' or ped_acesso.atual() is not true then
    raise insufficient_privilege using message = 'Confira a conta e a confirmação';
  end if;
  -- O vínculo dos relatos usa SET NULL. Remover o texto do próprio titular antes disso.
  delete from ped_interno.relatos_erro where usuario = titular;
  -- As chaves estrangeiras removem o progresso, as sessões e participações.
  -- Edições editoriais continuam sem identificação do autor.
  delete from auth.users where id = titular;
  if not found then raise exception 'Conta não encontrada'; end if;
  return true;
end;
$$;

create function public.ped_excluir_minha_conta(conta_exibida uuid, confirmacao text)
returns boolean language sql volatile security invoker set search_path = '' as $$
  select ped_interno.excluir_minha_conta(conta_exibida, confirmacao)
$$;
revoke all on function ped_interno.excluir_minha_conta(uuid,text), public.ped_excluir_minha_conta(uuid,text)
  from public, anon, authenticated;
grant execute on function ped_interno.excluir_minha_conta(uuid,text), public.ped_excluir_minha_conta(uuid,text)
  to authenticated;
commit;
