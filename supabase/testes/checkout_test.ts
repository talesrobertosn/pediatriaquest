import {checkout,notificar} from "../functions/_shared/pagamentos.ts"
import {PRECOS} from "../functions/_shared/precos.ts"

const origem="https://pedquestoes.com.br"
const id=crypto.randomUUID(),usuario=crypto.randomUUID()
const ambiente:Record<string,string>={SUPABASE_URL:"https://exemplo.invalid",SUPABASE_SERVICE_ROLE_KEY:"local",
 MERCADO_PAGO_ACCESS_TOKEN:"APP_USR-simulado",PED_MP_VENDEDOR:"700",PED_MP_APLICACAO:"888",PED_MP_AMBIENTE:"producao",
 MERCADO_PAGO_WEBHOOK_SECRET:"simulado",PED_VENDAS_ABERTAS:"true"}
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
  const r=await checkout(post({plano,cpf:"12345678909",centavos:1}),meio,{env,http})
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
 const eventos:string[]=[]
 const http:typeof fetch=async(_,o)=>{
  if(!o?.body)return Response.json(pg)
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
})
