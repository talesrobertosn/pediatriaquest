// Teste opcional com @electric-sql/pglite em memória. Não conecta a um banco externo. Confere a fila das cartas.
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
await db.exec("insert into auth.users(id,email,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid,'pessoa'||n||'@example.invalid',jsonb_build_object('nome','Pessoa') from generate_series(1,6) n;"+
  "insert into auth.sessions(id,user_id) select id,id from auth.users; insert into ped_interno.administradores values('"+id(1)+"')")
const q=async(s,p=[])=>(await db.query("select public.ped_"+s+" as r",p)).rows[0].r
const como=n=>db.exec(n?"reset role;set role authenticated;set request.jwt.claim.sub='"+id(n)+"'":"reset role;set role anon;set request.jwt.claim.sub=''")
const raiz=s=>db.exec("reset role;"+s)
const serv=async(acao,d={})=>{await db.exec("reset role;set role service_role");return q("cartas_servico($1,$2)",[acao,JSON.stringify(d)])}
const admin=async(acao='estado')=>{await como(1);return q("cartas_admin($1)",[acao])}
const negado=e=>e.code==='42501',invalido=e=>e.code==='22023'
const fatos=async n=>(await serv('pessoas',{quem:[id(n)]}))[0]
const carta=(n,tipo='nunca_comecou',ref='')=>({usuario:id(n),chave:tipo+':'+ref+':'+id(n),tipo,ref,versao:'v1',assunto:'Um assunto',corpo:'Um texto qualquer para a carta.'})

// Ninguém de fora entra: nem tabelas, nem funções do serviço, nem o painel.
for(const n of [undefined,2]){
  await como(n)
  for(const t of ['cartas_config','cartas_envios','cartas_fila','preferencias_email'])await a.rejects(db.query('select * from ped_interno.'+t),negado,t)
  await a.rejects(q("cartas_servico('config')"),negado);await a.rejects(q("cartas_admin()"),negado)
  await a.rejects(db.query("select ped_interno.fatos_da_carta($1)",[id(3)]),negado);await a.rejects(db.query("select ped_interno.mudar_preferencias($1,'{}')",[id(3)]),negado)
}
await como();await a.rejects(q("preferencias_email()"),negado)
await raiz('');a.equal((await db.query("select count(*)::int n from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='ped_interno' and c.relname in ('cartas_config','cartas_envios','cartas_fila','preferencias_email') and c.relrowsecurity")).rows[0].n,4)

// Preferências: novidades nasce desligada; cada pessoa muda só as suas.
await como(2);a.deepEqual(await q("preferencias_email()"),{estudo:true,conquistas:true,relatorio:true,acesso:true,novidades:false})
a.equal((await q("preferencias_email('{\"estudo\":false,\"novidades\":true}')")).estudo,false)
for(const ruim of ['{"outra":true}','{"estudo":"sim"}','[]','null'])if(ruim!=='null')await a.rejects(q("preferencias_email($1)",[ruim]),invalido)
await como(3);a.equal((await q("preferencias_email()")).estudo,true)
await serv('descadastrar',{usuario:id(3),categoria:'conquistas'});await como(3);let r=await q("preferencias_email()");a.equal(r.conquistas,false);a.equal(r.estudo,true)
await serv('descadastrar',{usuario:id(3),categoria:'tudo'});await como(3);a.ok(Object.values(await q("preferencias_email()")).every(v=>v===false))
await a.rejects(serv('descadastrar',{usuario:id(3),categoria:'senha'}),invalido);a.equal(await serv('descadastrar',{usuario:id(9),categoria:'tudo'}),null)

// Fatos: registro estragado ou do futuro não conta nem derruba; questão repetida conta uma vez.
const agora=Date.now(),D=864e5
await raiz('');await db.query("insert into public.ped_progresso(usuario,dados,versao) values($1,$2,gen_random_uuid())",[id(2),JSON.stringify({versao:1,aplicativo:'Ped Questões',favoritas:[],notas:{},historico:[
  {id:'tep-2019:1',data:agora-20*D,certa:true},{id:'tep-2019:1',data:agora-1000,certa:false},{id:'tep-2019:2',data:agora-1000,certa:null},
  {id:'tep-2019:3',data:agora+5*D,certa:true},{id:'x',data:1,certa:true},{id:'tep-2019:4',data:'ontem',certa:true},null,7,{id:'tep-2019:5',data:1.5,certa:true}],
  ritmo:{dataProva:'2027-02-30x',folgas:[0],minutos:45}})])
