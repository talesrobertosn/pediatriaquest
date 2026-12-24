// Teste opcional com @electric-sql/pglite em memória: ficha, ações, agora e avisos do painel. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,email text,created_at timestamptz default now(),raw_user_meta_data jsonb,raw_app_meta_data jsonb,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz,user_agent text,ip inet);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
alter table storage.objects enable row level security; grant usage on schema storage to authenticated,anon; grant all on storage.objects to authenticated,anon;`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(dir+f,'utf8'))
await db.exec("insert into auth.users(id,email,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@exemplo.test',jsonb_build_object('nome','Pessoa '||n) from generate_series(1,6) n;"+
  "insert into auth.sessions(id,user_id,user_agent,ip) select id,id,'Navegador Windows Chrome','203.0.113.9' from auth.users; insert into ped_interno.administradores values('"+id(1)+"'),('"+id(6)+"')")
const q=async(s,p=[])=>(await db.query('select public.ped_'+s+' as r',p)).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const dono=s=>db.exec('reset role;'+s),negado=e=>e.code==='42501'
const servico=async(acao,d)=>{await db.exec('reset role;set role service_role');return q('painel_servico($1,$2)',[acao,d])}
const agir=async(n,acao,d={})=>{await como(1);return q('ficha_acao($1,$2,$3)',[id(n),acao,d])}
const ficha=async n=>{await como(1);return q('ficha_admin($1)',[id(n)])}

// Visitante e conta comum: nada abre, nem por dentro.
const publicas=["ficha_admin('"+id(3)+"')","ficha_acao('"+id(3)+"','observacao','{\"texto\":\"oi\"}')","agora_admin()","sinais_admin()","avisos_decisoes_admin()","aviso_decidir_admin('x','conferido')","auditoria_pagamentos_admin()"]
for(const quem of [0,2])for(const f of [...publicas,"painel_servico('conta','{}')"]){await como(quem);await a.rejects(q(f),negado,quem+f)}
for(const quem of [0,1,2])for(const t of ['painel_registros','ranking_ocultos','mp_avisos_decisoes']){await como(quem);await a.rejects(db.query('select * from ped_interno.'+t),negado,t)}
await como(1);await a.rejects(db.query("select * from ped_interno.respostas_de('"+id(2)+"')"),negado);await a.rejects(q("painel_servico('conta','{}')"),negado)

// Ficha de quem não fez nada: tudo vazio e nada nulo onde a tela espera lista.
let f=await ficha(5)
for(const k of ['estudos','questoes','emails','pagamentos','pedidos','avisos','registros'])a.deepEqual(f[k],[],k)
a.equal(f.dias.length,30);a.equal(f.horas.length,24);a.equal(f.assinatura,null);a.equal(f.especial,null);a.equal(f.conta.nome,'Pessoa 5')
a.equal(await ficha(9),null)
a.ok(!/203\.0\.113/.test(JSON.stringify(f)));a.equal(f.acessos.length,1);a.equal(f.acessos[0].aparelho,'Navegador Windows Chrome')

// Respostas: blocos separados por 30 minutos, futuro e linhas fora do formato de fora, primeira e última nota por questão.
const agora=Date.now(),MIN=6e4,h=(q,certa,atras,modo='treino')=>({id:'tep-2019:'+q,certa,data:agora-atras*MIN,modo})
await dono('select 1')
await db.query('insert into public.ped_progresso values($1,gen_random_uuid(),$2)',[id(2),{aplicativo:'Ped Questões',versao:1,favoritas:['tep-2019:1'],notas:{'tep-2019:1':'nota'},
  historico:[h(1,false,3000),h(2,true,2995),h(1,true,2),h(3,null,1,'simulado'),h(4,true,-900),{id:'../x',data:agora},{id:'tep-2019:9',data:'ontem'},null]}])
f=await ficha(2)
a.equal(f.estudos.length,2);a.deepEqual([f.estudos[0].respostas,f.estudos[0].avaliadas,f.estudos[0].simulado,f.estudos[1].certas],[2,1,true,1])
a.deepEqual(f.questoes.sort(),[['tep-2019:1',0,1],['tep-2019:2',1,1]])
a.equal(f.dias.reduce((t,d)=>t+d.respostas,0),4);a.equal(f.horas.reduce((t,n)=>t+n,0),4);a.deepEqual([f.conta.favoritas,f.conta.notas],[1,1])

// Cortesia: prazo e motivo obrigatórios, prorrogar guarda a data anterior, e o acesso muda de verdade.
const dia=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10)
for(const d of [{},{motivo:'ok ok'},{motivo:'a',ate:dia(30)},{motivo:'parceria',ate:dia(-2)},{motivo:'parceria',ate:'2027-02-31'},{motivo:'parceria',ate:'amanhã'},{motivo:'parceria',ate:dia(3000)}])a.ok((await agir(3,'cortesia',d)).erro,JSON.stringify(d))
a.deepEqual(await agir(3,'cortesia',{motivo:'parceria',ate:dia(30)}),{ok:true})
f=await ficha(3);a.equal(f.especial.tipo,'cortesia');a.equal(f.especial.vale,true)
await como(3);a.equal((await q('meu_acesso()')).assinante,true)
a.deepEqual(await agir(3,'cortesia',{motivo:'mais um mês',ate:dia(60)}),{ok:true})
f=await ficha(3);a.equal(f.registros.length,2);a.equal(f.registros[0].detalhe.prorrogou,true);a.ok(f.registros[0].detalhe.antes);a.equal(f.registros[0].autor,'Pessoa 1')
a.ok((await agir(3,'teste')).erro);a.ok((await agir(3,'retirar_cortesia')).erro)
a.deepEqual(await agir(3,'retirar_cortesia',{motivo:'fim da parceria'}),{ok:true});a.ok((await agir(3,'retirar_cortesia',{motivo:'de novo'})).erro)
await como(3);a.equal((await q('meu_acesso()')).assinante,false)
a.deepEqual(await agir(3,'cortesia',{motivo:'sem fim',sem_prazo:true}),{ok:true});a.equal((await ficha(3)).especial.ate,null)
await agir(3,'retirar_cortesia',{motivo:'limpar'})

// Conta de teste, observação e ranking.
a.deepEqual(await agir(4,'teste'),{ok:true});a.ok((await agir(4,'teste')).erro);a.ok((await agir(4,'cortesia',{motivo:'parceria',ate:dia(9)})).erro)
a.deepEqual(await agir(4,'retirar_teste'),{ok:true});a.ok((await agir(4,'retirar_teste')).erro)
a.ok((await agir(4,'observacao',{texto:' '})).erro);a.deepEqual(await agir(4,'observacao',{texto:'Pediu nota'}),{ok:true})
a.equal((await ficha(4)).registros[0].detalhe.texto,'Pediu nota')
const noRanking=async()=>{await dono("update ped_interno.ranking_estado set atualizado='epoch' where id");await como(3);await q("ranking('geral')");await dono('select 1');return (await db.query("select count(*)::int n from ped_interno.ranking_pontos where usuario='"+id(2)+"'")).rows[0].n===1}
await como(2);await q("ranking_participar(true,'Aluna Dois')");a.equal(await noRanking(),true)
a.deepEqual(await agir(2,'ocultar_ranking',{motivo:'apelido impróprio'}),{ok:true});a.ok((await agir(2,'ocultar_ranking',{motivo:'de novo'})).erro)
a.equal(await noRanking(),false)
await como(2);await q("ranking_participar(true,'Aluna Dois')");a.equal(await noRanking(),false) // entrar de novo não fura
a.equal((await ficha(2)).ranking.oculto,true);a.deepEqual(await agir(2,'mostrar_ranking'),{ok:true});a.equal(await noRanking(),true)

// Desconectar: derruba todas as sessões, menos a própria conta e a equipe.
a.ok((await agir(1,'desconectar')).erro);a.ok((await agir(6,'desconectar')).erro)
await como(5);await q('presenca(false)');a.deepEqual(await agir(5,'desconectar'),{ok:true})
f=await ficha(5);a.deepEqual(f.acessos,[]);a.equal(f.visto,null);a.equal(f.registros[0].detalhe.acessos,1)
await como(5);await a.rejects(q('presenca(false)'),negado)
await como(1);await a.rejects(q('ficha_acao($1,$2,$3)',[id(2),'reembolso',{}]),e=>e.code==='22023');a.ok((await q('ficha_acao($1,$2,$3)',[id(9),'teste',{}])).erro)

// Pagamentos, pedidos e avisos na ficha. O serviço lê e registra; a tentativa nasce em andamento.
await dono(`insert into ped_interno.mp_pedidos(id,usuario,meio,plano,centavos,meses,externo,estado,criado) values
 ('${id(7)}','${id(2)}','pix','mensal',1000,1,'111','approved',now()-interval '2 days'),('${id(8)}','${id(3)}','pix','anual',9000,12,'222','pending',now()-interval '1 hour'),
 ('${id(9)}','${id(4)}','cartao','mensal',1000,1,'sub9','authorized',now()-interval '40 days'),('${id(5)}','${id(6)}','pix','mensal',1000,1,'555','approved',now()-interval '70 days');
 insert into ped_interno.mp_pagamentos values('111','${id(7)}','approved',now()-interval '2 days',now()-interval '2 days'),('555','${id(5)}','approved',now()-interval '70 days',now()-interval '70 days');
 insert into ped_interno.mp_avisos(id,tipo,recurso,situacao,erro,pedido,recebido) values('payment:1','payment','111','erro','banco','${id(7)}',now()),('payment:2','payment','999','pendente',null,null,now()-interval '3 hours')`)
f=await ficha(2);a.equal(f.assinatura.plano,'mensal');a.equal(f.pagamentos[0].centavos,1000);a.ok(f.pagamentos[0].fim);a.equal(f.avisos.length,1);a.equal(f.pedidos.length,1)
a.equal((await servico('pagamento',{pagamento:'111'})).usuario,id(2));a.equal(await servico('pagamento',{pagamento:'000'}),null)
a.equal((await servico('cartao',{usuario:id(4)})).externo,'sub9');a.equal(await servico('cartao',{usuario:id(2)}),null)
a.equal((await servico('conta',{id:id(2)})).email,'pessoa2@exemplo.test')
const reg=await servico('registrar',{usuario:id(2),autor:id(1),acao:'reembolso',detalhe:{centavos:1000}})
a.equal((await ficha(2)).registros[0].situacao,'andamento')
await servico('concluir',{id:reg,situacao:'feito',detalhe:{pagamento:'111'}});f=await ficha(2);a.deepEqual([f.registros[0].situacao,f.registros[0].detalhe],['feito',{centavos:1000,pagamento:'111'}])

a.ok(await servico('registrar',{pedido:id(7),autor:id(1),acao:'reprocessar',situacao:'feito'}));a.equal(await servico('registrar',{pedido:id(1),autor:id(1),acao:'reprocessar'}),null)
a.equal((await ficha(2)).registros[0].acao,'reprocessar')

// Agora e sinais: a equipe não entra em estudo, e a compra aberta aparece só para quem não pagou.
await como(1);const g=await q('agora_admin()')
a.equal(g.horas.length,24);a.ok(g.estudaram.length<=1&&g.estudaram.every(p=>p.conta===id(2)))
const s=Object.fromEntries((await q('sinais_admin()')).map(x=>[x.conta,x]))
a.equal(s[id(2)].plano,'mensal');a.equal(s[id(2)].venceu,null);a.equal(s[id(2)].compra,null);a.equal(s[id(3)].compra_centavos,9000);a.equal(s[id(5)].plano,null);a.equal(s[id(5)].semana,0);a.ok(s[id(2)].mes>=1)
a.equal(s[id(6)].plano,null);a.ok(Date.parse(s[id(6)].venceu)<Date.now());a.equal(s[id(5)].venceu,null)

// Avisos: decisão com nota, histórico e conferência.
a.ok((await q("aviso_decidir_admin('payment:1','ignorado')")).erro);a.ok((await q("aviso_decidir_admin('nada','conferido')")).erro)
await a.rejects(q("aviso_decidir_admin('payment:1','outra')"),e=>e.code==='22023')
a.deepEqual(await q("aviso_decidir_admin('payment:1','conferido','vi no Mercado Pago')"),{ok:true})
const d=await q('avisos_decisoes_admin()');a.deepEqual([d.length,d[0].decisao,d[0].autor],[1,'conferido','Pessoa 1'])
const au=(await q('auditoria_pagamentos_admin()')).map(x=>x.tipo).sort();a.deepEqual(au,['aviso_parado','cartao_sem_pagamento'])

// Excluir a conta leva os registros junto. Sessão encerrada perde tudo.
await dono("delete from auth.users where id='"+id(5)+"'");a.equal((await db.query("select count(*)::int n from ped_interno.painel_registros where usuario='"+id(5)+"'")).rows[0].n,0)
await db.exec("delete from auth.sessions where user_id='"+id(1)+"'")
for(const x of publicas){await como(1);await a.rejects(q(x),negado,x)}
console.log('painel-acoes: tudo certo')
await db.close()
})().catch(e=>{console.error(e);process.exit(1)})
