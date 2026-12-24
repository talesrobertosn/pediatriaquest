import {cartaoEquipe,correio,type Carta,type Config} from "./correio.ts"
import {emailPed,type EventoEmailPed} from "./emails-ped.ts"
import {PRECOS,type IdPlano} from "./precos.ts"

/** O que ped_mp_aviso devolve. Não existe CPF aqui: ele nunca é guardado. */
export type Venda={pedido:string;usuario:string|null;nome:string|null;email:string|null;plano:IdPlano;meio:"pix"|"cartao";centavos:number;
 situacao:string;pagamento:string|null;estado:string|null;aprovado:string|null;renovacao:boolean;ate:string|null}
type Tipo="compra"|"renovacao"|"devolucao"|"contestacao"|"cancelamento"|"recusa"
const reais=(c:number)=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}).replace(/\s/g," ")
const quando=(iso:string)=>new Date(iso).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"})
/** A data civil em Brasília, AAAA-MM-DD. */
const dia=(iso:string)=>new Date(iso).toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"})
const TITULOS:Record<Tipo,string>={compra:"Nova assinatura",renovacao:"Assinatura renovada",devolucao:"Devolução feita",contestacao:"Pagamento contestado",
 cancelamento:"Renovação cancelada",recusa:"Cobrança recusada"}

export function tipoDe(v:Venda):Tipo|null{
 if(v.pagamento)return v.estado==="approved"?v.renovacao?"renovacao":"compra":v.estado==="refunded"?"devolucao":v.estado==="charged_back"?"contestacao":
  v.estado==="rejected"&&v.meio==="cartao"?"recusa":null
 return v.meio==="cartao"&&v.situacao==="cancelled"?"cancelamento":null
}
/** O e-mail que chega à equipe, com os dados de quem comprou. */
export function cartaVenda(v:Venda,tipo:Tipo):Carta{
 const plano=v.plano[0].toUpperCase()+v.plano.slice(1),meses=PRECOS[v.plano].meses
 const fichas:[string,string][]=[["Nome",v.nome||"Não informado"],["E-mail",v.email||"Conta excluída"],["Plano",plano+" ("+(meses===1?"1 mês":meses+" meses")+")"],["Valor",reais(v.centavos)],
  ["Pagamento",v.meio==="pix"?"Pix, sem renovação automática":"Cartão, com renovação automática"]]
 if(v.aprovado)fichas.push(["Aprovado em",quando(v.aprovado)+" (Brasília)"])
 fichas.push(["Acesso",v.ate?"Até "+quando(v.ate).split(",")[0]:"Sem acesso pago agora"])
 if(tipo==="recusa"||tipo==="contestacao")fichas.push(["O que fazer",tipo==="recusa"?"Nada por enquanto. O Mercado Pago pode tentar cobrar de novo.":"Abra o pagamento no Mercado Pago e responda dentro do prazo."])
 return {assunto:TITULOS[tipo]+": "+plano+", "+reais(v.centavos)+(v.nome?" · "+v.nome:""),
  ...cartaoEquipe({sobre:"Vendas · Ped Questões",titulo:TITULOS[tipo],quem:[v.nome,v.email].filter(Boolean).join(" · ")||"Conta excluída",fichas,
   botao:["Abrir o painel","https://pedquestoes.com.br/#/admin"],nota:v.email?"Para falar com a pessoa, responda este e-mail.":undefined,
   detalhes:[["Pagamento no Mercado Pago",v.pagamento??"Sem pagamento ligado a este aviso"],["Pedido",v.pedido]]})}
}
export function cartaAluno(v:Venda,tipo:Tipo):Carta|null{
 const base={nome:v.nome,plano:v.plano}
 let e:EventoEmailPed|null=null
 if((tipo==="compra"||tipo==="renovacao")&&v.ate)e={...base,tipo,meio:v.meio,fimEm:dia(v.ate)}
 else if(tipo==="cancelamento")e={...base,tipo,...(v.ate?{fimEm:dia(v.ate)}:{})}
 else if(tipo==="devolucao")e={...base,tipo:"reembolso"}
 return e&&emailPed(e)
}
/**
 * Depois de um aviso do Mercado Pago já gravado: um e-mail para a equipe e um para quem comprou. Os dois têm chave
 * própria, então a repetição do mesmo aviso não manda de novo. Se um falhar por instabilidade, o aviso é pedido outra vez.
 */
export async function avisar(c:Config,pedido:string,pagamento:string|null){
 const post=correio(c),equipe=c.env("PED_AVISOS_PARA")
 if(!post.pronto)return
 const v=await post.rpc<Venda|null>("ped_mp_aviso",{pedido,pagamento}),tipo=v&&tipoDe(v)
 if(!v||!tipo)return
 const ref=tipo+":"+(v.pagamento??v.pedido)
 let falha:unknown
 const tentar=async(p:()=>Promise<unknown>)=>{try{await p()}catch(e){falha=e}}
 if(equipe)await tentar(()=>post.enviar({chave:"equipe:"+ref,modelo:"aviso-"+tipo,para:equipe,carta:cartaVenda(v,tipo),usuario:v.usuario,equipe:true,responder:v.email??undefined}))
 const carta=v.email?cartaAluno(v,tipo):null
 if(carta)await tentar(()=>post.enviar({chave:"aluno:"+ref,modelo:tipo,para:v.email!,carta,usuario:v.usuario}))
 if(falha)throw falha
}