r=await fatos(2);a.equal(r.questoes,2);a.equal(r.avaliadas,2);a.equal(r.certas,1);a.equal(r.data_prova,null);a.equal(r.cronograma,true);a.equal(r.bloqueio,null);a.equal(r.nome,'Pessoa')
a.equal((new Date(r.retomada)-new Date(r.anterior))/D,20-(r.retomada===r.anterior?20:0));a.deepEqual(r.cartas,[])
r=await fatos(4);a.equal(r.questoes,0);a.equal(r.ultima,null);a.equal(r.acesso,null);a.equal(r.cronograma,false)
a.equal((await fatos(1)).bloqueio,'equipe')
await raiz("update auth.users set email_confirmed_at=null where id='"+id(4)+"';insert into ped_interno.acesso_especial values('"+id(5)+"','teste',null);update auth.users set banned_until=now()+interval '1 day' where id='"+id(6)+"'")
a.equal((await fatos(4)).bloqueio,'sem_confirmar');a.equal((await fatos(5)).bloqueio,'teste');a.equal((await fatos(6)).bloqueio,'suspensa')
a.equal((await serv('pessoas')).length,6);a.equal((await serv('pessoas',{apos:id(4)})).length,2)

// Nasce desligado: iniciar é recusado, o relógio não tira nada da fila.
r=await admin();a.equal(r.ligado,false);a.equal(r.convites,false);a.equal(r.visto,null);a.deepEqual(r.envios,[]);a.deepEqual(r.itens,[])
await a.rejects(serv('iniciar',{autor:id(1),itens:[carta(2)]}),invalido);a.equal(await serv('automaticas',{itens:[carta(2,'pix_3','2027-01-01')]}),null);a.equal(await serv('proximo'),null)
r=await serv('visto');a.equal(r.ligado,false);a.equal(r.vendas,false);a.ok((await admin()).visto)
await como(2);await a.rejects(q("cartas_admin('ligar')"),negado);await como(1);await a.rejects(q("cartas_admin('apagar')"),invalido)
a.equal((await admin('ligar')).ligado,true)
await a.rejects(serv('iniciar',{autor:id(2),itens:[carta(2)]}),negado)

