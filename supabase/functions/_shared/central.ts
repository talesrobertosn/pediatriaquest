import {Adiar,correio,type Config} from "./correio.ts"
import {CATEGORIAS,candidatas,cenario,conferirTexto,ehTipo,escrever,impedimento,montar,selecionar,sortear,SITE,AUTOMATICAS,type Condicoes,type Pessoa,type Tipo} from "./cartas.ts"

/**
 * As cartas do site (do Orto: hub-emails e a fila do enviar-email). Quatro pedidos:
 *   preparar e iniciar  administrador com a sessão aberta. Iniciar refaz a seleção: a tela só manda quem e o texto editado.
 *   processar           o relógio do banco, com o segredo CARTAS_SEGREDO no cabeçalho x-cartas-segredo.
 *   descadastrar        link assinado do rodapé (EMAIL_SEGREDO), com ou sem conta aberta.
 * Nada sai com a chave geral desligada. Os envios passam por correio(), que registra e não repete.
 */
const headers={"Access-Control-Allow-Origin":SITE,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const resp=(corpo:unknown,status=200)=>Response.json(corpo,{status,headers})
const erro=(codigo:string,n:number)=>resp({erro:codigo},n)
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const LOTE=20,TEMPO=45_000,INTERVALO=650
/** O relógio precisa ter batido há pouco: sem ele, iniciar deixaria a fila parada sem ninguém saber. */
const relogioVivo=(visto:string|null,agora:Date)=>!!visto&&agora.getTime()-Date.parse(visto)<10*6e4

async function assinar(segredo:string,dito:string){
 const chave=await crypto.subtle.importKey("raw",new TextEncoder().encode(segredo),{name:"HMAC",hash:"SHA-256"},false,["sign"])
 return [...new Uint8Array(await crypto.subtle.sign("HMAC",chave,new TextEncoder().encode("ped-cartas-v1:"+dito)))].map(b=>b.toString(16).padStart(2,"0")).join("")
}
/** Compara sem revelar, pelo tempo, quantas letras bateram. */
function igual(a:string,b:string){
 let d=a.length^b.length
 for(let i=0;i<b.length;i++)d|=(a.charCodeAt(i)||0)^b.charCodeAt(i)
 return d===0&&b.length>0
}
type Fila={id:string;usuario:string;chave:string;tipo:Tipo;versao:string;ref:string;assunto:string;corpo:string;pessoa:Pessoa|null}
type Estado={ligado:boolean;convites:boolean;vendas:boolean;visto:string|null}
type Item={usuario:string;chave:string;tipo:Tipo;versao:string;ref:string;assunto:string;corpo:string}

export async function central(req:Request,c:Config,{esperar=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms)),instante=()=>new Date()}={}){
 if(req.method==="OPTIONS")return new Response(null,{headers})
 // Quem abre o link do cabeçalho em vez de usar o botão cai na página do site, que pede confirmação.
 if(req.method==="GET")return new Response(null,{status:302,headers:{Location:SITE+"/#/emails?"+new URL(req.url).searchParams}})
 if(req.method!=="POST")return erro("metodo",405)
 const post=correio(c),base=c.env("SUPABASE_URL"),segredo=c.env("EMAIL_SEGREDO"),agora=instante()
 const serv=<T>(acao:string,d:object={})=>post.rpc<T>("ped_cartas_servico",{acao,d})
 const condicoes=(e:{convites:boolean;vendas:boolean}):Condicoes=>({agora:instante(),vendas:e.vendas===true&&c.env("PED_VENDAS_ABERTAS")==="true",convites:e.convites})
 const pronto=post.pronto&&segredo.length>=32
 async function pessoas(d:{quem?:string[];pix?:boolean}={}){
  const todas:Pessoa[]=[]
  for(let apos:string|undefined;;){
   const p=await serv<(Pessoa|null)[]>("pessoas",{...d,...(apos?{apos}:{})})
   todas.push(...p.filter(x=>x!==null))
   if(p.length<200)return todas
   apos=todas.at(-1)?.id
   if(!apos)return todas
  }
 }
 const itemDe=(p:Pessoa,carta:{tipo:Tipo;ref:string},cond:Condicoes,texto?:{versao:string;assunto:string;corpo:string}):Item=>
  ({usuario:p.id,chave:[carta.tipo,carta.ref||"-",p.id,...(AUTOMATICAS.includes(carta.tipo)?[]:[cond.agora.toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})])].join(":"),
   tipo:carta.tipo,ref:carta.ref,...(texto??escrever(p,carta,cond))})

 try{
  const url=new URL(req.url)
  // O botão "cancelar inscrição" do próprio programa de e-mail (RFC 8058) chega sem corpo nosso, com o link assinado.
  if(url.searchParams.has("t"))return await descadastrar(url.searchParams.get("u"),url.searchParams.get("c"),url.searchParams.get("t"))
  const bruto=await req.text()
  if(bruto.length>2_000_000)return erro("pedido",413)
  let b:Record<string,unknown>
  try{b=JSON.parse(bruto)??{}}catch{return erro("pedido",400)}
  if(b.acao==="descadastrar")return await descadastrar(b.u,b.c,b.t,b.tudo===true)
  if(b.acao==="processar"){
   if(!igual(req.headers.get("x-cartas-segredo")??"",c.env("CARTAS_SEGREDO")))return erro("acesso",401)
   return resp(await processar())
  }
  if(b.acao!=="preparar"&&b.acao!=="iniciar")return erro("pedido",400)

  if(req.headers.get("origin")!==SITE)return erro("origem",403)
  const auth=req.headers.get("authorization")??""
  const autor=await administrador(auth)
  if(!autor)return erro("acesso",403)
  const estado=await serv<Estado>("config"),cond=condicoes(estado)
  const situacao={ligado:estado.ligado,convites:estado.convites,vendas:cond.vendas,correio:pronto,relogio:relogioVivo(estado.visto,agora)}
  if(b.acao==="preparar"){
   const excluidas:Record<string,number>={},prontas=[]
   for(const p of await pessoas()){
    const {carta,motivo}=selecionar(p,cond)
    if(carta)prontas.push({pessoa:p,...carta,versao:sortear(p,carta,cond).id})
    else if(motivo)excluidas[motivo]=(excluidas[motivo]??0)+1
   }
   return resp({...situacao,prontas,excluidas})
  }
  if(!estado.ligado)return erro("desligado",409)
  if(!pronto)return erro("email_nao_configurado",503)
  if(!situacao.relogio)return erro("relogio_parado",503)
  const pedidos=new Map<string,Record<string,unknown>>()
  for(const x of Array.isArray(b.itens)?b.itens.slice(0,5000):[])if(x&&typeof x==="object"&&UUID.test(x.usuario)&&ehTipo(x.tipo))pedidos.set(x.usuario,x)
  if(!pedidos.size)return erro("nada_escolhido",400)
  const itens:Item[]=[]
  let estavam=0
  const ids=[...pedidos.keys()]
  for(let i=0;i<ids.length;i+=150)for(const p of await pessoas({quem:ids.slice(i,i+150)})){
   const x=pedidos.get(p.id)!,{carta}=selecionar(p,cond)
   if(p.no_envio){estavam++;continue}
   if(!carta||carta.tipo!==x.tipo)continue
   const texto=escrever(p,carta,cond,typeof x.versao==="string"?x.versao:undefined)
   if(typeof x.assunto==="string")texto.assunto=x.assunto
   if(typeof x.corpo==="string")texto.corpo=x.corpo.replace(/\r\n?/g,"\n")
   if(conferirTexto(texto))return erro("texto_invalido",400)
   itens.push(itemDe(p,carta,cond,texto))
  }
  const entraram=itens.length?await serv<number>("iniciar",{autor,itens}):0
  return resp({entraram,ja_estavam:estavam+itens.length-entraram,mudaram:ids.length-itens.length-estavam})
 }catch(e){
  console.error("cartas",e instanceof Error?e.message:"erro")
  return erro("falha",500)
 }

 async function administrador(auth:string){
  if(!/^Bearer ey/i.test(auth))return null
  const cabecalhos={apikey:c.env("SUPABASE_SERVICE_ROLE_KEY"),Authorization:auth,"Content-Type":"application/json"}
  const [u,sou]=await Promise.all([c.http(base+"/auth/v1/user",{headers:cabecalhos,redirect:"error",signal:AbortSignal.timeout(5000)}),
   c.http(base+"/rest/v1/rpc/ped_sou_admin",{method:"POST",headers:cabecalhos,body:"{}",redirect:"error",signal:AbortSignal.timeout(5000)})])
  if(!u.ok||!sou.ok||await sou.json()!==true)return null
  const id=(await u.json() as {id?:unknown}).id
  return typeof id==="string"&&UUID.test(id)?id:null
 }
 async function descadastrar(u:unknown,cat:unknown,t:unknown,tudo=false){
  if(!segredo||typeof u!=="string"||typeof cat!=="string"||typeof t!=="string"||!UUID.test(u)||!Object.hasOwn(CATEGORIAS,cat)||!igual(t,await assinar(segredo,u+":"+cat)))return erro("link_invalido",400)
  const p=await serv<object|null>("descadastrar",{usuario:u,categoria:tudo?"tudo":cat})
  return p?resp({ok:true}):erro("link_invalido",400)
 }
 async function processar(){
  const estado=await serv<Estado>("visto"),feito={enviados:0,problemas:0}
  if(!estado.ligado||!pronto)return {...feito,parado:estado.ligado?"email_nao_configurado":"desligado"}
  const cond=condicoes(estado),hora=+agora.toLocaleTimeString("pt-BR",{hour:"2-digit",hour12:false,timeZone:"America/Sao_Paulo"}).slice(0,2)
  if(hora>=8&&hora<20){
   const itens=(await pessoas({pix:true})).flatMap(p=>candidatas(p,cond).filter(x=>AUTOMATICAS.includes(x.tipo)&&!impedimento(p,x,cond)).map(x=>itemDe(p,x,cond)))
   if(itens.length)await serv("automaticas",{itens})
  }
  for(let i=0;i<LOTE&&instante().getTime()-agora.getTime()<TEMPO;i++){
   if(i)await esperar(INTERVALO)
   const f=await serv<Fila|null>("proximo")
   if(!f)break
   const concluir=(estado:string,motivo:string|null=null)=>serv("concluir",{id:f.id,estado,motivo})
   // A pessoa pode ter voltado a estudar, assinado ou desligado o aviso desde que o envio começou.
   const p=f.pessoa,cond=condicoes(estado),ainda=p&&candidatas(p,cond).some(x=>x.tipo===f.tipo&&x.ref===f.ref)
   const motivo=ainda?impedimento(p,{tipo:f.tipo,ref:f.ref},cond):"mudou"
   if(motivo||!p){await concluir("adiado",motivo);continue}
   const cat=cenario(f.tipo).categoria,consulta=new URLSearchParams({u:p.id,c:cat,t:await assinar(segredo,p.id+":"+cat)})
   let r:string
   try{
    r=await post.enviar({chave:"carta:"+f.chave,modelo:"carta-"+f.tipo,para:p.email!,usuario:p.id,carta:montar(p.nome,f,cat,SITE+"/#/emails?"+consulta),
     cabecalhos:{"List-Unsubscribe":`<${base}/functions/v1/cartas?${consulta}>`,"List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}})
   }catch(e){
    // 429 quer dizer que não saiu: volta para a fila e espera a próxima volta do relógio. Sem resposta, pode ter saído.
    const cheio=e instanceof Adiar&&e.message==="http_429"
    await concluir(cheio?"pendente":"incerto",e instanceof Adiar?e.message:"sem_confirmacao");feito.problemas++
    if(cheio)break
    continue
   }
   if(r==="enviado"){await concluir("enviado");feito.enviados++}
   else if(r==="desligado"){await concluir("pendente");break}
   else{await concluir(r==="recusado"?"falhou":"incerto",r);feito.problemas++}
  }
  return feito
 }
}
