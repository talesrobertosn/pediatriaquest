// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo.
const {PGlite}=require('@electric-sql/pglite'),fs=require('fs'),a=require('node:assert/strict')
const dir=require('node:path').join(__dirname,'../supabase/migrations/')
;(async()=>{
const db=new PGlite()
const id=n=>'00000000-0000-0000-0000-00000000000'+n
await db.exec(`create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table auth.users(id uuid primary key,email text,deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,is_anonymous boolean,email_confirmed_at timestamptz default now(),created_at timestamptz default now(),raw_user_meta_data jsonb);
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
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

// As vendas nascem fechadas e só a compra nova depende da chave.
a.deepEqual(await servico('reservar',{usuario:id(5),meio:'pix',plano:'mensal',centavos:7980,meses:1,versao:'v'}),{erro:'vendas_fechadas'});a.equal(await servico('ler',{id:id(9)}),null)
await db.exec("reset role;update ped_interno.acesso_config set vendas_abertas=true")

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

// Renovação do Pix nos 7 dias finais: o período novo começa quando o atual termina.
const meses=(d,n)=>{const x=new Date(d);x.setMonth(x.getMonth()+n);return x}
await admin();await db.query("update auth.users set raw_user_meta_data=$1 where id=$2",[JSON.stringify({nome:'Ana',sobrenome:'Lima'}),id(3)])
await db.exec("delete from ped_interno.acesso_especial")
const pagar=async(u,ext,quando,plano='mensal',meio='pix')=>{const y=await pedir(u,meio,plano);a.equal(y.erro,undefined,JSON.stringify(y));await servico('vincular',{id:y.id,externo:ext});await evento(y.id,ext,ext,'approved',new Date().toISOString(),quando.toISOString());return y}
await pagar(3,'P1',new Date(Date.now()-10*DIA));a.equal((await pedir(3,'pix','mensal')).erro,'plano_existente')
await como(3);r=await q("minha_assinatura()");a.equal(r.renovar,false);a.ok(Date.parse(r.renovar_desde)>Date.now())
const pagoEm=meses(new Date(Date.now()+3*DIA),-1);await admin();await db.query("update ped_interno.mp_pagamentos set aprovado=$1 where pagamento='P1'",[pagoEm.toISOString()])
await como(3);r=await q("minha_assinatura()");a.equal(r.renovar,true);const fim1=Date.parse(r.ate)
x=await pedir(3,'cartao','mensal');a.equal(Date.parse(x.comeca),fim1);await servico('encerrar',{id:x.id,usuario:id(3)})
x=await pagar(3,'P2',new Date(Date.now()-1000),'anual')
await como(3);r=await q("minha_assinatura()");a.equal(r.plano,'mensal');a.equal(r.renovar,false);a.equal(Date.parse(r.desistir_resta),fim1);a.equal(r.desistir_centavos,71760)
a.ok(Math.abs(Date.parse(r.ate)-meses(new Date(fim1),12))<2*DIA)
a.equal((await pedir(3,'pix','mensal')).erro,'plano_existente')
await admin();r=(await db.query("select public.ped_mp_aviso($1,'P2') r",[x.id])).rows[0].r;a.equal(r.renovacao,true);a.equal(r.nome,'Ana Lima');a.equal(r.estado,'approved');a.ok(!JSON.stringify(r).includes('cpf'))
await evento(x.id,'P2','P2','refunded',new Date(Date.now()+5000).toISOString())
await como(3);r=await q("minha_assinatura()");a.equal(Date.parse(r.ate),fim1);a.equal(r.desistir_centavos,7980)
// Pix que passa para o cartão: a folga cobre a virada, e cancelar acha o cartão.
x=await pedir(3,'cartao','mensal');await servico('vincular',{id:x.id,externo:'sub3'});await evento(x.id,'sub3',null,'authorized')
await como(3);r=await q("minha_assinatura()");a.equal(r.renova,true);a.equal(r.renovar,false);a.equal((await servico('gerir',{usuario:id(3)})).externo,'sub3')
await admin();await db.query("update ped_interno.mp_pagamentos set aprovado=$1 where pagamento='P1'",[meses(new Date(Date.now()-DIA),-1).toISOString()])
await como(3);a.equal((await q("minha_assinatura()")).ativa,true)
// Registro de e-mails: uma vez só; falha tenta de novo.
const correio=async(acao,d)=>{await db.exec("reset role;set role service_role");return (await db.query("select public.ped_correio($1,$2) r",[acao,d])).rows[0].r}
const m1={chave:'compra:P1',modelo:'compra',assunto:'Teste',usuario:id(3)}
a.equal(await correio('reservar',m1),true);a.equal(await correio('reservar',m1),false);await correio('falhou',{chave:m1.chave,erro:'http_500'})
a.equal(await correio('reservar',m1),true);await correio('enviado',{chave:m1.chave,externo:'re_1'});a.equal(await correio('reservar',m1),false);await correio('falhou',{chave:m1.chave,erro:'x'})
await correio('reservar',{chave:'venda:P1',modelo:'venda',assunto:'Venda',equipe:true})
// Suporte e painel.
await db.exec("reset role;set role service_role");r=(await db.query("select public.ped_suporte_conta($1) r",[id(3)])).rows[0].r;a.equal(r.nome,'Ana Lima');a.equal(r.assinatura.ativa,true)
for(const quem of [0,2]){await como(quem);for(const f of ["assinantes_admin()","cobrancas_admin()","emails_admin('hoje')","avisos_pagamento_admin()","config_comercial_admin()"])await a.rejects(q(f),negado,f)
 for(const f of ["ped_mp_registro('{}')","ped_correio('reservar','{}')","ped_mp_aviso('"+id(1)+"','1')","ped_suporte_conta('"+id(3)+"')"])await a.rejects(db.query('select public.'+f),negado,f)}
await a.rejects(db.query('select * from ped_interno.emails'),negado)
const nota=d=>db.query("select public.ped_mp_registro($1)",[d]),comprado=(await (async()=>{await db.exec("reset role");return db.query("select id from ped_interno.mp_pedidos where usuario=$1 limit 1",[id(3)])})()).rows[0].id
await db.exec("reset role;set role service_role");await a.rejects(db.query("select ped_interno.ped_mp_pedido('ler','{}')"),negado)
const n1={id:'payment:1',tipo:'payment',recurso:'1'};await nota({...n1,situacao:'pendente'});await nota({...n1,situacao:'processado',pedido:comprado});await nota({...n1,situacao:'pendente'});await nota({id:'payment:2',tipo:'payment',recurso:'2',situacao:'erro',erro:'provedor'})
await como(1);const av=await q("avisos_pagamento_admin()"),cf=await q("config_comercial_admin()")
a.equal(av.length,2);const a1=av.find(y=>y.id==='payment:1');a.equal(a1.situacao,'processado');a.equal(a1.conta,id(3));a.equal(a1.nome,'Ana Lima');a.ok(a1.processado);a.equal(av.find(y=>y.id==='payment:2').erro,'provedor')
a.equal(cf.pagamentos_ativos,true);a.ok(cf.atualizado);a.equal(cf.limite_diario===null,!cf.limite_ativo)
const as=await q("assinantes_admin()"),co=await q("cobrancas_admin()"),em=await q("emails_admin('hoje')")
a.ok(as.some(y=>y.conta===id(3)&&y.nome==='Ana Lima'&&y.renova));a.equal(co.find(y=>y.id==='P2').situacao,'estornada');a.equal(co.find(y=>y.id==='P2').primeira,false);a.equal(co.find(y=>y.id==='901').conta,null)
a.equal(em.length,2);a.equal(em.find(y=>y.modelo==='compra').situacao,'enviado');a.equal(em.find(y=>y.modelo==='venda').para,'Equipe');a.equal((await q("emails_admin('historico')")).length,2)
if(process.env.PED_FONTES)fs.writeFileSync(process.env.PED_FONTES,JSON.stringify({assinantes:as,cobrancas:co,emailsHoje:em,avisosPagamento:av,configuracao:cf})) // conferidas por src/admin/dados/fontes.ts
console.log('acesso e compra: tudo certo')
})().catch(e=>{console.error(e);process.exit(1)})
