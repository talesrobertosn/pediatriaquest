-- A ficha da pessoa e as ações do painel, com registro de tudo. Do Orto: detalhe_usuario_admin, atividade_usuario_admin,
-- assinatura_usuario_admin, conceder_cortesia_admin, desconectar_usuario_admin e ocultar_ranking_admin.
--   public.ped_ficha_admin(conta)           tudo o que a ficha mostra, em uma leitura.
--   public.ped_ficha_acao(conta, acao, d)   cortesia, teste, observação, desconectar e ranking.
--   public.ped_painel_servico(acao, d)      só para a função painel-acoes: lê a conta e o pagamento e grava o registro.
-- Não guarda nem mostra CPF, cartão, endereço de rede ou texto de e-mail.
begin;

-- Quem fez, quando e o quê. A observação interna também mora aqui. Some junto com a conta excluída.
create table ped_interno.painel_registros(
 id bigint generated always as identity primary key,
 usuario uuid not null references auth.users(id) on delete cascade,
 autor uuid references auth.users(id) on delete set null,
 acao text not null check(acao in ('cortesia','retirar_cortesia','teste','retirar_teste','observacao','desconectar',
  'ocultar_ranking','mostrar_ranking','reembolso','encerrar_renovacao','escrever','reprocessar')),
 detalhe jsonb not null default '{}',
 situacao text not null default 'feito' check(situacao in ('andamento','feito','falhou')),
 quando timestamptz not null default now()
);
create index on ped_interno.painel_registros(usuario,quando desc);
create index on ped_interno.painel_registros(autor);
-- Fora do ranking por decisão da equipe. A participação da pessoa continua guardada e volta quando a marca sai.
create table ped_interno.ranking_ocultos(
 usuario uuid primary key references auth.users(id) on delete cascade
);
alter table ped_interno.painel_registros enable row level security;
alter table ped_interno.ranking_ocultos enable row level security;
revoke all on ped_interno.painel_registros,ped_interno.ranking_ocultos from public,anon,authenticated;

create function ped_interno.ranking_pular_ocultos() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from ped_interno.ranking_ocultos o where o.usuario=new.usuario) then return null; end if;
 return new;
end $$;
create trigger pular_ocultos before insert on ped_interno.ranking_pontos
 for each row execute function ped_interno.ranking_pular_ocultos();

-- As respostas guardadas de uma conta. Datas no futuro e linhas fora do formato ficam de fora.
create function ped_interno.respostas_de(u uuid)
returns table(ordem bigint,id text,certa boolean,quando timestamptz,simulado boolean)
language sql stable security definer set search_path='' as $$
 with r as (
  select x.n,x.v->>'id' id,case when jsonb_typeof(x.v->'certa')='boolean' then (x.v->>'certa')::boolean end certa,
   case when jsonb_typeof(x.v->'data')='number' and x.v->>'data' ~ '^[0-9]{1,13}$' then to_timestamp((x.v->>'data')::numeric/1000) end quando,
   coalesce(x.v->>'modo','')='simulado' simulado
  from public.ped_progresso p cross join lateral jsonb_array_elements(
   case when jsonb_typeof(p.dados->'historico')='array' then p.dados->'historico' else '[]'::jsonb end) with ordinality x(v,n)
  where p.usuario=u)
 select r.n,r.id,r.certa,r.quando,r.simulado from r where r.id ~ '^[a-z0-9-]{3,80}:[0-9]{1,4}$' and r.quando<=now()
$$;

