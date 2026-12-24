import {cartaoEquipe,correio,type Anexo,type Carta,type Config} from "./correio.ts"

/**
 * O suporte do site, do Orto Questões (functions/suporte): a página Contato manda a mensagem por aqui e ela chega na
 * caixa da equipe, com "responder para" no e-mail de quem escreveu. Funciona com e sem conta. Os ids e os limites são os
 * mesmos de src/suporte/suporte.ts. A mensagem não fica guardada no banco: o registro só diz que um e-mail saiu.
 * Limite por conta ou por endereço de rede: 3 em 10 minutos e 12 por dia, na memória da função.
 */
export const MOTIVOS:Record<string,string>={pagar:"Não consegui assinar ou pagar",assinatura:"Minha assinatura",acesso:"Acesso à conta",
 questao:"Erro em questão",dados:"Meus dados",outro:"Sugestão ou outro assunto"}
const CAMPOS:Record<string,readonly string[]>={Plano:["Mensal","Semestral","Anual","Não sei"],Pagamento:["Pix","Cartão","Não cheguei a escolher"]}
const MAX_IMAGENS=3,MAX_BYTES=2_000_000,MAX_TOTAL=5_000_000
/** Tipo, extensão e como o arquivo começa em base64: o conteúdo precisa ser mesmo a imagem que diz ser. */
const IMAGENS:Record<string,[string,string]>={"image/jpeg":["jpg","/9j/"],"image/png":["png","iVBORw0KGgo"],"image/webp":["webp","UklGR"]}
const origem="https://pedquestoes.com.br"
const headers={"Access-Control-Allow-Origin":origem,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const resp=(corpo:unknown,status=200)=>Response.json(corpo,{status,headers})
const texto=(v:unknown,max:number)=>(typeof v==="string"?v:"").replace(/\r\n?/g,"\n").trim().slice(0,max)
const linha=(v:unknown,max:number)=>texto(v,max).replace(/[\n\t]+/g," ")
const objeto=(v:unknown)=>(v&&typeof v==="object"?v:{}) as Record<string,unknown>
export const emailValido=(e:string)=>/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(e)&&e.length<=200

export function conferirAnexos(bruto:unknown):{anexos:Anexo[];erro?:string}{
 if(bruto==null)return {anexos:[]}
 if(!Array.isArray(bruto))return {anexos:[],erro:"anexo_invalido"}
 if(bruto.length>MAX_IMAGENS)return {anexos:[],erro:"anexos_demais"}
 const anexos:Anexo[]=[]
 let total=0
 for(const [i,item] of bruto.entries()){
  const {nome,tipo,base64}=objeto(item),forma=typeof tipo==="string"&&Object.hasOwn(IMAGENS,tipo)?IMAGENS[tipo]:null
  if(!forma||typeof base64!=="string"||!base64.startsWith(forma[1])||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))return {anexos:[],erro:"anexo_invalido"}
  const bytes=Math.floor(base64.length*3/4)
  total+=bytes
  if(bytes>MAX_BYTES||total>MAX_TOTAL)return {anexos:[],erro:"anexo_grande"}
  const base=linha(nome,60).replace(/\.[a-z0-9]{1,5}$/i,"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\w-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40)
  anexos.push({filename:(base||"imagem-"+(i+1))+"."+forma[0],content:base64})
 }
 return {anexos}
}
type Conta={id:string;email?:string}
type Situacao={nome:string|null;assinatura:{plano:string;meio:string;ate:string;renova:boolean}|null;ultimo:{plano:string;meio:string;estado:string}|null}
const ESTADOS:Record<string,string>={approved:"o período já terminou",cancelled:"cancelada",refunded:"devolvida",rejected:"cobrança recusada",charged_back:"contestada",authorized:"cartão autorizado, sem pagamento confirmado",paused:"cartão pausado",expired:"código vencido"}
export function descreverSituacao(s:Situacao|null){
 if(!s)return "Não consegui consultar"
 const nome=(p:{plano:string;meio:string})=>p.plano[0].toUpperCase()+p.plano.slice(1)+(p.meio==="pix"?" no Pix":" no cartão")
 if(s.assinatura)return nome(s.assinatura)+", ativa até "+new Date(s.assinatura.ate).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})+(s.assinatura.renova?", com renovação":", sem renovação")
 return s.ultimo?"Sem assinatura ativa. Última tentativa: "+nome(s.ultimo)+", "+(ESTADOS[s.ultimo.estado]??"aguardando pagamento"):"Sem assinatura"
}
const envios=new Map<string,number[]>()
function podeEnviar(chave:string,agora=Date.now()){
 const lista=(envios.get(chave)??[]).filter(t=>agora-t<864e5)
 if(lista.length>=12||lista.filter(t=>agora-t<6e5).length>=3)return false
 envios.set(chave,[...lista,agora])
 if(envios.size>5000)for(const [k,v] of envios)if(!v.some(t=>agora-t<864e5))envios.delete(k)
 return true
}
export async function suporte(req:Request,c:Config){
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST"||req.headers.get("origin")!==origem)return resp({erro:"origem"},403)
 const erro=(codigo:string,n:number)=>resp({erro:codigo},n)
 try{
  const bruto=await req.text()
  if(bruto.length>7_500_000)return erro("anexo_grande",413)
  let b:Record<string,unknown>
  try{b=objeto(JSON.parse(bruto))}catch{return erro("pedido",400)}
  // Campo escondido: gente não vê, robô preenche. Responde como se tivesse enviado.
  if(texto(b.site,200))return resp({ok:true})
  const mensagem=texto(b.mensagem,6000)
  if(mensagem.length<10)return erro("mensagem_curta",400)
  let conta:Conta|null=null
  const auth=req.headers.get("authorization")??""
  if(/^Bearer ey/i.test(auth)){
   const r=await c.http(c.env("SUPABASE_URL")+"/auth/v1/user",{headers:{apikey:c.env("SUPABASE_SERVICE_ROLE_KEY"),Authorization:auth},redirect:"error",signal:AbortSignal.timeout(4500)}).catch(()=>null)
   const u=r?.ok?objeto(await r.json().catch(()=>null)):{}
   if(typeof u.id==="string")conta={id:u.id,email:typeof u.email==="string"?u.email:undefined}
  }
  const email=(linha(b.email,200)||conta?.email||"").toLowerCase()
  if(!emailValido(email))return erro("email_invalido",400)
  const {anexos,erro:ruim}=conferirAnexos(b.imagens)
  if(ruim)return erro(ruim,400)
  const post=correio(c),para=c.env("PED_SUPORTE_PARA")||c.env("PED_AVISOS_PARA")
  if(!post.pronto||!para)return erro("email_nao_configurado",503)
  const rede=(req.headers.get("cf-connecting-ip")??req.headers.get("x-real-ip")??req.headers.get("x-forwarded-for")?.split(",")[0]??"sem-ip").trim()
  if(!podeEnviar(conta?"u:"+conta.id:"ip:"+rede))return erro("muitas_mensagens",429)

  const s=conta?await post.rpc<Situacao>("ped_suporte_conta",{u:conta.id}).catch(()=>null):null
  const id=linha(b.motivo,30),motivo=Object.hasOwn(MOTIVOS,id)?id:"outro"
  const nome=linha(s?.nome,80)||linha(b.nome,80),questao=linha(b.questao,80),dados=objeto(b.campos),ctx=objeto(b.contexto)
  const fichas=Object.entries(CAMPOS).flatMap(([k,aceitos]):[string,string][]=>{const v=linha(dados[k],80);return aceitos.includes(v)?[[k,v]]:[]})
  if(motivo==="questao"&&questao)fichas.push(["Questão",questao])
  fichas.push(["Conta",conta?descreverSituacao(s):"Visitante, sem conta"])
  if(anexos.length)fichas.push(["Anexos",anexos.length===1?"1 imagem":anexos.length+" imagens"])
  const titulo=b.exclusao===true&&motivo==="dados"?"Pedido de exclusão da conta":motivo==="questao"&&questao?"Erro na questão "+questao:MOTIVOS[motivo]
  const assunto="[Suporte] "+titulo+(nome?" · "+nome:""),primeiro=nome.split(/\s+/)[0]
  const detalhes=([["Conta",conta?conta.id+(conta.email&&conta.email.toLowerCase()!==email?" (e-mail da conta: "+conta.email+")":""):""],
   ["Enviado em",new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"})+" (Brasília)"],
   ["Página",linha(ctx.pagina,300)],["Navegador",linha(ctx.navegador,300)],["Tela",linha(ctx.tela,60)],["Tema",linha(ctx.tema,20)]] as [string,string][]).filter(([,v])=>v)
  const carta:Carta={assunto,...cartaoEquipe({sobre:"Suporte · Ped Questões",titulo,quem:nome?nome+" · "+email:email,fichas,mensagem,
   botao:["Responder"+(primeiro?" a "+primeiro:""),"mailto:"+encodeURIComponent(email)+"?subject="+encodeURIComponent("Re: "+assunto)],nota:"Ou só responda este e-mail.",detalhes})}
  const r=await post.enviar({chave:"suporte:"+crypto.randomUUID(),modelo:"suporte",para,carta:{...carta},usuario:conta?.id,equipe:true,responder:email,anexos}).catch(()=>"adiado")
  return r==="enviado"?resp({ok:true}):erro("envio_falhou",502)
 }catch{return erro("envio_falhou",500)}
}
