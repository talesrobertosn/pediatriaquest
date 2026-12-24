// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,email text,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now(),created_at timestamptz default now());
create table auth.sessions(id uuid,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
alter table storage.objects enable row level security; grant usage on schema storage to authenticated,anon; grant all on storage.objects to authenticated,anon;`)
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())await db.exec(fs.readFileSync(dir+f,"utf8"))
await db.exec("insert into auth.users(id,email) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@exemplo.test' from generate_series(1,5) n;"+
  "insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('"+id(1)+"')")
const q=async(s,p=[])=>(await db.query("select public.ped_"+s+" as r",p)).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const DIA=86400000
const negado=e=>e.code==='42501'
const admin=()=>db.exec("reset role")
const servico=async(acao,d)=>{await db.exec("reset role;set role service_role");return (await db.query("select public.ped_mp_pedido($1,$2) r",[acao,d])).rows[0].r}
let n=0
const chave=()=>'00000000-0000-4000-8000-'+String(++n).padStart(12,'0')
const itens=q=>Array.from({length:q},()=>({chave:chave(),id:'tep-2019:1'}))
const autorizar=(tipo,l)=>q("autorizar($1,$2)",[tipo,JSON.stringify(l)])
const config=s=>db.exec("reset role;update ped_interno.acesso_config set "+s)

// Só com sessão, e nada aberto por dentro.
await como();await a.rejects(q("meu_acesso()"),negado);await a.rejects(autorizar('questao',itens(1)),negado)
await como(2)
for(const t of ['acesso_config','acesso_especial','acesso_janela','acesso_autorizadas','mp_aceites'])await a.rejects(db.query('select * from ped_interno.'+t),negado,t)
for(const f of ["meu_acesso('"+id(3)+"')","assinatura_de('"+id(3)+"')","saldo('"+id(3)+"','questao',1)"])await a.rejects(db.query('select ped_interno.'+f),negado,f)
await a.rejects(db.query("select public.ped_mp_pedido('gerir','{}')"),negado)
// Nasce desligado: tudo permitido e nada gasto.
let r=await q("meu_acesso()");a.equal(r.limite_ativo,false);a.equal(r.assinante,false);a.deepEqual(r.questoes,{limite:20,usadas:0,libera_em:null})
a.equal((await autorizar('questao',itens(50))).permitidas.length,50);a.equal((await q("meu_acesso()")).questoes.usadas,0)
// Ligado: 20 e 10, separados, na ordem, sem gastar de novo na repetição.
await config("limite_ativo=true");await como(2)
const l=itens(15);r=await autorizar('questao',l);a.equal(r.usadas,15);a.ok(r.libera_em)
r=await autorizar('questao',l);a.equal(r.permitidas.length,15);a.equal(r.usadas,15)
const m=itens(8);r=await autorizar('questao',m);a.deepEqual(r.permitidas,m.slice(0,5).map(x=>x.chave));a.equal(r.usadas,20)
r=await autorizar('questao',[l[0],...itens(1)]);a.deepEqual(r.permitidas,[l[0].chave])
r=await autorizar('flashcard',itens(12));a.equal(r.permitidas.length,10);a.equal(r.limite,10)
for(const ruim of [[],itens(201),[{chave:'x',id:'a'}],[{chave:chave()}],['a']])await a.rejects(autorizar('questao',ruim),e=>e.code==='22023')
await a.rejects(autorizar('outro',itens(1)),e=>e.code==='22023')
// 24 horas depois da primeira, abre outra janela.
await db.exec("reset role;update ped_interno.acesso_janela set inicio=now()-interval '25 hours'");await como(2)
a.deepEqual((await q("meu_acesso()")).questoes,{limite:20,usadas:0,libera_em:null});a.equal((await autorizar('questao',itens(3))).usadas,3)
// Administrador e cortesia têm tudo; conta de teste fica limitada mesmo com a chave desligada; conta antiga espera a data.
await como(1);a.equal((await q("meu_acesso()")).assinante,true)
await db.exec("reset role;insert into ped_interno.acesso_especial values('"+id(3)+"','cortesia',now()+interval '1 day'),('"+id(4)+"','teste',null)")
await como(3);r=await q("meu_acesso()");a.equal(r.assinante,true);a.ok(r.ate)
await config("antigas_antes=now()+interval '1 minute',antigas_ate=now()+interval '7 days'")
await como(5);a.equal((await q("meu_acesso()")).limite_ativo,false)
await config("antigas_ate=now()-interval '1 minute'");await como(5);a.equal((await q("meu_acesso()")).limite_ativo,true)
await config("limite_ativo=false");await como(4);r=await q("meu_acesso()");a.equal(r.limite_ativo,true);a.equal(r.assinante,false)
await config("limite_ativo=true")

// Pedidos: aceite obrigatório, mesmo plano repete, outro plano pede a troca.
const pedir=(u,meio,plano,x={})=>servico('reservar',{usuario:id(u),meio,plano,centavos:plano==='anual'?71760:7980,meses:plano==='anual'?12:1,versao:'2026-12-23',...x})
await a.rejects(pedir(2,'pix','anual',{versao:null}))
let p=await pedir(2,'cartao','anual');a.equal(p.estado,'criando');a.ok(!('usuario' in p))
a.equal((await pedir(2,'cartao','anual')).id,p.id) // a chamada ao provedor caiu: repete com o mesmo pedido
a.equal((await pedir(2,'pix','anual')).erro,'pedido_em_andamento') // ainda pode estar a caminho
await servico('vincular',{id:p.id,externo:'sub1'})
await db.exec("reset role;update ped_interno.mp_pedidos set criado=now()-interval '3 days',expira=now()-interval '2 days'")
r=await pedir(2,'pix','mensal');a.equal(r.trocar,true);a.equal(r.id,p.id);a.equal(r.externo,'sub1')
a.equal(await servico('encerrar',{id:p.id,usuario:id(3)}),null)
await servico('encerrar',{id:p.id,usuario:id(2)})
let x=await pedir(2,'pix','mensal');a.notEqual(x.id,p.id);a.equal(x.trocar,undefined);a.ok(Date.parse(x.expira)-Date.now()>23*36e5)
await admin();a.deepEqual((await db.query("select versao,plano,centavos,meses from ped_interno.mp_aceites where pedido=$1",[x.id])).rows,[{versao:'2026-12-23',plano:'mensal',centavos:7980,meses:1}])
// Pix pago: libera, bloqueia compra nova e não se encerra.
const evento=(y,ext,pag,estado,quando=new Date().toISOString(),aprovado=new Date(Date.now()-1000).toISOString())=>servico('evento',{id:y,externo:ext,pagamento:pag,estado,atualizado:quando,aprovado})
await servico('vincular',{id:x.id,externo:'777'});await evento(x.id,'777','777','approved')
a.equal((await servico('encerrar',{id:x.id,usuario:id(2)})).erro,'pedido_em_andamento')
a.equal((await pedir(2,'cartao','anual')).erro,'plano_existente')
await como(2);r=await q("minha_assinatura()");a.equal(r.ativa,true);a.equal(r.renova,false);a.equal(r.meio,'pix');a.ok(r.desistir_ate)
r=await q("meu_acesso()");a.equal(r.assinante,true);a.ok(r.ate);a.equal((await autorizar('questao',itens(60))).permitidas.length,60)
r=await servico('gerir',{usuario:id(2)});a.equal(r.pagamento,'777');a.equal(await servico('gerir',{usuario:id(5)}),null)
await evento(x.id,'777','777','refunded',new Date(Date.now()+5000).toISOString())
await como(2);a.equal((await q("minha_assinatura()")).ativa,false);a.equal((await q("meu_acesso()")).assinante,false)
// Cartão: folga de 2 dias só enquanto renova; excluir a conta espera o cancelamento.
const venceuOntem=new Date(Date.now()-DIA);venceuOntem.setMonth(venceuOntem.getMonth()-1)
p=await pedir(5,'cartao','mensal');await servico('vincular',{id:p.id,externo:'sub5'});await evento(p.id,'sub5',null,'authorized')
await como(5);r=await q("minha_assinatura()");a.equal(r.ativa,false);a.equal(r.renova,true)
await evento(p.id,'sub5','901','approved',new Date().toISOString(),venceuOntem.toISOString())
await como(5);r=await q("minha_assinatura()");a.equal(r.ativa,true);a.equal(r.renova,true)
await a.rejects(q("excluir_minha_conta($1,'EXCLUIR')",[id(5)]),e=>e.code==='55000')
await evento(p.id,'sub5',null,'cancelled',new Date(Date.now()+9000).toISOString())
await como(5);a.equal((await q("minha_assinatura()")).ativa,false);a.equal(await q("excluir_minha_conta($1,'EXCLUIR')",[id(5)]),true)
await admin();a.equal((await db.query("select usuario from ped_interno.mp_pedidos where id=$1",[p.id])).rows[0].usuario,null) // o registro da cobrança fica, sem a pessoa
console.log('acesso e compra: tudo certo')
})().catch(e=>{console.error(e);process.exit(1)})
