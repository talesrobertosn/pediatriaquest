import {planos,type IdPlano} from "./planos";

/*
 * Regras da compra, sem React e sem rede. O contrato é o das funções criar-pix e criar-checkout
 * (supabase/functions/_shared/pagamentos.ts). Tudo o que chega do servidor é conferido antes de aparecer na tela.
 * O CPF só passa por aqui para a conta dos dígitos: não é guardado nem escrito em lugar nenhum.
 */
export type Meio="pix"|"cartao";
export type Pix={pedido:string;codigo:string;imagem:string;expira:string};
export type Assinatura={ativa:boolean;plano:IdPlano|null;ate:string|null;renova?:boolean;desistirAte?:string|null;
  meio?:Meio;desistirCentavos?:number;desistirResta?:string;renovar?:boolean;renovarDesde?:string};
export type EstadoPix="pending"|"approved"|"rejected"|"cancelled"|"refunded"|"expired";

/** A mesma conta dos dígitos do servidor: o aviso aparece embaixo do campo, antes de enviar. */
export function cpfValido(valor:string){
  const cpf=valor.replace(/\D/g,"");
  if(!/^\d{11}$/.test(cpf)||/^(\d)\1{10}$/.test(cpf)) return false;
  for(let n=9;n<=10;n++){
    const soma=[...cpf.slice(0,n)].reduce((s,d,i)=>s+Number(d)*(n+1-i),0);
    if((soma*10%11)%10!==Number(cpf[n])) return false;
  }
  return true;
}
export const formatarCpf=(valor:string)=>valor.replace(/\D/g,"").slice(0,11)
  .replace(/^(\d{3})(\d)/,"$1.$2").replace(/^(\d{3}\.\d{3})(\d)/,"$1.$2").replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/,"$1-$2");

export class FalhaCompra extends Error{
  constructor(readonly codigo:string){super(codigo)}
}
const objeto=(v:unknown)=>v&&typeof v==="object"?v as Record<string,unknown>:{};
const texto=(v:unknown,forma:RegExp)=>typeof v==="string"&&forma.test(v)?v:null;
const data=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v))?v:null;

export function lerPix(v:unknown):Pix{
  const o=objeto(v);
  const pedido=texto(o.pedido_id,/^[0-9a-f-]{36}$/i),codigo=texto(o.qr_code,/^000201.{1,1024}$/);
  const imagem=texto(o.qr_code_base64,/^[A-Za-z0-9+/=]{1,200000}$/),expira=data(o.expira_em);
  if(!pedido||!codigo||!imagem||!expira) throw new FalhaCompra("resposta");
  return {pedido,codigo,imagem,expira};
}
const ESTADOS:EstadoPix[]=["pending","approved","rejected","cancelled","refunded","expired"];
export function lerEstado(v:unknown):EstadoPix{
  const {status}=objeto(v);
  // Estados do Mercado Pago fora do contrato: em análise ainda espera, contestado não vale.
  if(status==="in_process"||status==="authorized"||status==="criando") return "pending";
  if(status==="charged_back") return "refunded";
  if(!ESTADOS.includes(status as EstadoPix)) throw new FalhaCompra("resposta");
  return status as EstadoPix;
}
/** Só sai do site para a página de assinatura do Mercado Pago. */
export function lerEndereco(v:unknown):string{
  try{
    const u=new URL(String(objeto(v).url));
    if(u.origin==="https://www.mercadopago.com.br"&&u.pathname==="/subscriptions/checkout"&&!u.username&&!u.password) return u.href;
  }catch{ /* cai na falha abaixo */ }
  throw new FalhaCompra("resposta");
}
export function lerAssinatura(v:unknown,agora=Date.now()):Assinatura{
  const o=objeto(v);
  if(typeof o.ativa!=="boolean") throw new FalhaCompra("resposta");
  const ate=data(o.ate),renova=o.renova===true?{renova:true}:{};
  if(!o.ativa||!ate||Date.parse(ate)<=agora) return {ativa:false,plano:null,ate:null,...renova};
  const desistirAte=data(o.desistir_ate),resta=data(o.desistir_resta),desde=data(o.renovar_desde),valor=o.desistir_centavos;
  return {ativa:true,plano:planos.find(p=>p.id===o.plano)?.id??null,ate,...renova,...(desistirAte?{desistirAte}:{}),
    ...(o.meio==="pix"||o.meio==="cartao"?{meio:o.meio}:{}),...(Number.isSafeInteger(valor)?{desistirCentavos:valor as number}:{}),
    ...(resta?{desistirResta:resta}:{}),...(desde?{renovarDesde:desde,renovar:o.renovar===true}:{})};
}

/** O que dizer em cada recusa. Nenhum texto afirma pagamento: isso só o servidor confirma. */
const FRASES:Record<string,string>={
  sessao:"Sua sessão terminou. Entre de novo na sua conta para continuar. Nada foi cobrado.",
  confirme_email:"Confirme o e-mail da sua conta antes de assinar. Nada foi cobrado.",
  cpf:"O CPF não foi aceito. Confira os números. Nada foi cobrado.",
  plano:"Este plano não está disponível agora. Escolha outro. Nada foi cobrado.",
  plano_existente:"Sua conta já tem um plano em vigor ou uma assinatura no cartão. Nenhuma cobrança nova foi feita.",
  pedido_em_andamento:"Você já começou outra compra, e ela ainda está aberta. Volte ao mesmo plano e à mesma forma de pagamento ou tente de novo mais tarde.",
  condicoes:"As Condições da Assinatura mudaram. Recarregue a página, leia a versão nova e aceite de novo. Nada foi cobrado.",
  sem_plano:"Não encontramos uma assinatura nesta conta.",
  sem_renovacao:"Este plano foi pago por Pix e já não renova sozinho.",
  prazo:"O prazo de 7 dias desta cobrança já terminou. Você ainda pode cancelar a renovação.",
  devolucao_pendente:"O Mercado Pago recebeu o pedido, mas ainda não confirmou a devolução. Confira de novo em alguns minutos.",
  falha_ao_gerenciar:"Não conseguimos confirmar com o Mercado Pago agora. Tente de novo em alguns minutos ou fale pelo Contato.",
  limite:"Foram muitas tentativas em pouco tempo. Espere uma hora e tente de novo. Nada foi cobrado.",
  vendas_fechadas:"As assinaturas ainda não abriram. Nada foi cobrado.",
  indisponivel:"O pagamento está fora do ar agora. Tente de novo mais tarde. Nada foi cobrado.",
  recusado:"O Mercado Pago não aceitou este pedido. Confira os dados ou escolha outra forma de pagamento. Nada foi cobrado.",
  demora:"O pagamento demorou para responder. Confira a internet e tente de novo no mesmo plano: isso não cria uma segunda cobrança.",
};
export const explicar=(e:unknown)=>FRASES[e instanceof FalhaCompra?e.codigo:""]??"Não conseguimos preparar o pagamento agora. Tente de novo em alguns minutos no mesmo plano: isso não cria uma segunda cobrança.";

export const dia=(iso:string)=>new Date(iso).toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric",timeZone:"America/Sao_Paulo"});
export const hora=(iso:string)=>new Date(iso).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"});
