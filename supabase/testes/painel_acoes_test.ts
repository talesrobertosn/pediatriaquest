import {painel} from "../functions/_shared/painel-acoes.ts"
import {cartaPessoal} from "../functions/_shared/carta-pessoal.ts"

const origem="https://pedquestoes.com.br",id=crypto.randomUUID(),conta=crypto.randomUUID(),autor=crypto.randomUUID(),envio=crypto.randomUUID()
const ambiente:Record<string,string>={SUPABASE_URL:"https://exemplo.invalid",SUPABASE_SERVICE_ROLE_KEY:"local",MERCADO_PAGO_ACCESS_TOKEN:"APP_USR-simulado",
 PED_MP_VENDEDOR:"700",PED_MP_APLICACAO:"888",PED_MP_AMBIENTE:"producao",RESEND_API_KEY:"re_simulada",EMAIL_REMETENTE:"Ped <a@example.invalid>"}
const env=(k:string)=>ambiente[k]??""
function conferir(ok:boolean,o="verificação falhou"){if(!ok)throw Error(o)}
const pedir=(corpo:object,h:Record<string,string>={})=>new Request(origem,{method:"POST",headers:{origin:origem,authorization:"Bearer eyconta",...h},body:JSON.stringify(corpo)})
type Ini={admin?:boolean;meio?:"pix"|"cartao";estado?:string;valor?:number;devolve?:string;dono?:string;semRegistro?:boolean;correio?:number;confirmado?:boolean}
function simulado(i:Ini={}){
 const e={pg:"approved",sub:"authorized",ordem:[] as string[],registros:[] as {situacao:string;detalhe:Record<string,unknown>}[],chaves:[] as string[],email:null as Record<string,unknown>|null}
 const meio=i.meio??"pix",externo=meio==="cartao"?"sub":"pg",agora=new Date().toISOString()
 const pago={id,usuario:i.dono??conta,meio,centavos:7980,meses:1,externo,plano:"mensal",pagamento:"pg",estado_pagamento:i.estado??"approved"}
 const http:typeof fetch=async(url,o)=>{
  const u=String(url),m=o?.method??"GET",b=o?.body?JSON.parse(String(o.body)):null
  if(u.endsWith("/user"))return Response.json({id:autor})
  if(u.endsWith("ped_sou_admin"))return Response.json(i.admin!==false)
  if(u.endsWith("ped_painel_servico")){
   if(b.acao==="registrar"){if(i.semRegistro)return Response.json({},{status:500});e.ordem.push("registrar");e.registros.push({situacao:b.d.situacao??"andamento",detalhe:b.d.detalhe});return Response.json(e.registros.length)}
   if(b.acao==="concluir"){const r=e.registros[b.d.id-1];r.situacao=b.d.situacao;Object.assign(r.detalhe,b.d.detalhe);return Response.json(true)}
   if(b.acao==="conta")return Response.json({id:conta,nome:"Ana",email:"ana@example.invalid",confirmado:i.confirmado!==false,suspensa:false})
   if(b.acao==="aviso")return Response.json(b.d.id==="payment:1"?{id:"payment:1",tipo:"payment",recurso:"pg"}:null)
   if(b.acao==="cartao")return Response.json(meio==="cartao"?pago:null)
   return Response.json(b.d.pagamento==="pg"?pago:null)
  }
  if(u.endsWith("ped_mp_registro")){e.ordem.push("aviso:"+b.d.situacao);return Response.json(null)}
  if(u.endsWith("ped_mp_aviso"))return Response.json(null)
  if(u.endsWith("ped_correio")){e.chaves.push(b.acao+":"+b.d.chave);return Response.json(e.chaves.filter(x=>x==="reservar:"+b.d.chave).length===1||b.acao!=="reservar")}
  if(u.includes("resend.com")){e.email=b;return Response.json({id:"e1"},{status:i.correio??200})}
  if(u.includes("ped_mp_pedido")){if(b.acao==="evento")e.ordem.push("evento:"+b.d.estado);return Response.json(pago)}
  if(m!=="GET")e.ordem.push(m+" "+u.split(".com/")[1]+(new Headers(o?.headers).get("X-Idempotency-Key")??""))
  if(m==="PUT")e.sub="cancelled"
  if(u.endsWith("/refunds")){e.pg=i.devolve??"refunded";return Response.json({id:"99"})}
  const cartao=u.includes("preapproval"),valor=i.valor??79.8
  return Response.json({id:cartao?"sub":"pg",collector_id:700,currency_id:"BRL",live_mode:true,date_last_updated:agora,last_modified:agora,date_approved:agora,
   status:cartao?e.sub:e.pg,external_reference:"ped:"+id,transaction_amount:valor,payment_method_id:meio==="pix"?"pix":"master",
   auto_recurring:{frequency:1,frequency_type:"months",transaction_amount:79.8,currency_id:"BRL"}})
 }
 return Object.assign(e,{http})
}
const devolver={acao:"reembolsar",conta,pagamento:"pg",centavos:7980,motivo:"pediu por e-mail",confirma:"REEMBOLSAR"}
async function rodar(corpo:object,i:Ini={},e:Record<string,string>={},h={}){
 const s=simulado(i),r=await painel(pedir(corpo,h),{env:k=>e[k]??env(k),http:s.http})
 return {s,status:r.status,corpo:await r.json()}
}
Deno.test("só administrador, da origem do site, com sessão",async()=>{
 for(const [i,h] of [[{admin:false},{}],[{},{origin:"https://outro.invalid"}],[{},{authorization:""}],[{},{authorization:"Bearer sb_publishable"}]] as [Ini,Record<string,string>][]){
  const r=await rodar(devolver,i,{},h);conferir(r.status===403&&!r.s.ordem.length)
 }
})
Deno.test("reembolso registra antes, devolve uma vez e sincroniza o acesso",async()=>{
 const r=await rodar(devolver)
 conferir(r.status===200&&r.corpo.ok===true)
 conferir(r.s.ordem.join()==="registrar,POST v1/payments/pg/refundsdesistir-pg,evento:refunded",r.s.ordem.join())
 conferir(r.s.registros[0].situacao==="feito"&&r.s.registros[0].detalhe.centavos===7980)
})
Deno.test("reembolso do cartão para a renovação antes",async()=>{
 const r=await rodar(devolver,{meio:"cartao"})
 conferir(r.status===200&&r.s.ordem.join()==="registrar,PUT preapproval/sub,evento:cancelled,POST v1/payments/pg/refundsdesistir-pg,evento:refunded",r.s.ordem.join())
})
Deno.test("reembolso recusa valor, dono, estado, motivo e confirmação errados sem tocar no Mercado Pago",async()=>{
 const casos:[object,Ini,number][]=[[{centavos:7981},{},409],[{centavos:1},{},409],[{},{dono:autor},404],[{pagamento:"outro"},{},404],[{},{estado:"refunded"},409],
  [{},{estado:"rejected"},409],[{motivo:" "},{},400],[{confirma:"sim"},{},400],[{pagamento:"../x"},{},400],[{conta:"x"},{},400],[{},{semRegistro:true},502]]
 for(const [x,i,n] of casos){const r=await rodar({...devolver,...x},i);conferir(r.status===n&&!r.s.ordem.length,JSON.stringify([x,i,r.status]))}
 const sem=await rodar(devolver,{},{PED_MP_AMBIENTE:"x"});conferir(sem.status===503)
})
Deno.test("valor diferente no Mercado Pago ou devolução sem confirmação ficam como falha",async()=>{
 let r=await rodar(devolver,{valor:50});conferir(r.status===502&&r.s.ordem.join()==="registrar"&&r.s.registros[0].situacao==="falhou")
 r=await rodar(devolver,{devolve:"in_process"});conferir(r.corpo.erro==="devolucao_pendente"&&r.s.registros[0].detalhe.erro==="devolucao_pendente")
})
Deno.test("encerrar desliga só a renovação",async()=>{
 let r=await rodar({acao:"encerrar",conta,motivo:"pediu"},{meio:"cartao"});conferir(r.status===200&&r.s.ordem.join()==="registrar,PUT preapproval/sub,evento:cancelled")
 r=await rodar({acao:"encerrar",conta,motivo:"pediu"});conferir(r.corpo.erro==="sem_renovacao"&&!r.s.ordem.length)
})
Deno.test("escrever manda uma carta só, assinada, e recusa texto ruim",async()=>{
 const carta={acao:"escrever",conta,envio,assunto:"Sobre a sua dúvida",corpo:"Vimos a sua mensagem e já corrigimos a questão.\n\nVeja [aqui](https://pedquestoes.com.br/#/questoes)."}
 const r=await rodar(carta);conferir(r.status===200&&r.s.registros[0].situacao==="feito")
 conferir(String(r.s.email?.text).includes("Equipe Ped Questoes")&&String(r.s.email?.text).startsWith("Oi, Ana"),String(r.s.email?.text).slice(0,40))
 conferir(!JSON.stringify(r.s.registros).includes("corrigimos"))
 const dois=simulado();for(let n=0;n<2;n++)conferir((await painel(pedir(carta),{env,http:dois.http})).status===200)
 conferir(dois.chaves.filter(x=>x.startsWith("enviado")).length===1)
 for(const x of [{corpo:"curto"},{envio:"x"},{corpo:"Clique em https://outro.invalid agora mesmo, por favor."}])conferir((await rodar({...carta,...x})).status===400)
 conferir((await rodar(carta,{confirmado:false})).corpo.erro==="sem_email"&&(await rodar(carta,{},{RESEND_API_KEY:""})).status!==200)
 const cheio=await rodar(carta,{correio:500});conferir(cheio.status===502&&cheio.s.registros[0].detalhe.erro==="correio")
})
Deno.test("reprocessar só consulta: nada é cobrado nem devolvido",async()=>{
 const r=await rodar({acao:"reprocessar",aviso:"payment:1"});conferir(r.corpo.situacao==="processado"&&!r.s.ordem.some(x=>/^(POST|PUT)/.test(x))&&r.s.ordem.includes("aviso:processado"))
 const ruim=await rodar({acao:"reprocessar",aviso:"payment:1"},{valor:1});conferir(ruim.corpo.situacao==="ignorado")
 conferir((await rodar({acao:"reprocessar",aviso:"x"})).status===404)
})
Deno.test("a carta pessoal escapa o que foi digitado",()=>{
 const c=cartaPessoal("Ana",{assunto:"Oi <b>",corpo:"<script>alert(1)</script> e [link](https://pedquestoes.com.br/)"})
 conferir(!c.html.includes("<script>")&&c.html.includes('href="https://pedquestoes.com.br/"')&&c.html.includes("Oi &lt;b&gt;"))
})
