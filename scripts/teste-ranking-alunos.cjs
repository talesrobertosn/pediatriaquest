// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,email text,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security; grant usage on schema storage to authenticated,anon; grant all on storage.objects to authenticated,anon;`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())await db.exec(fs.readFileSync(dir+f,"utf8"))
await db.exec("insert into auth.users(id,email) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@exemplo.test' from generate_series(1,5) n;"+
  "insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('"+id(1)+"')")
const q=async(s,p=[])=>(await db.query("select public.ped_"+s+" as r",p)).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const negado=e=>e.code==='42501'
const agora=Date.now(),DIA=86400000
const ver=(p='geral')=>q("ranking($1)",[p]),entrar=(nome,sim=true)=>q("ranking_participar($1,$2)",[sim,nome])
const provas=(n,data=agora-30*DIA,de=1)=>Array.from({length:n},(_,i)=>({id:'tep-2019:'+(i+de),resposta:'A',certa:i%2===0,data}))
async function estudo(n,historico){
  await db.exec("reset role")
  await db.query("insert into public.ped_progresso values($1,gen_random_uuid(),$2) on conflict(usuario) do update set dados=excluded.dados",
    [id(n),{aplicativo:'Ped Questões',versao:1,historico,favoritas:[],notas:{}}])
}
const refazer=()=>db.exec("reset role;update ped_interno.ranking_estado set atualizado='epoch'")


await estudo(1,[...provas(30),...provas(30),...provas(5,agora-DIA,1)]) // repetir não soma no geral
await estudo(2,provas(25,agora-DIA))
await estudo(3,provas(40))
await estudo(4,provas(4))
await como();await a.rejects(ver(),negado);await a.rejects(entrar('Ana'),negado)
await como(1)
for(const x of ['ranking_perfis','ranking_pontos','ranking_estado'])await a.rejects(db.query('select * from ped_interno.'+x),negado)
await a.rejects(db.query('select ped_interno.ranking_atualizar()'),negado)
let r=await ver();a.equal(r.participantes,0);a.deepEqual(r.lista,[]);a.deepEqual(r.voce,{apelido:null,posicao:null,geral:30,semana:5})
await a.rejects(ver('mes'),e=>e.code==='22023')
for(const ruim of ['','A','<b>oi</b>','ana@exemplo.test','x'.repeat(25),' - '])await a.rejects(entrar(ruim),e=>e.code==='23514',ruim)
a.equal(await entrar('  Ana   P.  '),true)
await como(2);await a.rejects(entrar('ana p.'),e=>e.code==='23505');await entrar('João')
await como(4);await entrar('Bia') // 4 questões: participa, mas ainda não entra na lista
r=await ver();a.equal(r.participantes,2);a.deepEqual(r.lista,[]);a.equal(r.voce.posicao,null);a.equal(r.voce.geral,4)
await como(3);await entrar('Caio')
r=await ver();a.deepEqual(r.lista,[{posicao:1,apelido:'Caio',total:40,voce:true},{posicao:2,apelido:'Ana P.',total:30,voce:false},{posicao:3,apelido:'João',total:25,voce:false}])
a.equal(r.voce.posicao,1);a.ok(!JSON.stringify(r).includes('00000000')&&!JSON.stringify(r).includes('@'))
await como(1);r=await ver('semana');a.equal(r.participantes,2);a.deepEqual(r.lista,[])
// A lista fica 10 minutos guardada; o total da própria pessoa é sempre o atual.
await estudo(1,provas(50,agora-DIA));await como(1);r=await ver();a.equal(r.voce.geral,50);a.equal(r.voce.posicao,2)
await refazer();await como(1);r=await ver();a.equal(r.voce.posicao,1)
// Histórico estranho não derruba nem soma. Data no futuro não vale.
await estudo(3,[3,null,'x',{},[],{id:'../x',certa:true,data:1},{id:'tep-2019:1',certa:'true',data:1},{id:'tep-2019:2',certa:true,data:'ontem'},{id:'tep-2019:3',certa:true,data:agora+9*DIA},...provas(21)])
await refazer();await como(3);r=await ver();a.equal(r.voce.geral,21);a.equal(r.voce.posicao,3)
// Trocar o apelido, sair e excluir a conta.
await entrar('Caio M.');a.equal((await ver()).lista[2].apelido,'Caio M.')
a.equal(await entrar(null,false),false);r=await ver();a.equal(r.voce.apelido,null);a.equal(r.participantes,2)
await db.exec("reset role;delete from auth.users where id='"+id(2)+"'");await como(1);a.equal((await ver()).participantes,1)
await db.exec("reset role;delete from auth.sessions where user_id='"+id(1)+"'");await como(1);await a.rejects(ver(),negado)
console.log('OK ranking só de quem escolhe, sem identificar a conta, questões diferentes, 7 dias, mínimo de 5 questões e 3 pessoas')
await db.close()
})().catch(e=>{console.error(e.message,e.code,e.stack);process.exit(1)})