// Um envio por dia, uma carta por pessoa. Iniciar de novo só acrescenta quem falta.
a.equal((await fatos(2)).no_envio,false);a.equal(await serv('iniciar',{autor:id(1),itens:[carta(2),carta(3)]}),2);a.equal((await fatos(2)).no_envio,true)
a.equal(await serv('iniciar',{autor:id(1),itens:[carta(2),carta(2,'marco','100'),carta(4)]}),1)
r=await admin();a.equal(r.envios.length,1);a.deepEqual(r.envios[0].contagem,{pendente:3});a.equal(r.itens.length,3)
// Pausado não anda, nem quando entra mais gente. O automático segue.
await admin('pausar');a.equal(await serv('proximo'),null)
await serv('iniciar',{autor:id(1),itens:[carta(5)]});a.equal((await admin()).envios[0].pausado,true);a.equal(await serv('proximo'),null)
await a.rejects(serv('automaticas',{itens:[carta(6)]}),invalido)
a.equal(await serv('automaticas',{itens:[carta(6,'pix_3','2027-01-01')]}),1);a.equal(await serv('automaticas',{itens:[carta(6,'pix_3','2027-01-01')]}),0)
let f=await serv('proximo');a.equal(f.tipo,'pix_3');a.equal(f.pessoa.id,id(6));a.equal(f.dia,null);a.equal(await serv('concluir',{id:f.id,estado:'enviado'}),true);a.equal(await serv('concluir',{id:f.id,estado:'falhou'}),false)
a.equal(await serv('proximo'),null)
// Retomado: cada item sai uma vez; enviado perde o texto e entra na história da pessoa.
await admin('retomar')
f=await serv('proximo');const g=await serv('proximo');a.notEqual(f.id,g.id)
await serv('concluir',{id:f.id,estado:'enviado'});await serv('concluir',{id:g.id,estado:'falhou',motivo:'recusado'})
await raiz('');a.equal((await db.query("select corpo from ped_interno.cartas_fila where id=$1",[f.id])).rows[0].corpo,null)
a.deepEqual((await serv('pessoas',{quem:[f.usuario]}))[0].cartas.map(x=>[x.tipo,x.versao]),[['nunca_comecou','v1']])
// Parado há mais de 10 minutos fica incerto e não volta. Repetir só pega o que falhou.
const h=await serv('proximo');await raiz("update ped_interno.cartas_fila set atualizado=now()-interval '11 minutes' where id='"+h.id+"'")
const ultimo=await serv('proximo');a.ok(ultimo);a.equal((await admin()).itens.find(x=>x.id===h.id).estado,'incerto')
a.equal(await serv('proximo'),null);await admin('repetir');f=await serv('proximo');a.equal(f.id,g.id);a.equal(await serv('proximo'),null)
// 429 devolve para a fila. Desligar para tudo na hora. O dia seguinte não herda o que sobrou.
await serv('concluir',{id:f.id,estado:'pendente',motivo:'http_429'});await admin('desligar');a.equal(await serv('proximo'),null)
await admin('ligar')
await raiz("insert into ped_interno.cartas_envios(dia) values(ped_interno.hoje_sp()-1);update ped_interno.cartas_fila set dia=dia-1 where id='"+g.id+"'")
a.equal(await serv('proximo'),null);r=(await admin()).envios.at(-1);a.deepEqual(r.contagem,{adiado:1})
a.equal((await admin('convites_ligar')).convites,true);a.equal((await admin('convites_desligar')).convites,false)

// Fim do Pix: só quem pagou no Pix e está perto do fim aparece.
const pix=async(u,resta)=>{
  const [{id:p}]=(await db.query("insert into ped_interno.mp_pedidos(usuario,plano,centavos,meses,meio,estado,expira) values($1,'mensal',7980,1,'pix','approved',now()) returning id",[id(u)])).rows
  await db.query("insert into ped_interno.mp_pagamentos(pagamento,pedido,estado,aprovado,atualizado) values($1,$2,'approved',now()-interval '1 month'+$3::interval,now())",['p'+u,p,resta])
}
await raiz('');await pix(2,'2 days 12 hours');await pix(3,'20 days');await pix(4,'-5 days')
r=await serv('pessoas',{pix:true});a.deepEqual(r.map(x=>x.id),[id(2)]);a.equal(r[0].acesso.meio,'pix');a.equal(r[0].acesso.renova,false);a.equal(r[0].assinante,true)
r=await fatos(4);a.equal(r.assinante,false);a.ok(Date.parse(r.acesso.fim)<Date.now())

// Simulado: só edição publicada em que a pessoa se inscreveu.
await raiz("insert into ped_sn.sn_edicoes(edicao,tipo,titulo,abre_em,fecha_em,duracao_min,publicado) values('2026-12','mensal','Dezembro',now()-interval '1 day',now()+interval '1 day',60,true)")
a.equal((await fatos(5)).simulado,null);await raiz("insert into ped_sn.sn_inscricoes(edicao,usuario_id) values('2026-12','"+id(5)+"')")
r=(await fatos(5)).simulado;a.equal(r.titulo,'Dezembro');a.equal(r.entregue,false)

// Excluir a conta leva junto as preferências e a fila.
await raiz("delete from auth.users where id='"+id(5)+"'");a.equal((await db.query("select count(*)::int n from ped_interno.cartas_fila where usuario=$1",[id(5)])).rows[0].n,0)
console.log('cartas no banco: permissões, preferências, fatos, fila, pausa, repetição, Pix e simulado conferidos')
})().catch(e=>{console.error(e);process.exit(1)})
