import {central} from "../functions/_shared/central.ts"
import type {Pessoa} from "../functions/_shared/cartas.ts"

const ambiente:Record<string,string>={SUPABASE_URL:"https://exemplo.invalid",SUPABASE_SERVICE_ROLE_KEY:"local",RESEND_API_KEY:"re_simulado",EMAIL_REMETENTE:"Ped Questões <teste@example.invalid>",
 EMAIL_RESPONDER_PARA:"volta@example.invalid",EMAIL_SEGREDO:"segredo-de-teste-com-mais-de-32-letras",CARTAS_SEGREDO:"relogio-de-teste"}
function conferir(ok:unknown,oque=""){if(!ok)throw Error("verificação falhou "+oque)}
const site="https://pedquestoes.com.br",ADMIN="00000000-0000-4000-8000-0000000000aa",id=(n:number)=>"00000000-0000-4000-8000-00000000000"+n
const dia=(n:number)=>new Date(Date.now()+n*864e5).toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})
const pessoa=(n:number,x:Partial<Pessoa>={}):Pessoa=>({id:id(n),nome:"Ana",email:`p${n}@example.invalid`,bloqueio:null,criada:dia(-10),questoes:0,avaliadas:0,certas:0,primeira:null,ultima:null,semana:0,anterior:null,retomada:null,
 mes:{respostas:0,avaliadas:0,certas:0,dias:0,antes:0},data_prova:null,cronograma:false,assinante:false,acesso:null,simulado:null,preferencias:{estudo:true,conquistas:true,relatorio:true,acesso:true,novidades:false},cartas:[],no_envio:false,...x})
type Item={id:string;usuario:string;tipo:string;ref:string;chave:string;assunto:string;corpo:string;estado:string;motivo?:string|null}
/** Banco e Resend simulados: a fila anda como a de 20261224020000, que tem o próprio teste em scripts/teste-cartas.cjs. */
function rede(pessoas:Pessoa[],x:{ligado?:boolean;visto?:string|null;admin?:boolean;status?:number}={}){
 const e={pessoas,ligado:true,visto:new Date().toISOString() as string|null,admin:true,status:200,fila:[] as Item[],cartas:[] as {to:string[];subject:string;html:string;text:string;headers:Record<string,string>}[],pedidos:[] as string[],mudou:[] as object[],...x}
 const http:typeof fetch=async(url,o)=>{
  const u=String(url),b=o?.body?JSON.parse(String(o.body)):null
  if(u.includes("resend.com")){if(e.status===0)throw Error("queda");if(e.status!==200)return Response.json({},{status:e.status});e.cartas.push(b);return Response.json({id:"re_1"})}
  if(u.endsWith("/user"))return Response.json({id:ADMIN})
  if(u.endsWith("ped_sou_admin"))return Response.json(e.admin)
  if(u.endsWith("ped_correio"))return Response.json(true)
  const {acao,d}=b;e.pedidos.push(acao)
  if(acao==="config"||acao==="visto")return Response.json({ligado:e.ligado,convites:false,vendas:true,visto:e.visto})
  if(acao==="pessoas")return Response.json(d.pix?e.pessoas.filter(p=>p.acesso):e.pessoas.filter(p=>!d.quem||d.quem.includes(p.id)))
  if(acao==="iniciar"||acao==="automaticas"){let n=0;for(const i of d.itens)if(!e.fila.some(f=>f.chave===i.chave)){n++;e.fila.push({...i,id:String(e.fila.length),estado:"pendente"})}return Response.json(n)}
  if(acao==="proximo"){const f=e.fila.find(f=>f.estado==="pendente");if(!f)return Response.json(null);f.estado="processando";return Response.json({...f,pessoa:e.pessoas.find(p=>p.id===f.usuario)??null})}
  if(acao==="concluir"){Object.assign(e.fila.find(f=>f.id===d.id)!,{estado:d.estado,motivo:d.motivo});return Response.json(true)}
  if(acao==="descadastrar"){e.mudou.push(d);return Response.json({})}
  throw Error("pedido inesperado "+acao)
 }
 return Object.assign(e,{http})
}
type Rede=ReturnType<typeof rede>
const chamar=(r:Rede,corpo:object,x:{origem?:string;auth?:string;relogio?:string;env?:Record<string,string>;agora?:Date}={})=>central(new Request("https://exemplo.invalid/functions/v1/cartas",{method:"POST",body:JSON.stringify(corpo),
 headers:{origin:x.origem??site,...(x.auth===""?{}:{authorization:x.auth??"Bearer ey.a.b"}),...(x.relogio?{"x-cartas-segredo":x.relogio}:{})}}),{env:k=>({...ambiente,...x.env})[k]??"",http:r.http},{esperar:()=>Promise.resolve(),...(x.agora?{instante:()=>x.agora!}:{})})
