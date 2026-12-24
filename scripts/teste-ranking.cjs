// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const owner='00000000-0000-0000-0000-000000000001',student='00000000-0000-0000-0000-000000000002'
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())await db.exec(fs.readFileSync(dir+f,"utf8"))
const q=async s=>(await db.query("select public.ped_"+s+" as r")).rows[0].r
const ed=crypto.randomUUID(),outra=crypto.randomUUID()
const executar=(acao='consultar',itens=null,id=ed)=>q("classificacao_tep('"+id+"','"+acao+"',"+(itens?"'"+JSON.stringify(itens)+"'":"null")+")")
const pessoa=async id=>db.exec("set role authenticated;set request.jwt.claim.sub='"+id+"'")
await db.exec(`insert into auth.users(id) values ('${owner}'),('${student}');insert into auth.sessions(id,user_id) select id,id from auth.users;
insert into ped_interno.edicoes_tep(id,abre,fecha,minutos,gabarito) select id,now()-interval '2 days',now()+interval '1 day',60,'{"tep-2019:1":"A","tep-2019:2":"B"}' from unnest(array['${ed}'::uuid,'${outra}'::uuid]) id;
set role anon`)
await a.rejects(executar(),e=>e.code==='42501')
for(const id of [owner,student]){
 await pessoa(id)
 for(const t of ['tentativas_tep','edicoes_tep'])await a.rejects(db.query('select * from ped_interno.'+t),e=>e.code==='42501')
 await a.rejects(executar('entregar',{'tep-2019:1':'A'}))
 const inicio=await executar('iniciar')
 a.equal(inicio.apelido,null)
 a.equal((await executar('iniciar')).limite,inicio.limite)
 a.equal((await executar('participar')).resultado,null)
 for(const respostas of [{pontos:100},{'tep-2019:1':'A','tep-2019:2':12},{},{'tep-2019:1':'X'},{c:'A'},{'tep-2019:1':null}])await a.rejects(executar('entregar',respostas))
 const envio=await executar('entregar',{'tep-2019:1':'A','tep-2019:2':id===owner?'B':'C'})
 a.equal(envio.entregue,true)
 a.equal(envio.resultado,null)
 await a.rejects(executar('entregar',{'tep-2019:1':'A','tep-2019:2':'B'}))
}
await executar('iniciar',null,outra)
await db.exec(`reset role;update ped_interno.tentativas_tep set inicio=now()-interval '2 hours' where edicao='${outra}';`)
await pessoa(student)
await a.rejects(executar('entregar',{'tep-2019:1':"A"},outra))
await db.exec(`reset role;update ped_interno.edicoes_tep set fecha=now()-interval '1 second'`)
await pessoa(student)
let r=(await executar()).resultado
a.deepEqual(r.lista.map(x=>[x.posicao,x.acertos,x.minha]),[[1,2,false],[2,1,true]])
a.equal((await executar('consultar',null,outra)).resultado.total,0)
a.ok(!JSON.stringify(r).includes(owner)&&!JSON.stringify(r).includes(student))
await db.exec(`reset role;update ped_interno.edicoes_tep set gabarito='{"tep-2019:1":"A","tep-2019:2":null}'`)
await pessoa(student)
r=(await executar()).resultado
a.deepEqual(r.lista.map(x=>x.posicao),[1,1]);a.equal(r.validas,1)
a.equal((await executar('sair')).resultado.total,1)
await db.exec(`reset role;
  insert into auth.users(id) select gen_random_uuid() from generate_series(1,15);
  insert into ped_interno.tentativas_tep(edicao,usuario,inicio,entrega,respostas,apelido)
    select '${ed}',id,now()-interval '10 minutes',now()-interval '5 minutes','{"tep-2019:1":"A"}','Teste '||row_number() over()
    from auth.users where id not in ('${owner}','${student}');
  update ped_interno.tentativas_tep set respostas='{"tep-2019:1":"C"}' where usuario='${student}' and edicao='${ed}'`)
await pessoa(student)
const faixa=(await executar('participar')).resultado
a.equal(faixa.total,17)
a.equal(faixa.lista.length,13)
a.equal(faixa.lista.find(x=>x.minha).posicao,17)
await db.exec('reset role;delete from auth.sessions;set role authenticated')
await a.rejects(executar(),e=>e.code==='42501')
console.log('OK autorização, versão, prazo, tentativa única, anulação, empate e saída')
await db.close()
})().catch(e=>{console.error(e.message,e.code);process.exit(1)})