create function public.ped_ficha_admin(conta uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 c auth.users;
 d jsonb;
 h jsonb;
 hoje date:=ped_interno.hoje_sp();
begin
 perform ped_interno.so_admin();
 select * into c from auth.users where id=conta;
 if not found or c.deleted_at is not null then return null; end if;
 select p.dados into d from public.ped_progresso p where p.usuario=conta;
 -- Uma leitura do histórico, usada em todos os quadros da ficha.
 with r as materialized (select *,(quando at time zone 'America/Sao_Paulo') local from ped_interno.respostas_de(conta)),
 cortes as (select *,case when quando-lag(quando) over(order by quando,ordem)<interval '30 minutes' then 0 else 1 end novo from r),
 blocos as (select *,sum(novo) over(order by quando,ordem) bloco from cortes),
 estudos as (select min(quando) inicio,max(quando) fim,count(*) respostas,count(certa) avaliadas,count(*) filter(where certa) certas,
   bool_or(simulado) simulado from blocos group by bloco order by 1 desc limit 80),
 dias as (select local::date dia,count(*) respostas,count(distinct id) questoes,count(certa) avaliadas,count(*) filter(where certa) certas
  from r where local::date>hoje-30 group by 1),
 horas as (select extract(hour from local)::int hora,count(*) n from r where local::date>hoje-30 group by 1),
 questoes as (select id,(array_agg(certa order by quando,ordem) filter(where certa is not null))[1] primeira,
   (array_agg(certa order by quando desc,ordem desc) filter(where certa is not null))[1] ultima from r group by id)
 select jsonb_build_object(
  'dias',(select coalesce(jsonb_agg(jsonb_build_object('dia',hoje-n,'respostas',coalesce(x.respostas,0),'questoes',coalesce(x.questoes,0),
    'avaliadas',coalesce(x.avaliadas,0),'certas',coalesce(x.certas,0)) order by n desc),'[]') from generate_series(0,29) n left join dias x on x.dia=hoje-n),
  'horas',(select jsonb_agg(coalesce(x.n,0) order by g) from generate_series(0,23) g left join horas x on x.hora=g),
  'estudos',(select coalesce(jsonb_agg(to_jsonb(e) order by e.inicio desc),'[]') from estudos e),
  -- Uma linha por questão com nota: número, primeira e última resposta. O navegador junta por tema.
  'questoes',(select coalesce(jsonb_agg(jsonb_build_array(q.id,case when q.primeira then 1 else 0 end,case when q.ultima then 1 else 0 end)),'[]')
   from questoes q where q.primeira is not null)) into h;
 return h||jsonb_build_object(
  'conta',jsonb_build_object('id',c.id,'nome',ped_interno.nome_de(c.id),'email',c.email,'cadastro',c.created_at,'confirmado',c.email_confirmed_at,
   'login',c.last_sign_in_at,'google',coalesce(to_jsonb(c)->'raw_app_meta_data'->'providers' ? 'google',false),
   'equipe',exists(select 1 from ped_interno.administradores a where a.usuario=conta),
   'favoritas',case when jsonb_typeof(d->'favoritas')='array' then jsonb_array_length(d->'favoritas') else 0 end,
   'notas',case when jsonb_typeof(d->'notas')='object' then (select count(*) from jsonb_object_keys(d->'notas')) else 0 end),
  'visto',(select p.visto from ped_interno.presenca p where p.usuario=conta),
  -- O navegador vira uma descrição curta na tela. O endereço de rede não sai daqui.
  'acessos',coalesce((select jsonb_agg(jsonb_build_object('criado',s.created_at,'aparelho',left(to_jsonb(s)->>'user_agent',300)) order by s.created_at desc)
   from (select * from auth.sessions where user_id=conta order by created_at desc limit 30) s),'[]'),
  'emails',coalesce((select jsonb_agg(jsonb_build_object('assunto',e.assunto,'modelo',e.modelo,'criado',e.criado,'estado',e.estado) order by e.criado desc)
   from (select * from ped_interno.emails where usuario=conta and not equipe order by criado desc limit 60) e),'[]'),
  'assinatura',ped_interno.assinatura_de(conta),
  'pagamentos',coalesce((select jsonb_agg(jsonb_build_object('id',a.pagamento,'pedido',p.id,'plano',p.plano,'meio',p.meio,'centavos',p.centavos,
    'estado',a.estado,'aprovado',a.aprovado,'atualizado',a.atualizado,'inicio',f.inicio,'fim',f.fim) order by coalesce(a.aprovado,a.atualizado) desc)
   from ped_interno.mp_pagamentos a join ped_interno.mp_pedidos p on p.id=a.pedido
   left join ped_interno.periodos(conta) f on f.pagamento=a.pagamento where p.usuario=conta),'[]'),
  'pedidos',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'plano',p.plano,'meio',p.meio,'centavos',p.centavos,'estado',p.estado,
    'criado',p.criado,'expira',p.expira,'atualizado',p.atualizado) order by p.criado desc)
   from (select * from ped_interno.mp_pedidos where usuario=conta order by criado desc limit 40) p),'[]'),
  'avisos',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'tipo',a.tipo,'recurso',a.recurso,'recebido',a.recebido,'situacao',a.situacao,'erro',a.erro) order by a.recebido desc)
   from (select v.* from ped_interno.mp_avisos v join ped_interno.mp_pedidos p on p.id=v.pedido where p.usuario=conta order by v.recebido desc limit 40) a),'[]'),
  'especial',(select jsonb_build_object('tipo',e.tipo,'ate',e.ate,'vale',coalesce(e.ate,'infinity')>now()) from ped_interno.acesso_especial e where e.usuario=conta),
  'limite',(select jsonb_build_object('ligado',k.limite_ativo,'questoes',k.questoes,'usadas',coalesce((select j.usadas from ped_interno.acesso_janela j
    where j.usuario=conta and j.tipo='questao' and j.inicio>now()-interval '24 hours'),0)) from ped_interno.acesso_config k),
  'ranking',jsonb_build_object('apelido',(select r.apelido from ped_interno.ranking_perfis r where r.usuario=conta),
   'oculto',exists(select 1 from ped_interno.ranking_ocultos o where o.usuario=conta)),
  'registros',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'acao',r.acao,'detalhe',r.detalhe,'situacao',r.situacao,'quando',r.quando,
    'autor',case when r.autor is not null then coalesce(ped_interno.nome_de(r.autor),(select split_part(x.email,'@',1) from auth.users x where x.id=r.autor)) end) order by r.id desc)
   from (select * from ped_interno.painel_registros where usuario=conta order by id desc limit 200) r),'[]'));
