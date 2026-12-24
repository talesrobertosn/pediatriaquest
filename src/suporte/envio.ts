import {contaPed} from "../treino/imagens";
import {contaAtiva} from "../treino/situacaoConta";
import {LADO_MAXIMO,medidaReduzida} from "./suporte";

export type Imagem={id:string;nome:string;tipo:"image/jpeg"|"image/png";base64:string;previa:string};
/** Reduz a imagem no próprio aparelho antes de enviar. Print pequeno continua PNG; o resto vira JPG. */
export async function prepararImagem(arquivo:File):Promise<Imagem>{
  if(!arquivo.type.startsWith("image/")) throw Error("nao_e_imagem");
  const url=URL.createObjectURL(arquivo);
  try{
    const img=await new Promise<HTMLImageElement>((pronta,falhar)=>{
      const i=new Image();
      i.onload=()=>pronta(i);i.onerror=()=>falhar(Error("nao_abriu"));i.src=url;
    });
    const tela=document.createElement("canvas"),ctx=tela.getContext("2d");
    if(!ctx) throw Error("nao_abriu");
    const {largura,altura}=medidaReduzida(img.naturalWidth,img.naturalHeight,LADO_MAXIMO);
    tela.width=largura;tela.height=altura;
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,largura,altura);ctx.drawImage(img,0,0,largura,altura);
    let tipo:Imagem["tipo"]="image/png",previa=tela.toDataURL(tipo);
    if(previa.length>900_000){tipo="image/jpeg";previa=tela.toDataURL(tipo,.85)}
    return {id:crypto.randomUUID(),nome:(arquivo.name||"print").slice(0,60),tipo,base64:previa.slice(previa.indexOf(",")+1),previa};
  }finally{URL.revokeObjectURL(url)}
}

/** O que ajuda a entender o problema e vai junto da mensagem. A tela mostra tudo antes de enviar. */
export const contextoDoAparelho=()=>({
  pagina:window.location.href,navegador:navigator.userAgent,
  tela:window.innerWidth+"x"+window.innerHeight,
  tema:document.documentElement.dataset.tema==="escuro"?"escuro":"claro"
});
/** Funciona com e sem conta. Com a conta aberta, a sessão vai junto e a equipe vê o nome e a situação da assinatura. */
export async function enviarSuporte(corpo:Record<string,unknown>){
  const conta=contaPed();
  if(!conta) throw Error("sem_servidor");
  const token=contaAtiva()?(await (await import("../treino/PainelConta")).iniciar(conta.url,conta.chave).auth.getSession().catch(()=>null))?.data.session?.access_token:undefined;
  const r=await fetch(conta.url+"/functions/v1/suporte",{method:"POST",signal:AbortSignal.timeout(30000),
    headers:{apikey:conta.chave,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(corpo)});
  const dito=await r.json().catch(()=>null) as {ok?:unknown;erro?:unknown}|null;
  if(!r.ok||dito?.ok!==true) throw Error(typeof dito?.erro==="string"?dito.erro:"http_"+r.status);
}
