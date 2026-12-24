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
const turma=item=>q("turma_da_questao($1)",[item])
const item='tep-2019:7'
const t=(certa,resposta,data,outro={})=>({id:item,resposta,certa,data,segundos:9,modo:'treino',...outro})
async function estudo(n,historico){
  await db.exec("reset role")
  await db.query("insert into public.ped_progresso values($1,gen_random_uuid(),$2) on conflict(usuario) do update set dados=excluded.dados",
    [id(n),{aplicativo:'Ped Questões',versao:1,historico,favoritas:[],notas:{}}])
}
const refazer=()=>db.exec("reset role;update ped_interno.turma_estado set atualizado='epoch'")

// Vale a primeira resposta corrigida, pela data e não pela ordem da lista.
await estudo(1,[t(true,'B',200),t(false,'C',100)])
await estudo(2,[t(true,'B',100),t(false,'A',300)])
await como();await a.rejects(turma(item),negado)
await como(1)
a.deepEqual(await turma('tep-2019:99'),{respondentes:0})
a.deepEqual(await turma(item),{respondentes:2}) // com 2 pessoas, nem acerto nem letra
for(const x of ['turma_estatisticas','turma_estado','relatos_erro'])await a.rejects(db.query('select * from ped_interno.'+x),negado)
await a.rejects(db.query('select ped_interno.atualizar_turma(true)'),negado)

await estudo(3,[t(null,'D',50),t(true,'B',100)])
await como(1);a.deepEqual(await turma(item),{respondentes:2}) // menos de 20 minutos: o agregado anterior
await refazer();await como(1)
a.deepEqual(await turma(item),{respondentes:3,acertos:2,com_letra:3,letras:{B:2,C:1}})

// Registros fora do formato ficam de fora e não derrubam a conta. Resposta escrita conta no acerto, não nas letras.
await estudo(4,[3,null,'x',{},[],t('true','A',1),t(true,'A','ontem'),t(true,'A',1,{id:'../x'}),t(true,'A',1,{id:7}),t(false,'<b>',5),t(true,'B',6,{id:'tep-2018:1'})])
await refazer();await como(5)
a.deepEqual(await turma(item),{respondentes:4,acertos:2,com_letra:3,letras:{B:2,C:1}})
a.deepEqual(await turma('tep-2018:1'),{respondentes:1})
await db.exec("reset role;delete from auth.sessions where user_id='"+id(5)+"'")
await como(5);await a.rejects(turma(item),negado) // sessão encerrada

// Relatos de erro.
const relatar=(i=item,tipo='gabarito',texto='A chave mudou no recurso.')=>q("relatar_erro($1,$2,$3)",[i,tipo,texto])
await como();await a.rejects(relatar(),negado)
await como(2)
a.equal(await relatar(),true)
for(const ruim of [['../x'],[item,'elogio'],[item,'outro','  a '],[item,'outro','x'.repeat(1501)]])await a.rejects(relatar(...ruim),e=>e.code==='23514')
await a.rejects(q("relatos_admin()"),negado)
for(let i=1;i<30;i++)await relatar()
await a.rejects(relatar(),e=>e.code==='54000')
await como(1)
const lista=await q("relatos_admin()")
a.equal(lista.length,30);a.equal(lista[0].quem,'pessoa2@exemplo.test')
const depois=await q("relatos_admin('situacao',$1,'resolvido')",[lista[0].id])
a.equal(depois.find(r=>r.id===lista[0].id).situacao,'resolvido')
await a.rejects(q("relatos_admin('apagar')"))
console.log('OK turma pela primeira resposta, mínimo de 3 pessoas, intervalo de 20 minutos, formato conferido, relatos com limite e só administrador lê')
await db.close()
})().catch(e=>{console.error(e.message,e.code,e.stack);process.exit(1)})