end $$;

-- Cada ação confere, muda e registra na mesma transação. A recusa volta como frase pronta em "erro".
create function public.ped_ficha_acao(conta uuid,acao text,d jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 eu uuid:=auth.uid();
 motivo text:=btrim(coalesce(d->>'motivo',''));
 antes ped_interno.acesso_especial;
 dia date;
 prazo timestamptz;
 quantas integer;
 guardar jsonb:='{}';
begin
 perform ped_interno.so_admin();
 perform 1 from auth.users where id=conta and deleted_at is null for update;
 if not found then return '{"erro":"Esta conta não existe mais."}'; end if;
 if length(motivo)>300 then return '{"erro":"Use até 300 letras no motivo."}'; end if;
 if acao in ('cortesia','retirar_cortesia','ocultar_ranking') and length(motivo)<3 then return '{"erro":"Escreva o motivo."}'; end if;
 select * into antes from ped_interno.acesso_especial where usuario=conta for update;

 if acao='cortesia' then
  if antes.tipo='teste' then return '{"erro":"Esta é uma conta de teste. Tire a marca de teste antes de dar cortesia."}'; end if;
  if d->>'ate' is null then
   if d->'sem_prazo' is distinct from 'true'::jsonb then return '{"erro":"Escolha até quando vale."}'; end if;
  else
   if d->>'ate' !~ '^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then return '{"erro":"Escolha uma data válida."}'; end if;
   begin dia:=(d->>'ate')::date; exception when others then return '{"erro":"Escolha uma data válida."}'; end;
   if dia<=ped_interno.hoje_sp() or dia>ped_interno.hoje_sp()+1830 then return '{"erro":"A data precisa ser depois de hoje e em até cinco anos."}'; end if;
   -- Vale até o fim do dia escolhido, em Brasília.
   prazo:=((dia+1)::timestamp at time zone 'America/Sao_Paulo')-interval '1 second';
  end if;
  insert into ped_interno.acesso_especial as e(usuario,tipo,ate) values(conta,'cortesia',prazo)
   on conflict(usuario) do update set tipo='cortesia',ate=excluded.ate where e.usuario=conta;
  guardar:=jsonb_build_object('motivo',motivo,'ate',prazo,'prorrogou',antes.tipo is not null,'antes',antes.ate);
 elsif acao='retirar_cortesia' then
  if antes.tipo is distinct from 'cortesia' then return '{"erro":"Esta conta não tem cortesia."}'; end if;
  delete from ped_interno.acesso_especial where usuario=conta and tipo='cortesia';
  guardar:=jsonb_build_object('motivo',motivo,'antes',antes.ate);
 elsif acao='teste' then
  if antes.tipo='cortesia' and coalesce(antes.ate,'infinity')>now() then return '{"erro":"Esta conta tem cortesia. Retire a cortesia antes."}'; end if;
  if antes.tipo='teste' then return '{"erro":"Esta conta já é de teste."}'; end if;
  insert into ped_interno.acesso_especial as e(usuario,tipo,ate) values(conta,'teste',null)
   on conflict(usuario) do update set tipo='teste',ate=null where e.usuario=conta;
  guardar:=jsonb_strip_nulls(jsonb_build_object('motivo',nullif(motivo,'')));
 elsif acao='retirar_teste' then
  delete from ped_interno.acesso_especial where usuario=conta and tipo='teste';
  if not found then return '{"erro":"Esta conta não é de teste."}'; end if;
 elsif acao='observacao' then
  if length(btrim(coalesce(d->>'texto',''))) not between 2 and 2000 then return '{"erro":"Escreva de 2 a 2.000 letras."}'; end if;
  guardar:=jsonb_build_object('texto',btrim(d->>'texto'));
 elsif acao='desconectar' then
  if conta=eu then return '{"erro":"Para sair da sua própria conta, use o menu do site."}'; end if;
  if exists(select 1 from ped_interno.administradores a where a.usuario=conta) then return '{"erro":"Contas da equipe não são desconectadas por aqui."}'; end if;
  delete from auth.sessions where user_id=conta;
  get diagnostics quantas=row_count;
  delete from ped_interno.presenca where usuario=conta;
  guardar:=jsonb_strip_nulls(jsonb_build_object('acessos',quantas,'motivo',nullif(motivo,'')));
 elsif acao='ocultar_ranking' then
  insert into ped_interno.ranking_ocultos values(conta) on conflict do nothing;
  if not found then return '{"erro":"Esta conta já está fora do ranking."}'; end if;
  delete from ped_interno.ranking_pontos where usuario=conta;
  guardar:=jsonb_build_object('motivo',motivo);
 elsif acao='mostrar_ranking' then
  delete from ped_interno.ranking_ocultos where usuario=conta;
  if not found then return '{"erro":"Esta conta não está escondida."}'; end if;
  -- A lista se refaz sozinha na próxima abertura.
  update ped_interno.ranking_estado set atualizado='epoch' where id;
 else
  raise invalid_parameter_value using message='Ação inválida';
 end if;
 insert into ped_interno.painel_registros(usuario,autor,acao,detalhe) values(conta,eu,acao,guardar);
 return '{"ok":true}';
end $$;

-- Para a função painel-acoes, que já conferiu o administrador. O registro nasce antes da chamada ao Mercado Pago
-- ou ao correio e recebe o resultado depois: uma queda no meio deixa rastro.
create function public.ped_painel_servico(acao text,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r bigint;
begin
 if acao='conta' then
  return (select jsonb_build_object('id',u.id,'nome',ped_interno.nome_de(u.id),'email',u.email,'confirmado',u.email_confirmed_at is not null,
   'suspensa',coalesce(u.banned_until>now(),false)) from auth.users u where u.id=(d->>'id')::uuid and u.deleted_at is null);
 elsif acao='cartao' then
  return (select to_jsonb(p) from ped_interno.mp_pedidos p where p.usuario=(d->>'usuario')::uuid and p.meio='cartao'
   and p.estado in ('authorized','paused') and p.externo is not null order by p.criado desc limit 1);
 elsif acao='pagamento' then
  return (select to_jsonb(p)||jsonb_build_object('pagamento',a.pagamento,'estado_pagamento',a.estado) from ped_interno.mp_pagamentos a
   join ped_interno.mp_pedidos p on p.id=a.pedido where a.pagamento=d->>'pagamento');
 elsif acao='aviso' then
  return (select to_jsonb(a) from ped_interno.mp_avisos a where a.id=d->>'id');
 -- Com o pedido no lugar da conta, o dono do pedido. Sem dono, não há ficha onde guardar.
 elsif acao='registrar' then
  insert into ped_interno.painel_registros(usuario,autor,acao,detalhe,situacao)
   select u.id,(d->>'autor')::uuid,d->>'acao',coalesce(d->'detalhe','{}'),coalesce(d->>'situacao','andamento') from auth.users u
   where u.id=coalesce((d->>'usuario')::uuid,(select p.usuario from ped_interno.mp_pedidos p where p.id=(d->>'pedido')::uuid)) returning id into r;
  return to_jsonb(r);
 elsif acao='concluir' then
  update ped_interno.painel_registros set situacao=d->>'situacao',detalhe=detalhe||coalesce(d->'detalhe','{}') where id=(d->>'id')::bigint;
  return to_jsonb(found);
 end if;
 raise invalid_parameter_value using message='Pedido inválido';
end $$;

revoke all on function ped_interno.ranking_pular_ocultos(),ped_interno.respostas_de(uuid),public.ped_ficha_admin(uuid),
 public.ped_ficha_acao(uuid,text,jsonb),public.ped_painel_servico(text,jsonb) from public,anon,authenticated;
grant execute on function public.ped_ficha_admin(uuid),public.ped_ficha_acao(uuid,text,jsonb) to authenticated;
grant execute on function public.ped_painel_servico(text,jsonb) to service_role;
commit;
