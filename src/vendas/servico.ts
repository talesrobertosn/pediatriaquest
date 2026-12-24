import {contaPed} from "../treino/imagens";
import {FalhaCompra,lerAssinatura,lerEndereco,lerEstado,lerPix,type Assinatura,type EstadoPix,type Pix} from "./cobranca";
import {condicoes} from "./termos";
import type {IdPlano} from "./planos";

/** A conversa com o servidor. Só sai com a conta aberta, e só leva o plano, o aceite e, no Pix, o CPF digitado na hora. */
export type Servico={
  assinatura():Promise<Assinatura>;
  criarPix(plano:IdPlano,cpf:string):Promise<Pix>;
  consultarPix(pedido:string):Promise<EstadoPix>;
  criarCartao(plano:IdPlano):Promise<string>;
  gerenciar(acao:AcaoAssinatura):Promise<void>;
};
export type AcaoAssinatura="cancelar"|"desistir";
const ESPERA=25000;
async function noPrazo<T>(p:Promise<T>):Promise<T>{
  let relogio:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([p,new Promise<never>((_,falhar)=>{relogio=setTimeout(()=>falhar(new FalhaCompra("demora")),ESPERA)})])}
  finally{clearTimeout(relogio)}
}
async function cliente(){
  const conta=contaPed();
  if(!conta) throw new FalhaCompra("indisponivel");
  const c=(await import("../treino/PainelConta")).iniciar(conta.url,conta.chave);
  if(!(await c.auth.getSession()).data.session) throw new FalhaCompra("sessao");
  return c;
}
async function chamar(funcao:"criar-pix"|"criar-checkout"|"gerenciar-assinatura",corpo:Record<string,string|boolean>){
  return noPrazo((async()=>{
    const {data,error}=await (await cliente()).functions.invoke(funcao,{body:corpo});
    if(!error) return data as unknown;
    const resposta=(error as {context?:unknown}).context;
    const dito=resposta instanceof Response?await resposta.json().catch(()=>null) as {erro?:unknown}|null:null;
    throw new FalhaCompra(typeof dito?.erro==="string"?dito.erro:resposta instanceof Response&&resposta.status===401?"sessao":"falha");
  })());
}
/** O aceite vai só ao criar a compra: o botão de pagar não abre sem a caixa marcada. Plano, valor e data são do servidor. */
const aceite={aceite_confirmado:true,aceite_termos_versao:condicoes.versao};
export const servico:Servico={
  assinatura:()=>noPrazo((async()=>{
    const {data,error}=await (await cliente()).rpc("ped_minha_assinatura");
    if(error) throw new FalhaCompra("falha");
    return lerAssinatura(data);
  })()),
  criarPix:async(plano,cpf)=>lerPix(await chamar("criar-pix",{plano,cpf:cpf.replace(/\D/g,""),...aceite})),
  consultarPix:async pedido=>lerEstado(await chamar("criar-pix",{pedido_id:pedido})),
  criarCartao:async plano=>lerEndereco(await chamar("criar-checkout",{plano,...aceite})),
  gerenciar:async acao=>{if((await chamar("gerenciar-assinatura",{acao}) as {ok?:unknown}|null)?.ok!==true) throw new FalhaCompra("falha_ao_gerenciar")}
};
