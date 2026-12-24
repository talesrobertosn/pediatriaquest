import {PRECOS,type IdPlano} from "./precos.ts"
import {autentico} from "./mercado-pago.ts"
import {avisar} from "./avisos.ts"

type Meio="pix"|"cartao"
type Pedido={id:string;meio:Meio;plano:IdPlano;centavos:number;meses:number;externo:string|null;estado:string;expira:string;erro?:string;trocar?:boolean;pagamento?:string|null;aprovado?:string|null;comeca?:string}
type Config={env:(k:string)=>string;http:typeof fetch}
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const seguro=(v:unknown)=>typeof v==="string"&&/^[a-z0-9_-]{1,100}$/i.test(v)
const origem="https://pedquestoes.com.br"
const headers={"Access-Control-Allow-Origin":origem,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const resp=(body:unknown,status=200)=>Response.json(body,{status,headers})
const erro=(erro:string,n:number)=>resp({erro},n)
function cpfValido(cpf:string){
 if(!/^\d{11}$/.test(cpf)||/^(\d)\1{10}$/.test(cpf))return false
 for(let n=9;n<=10;n++){
  const s=[...cpf.slice(0,n)].reduce((a,b,i)=>a+Number(b)*(n+1-i),0)
  if((s*10%11)%10!==Number(cpf[n]))return false
 }
 return true
}
/** A ligação com o banco e o Mercado Pago. O painel (painel-acoes.ts) usa a mesma. */
export function servicos({env,http}:Config){
 const base=env("SUPABASE_URL"), chave=env("SUPABASE_SERVICE_ROLE_KEY"),token=env("MERCADO_PAGO_ACCESS_TOKEN")
 const vendedor=env("PED_MP_VENDEDOR"),app=env("PED_MP_APLICACAO")
 const pronto=env("PED_MP_AMBIENTE")==="producao"&&!!base&&!!chave&&token.startsWith("APP_USR-")&&/^\d+$/.test(vendedor)&&/^\d+$/.test(app)
 async function banco(acao:string,d:object):Promise<Pedido|null>{
  const r=await http(base+"/rest/v1/rpc/ped_mp_pedido",{method:"POST",headers:{apikey:chave,Authorization:"Bearer "+chave,"Content-Type":"application/json"},body:JSON.stringify({acao,d}),signal:AbortSignal.timeout(5000),redirect:"error"})
  if(!r.ok)throw Error("banco")
  return r.json()
 }
 /** Deixa o aviso no painel. O registro nunca atrapalha o pagamento: se falhar, segue. */
 async function registrar(d:object){
  await http(base+"/rest/v1/rpc/ped_mp_registro",{method:"POST",headers:{apikey:chave,Authorization:"Bearer "+chave,"Content-Type":"application/json"},body:JSON.stringify({d}),signal:AbortSignal.timeout(3000),redirect:"error"}).catch(()=>null)
 }
 async function mp(path:string,body?:object,key?:string,metodo=body?"POST":"GET"){
  const r=await http("https://api.mercadopago.com/"+path,{method:metodo,
   headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(key?{"X-Idempotency-Key":key}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(7500),redirect:"error"})
  if(!r.ok)throw Error([400,422].includes(r.status)?"recusado":"provedor")
  const obj=await r.json()
  if(!seguro(String(obj?.id??""))||obj.live_mode===false||
    (obj.application_id!=null&&String(obj.application_id)!==app)||
    (obj.collector_id!=null&&String(obj.collector_id)!==vendedor))throw Error("identidade")
  return obj
 }
 async function consultar(path:string,id:string){
  if(!seguro(id))throw Error("id")
  const obj=await mp(path+"/"+id)
  if(String(obj.id)!==id)throw Error("id")
  return obj
 }
 /** `conhecida` é a assinatura já gravada no pedido, para quando o pagamento do cartão volta sem dizer a qual pertence. */
 async function sincronizar(tipo:string,id:string,conhecida=""){
  let assinatura="",pid=id
  if(tipo==="subscription_authorized_payment"){
   const f=await consultar("authorized_payments",id)
   assinatura=String(f.preapproval_id??"")
   pid=String(f.payment?.id??"")
   if(!pid||!seguro(assinatura))throw Error("fatura")
  }
  const pg=tipo==="subscription_preapproval"?null:await consultar("v1/payments",pid)
  if(pg&&(pg.live_mode!==true||String(pg.collector_id)!==vendedor))throw Error("vendedor")
  const vinculo=pg?.preapproval_id??pg?.metadata?.preapproval_id??pg?.subscription_id??pg?.point_of_interaction?.transaction_data?.subscription_id
  if(assinatura&&vinculo&&assinatura!==String(vinculo))throw Error("fatura")
  if(conhecida&&vinculo&&conhecida!==String(vinculo))throw Error("fatura")
  assinatura=pg?assinatura||String(vinculo??conhecida):id
  let sub=assinatura?await consultar("preapproval",assinatura):null
  const ref=String((sub??pg).external_reference??"")
  if(!ref.startsWith("ped:")||!uuid.test(ref.slice(4)))return false
  const p=await banco("ler",{id:ref.slice(4)})
  if(!p)return false
  if(!p.externo)throw Error("aguardar vinculo")
  // Cobrança do cartão com a referência do pedido, mas sem a assinatura: vale a que está gravada no pedido.
  if(pg&&!sub&&p.meio==="cartao"){
   assinatura=p.externo
   sub=await consultar("preapproval",assinatura)
   if(sub.external_reference!==ref)throw Error("vinculo")
  }
  if(sub&&String(sub.collector_id)!==vendedor)throw Error("titular")
  if(p.externo!==(assinatura||pid)||p.meio!==(sub?"cartao":"pix"))return false
  if(sub&&(sub.auto_recurring?.frequency!==p.meses||sub.auto_recurring?.frequency_type!=="months"||
     sub.auto_recurring?.transaction_amount!==p.centavos/100||sub.auto_recurring?.currency_id!=="BRL"))return false
  if(pg&&(pg.currency_id!=="BRL"||pg.transaction_amount!==p.centavos/100||(!sub&&pg.payment_method_id!=="pix")))return false
  const obj=pg??sub
  const atualizado=pg?pg.date_last_updated:sub.last_modified
  if(!Number.isFinite(Date.parse(atualizado))||!seguro(obj.status))throw Error("estado")
  const estado=pg?.transaction_amount_refunded>0?"refunded":obj.status
  if(pg&&estado==="approved"&&!Number.isFinite(Date.parse(pg.date_approved)))throw Error("data")
  await banco("evento",{id:p.id,externo:p.externo,pagamento:pg?pid:null,estado,atualizado,aprovado:pg?.date_approved??null})
  return {pedido:p.id,pagamento:pg?pid:null}
 }
 /** Fecha uma compra que ficou aberta. Nunca mexe no que já foi pago ou autorizado: aí devolve false. */
 async function encerrar(p:Pedido,usuario:string){
  if(p.externo){
   const pix=p.meio==="pix",path=pix?"v1/payments":"preapproval",aberta=pix?["pending","in_process"]:["pending"]
   const fechada=(e:unknown)=>["cancelled","rejected","expired"].includes(String(e))
   let obj=await consultar(path,p.externo)
   if(obj.external_reference!=="ped:"+p.id)throw Error("vinculo")
   if(aberta.includes(obj.status)){
    // Se o pagamento entrar neste instante, o Mercado Pago recusa o cancelamento e a nova consulta mostra o estado real.
    await mp(path+"/"+p.externo,{status:"cancelled"},undefined,"PUT").catch(()=>null)
    obj=await consultar(path,p.externo)
   }
   if(!fechada(obj.status)){
    await sincronizar(pix?"payment":"subscription_preapproval",p.externo).catch(()=>false)
    return false
   }
  }
  const r=await banco("encerrar",{id:p.id,usuario})
  return !!r&&!r.erro
 }
 /** Para a renovação do cartão. Só termina quando o Mercado Pago confirma. */
 async function desligar(p:Pick<Pedido,"id"|"externo">){
  let sub=await consultar("preapproval",p.externo!)
  if(sub.external_reference!=="ped:"+p.id)throw Error("vinculo")
  if(sub.status!=="cancelled"){
   await mp("preapproval/"+p.externo,{status:"cancelled"},undefined,"PUT")
   sub=await consultar("preapproval",p.externo!)
   if(sub.status!=="cancelled")throw Error("cancelamento")
  }
  if(!await sincronizar("subscription_preapproval",p.externo!))throw Error("estado")
 }
 /** Devolve o pagamento inteiro. A chave é a do pagamento: pedir de novo nunca devolve duas vezes. False: ainda sem confirmação. */
 async function devolver(p:Pick<Pedido,"meio"|"externo"|"centavos">,id:string){
  let pg=await consultar("v1/payments",id)
  if(pg.transaction_amount!==p.centavos/100||pg.currency_id!=="BRL")throw Error("valor")
  if(pg.status==="approved"){
   await mp("v1/payments/"+id+"/refunds",{},"desistir-"+id)
   pg=await consultar("v1/payments",id)
  }
  if(pg.status!=="refunded")return false
  // Devolvido sem registro deixaria o acesso ligado: sem confirmação, responde falha e a nova tentativa só registra.
  if(!await sincronizar("payment",id,p.meio==="cartao"?p.externo!:""))throw Error("estado")
  return true
 }
 async function titular(auth:string){
  const r=await http(base+"/auth/v1/user",{headers:{apikey:chave,Authorization:auth},redirect:"error",signal:AbortSignal.timeout(4500)})
  if(!r.ok)return null
  const u=await r.json()
  return uuid.test(u?.id)?u as {id:string;email?:string;email_confirmed_at?:string}:null
 }
 return {pronto,banco,registrar,mp,consultar,sincronizar,encerrar,desligar,devolver,titular,base,chave}
}
export async function notificar(req:Request,c:Config){
 const s=servicos(c),secret=c.env("MERCADO_PAGO_WEBHOOK_SECRET")
 if(req.method!=="POST")return erro("metodo",405)
 if(!s.pronto||!secret)return erro("indisponivel",503)
 const ids=new URL(req.url).searchParams.getAll("data.id"),id=ids[0]
 if(ids.length!==1||!seguro(id)||!await autentico(req,id,secret))return erro("assinatura",401)
 const b=await req.json().catch(()=>null)
 if(!b||b.live_mode!==true||String(b.data?.id)!==id)return erro("evento",400)
 if(!["payment","subscription_authorized_payment","subscription_preapproval"].includes(b.type))return new Response(null,{status:204})
 const nota={id:b.type+":"+(seguro(String(b.id??""))?b.id:id),tipo:b.type,recurso:id}
 await s.registrar({...nota,situacao:"pendente"})
 try{
  const feito=await s.sincronizar(b.type,id)
  // O pagamento já está gravado. Se só o e-mail falhar, o Mercado Pago repete o aviso e nada é contado duas vezes.
  if(feito)await avisar(c,feito.pedido,feito.pagamento)
  await s.registrar({...nota,situacao:feito?"processado":"ignorado",pedido:feito?feito.pedido:null})
  return new Response(null,{status:feito?200:204})
 }catch(e){
  await s.registrar({...nota,situacao:"erro",erro:e instanceof Error&&e.name==="Error"?e.message:"sem resposta"})
  return erro("repetir",503)
 }
}
export async function checkout(req:Request,meio:Meio,c:Config){
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST"||req.headers.get("origin")!==origem)return erro("origem",403)
 const s=servicos(c),auth=req.headers.get("authorization")??""
 if(!/^Bearer \S+$/i.test(auth))return erro("sessao",401)
 if(!s.pronto||!c.env("MERCADO_PAGO_WEBHOOK_SECRET"))return erro("indisponivel",503)
 try{
  const u=await s.titular(auth)
  if(!u)return erro("sessao",401)
  if(!u.email||!u.email_confirmed_at)return erro("confirme_email",403)
  const b=await req.json().catch(()=>null)
  if(meio==="pix"&&typeof b?.pedido_id==="string"&&uuid.test(b.pedido_id)){
   const p=await s.banco("ler",{id:b.pedido_id,usuario:u.id})
   if(!p||p.meio!=="pix")return erro("pedido",404)
   return resp({status:p.estado==="pending"&&Date.parse(p.expira)<Date.now()?"expired":p.estado})
  }
  if(c.env("PED_VENDAS_ABERTAS")!=="true")return erro("vendas_fechadas",503)
  if(typeof b?.plano!=="string"||!Object.hasOwn(PRECOS,b.plano))return erro("plano",400)
  const plano=b.plano as IdPlano,preco=PRECOS[plano]
  const cpf=typeof b.cpf==="string"?b.cpf.replace(/[.\s-]/g,""):""
  if(meio==="pix"&&!cpfValido(cpf))return erro("cpf",400)
  // Só vale o aceite da versão que está em vigor. Sem versão configurada, nada é vendido.
  const versao=c.env("PED_CONDICOES_VERSAO")
  if(!versao)return erro("vendas_fechadas",503)
  if(b.aceite_confirmado!==true||b.aceite_termos_versao!==versao)return erro("condicoes",409)
  const pix=meio==="pix",path=pix?"v1/payments":"preapproval"
  const reservar=()=>s.banco("reservar",{usuario:u.id,meio,plano,versao,...preco})
  let p=await reservar(),obj
  // Uma compra aberta em outro plano ou outra forma de pagamento é encerrada, e a nova começa.
  if(p?.trocar){
   if(!await s.encerrar(p,u.id))return erro("pedido_em_andamento",409)
   p=await reservar()
  }
  if(p&&!p.erro&&!p.trocar&&p.externo){
   obj=await s.consultar(path,p.externo)
   if(["cancelled","rejected","expired"].includes(obj.status)){
    if(!await s.encerrar(p,u.id))return erro("pedido_em_andamento",409)
    p=await reservar();obj=undefined
   }else if(!["pending","in_process"].includes(obj.status)){
    // Já foi pago ou autorizado e o aviso ainda não chegou: registra agora, sem criar outra cobrança.
    await s.sincronizar(pix?"payment":"subscription_preapproval",p.externo)
    return erro("plano_existente",409)
   }
  }
  if(!p)return erro("pedido",503)
  if(p.erro)return erro(p.erro,409)
  if(p.trocar)return erro("pedido_em_andamento",409)
  const description="Ped Questoes - "+plano,external_reference="ped:"+p.id
  const valor=p.centavos/100
  const body=pix?{transaction_amount:valor,description,external_reference,payment_method_id:"pix",
    date_of_expiration:new Date(p.expira).toISOString(),payer:{email:u.email,identification:{type:"CPF",number:cpf}}}:
   {reason:description,external_reference,payer_email:u.email,back_url:origem+"/#/planos",status:"pending",
    auto_recurring:{frequency:p.meses,frequency_type:"months",...(p.comeca?{start_date:new Date(p.comeca).toISOString()}:{}),transaction_amount:valor,currency_id:"BRL"}}
  try{obj??=p.externo?await s.consultar(path,p.externo):await s.mp(path,body,p.id)}
  catch(e){
   if(!p.externo&&e instanceof Error&&e.message==="recusado"){await s.banco("recusado",{id:p.id});return erro("recusado",422)}
   throw e
  }
  if(obj.external_reference!==external_reference||String(obj.collector_id)!==c.env("PED_MP_VENDEDOR"))throw Error("conta")
  const dados=pix?obj:obj.auto_recurring
  if(dados?.transaction_amount!==valor||dados.currency_id!=="BRL"||
    (pix?obj.payment_method_id!=="pix":dados.frequency!==p.meses||dados.frequency_type!=="months"))throw Error("plano")
  if(!p.externo)await s.banco("vincular",{id:p.id,externo:String(obj.id)})
  if(pix){
   const tx=obj.point_of_interaction?.transaction_data
   if(obj.live_mode!==true||!/^000201.{1,1024}$/.test(tx?.qr_code??"")||typeof tx?.qr_code_base64!=="string"||
     !/^[A-Za-z0-9+/=]{1,200000}$/.test(tx.qr_code_base64))throw Error("pix")
   return resp({pedido_id:p.id,expira_em:p.expira,qr_code:tx.qr_code,qr_code_base64:tx.qr_code_base64})
  }
  const url=new URL(obj.init_point)
  if(url.origin!=="https://www.mercadopago.com.br"||url.username||url.password||url.pathname!=="/subscriptions/checkout"||
    url.searchParams.get("preapproval_id")!==String(obj.id))throw Error("redirecionamento")
  return resp({url:url.href})
 }catch{return erro("falha_no_pagamento",502)}
}
const DIA=864e5
/**
 * Cancelar a renovação do cartão ou desistir em até 7 dias da cobrança, com o valor inteiro de volta (do Orto,
 * gerenciar-plano). Quem decide o pedido é a própria conta. O estado gravado é sempre o que o Mercado Pago confirma.
 */
export async function gerenciar(req:Request,c:Config){
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST"||req.headers.get("origin")!==origem)return erro("origem",403)
 const s=servicos(c),auth=req.headers.get("authorization")??""
 if(!/^Bearer \S+$/i.test(auth))return erro("sessao",401)
 if(!s.pronto)return erro("indisponivel",503)
 try{
  const u=await s.titular(auth)
  if(!u)return erro("sessao",401)
  const b=await req.json().catch(()=>null),acao=b?.acao
  if(acao!=="cancelar"&&acao!=="desistir")return erro("acao",400)
  const p=await s.banco("gerir",{usuario:u.id})
  if(!p?.externo)return erro("sem_plano",404)
  if(acao==="cancelar"&&p.meio!=="cartao")return erro("sem_renovacao",409)
  if(acao==="desistir"){
   const idade=Date.now()-Date.parse(p.aprovado??"")
   if(!p.pagamento||!(idade>=0&&idade<=7*DIA))return erro("prazo",409)
  }
  // A renovação para antes da devolução: uma falha no meio nunca deixa a cobrança seguir.
  if(p.meio==="cartao")await s.desligar(p)
  if(acao==="desistir"&&!await s.devolver(p,p.pagamento!))return erro("devolucao_pendente",502)
  return resp({ok:true,devolvido:acao==="desistir"})
 }catch{return erro("falha_ao_gerenciar",502)}
}
