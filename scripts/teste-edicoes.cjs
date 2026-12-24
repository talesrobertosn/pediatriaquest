// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const admin='00000000-0000-0000-0000-000000000001',aluno='00000000-0000-0000-0000-000000000002'
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,created_at timestamptz default now(),raw_user_meta_data jsonb,email text,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security; grant usage on schema storage to authenticated,anon; grant all on storage.objects to authenticated,anon;`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())await db.exec(fs.readFileSync(dir+f,"utf8"))
await db.exec(`insert into auth.users(id,email) values('${admin}','admin@exemplo.test'),('${aluno}','aluno@exemplo.test');
insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('${admin}')`)
const q=async(s,p=[])=>(await db.query("select public.ped_"+s+" as r",p)).rows[0].r
const gerir=(acao,item=null,esperada=null,novos=null)=>q("edicoes_admin($1,$2,$3,$4)",[acao,item,esperada,novos])
const como=id=>db.exec(id?"reset role;set role authenticated;set request.jwt.claim.sub='"+id+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const negado=e=>e.code==='42501'
const enviar=(bucket='ped-questoes')=>db.query("insert into storage.objects(bucket_id,name) values($1,'x.webp')",[bucket])
const item='tep-2021:17',edicao={gabarito:'C',comentario:{conceito:'Texto novo.'}}

// Visitante e aluno leem o publicado e não escrevem nada.
await como()
a.deepEqual(await q("edicoes()"),{})
await a.rejects(gerir('listar'),negado);await a.rejects(q("sou_admin()"),negado);await a.rejects(enviar(),negado)
await como(aluno)
a.equal(await q("sou_admin()"),false)
for(const acao of ['listar','abrir','salvar','desfazer'])await a.rejects(gerir(acao,item,null,edicao),negado)
for(const t of ['questoes_edicoes','questoes_edicoes_historico'])await a.rejects(db.query('select * from ped_interno.'+t),negado)
await a.rejects(enviar(),negado)

await como(admin)
a.equal(await q("sou_admin()"),true)
a.deepEqual(await gerir('abrir',item),{versao:null,dados:null,historico:[]})
const um=await gerir('salvar',item,null,edicao)
a.deepEqual(um.dados,edicao);a.equal(um.historico[0].quem,'admin@exemplo.test')
await a.rejects(gerir('salvar',item,null,edicao),e=>e.code==='P0001') // versão velha não sobrescreve
const dois=await gerir('salvar',item,um.versao,{enunciado:'Outro.'})
a.notEqual(dois.versao,um.versao);a.equal(dois.historico.length,2)
const tres=await gerir('salvar',item,dois.versao,edicao)
a.equal((await gerir('listar')).length,1)
for(const [id,d] of [['tep-2021:18',{}],['tep-2021:18',{nota:'campo estranho'}],['tep-2021:18',{comentario:'texto'}],['tep-2021:18',{enunciado:'x'.repeat(120001)}],['../x',edicao],['tep-2021:18',null]])
  await a.rejects(gerir('salvar',id,null,d))
await a.rejects(gerir('apagar',item));await a.rejects(gerir(null,item))
await enviar();await a.rejects(enviar('outro'),negado)
a.equal((await db.query('select * from storage.objects')).rows.length,1)

// A lista pública não traz o comentário, só o aviso de que existe; nem autor, nem histórico.
await como()
a.deepEqual(await q("edicoes()"),{[item]:{gabarito:'C',comentado:true}})
a.deepEqual(await q("edicao_comentario($1)",[item]),{conceito:'Texto novo.'})
a.equal(await q("edicao_comentario($1)",['tep-2021:1']),null)
a.equal((await db.query('select * from storage.objects')).rows.length,0)
await como(aluno)
a.equal((await db.query('delete from storage.objects returning id')).rows.length,0)

await como(admin)
await a.rejects(gerir('desfazer',item,um.versao),e=>e.code==='P0001')
const fim=await gerir('desfazer',item,tres.versao)
a.equal(fim.dados,null);a.equal(fim.historico.length,4);a.equal(fim.historico[0].acao,'desfazer')
a.deepEqual(await q("edicoes()"),{})
await como()
await a.rejects(q("estudo_admin('pessoas')"),negado)
await como(aluno)
await a.rejects(q("estudo_admin('dias')"),negado)
await a.rejects(q("estudo_admin('pessoas')"),negado)
await a.rejects(q("relatos_admin('listar')"),negado)
await q("relatar_erro($1,'outro','Teste')",[item])
const dados={aplicativo:"Ped Questões",versao:1,favoritas:[],notas:{privada:"oculta"},pessoal:{perfil:{nome:"Exemplo"}},
  historico:[false,true].map(certa=>({id:item,certa,data:1000}))}
await db.query("insert into public.ped_progresso values(auth.uid(),gen_random_uuid(),$1)",[dados])
await como(admin)
const pessoas=await q("estudo_admin('pessoas')")
a.equal(pessoas.length,2)
const perfil=pessoas.find(p=>p.id===aluno)
a.equal(perfil.nome,"Exemplo")
a.equal(perfil.tentativas,2)
a.equal(perfil.questoes,1)
a.equal(perfil.acertos,0)
a.equal(perfil.certas,1)
a.ok(!JSON.stringify(perfil).includes("oculta"))
await db.exec("reset role;update auth.users set last_sign_in_at=now()")
await como(admin)
const dias=await q("estudo_admin('dias')")
a.equal(dias.length,30)
a.equal(dias.reduce((n,d)=>n+d.acessos,0),2)
a.equal(dias.reduce((n,d)=>n+d.cadastros,0),2)
const [relato]=await q("relatos_admin()")
a.equal(relato.situacao,"aberto")
for(const estado of ["visto","resolvido","aberto","descartado"]){
  const [r]=await q("relatos_admin('situacao',$1,$2)",[relato.id,estado])
  a.equal(r.situacao,estado)
  await db.exec("reset role")
  a.equal((await db.query("select fechado is null as aberto from ped_interno.relatos_erro")).rows[0].aberto,["aberto","visto"].includes(estado))
  await como(admin)
}
await db.exec('reset role;delete from auth.sessions')
await como(admin)
await a.rejects(q("estudo_admin('pessoas')"),negado)
console.log("OK pessoas, privacidade, acessos diários, cadastros, relatos e sessão encerrada")
await como(admin)
a.equal(await q("sou_admin()"),false);await a.rejects(gerir('listar'),negado)
console.log('OK leitura pública, escrita só de administrador, conflito de versão, histórico, limites e bucket')
await db.close()
})().catch(e=>{console.error(e.message,e.code,e.stack);process.exit(1)})
