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
await db.exec("insert into auth.users(id,email) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@exemplo.test' from generate_series(1,5) n;"+
  "insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('"+id(1)+"')")
const q=async f=>(await db.query('select public.ped_'+f+'() as r')).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const funcoes=['crescimento_admin','uso_supabase_admin'],negado=e=>e.code==='42501'
for(const quem of [0,2])for(const f of funcoes){await como(quem);await a.rejects(q(f),negado)}
await como(2);for(const f of funcoes)await a.rejects(db.query('select ped_interno.'+f+'()'),negado)

// Sem estudante nenhum, listas vazias e nunca null.
await db.exec("reset role;update auth.users set deleted_at=now() where id<>'"+id(1)+"'")
await como(1);a.deepEqual(await q('crescimento_admin'),{semanas:[],origens:[],horas:[]})
await db.exec('reset role;update auth.users set deleted_at=null')

// Segunda-feira de quatro semanas atrás, em Brasília. Datas a partir dela.
const seg=(await db.query("select (date_trunc('week',now() at time zone 'America/Sao_Paulo')::date-28)::text d")).rows[0].d
const em=(dias,hora)=>Date.parse(seg+'T00:00:00-03:00')+dias*864e5+hora*36e5
const estudo=(n,datas)=>db.query('insert into public.ped_progresso values($1,gen_random_uuid(),$2)',[id(n),{aplicativo:'Ped Questões',versao:1,favoritas:[],notas:{},
  historico:datas.map((data,i)=>typeof data==='object'?data:{id:'tep-2019:'+(i+1),certa:true,data})}])
await db.query("update auth.users set created_at=to_timestamp($1::float8/1000)",[em(0,0.5)]) // 0h30 de segunda em Brasília
await db.query("update auth.users set created_at=to_timestamp($1::float8/1000) where id=$2",[em(6,23.5),id(3)]) // 23h30 de domingo: mesma semana
await db.query("update auth.users set created_at=to_timestamp($1::float8/1000) where id=$2",[em(7,1),id(4)])
await estudo(1,[em(8,9)]) // equipe não conta
await estudo(2,[em(1,9),em(8,22),em(9,22),em(15,9)]) // na própria semana não é volta; duas vezes na mesma conta uma
await estudo(3,[em(13,23.9),em(900,9),{id:'tep-2019:1',data:'ontem'},{id:'../x',data:em(8,9)},null]) // futuro e fora do formato ficam de fora
await como(1)
const c=await q('crescimento_admin')
const primeira=c.semanas.at(-1),segunda=c.semanas.at(-2)
a.equal(primeira.inicio,seg);a.equal(primeira.contas,3);a.deepEqual(primeira.voltaram,[2,1,0,null,null,null,null,null])
a.equal(segunda.contas,1);a.deepEqual(segunda.voltaram,[0,0,null,null,null,null,null,null])
a.equal(c.semanas.length,4)
a.equal(c.horas.reduce((t,h)=>t+h.respostas,0),5)
a.equal(c.horas.find(h=>h.dia===0&&h.hora===23).respostas,1) // domingo, 23h em Brasília
a.equal(c.horas.find(h=>h.dia===2&&h.hora===22).respostas,1)

await db.exec("reset role;insert into storage.buckets(id) values('com'),('vazio') on conflict do nothing;insert into storage.objects(bucket_id,name,metadata) values('com','a','{\"size\":100}'),('com','b','{\"size\":\"x\"}'),('com','c',null);update auth.users set last_sign_in_at=now() where id='"+id(2)+"'")
await como(1)
const u=await q('uso_supabase_admin')
a.ok(u.banco_bytes>0);a.equal(u.arquivos_bytes,100);a.equal(u.contas,5);a.equal(u.ativas_30_dias,1)
a.deepEqual(u.baldes[0],{nome:'com',arquivos:3,bytes:100});a.ok(u.baldes.some(b=>b.nome==='vazio'&&b.arquivos===0))
a.ok(u.tabelas.length===10&&u.tabelas.every(t=>Number.isSafeInteger(t.bytes)&&Number.isSafeInteger(t.linhas)))
a.deepEqual(u.limites,{banco_bytes:null,arquivos_bytes:null,ativas:null})
await db.exec("reset role;delete from auth.sessions where user_id='"+id(1)+"'")
await como(1);for(const f of funcoes)await a.rejects(q(f),negado) // sessão encerrada
fs.writeFileSync(process.env.SAIDA||require('node:os').devNull,JSON.stringify({c,u}))
console.log('painel: tudo certo')
await db.close()
})().catch(e=>{console.error(e);process.exit(1)})
