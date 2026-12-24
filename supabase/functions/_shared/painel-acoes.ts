import {servicos} from "./pagamentos.ts"
import {avisar} from "./avisos.ts"
import {Adiar,correio,type Config} from "./correio.ts"
import {conferirTexto} from "./cartas.ts"
import {cartaPessoal} from "./carta-pessoal.ts"

/**
 * As ações do painel que falam com o Mercado Pago ou com o correio. Só administrador com a sessão em vigor.
 *   reembolsar   devolve um pagamento inteiro, com o valor conferido no banco e no Mercado Pago, e tira o acesso que ele dava.
 *   encerrar     desliga a renovação do cartão. O acesso pago continua até o fim do período.
 *   escrever     manda um e-mail da equipe para a pessoa.
 *   reprocessar  consulta de novo no Mercado Pago o recurso de um aviso. Nunca cobra nem devolve.
 * Toda ação nasce em ped_interno.painel_registros antes da chamada de fora e recebe o resultado depois.
 */
const origem="https://pedquestoes.com.br"
const headers={"Access-Control-Allow-Origin":origem,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const resp=(corpo:unknown,status=200)=>Response.json(corpo,{status,headers})
const erro=(codigo:string,n:number)=>resp({erro:codigo},n)
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
type Pago={id:string;usuario:string|null;meio:"pix"|"cartao";centavos:number;externo:string|null;pagamento:string;estado_pagamento:string}
type Conta={id:string;nome:string|null;email:string|null;confirmado:boolean;suspensa:boolean}
const codigo=(e:unknown)=>e instanceof Error&&e.name==="Error"?e.message:"sem resposta"

export async function painel(req:Request,c:Config){
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST"||req.headers.get("origin")!==origem)return erro("origem",403)
 const s=servicos(c),post=correio(c)
 const serv=<T>(acao:string,d:object)=>post.rpc<T>("ped_painel_servico",{acao,d})
 async function administrador(auth:string){
  if(!/^Bearer ey/i.test(auth))return null
  const h={apikey:s.chave,Authorization:auth,"Content-Type":"application/json"},comum={headers:h,redirect:"error" as const}
  const [u,sou]=await Promise.all([c.http(s.base+"/auth/v1/user",{...comum,signal:AbortSignal.timeout(5000)}),
   c.http(s.base+"/rest/v1/rpc/ped_sou_admin",{...comum,method:"POST",body:"{}",signal:AbortSignal.timeout(5000)})])
  if(!u.ok||!sou.ok||await sou.json()!==true)return null
  const id=(await u.json() as {id?:unknown}).id
  return typeof id==="string"&&UUID.test(id)?id:null
 }
 /** Registra a tentativa, faz e grava o resultado. Sem conseguir registrar, nada é feito. */
 async function comRegistro(usuario:string,autor:string,acao:string,detalhe:object,fazer:()=>Promise<string|null>){
  const id=await serv<number|null>("registrar",{usuario,autor,acao,detalhe})
  if(!id)throw Error("registro")
  let falha:string|null
  try{falha=await fazer()}catch(e){falha=e instanceof Adiar?"correio":codigo(e)}
  await serv("concluir",{id,situacao:falha?"falhou":"feito",detalhe:falha?{erro:falha}:{}}).catch(()=>null)
  return falha
 }
 const avisarSemFalhar=(pedido:string,pagamento:string|null)=>avisar(c,pedido,pagamento).then(()=>true,()=>false)

 try{
  const autor=await administrador(req.headers.get("authorization")??"")
  if(!autor)return erro("acesso",403)
  const bruto=await req.text()
  if(bruto.length>20_000)return erro("pedido",413)
  let b:Record<string,unknown>
  try{b=JSON.parse(bruto)??{}}catch{return erro("pedido",400)}
  const motivo=typeof b.motivo==="string"?b.motivo.trim():""

  if(b.acao==="reprocessar"){
   if(!s.pronto)return erro("indisponivel",503)
   if(typeof b.aviso!=="string"||b.aviso.length>120)return erro("pedido",400)
   const a=await serv<{id:string;tipo:string;recurso:string}|null>("aviso",{id:b.aviso})
   if(!a||!["payment","subscription_authorized_payment","subscription_preapproval"].includes(a.tipo))return erro("aviso",404)
   const nota={id:a.id,tipo:a.tipo,recurso:a.recurso}
   try{
    const feito=await s.sincronizar(a.tipo,a.recurso)
    await s.registrar({...nota,situacao:feito?"processado":"ignorado",pedido:feito?feito.pedido:null})
    if(feito){
     await avisarSemFalhar(feito.pedido,feito.pagamento)
     await serv("registrar",{pedido:feito.pedido,autor,acao:"reprocessar",situacao:"feito",detalhe:{aviso:a.id}}).catch(()=>null)
    }
    return resp({ok:true,situacao:feito?"processado":"ignorado"})
   }catch(e){
    await s.registrar({...nota,situacao:"erro",erro:codigo(e)})
    return resp({ok:true,situacao:"erro"})
   }
  }

  if(typeof b.conta!=="string"||!UUID.test(b.conta))return erro("pedido",400)
  const conta=b.conta
  if(b.acao==="escrever"){
   const texto={assunto:typeof b.assunto==="string"?b.assunto:"",corpo:typeof b.corpo==="string"?b.corpo:""}
   // "envio" nasce quando a pessoa abre a carta: apertar duas vezes, ou repetir depois de uma queda, manda uma só.
   if(typeof b.envio!=="string"||!UUID.test(b.envio)||conferirTexto(texto))return erro("texto",400)
   if(!post.pronto)return erro("correio_desligado",503)
   const p=await serv<Conta|null>("conta",{id:conta})
   if(!p?.email||!p.confirmado||p.suspensa)return erro("sem_email",409)
   const carta=cartaPessoal(p.nome,texto)
   const falha=await comRegistro(conta,autor,"escrever",{assunto:carta.assunto},async()=>{
    const r=await post.enviar({chave:"pessoal:"+conta+":"+b.envio,modelo:"pessoal",para:p.email!,carta,usuario:conta})
    return r==="enviado"?null:r
   })
   return falha==="repetido"?resp({ok:true}):falha?erro(falha==="recusado"?"email_recusado":"correio",502):resp({ok:true})
  }

  if(b.acao!=="reembolsar"&&b.acao!=="encerrar")return erro("pedido",400)
  if(!s.pronto)return erro("indisponivel",503)
  if(motivo.length<3||motivo.length>300)return erro("motivo",400)
  if(b.acao==="encerrar"){
   const p=await serv<Pago|null>("cartao",{usuario:conta})
   if(!p?.externo)return erro("sem_renovacao",409)
   const falha=await comRegistro(conta,autor,"encerrar_renovacao",{motivo},async()=>{await s.desligar(p);return null})
   if(falha)return erro("falha_ao_gerenciar",502)
   return resp({ok:true,avisado:await avisarSemFalhar(p.id,null)})
  }
  if(b.confirma!=="REEMBOLSAR"||typeof b.pagamento!=="string"||!/^[a-z0-9_-]{1,100}$/i.test(b.pagamento))return erro("confirme",400)
  const p=await serv<Pago|null>("pagamento",{pagamento:b.pagamento})
  if(!p?.externo||p.usuario!==conta)return erro("pagamento",404)
  // O valor que a pessoa viu e confirmou precisa ser o valor pago. A devolução é sempre inteira, como a regra do acesso.
  if(b.centavos!==p.centavos)return erro("valor",409)
  if(p.estado_pagamento==="refunded")return erro("ja_devolvido",409)
  if(p.estado_pagamento!=="approved")return erro("nao_pago",409)
  const falha=await comRegistro(conta,autor,"reembolso",{motivo,centavos:p.centavos,pagamento:p.pagamento},async()=>{
   if(p.meio==="cartao")await s.desligar(p)
   return await s.devolver(p,p.pagamento)?null:"devolucao_pendente"
  })
  if(falha)return erro(falha==="devolucao_pendente"?falha:falha==="recusado"?"reembolso_recusado":"falha_ao_gerenciar",502)
  return resp({ok:true,avisado:await avisarSemFalhar(p.id,p.pagamento)})
 }catch{return erro("falha_ao_gerenciar",502)}
}
