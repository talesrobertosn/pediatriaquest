import {checkout,gerenciar,notificar} from "../functions/_shared/pagamentos.ts"
import {PRECOS} from "../functions/_shared/precos.ts"

const origem="https://pedquestoes.com.br"
const id=crypto.randomUUID(),usuario=crypto.randomUUID()
const ambiente:Record<string,string>={SUPABASE_URL:"https://exemplo.invalid",SUPABASE_SERVICE_ROLE_KEY:"local",
 MERCADO_PAGO_ACCESS_TOKEN:"APP_USR-simulado",PED_MP_VENDEDOR:"700",PED_MP_APLICACAO:"888",PED_MP_AMBIENTE:"producao",
 MERCADO_PAGO_WEBHOOK_SECRET:"simulado",PED_VENDAS_ABERTAS:"true",PED_CONDICOES_VERSAO:"v1"}
const aceite={aceite_confirmado:true,aceite_termos_versao:"v1"}
const env=(k:string)=>ambiente[k]??""
function conferir(ok:boolean){if(!ok)throw Error("verificação falhou")}
const post=(body:object)=>new Request(origem,{method:"POST",headers:{origin:origem,authorization:"Bearer conta"},body:JSON.stringify(body)})
for(const [plano,preco] of Object.entries(PRECOS))for(const meio of ["pix","cartao"] as const){
 Deno.test(meio+" "+plano+" usa apenas o preço do servidor",async()=>{
  let salvo=false
  const http:typeof fetch=async(url,opts)=>{
   if(String(url).endsWith("/user"))return Response.json({id:usuario,email:"teste@example.invalid",email_confirmed_at:"hoje"})
   const body=JSON.parse(String(opts?.body))
   if(body.acao==="reservar")return Response.json({id,...body.d,expira:new Date().toISOString()})
   if(body.acao==="vincular"){salvo=body.d.externo==="123";return Response.json({})}
   const valor=body.auto_recurring??body
   conferir(valor.transaction_amount===preco.centavos/100&&body.external_reference==="ped:"+id)
   conferir(new Headers(opts?.headers).get("X-Idempotency-Key")===id)
   if(meio==="cartao")conferir(valor.frequency===preco.meses&&body.status==="pending")
   return Response.json({...body,id:"123",collector_id:700,currency_id:"BRL",live_mode:true,
    init_point:"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=123",
    point_of_interaction:{transaction_data:{qr_code:"000201teste",qr_code_base64:"YWJj"}}})
  }
  const r=await checkout(post({plano,cpf:"12345678909",centavos:1,...aceite}),meio,{env,http})
  conferir(r.status===200&&salvo&&!JSON.stringify(await r.json()).includes("12345678909"))
 })
}
Deno.test("bloqueios de origem, login, configuração e vendas",async()=>{
 const http:typeof fetch=()=>Promise.resolve(Response.json({id:usuario,email:"teste@example.invalid",email_confirmed_at:"hoje"}))
 const req=post({plano:"anual"})
 conferir((await checkout(req,"pix",{env:k=>k==="PED_VENDAS_ABERTAS"?"false":env(k),http})).status===503)
 conferir((await checkout(req,"pix",{env:()=>"",http})).status===503)
 req.headers.delete("authorization")
 conferir((await checkout(req,"pix",{env,http})).status===401)
 req.headers.delete("origin")
 conferir((await checkout(req,"pix",{env,http})).status===403)
 conferir((await checkout(post({plano:"mensal",cpf:"00000000000"}),"pix",{env,http})).status===400)
 conferir((await checkout(post({plano:"__proto__"}),"cartao",{env,http})).status===400)
})
Deno.test("webhook exige assinatura, vínculo, vendedor, moeda e valor, sem confiar no corpo",async()=>{
 const ts=Math.floor(Date.now()/1000),te=new TextEncoder()
 const key=await crypto.subtle.importKey("raw",te.encode(env("MERCADO_PAGO_WEBHOOK_SECRET")),{name:"HMAC",hash:"SHA-256"},false,["sign"])
 const sig=await crypto.subtle.sign("HMAC",key,te.encode("id:123;request-id:abc;ts:"+ts+";"))
 const hex=Array.from(new Uint8Array(sig),v=>v.toString(16).padStart(2,"0")).join("")
 const req=(v=hex)=>new Request(origem+"/?data.id=123",{method:"POST",headers:{"x-request-id":"abc","x-signature":"ts="+ts+",v1="+v},
  body:JSON.stringify({type:"payment",data:{id:"123"},live_mode:true,status:"approved"})})
 const pg={id:123,live_mode:true,external_reference:"ped:"+id,collector_id:700,currency_id:"BRL",transaction_amount:79.8,
  payment_method_id:"pix",status:"refunded",date_last_updated:new Date().toISOString()}
 const eventos:string[]=[],notas:string[]=[]
 const http:typeof fetch=async(_,o)=>{
  if(!o?.body)return Response.json(pg)
  if(String(_).endsWith("ped_mp_registro")){notas.push(JSON.parse(String(o.body)).d.situacao);throw Error("registro fora do ar")}
  const {acao,d}=JSON.parse(String(o.body))
  if(acao==="evento")eventos.push(d.estado)
  return Response.json({id,meio:"pix",externo:"123",centavos:7980})
 }
 conferir((await notificar(req("0".repeat(64)),{env,http})).status===401)
 conferir((await notificar(req(),{env,http})).status===200)
 pg.transaction_amount=1
 conferir((await notificar(req(),{env,http})).status===204)
 pg.collector_id=999
 conferir((await notificar(req(),{env,http})).status===503)
 conferir(eventos.join()==="refunded")
 conferir(notas.join()==="pendente,processado,pendente,ignorado,pendente,erro")
 // Cartão devolvido ou contestado no Mercado Pago, sem dizer a assinatura: vale a gravada no pedido, se for do mesmo pedido.
 let ref="ped:"+id
 const cartao:typeof fetch=async(u,o)=>{
  if(o?.body){const {acao,d}=JSON.parse(String(o.body));if(acao==="evento")eventos.push(d.externo+":"+d.estado);return Response.json({id,meio:"cartao",externo:"sub",centavos:7980,meses:1})}
  if(String(u).includes("/preapproval/"))return Response.json({id:"sub",collector_id:700,external_reference:ref,status:"authorized",last_modified:pg.date_last_updated,
   auto_recurring:{frequency:1,frequency_type:"months",transaction_amount:79.8,currency_id:"BRL"}})
  return Response.json({...pg,collector_id:700,transaction_amount:79.8,payment_method_id:"master",status:"charged_back"})
 }
 conferir((await notificar(req(),{env,http:cartao})).status===200&&eventos.at(-1)==="sub:charged_back")
 ref="ped:"+usuario
 conferir((await notificar(req(),{env,http:cartao})).status===503&&eventos.length===2)
})
/** Mercado Pago e banco simulados: guarda o estado e o que foi pedido. */
function simulado(ini:{pedidos:object[];sub?:string;pix?:string;aprovado?:string;recusa?:boolean;sempre?:boolean}){
 const e={sub:ini.sub??"pending",pix:ini.pix??"pending",feito:[] as string[],banco:[] as string[],lendo:""}
 const base={collector_id:700,currency_id:"BRL",live_mode:true,date_last_updated:new Date().toISOString(),last_modified:new Date().toISOString()}
 const http:typeof fetch=async(url,o)=>{
  const u=String(url),m=o?.method??"GET",b=o?.body?JSON.parse(String(o.body)):null
  if(u.endsWith("/user"))return Response.json({id:usuario,email:"teste@example.invalid",email_confirmed_at:"hoje"})
  if(u.includes("ped_mp_pedido")){
   e.banco.push(b.acao+(b.d.estado?":"+b.d.estado:""))
   if(b.acao==="reservar"||b.acao==="gerir")return Response.json((ini.sempre?ini.pedidos[0]:ini.pedidos.shift())??null)
   const externo=b.d.externo??(e.lendo||"pg")
   return Response.json({id,meio:externo==="sub"?"cartao":"pix",externo,centavos:7980,meses:1})
  }
  if(m!=="GET")e.feito.push(m+" "+u.split(".com/")[1])
  if(m==="PUT"){if(ini.recusa)return Response.json({},{status:400});if(u.includes("preapproval"))e.sub="cancelled";else e.pix="cancelled"}
  if(u.endsWith("/refunds")){e.pix="refunded";return Response.json({id:"99"})}
  const cartao=u.includes("preapproval")
  e.lendo=cartao?"sub":"pg"
  if(m==="POST")return Response.json({...base,...b,id:cartao?"sub":"pg",init_point:"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=sub",
   point_of_interaction:{transaction_data:{qr_code:"000201teste",qr_code_base64:"YWJj"}}})
  return Response.json({...base,id:cartao?"sub":"pg",status:cartao?e.sub:e.pix,external_reference:"ped:"+id,transaction_amount:79.8,payment_method_id:"pix",
   date_approved:ini.aprovado??new Date().toISOString(),auto_recurring:{frequency:1,frequency_type:"months",transaction_amount:79.8,currency_id:"BRL"},
   init_point:"https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=sub",point_of_interaction:{transaction_data:{qr_code:"000201teste",qr_code_base64:"YWJj"}}})
 }
 return Object.assign(e,{http})
}
const pedido=(x:object={})=>({id,meio:"cartao",plano:"mensal",centavos:7980,meses:1,externo:"sub",estado:"pending",expira:new Date(Date.now()+864e5).toISOString(),...x})
const novo=pedido({meio:"pix",externo:null})
const comprar=(s:{http:typeof fetch},x:object=aceite)=>checkout(post({plano:"mensal",cpf:"12345678909",...x}),"pix",{env,http:s.http})
Deno.test("sem o aceite da versão em vigor nada é reservado",async()=>{
 for(const x of [{},{aceite_confirmado:"true",aceite_termos_versao:"v1"},{aceite_confirmado:true,aceite_termos_versao:"v0"}]){
  const s=simulado({pedidos:[novo]}),r=await comprar(s,x)
  conferir(r.status===409&&(await r.json()).erro==="condicoes"&&!s.banco.length)
 }
 const s=simulado({pedidos:[novo]})
 conferir((await checkout(post({plano:"mensal",cpf:"12345678909",...aceite}),"pix",{env:k=>k==="PED_CONDICOES_VERSAO"?"":env(k),http:s.http})).status===503&&!s.banco.length)
})
Deno.test("compra aberta no cartão é cancelada antes de começar o Pix",async()=>{
 const s=simulado({pedidos:[pedido({trocar:true}),novo]}),r=await comprar(s)
 conferir(r.status===200&&s.feito.join()==="PUT preapproval/sub,POST v1/payments"&&s.banco.join()==="reservar,encerrar,reservar,vincular")
})
Deno.test("compra anterior já autorizada não é cancelada nem duplicada",async()=>{
 const s=simulado({pedidos:[pedido({trocar:true}),novo],sub:"authorized"}),r=await comprar(s)
 conferir(r.status===409&&!s.feito.length&&s.banco.includes("evento:authorized")&&!s.banco.includes("encerrar"))
 const t=simulado({pedidos:[pedido({trocar:true}),novo],recusa:true}),q=await comprar(t)
 conferir(q.status===409&&!t.feito.some(f=>f.startsWith("POST"))&&!t.banco.includes("encerrar"))
})
Deno.test("mesmo Pix: reabre o código; já pago registra; vencido começa outro",async()=>{
 const p=pedido({meio:"pix",externo:"pg"})
 let s=simulado({pedidos:[p]});conferir((await comprar(s)).status===200&&!s.feito.length)
 s=simulado({pedidos:[p],pix:"approved"});let r=await comprar(s)
 conferir(r.status===409&&(await r.json()).erro==="plano_existente"&&!s.feito.length&&s.banco.includes("evento:approved"))
 s=simulado({pedidos:[p,novo],pix:"cancelled"});r=await comprar(s)
 conferir(r.status===200&&s.feito.join()==="POST v1/payments")
})
const gerir=(s:{http:typeof fetch},acao:unknown)=>gerenciar(post({acao}),{env,http:s.http})
Deno.test("cancelar para a renovação e não devolve",async()=>{
 const s=simulado({pedidos:[pedido({estado:"authorized",pagamento:"pg",aprovado:"2020-01-01T00:00:00Z"})],sub:"authorized"}),r=await gerir(s,"cancelar")
 conferir(r.status===200&&(await r.json()).devolvido===false&&s.feito.join()==="PUT preapproval/sub"&&s.banco.includes("evento:cancelled"))
 conferir((await gerir(simulado({pedidos:[pedido({meio:"pix",externo:"pg",pagamento:"pg"})]}),"cancelar")).status===409)
 conferir((await gerir(simulado({pedidos:[]}),"cancelar")).status===404)
 conferir((await gerir(simulado({pedidos:[]}),"apagar")).status===400)
 const f=simulado({pedidos:[pedido({estado:"authorized"})],sub:"authorized",recusa:true})
 conferir((await gerir(f,"cancelar")).status===502&&!f.banco.some(x=>x.startsWith("evento")))
})
Deno.test("desistir em 7 dias devolve tudo, com o cartão cancelado antes",async()=>{
 const agora=new Date(Date.now()-864e5).toISOString()
 const s=simulado({pedidos:[pedido({estado:"authorized",pagamento:"pg",aprovado:agora})],sub:"authorized",pix:"approved"}),r=await gerir(s,"desistir")
 conferir(r.status===200&&(await r.json()).devolvido===true&&s.feito.join()==="PUT preapproval/sub,POST v1/payments/pg/refunds")
 const x=simulado({pedidos:[pedido({meio:"pix",externo:"pg",pagamento:"pg",aprovado:agora})],pix:"approved"})
 conferir((await gerir(x,"desistir")).status===200&&x.feito.join()==="POST v1/payments/pg/refunds"&&x.banco.includes("evento:refunded"))
 const tarde=simulado({pedidos:[pedido({pagamento:"pg",aprovado:new Date(Date.now()-8*864e5).toISOString()})]})
 conferir((await gerir(tarde,"desistir")).status===409&&!tarde.feito.length)
 const sem=post({acao:"cancelar"});sem.headers.delete("authorization");conferir((await gerenciar(sem,{env,http:s.http})).status===401)
})
Deno.test("passar do Pix para o cartão marca a primeira cobrança no fim do Pix",async()=>{
 const comeca="2030-01-31T12:00:00.000Z";let corpo:{auto_recurring?:{start_date?:string}}={}
 const s=simulado({pedidos:[pedido({externo:null,comeca})]}),http:typeof fetch=(u,o)=>{if(String(u).endsWith("/preapproval"))corpo=JSON.parse(String(o?.body));return s.http(u,o)}
 const r=await checkout(post({plano:"mensal",...aceite}),"cartao",{env,http})
 conferir(r.status===200&&corpo.auto_recurring?.start_date===comeca)
})
Deno.test("devolução do cartão desliga o acesso mesmo se o pagamento não disser a assinatura",async()=>{
 const caso=async(extra:object)=>{
  const s=simulado({pedidos:[pedido({estado:"authorized",pagamento:"pg",aprovado:new Date(Date.now()-864e5).toISOString()})],sub:"authorized",pix:"approved"})
  const http:typeof fetch=async(u,o)=>{
   const r=await s.http(u,o)
   if(!String(u).endsWith("/v1/payments/pg"))return r
   const {preapproval_id:_a,metadata:_b,external_reference:_c,point_of_interaction:_d,...pg}=await r.json()
   return Response.json({...pg,payment_method_id:"master",...extra})
  }
  const r=await gerenciar(post({acao:"desistir"}),{env,http})
  return {status:r.status,registrou:s.banco.includes("evento:refunded")}
 }
 const p=pedido({})
 for(const extra of [{},{external_reference:"ped:"+p.id},{preapproval_id:"sub"},{metadata:{preapproval_id:"sub"}}]){
  const r=await caso(extra);conferir(r.status===200&&r.registrou)
 }
 // De outra assinatura: nunca responde que deu certo sem ter registrado.
 const outra=await caso({preapproval_id:"outra"});conferir(outra.status===502&&!outra.registrou)
})