const relogio=(r:Rede,env={})=>chamar(r,{acao:"processar"},{relogio:"relogio-de-teste",env})
const escolher=(n:number,x={})=>({usuario:id(n),tipo:"nunca_comecou",versao:"v1",...x})

Deno.test("só administrador, da página do site, prepara e inicia",async()=>{
 const r=rede([pessoa(1)])
 conferir((await chamar(r,{acao:"preparar"},{origem:"https://outro.invalid"})).status===403,"origem")
 conferir((await chamar(r,{acao:"preparar"},{auth:""})).status===403,"sem sessão");r.admin=false
 for(const acao of ["preparar","iniciar"])conferir((await chamar(r,{acao,itens:[escolher(1)]})).status===403,acao)
 conferir((await chamar(r,{acao:"processar"})).status===401&&(await chamar(r,{acao:"processar"},{relogio:"errado"})).status===401,"relógio")
 conferir((await relogio(r,{CARTAS_SEGREDO:""})).status===401&&(await chamar(r,{acao:"x"})).status===400&&!r.pedidos.length,"sem segredo configurado")
})
Deno.test("preparar mostra candidatas e motivos, e não envia nem grava nada",async()=>{
 const r=rede([pessoa(1),pessoa(2,{bloqueio:"equipe"}),pessoa(3,{criada:dia(-300)})],{ligado:false,visto:null}),d=await (await chamar(r,{acao:"preparar"})).json()
 conferir(d.prontas.length===1&&d.prontas[0].tipo==="nunca_comecou"&&d.excluidas.equipe===1&&d.ligado===false&&d.relogio===false&&d.correio===true&&d.vendas===false)
 conferir(!r.fila.length&&!r.cartas.length&&r.pedidos.join()==="config,pessoas")
})
Deno.test("iniciar é recusado desligado, sem e-mail configurado ou com o relógio parado",async()=>{
 const itens=[escolher(1)],e=async(r:Rede,env={})=>(await (await chamar(r,{acao:"iniciar",itens},{env})).json()).erro
 conferir(await e(rede([pessoa(1)],{ligado:false}))==="desligado");conferir(await e(rede([pessoa(1)]),{RESEND_API_KEY:""})==="email_nao_configurado");conferir(await e(rede([pessoa(1)]),{EMAIL_SEGREDO:"curto"})==="email_nao_configurado")
 conferir(await e(rede([pessoa(1)],{visto:null}))==="relogio_parado"&&await e(rede([pessoa(1)],{visto:new Date(Date.now()-11*6e4).toISOString()}))==="relogio_parado")
})
Deno.test("iniciar refaz a seleção e só então o relógio envia, uma vez",async()=>{
 const r=rede([pessoa(1),pessoa(2,{bloqueio:"suspensa"}),pessoa(3)])
 let d=await (await chamar(r,{acao:"iniciar",itens:[escolher(1),escolher(2),escolher(3,{tipo:"marco"}),escolher(9),{usuario:"x",tipo:"marco"}]})).json()
 conferir(d.entraram===1&&d.mudaram===3&&!r.cartas.length,JSON.stringify(d))
 d=await (await chamar(r,{acao:"iniciar",itens:[escolher(1)]})).json();conferir(d.entraram===0&&d.ja_estavam===1,"de novo")
 conferir((await (await relogio(r)).json()).enviados===1&&(await (await relogio(r)).json()).enviados===0,"uma vez")
 const c=r.cartas[0];conferir(r.cartas.length===1&&c.to[0]==="p1@example.invalid"&&c.text.includes("Oi, Ana!")&&c.text.includes(site+"/#/emails?u="+id(1)+"&c=estudo&t="))
 conferir(c.headers["List-Unsubscribe-Post"]==="List-Unsubscribe=One-Click"&&c.headers["List-Unsubscribe"].startsWith("<https://exemplo.invalid/functions/v1/cartas?u="))
})
Deno.test("texto editado vai como a equipe escreveu; link de fora é recusado",async()=>{
 const r=rede([pessoa(1)]),ruim=await chamar(r,{acao:"iniciar",itens:[escolher(1,{corpo:"Clique em https://exemplo.invalid agora mesmo."})]})
 conferir(ruim.status===400&&!r.fila.length,"link de fora")
 await chamar(r,{acao:"iniciar",itens:[escolher(1,{assunto:"Outro assunto",corpo:"Um texto <b>editado</b> pela equipe."})]});await relogio(r)
 conferir(r.cartas[0].subject==="Outro assunto"&&r.cartas[0].html.includes("&lt;b&gt;editado"))
})
Deno.test("a situação é conferida de novo na hora de enviar",async()=>{
 const r=rede([pessoa(1),pessoa(2),pessoa(3)]);await chamar(r,{acao:"iniciar",itens:[escolher(1),escolher(2),escolher(3)]})
 r.pessoas=[pessoa(1,{no_envio:true,preferencias:{estudo:false,conquistas:true,relatorio:true,acesso:true,novidades:false}}),pessoa(2,{no_envio:true,questoes:3,ultima:dia(0),primeira:dia(0)})]
 await relogio(r);conferir(!r.cartas.length&&r.fila.map(f=>f.estado+":"+f.motivo).join()==="adiado:preferencia,adiado:mudou,adiado:mudou",r.fila.map(f=>f.motivo).join())
})
Deno.test("desligado o relógio não tira nada da fila",async()=>{
 const r=rede([pessoa(1)]);await chamar(r,{acao:"iniciar",itens:[escolher(1)]});r.ligado=false;r.pedidos=[]
 const d=await (await relogio(r)).json();conferir(d.parado==="desligado"&&r.pedidos.join()==="visto"&&!r.cartas.length)
})
Deno.test("queda e erro do servidor ficam incertos, recusa falha, limite volta para a fila",async()=>{
 for(const [status,estado] of [[0,"incerto"],[500,"incerto"],[422,"falhou"],[429,"pendente"]] as const){
  const r=rede([pessoa(1)],{status});await chamar(r,{acao:"iniciar",itens:[escolher(1)]});await relogio(r)
  conferir(r.fila[0].estado===estado,status+" "+r.fila[0].estado);r.status=200;await relogio(r);conferir(r.cartas.length===(estado==="pendente"?1:0),"nova volta "+status)
 }
})
Deno.test("fim do Pix entra sozinho, uma vez, só no horário do dia",async()=>{
 const acesso={plano:"anual",meio:"pix",fim:"2027-03-10T15:00:00Z",renova:false},r=rede([pessoa(1,{criada:"2026-01-01",assinante:true,acesso})])
 const as=(t:string,env={})=>chamar(r,{acao:"processar"},{relogio:"relogio-de-teste",agora:new Date(t),env})
 await as("2027-03-06T15:00:00Z");await as("2027-03-07T10:59:00Z");await as("2027-03-07T23:01:00Z");conferir(!r.fila.length,"cedo, tarde ou longe do fim")
 await as("2027-03-07T11:00:00Z");await as("2027-03-07T15:00:00Z");await as("2027-03-08T15:00:00Z")
 conferir(r.cartas.length===1&&r.fila[0].tipo==="pix_3"&&!r.cartas[0].text.includes("#/planos"),"três dias, venda fechada")
 await as("2027-03-10T12:00:00Z",{PED_VENDAS_ABERTAS:"true"});await as("2027-03-10T16:00:00Z")
 conferir(r.cartas.length===2&&r.fila[1].tipo==="pix_hoje"&&r.cartas[1].text.includes("#/planos"),"hoje, venda aberta")
})
Deno.test("não quero mais receber: só com o link assinado, na categoria certa",async()=>{
 const r=rede([pessoa(1)]);await chamar(r,{acao:"iniciar",itens:[escolher(1)]});await relogio(r)
 const link=r.cartas[0].headers["List-Unsubscribe"].slice(1,-1),p=new URL(link).searchParams,u=p.get("u"),c=p.get("c"),t=p.get("t")!
 conferir((await chamar(r,{acao:"descadastrar",u,c,t})).status===200&&(await chamar(r,{acao:"descadastrar",u,c,t,tudo:true},{auth:""})).status===200)
 conferir(JSON.stringify(r.mudou.map(m=>(m as {categoria:string}).categoria))==='["estudo","tudo"]')
 for(const x of [{u,c:"acesso",t},{u:id(2),c,t},{u,c,t:t.slice(1)},{u,c,t:""},{u,c}])conferir((await chamar(r,{acao:"descadastrar",...x})).status===400,JSON.stringify(x))
 const env=(k:string)=>ambiente[k]??"",um=await central(new Request(link,{method:"POST",body:"List-Unsubscribe=One-Click"}),{env,http:r.http});conferir(um.status===200&&r.mudou.length===3,"um clique")
 const aberto=await central(new Request(link),{env,http:r.http});conferir(aberto.status===302&&aberto.headers.get("location")?.startsWith(site+"/#/emails?u=")&&r.mudou.length===3,"abrir não desliga nada")
 conferir((await central(new Request(link,{method:"POST"}),{env:k=>k==="EMAIL_SEGREDO"?"":env(k),http:r.http})).status===400,"sem segredo")
})
