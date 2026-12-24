// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,email text,created_at timestamptz default now(),raw_user_meta_data jsonb,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
alter table storage.objects enable row level security; grant usage on schema storage to authenticated,anon; grant all on storage.objects to authenticated,anon;`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(dir+f,'utf8'))
await db.exec("insert into auth.users(id,email,created_at) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@exemplo.test',now()-interval '40 days' from generate_series(1,6) n;"+
  "insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('"+id(1)+"');"+
  "update ped_interno.acesso_config set vendas_abertas=true,limite_ativo=true,antigas_antes='2026-12-24T02:19:34Z',antigas_ate='2027-01-08T03:00:00Z' where unica")
const r=async(f,p=[])=>(await db.query('select public.ped_'+f+' as r',p)).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const chamadas=["metas_admin()","metas_admin('salvar','2099-01','{}')","anotacoes_admin()","anotacoes_admin('salvar',null,current_date,'abc')","fora_publico_admin()","jornada_admin()","desempenho_questoes_admin()",
  "relatos_notas_admin()","acesso_admin()","acesso_mudar_admin(false,false,1,1,null)","servidor_plano_admin()","servidor_plano_admin('pro')","crescimento_admin()"]
const negado=e=>e.code==='42501',invalido=e=>e.code==='22023'
for(const quem of [0,2])for(const c of chamadas){await como(quem);await a.rejects(r(c),negado,c+' '+quem)}
await como(2);for(const t of ['metas','anotacoes','fora_publico','relatos_notas','acesso_mudancas','servidor_plano'])await a.rejects(db.query('select * from ped_interno.'+t),negado)
await db.exec("reset role;delete from auth.sessions where user_id='"+id(1)+"'")
await como(1);for(const c of chamadas)await a.rejects(r(c),negado,c) // sessão encerrada
await db.exec("reset role;insert into auth.sessions(id,user_id) values('"+id(1)+"','"+id(1)+"')")
a.equal((await db.query("select count(*)::int n from ped_interno.metas")).rows[0].n,0)

// Metas: só o mês atual e os próximos; campo vazio é null, não zero.
await como(1)
const mes=(await db.query("select to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM') m,to_char(now() at time zone 'America/Sao_Paulo'-interval '1 month','YYYY-MM') p")).rows[0]
a.deepEqual(await r('metas_admin()'),[])
const m=await r("metas_admin('salvar',$1,$2)",[mes.m,{cadastros:100,recebido:123456}])
a.equal(m.length,1);a.equal(m[0].mes,mes.m);a.equal(m[0].cadastros,100);a.equal(m[0].recebido,123456);a.equal(m[0].ativos,null)
a.equal((await r("metas_admin('salvar',$1,$2)",[mes.m,{cadastros:120}]))[0].cadastros,120)
await a.rejects(r("metas_admin('salvar',$1,'{}')",[mes.p]),invalido)
await a.rejects(r("metas_admin('salvar','2099-13','{}')"),invalido)
await a.rejects(r("metas_admin('salvar',$1,$2)",[mes.m,{cadastros:-1}]))
await a.rejects(r("metas_admin('outra')"),invalido)
a.deepEqual(await r("metas_admin('remover',$1)",[mes.m]),[])

const n=await r("anotacoes_admin('salvar',null,current_date,'  Post no Instagram  ')")
a.equal(n[0].texto,'Post no Instagram');await a.rejects(r("anotacoes_admin('salvar',null,current_date,'  a ')"),invalido)
a.deepEqual(await r("anotacoes_admin('remover',$1)",[n[0].id]),[])

// Jornada e desempenho
const agora=Date.now(),h=36e5,item=(q,certa,atras)=>({id:'tep-2019:'+q,certa,data:agora-atras*h})
const estudo=(p,historico,extra={})=>db.query('insert into public.ped_progresso values($1,gen_random_uuid(),$2)',[id(p),{aplicativo:'Ped Questões',versao:1,favoritas:[],notas:{},historico,...extra}])
await db.exec('reset role')
await estudo(1,[item(1,true,5)]) // equipe
await estudo(2,[item(1,false,50),item(1,true,2),...Array.from({length:10},(_,i)=>item(i+2,true,40-i))],{flashcards:{versao:1,cartoes:{'a-1':{em:1,r:{c:true}},'a-2':{em:1,marcado:true}},limites:{novos:20,revisoes:200,em:0}}})
await estudo(3,[item(1,true,3),item(2,null,3),{id:'../x',certa:true,data:1},null,item(3,true,-500)])
await estudo(4,[item(1,false,3)])
await como(1)
let j=await r('jornada_admin()')
a.equal(j.dias.length,90);a.equal(j.contas.length,3)
const dois=j.contas.find(c=>c.conta===id(2)),perto=(v,x)=>a.ok(Math.abs(Date.parse(v)-x)<2)
a.equal(dois.cartoes,1);perto(dois.primeira,agora-50*h);perto(dois.decima,agora-32*h);perto(dois.ultima,agora-2*h)
a.equal(j.contas.find(c=>c.conta===id(3)).decima,null)
a.equal(j.dias.reduce((t,d)=>t+d.respostas,0),12+2+1)
const d=await r('desempenho_questoes_admin()')
a.deepEqual(d.find(q=>q.questao==='tep-2019:1'),{questao:'tep-2019:1',pessoas:3,acertos:1,agora:2})
a.equal(d.find(q=>q.questao==='tep-2019:2').pessoas,1)

// Fora do público sai da jornada e da permanência, e volta.
const contas=async()=>(await r('crescimento_admin()')).semanas.reduce((t,s)=>t+s.contas,0)
a.equal(await contas(),5)
const f=await r("fora_publico_admin('marcar',$1::uuid[],'Família')",['{'+id(4)+'}']);a.equal(f[0].motivo,'Família')
a.equal((await r('jornada_admin()')).contas.length,2);a.equal(await contas(),4)
a.deepEqual(await r("fora_publico_admin('desmarcar',$1::uuid[])",['{'+id(4)+'}']),[]);a.equal(await contas(),5)
await a.rejects(r("fora_publico_admin('marcar','{}'::uuid[])"),invalido)

// Nota interna do relato
await db.exec("reset role;insert into ped_interno.relatos_erro(usuario,questao,tipo,texto) values('"+id(2)+"','tep-2019:1','gabarito','Acho que é B')")
await como(1)
a.equal((await r("relatos_notas_admin(1,' Conferir no Nelson ')"))[0].nota,'Conferir no Nelson');a.deepEqual(await r("relatos_notas_admin(1,'')"),[])

// Acesso: muda, registra, recusa valor velho e nunca toca no prazo das contas antigas.
const c=await r('acesso_admin()')
a.deepEqual([c.vendas,c.limite,c.questoes,c.flashcards,c.antigas],[true,true,20,10,5]);a.deepEqual(c.mudancas,[])
const n1=await r('acesso_mudar_admin(true,true,25,10,$1)',[c.atualizado])
a.equal(n1.questoes,25);a.equal(n1.antigas_ate,c.antigas_ate);a.equal(n1.antigas_antes,c.antigas_antes);a.equal(Date.parse(n1.antigas_ate),Date.parse('2027-01-08T03:00:00Z'))
a.equal(n1.mudancas.length,1);a.equal(n1.mudancas[0].antes.questoes,20);a.equal(n1.mudancas[0].depois.questoes,25)
await a.rejects(r('acesso_mudar_admin(true,true,30,10,$1)',[c.atualizado]),e=>e.code==='40001')
await a.rejects(r('acesso_mudar_admin(true,true,0,10,$1)',[n1.atualizado]),invalido)
a.equal((await r('acesso_mudar_admin(true,true,25,10,$1)',[n1.atualizado])).mudancas.length,1) // nada mudou, nada registrado
await como(5);a.equal((await r('meu_acesso()')).questoes.limite,25)
await como(1)
a.deepEqual(await r('servidor_plano_admin()'),{plano:null,mudou:null});a.equal((await r("servidor_plano_admin('pro')")).plano,'pro');await a.rejects(r("servidor_plano_admin('x')"),invalido)

// Conta de teste: sai de tudo, sem perder nada, e volta quando a marca sai.
await db.exec("reset role;update auth.users set last_sign_in_at=now();insert into ped_interno.ranking_perfis(usuario,apelido) values('"+id(2)+"','Um'),('"+id(3)+"','Dois');insert into ped_interno.ranking_pontos(usuario,geral,semana) values('"+id(2)+"',9,9),('"+id(3)+"',8,8);"+
  "insert into ped_interno.mp_pedidos(id,usuario,plano,meio,meses,centavos,estado) values('"+id(9)+"','"+id(2)+"','mensal','pix',1,5990,'approved');insert into ped_interno.mp_pagamentos(pagamento,pedido,estado,aprovado,atualizado) values('p1','"+id(9)+"','approved',now(),now())")
const ler=async()=>{await como(1);const x={
  contas:await contas(),jornada:(await r('jornada_admin()')).contas.length,questao:(await r('desempenho_questoes_admin()')).find(q=>q.questao==='tep-2019:1').pessoas,
  estudaram:(await r('agora_admin()')).estudaram.map(p=>p.conta).includes(id(2)),acessos:(await r("estudo_admin('dias')")).at(-1).acessos,
  assinantes:(await r('assinantes_admin()')).length,cobrancas:(await r('cobrancas_admin()')).length}
  await db.exec('reset role');x.ranking=(await db.query("select count(*)::int n from ped_interno.ranking_ordem(false) where usuario='"+id(2)+"'")).rows[0].n;await como(1);return x}
const estuda=(await db.query("select extract(hour from now() at time zone 'America/Sao_Paulo')>=3 v")).rows[0].v
const antes=await ler();a.equal(antes.assinantes,1);a.equal(antes.cobrancas,1);a.equal(antes.ranking,1);if(estuda)a.ok(antes.estudaram)
a.deepEqual(await r("ficha_acao($1,'teste')",[id(2)]),{ok:true})
const depois=await ler()
a.deepEqual(depois,{contas:antes.contas-1,jornada:antes.jornada-1,questao:antes.questao-1,estudaram:false,acessos:antes.acessos-1,assinantes:0,cobrancas:0,ranking:0})
const gente=await r("estudo_admin('pessoas')");a.equal(gente.length,6);a.deepEqual(gente.filter(p=>p.teste).map(p=>p.id),[id(2)]);a.ok(gente.find(p=>p.id===id(2)).tentativas>0)
a.equal((await r('ficha_admin($1)',[id(2)])).pedidos.length,1)
await como(2);await a.rejects(r("estudo_admin('pessoas')"),negado);a.equal((await r('sou_admin()')),false);a.equal((await r('meu_acesso()')).questoes.limite,25)
await a.rejects(db.query("select ped_interno.conta_teste($1)",[id(2)]),negado)
await como(1);a.deepEqual(await r("ficha_acao($1,'retirar_teste')",[id(2)]),{ok:true});a.deepEqual(await ler(),antes)
console.log('gestão: tudo certo')
await db.close()
})().catch(e=>{console.error(e);process.exit(1)})
