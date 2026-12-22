import {rotaDoEndereco} from "../rota";
import type {Modo} from "./tipos";

/**
 * Para onde levar a pessoa depois de entrar ou criar a conta (do Orto, src/conta/passagem.ts). O cadastro pode
 * terminar longe dali: na volta do Google ou do link do e-mail, às vezes em outra aba. Por isso o destino fica
 * guardado neste navegador até a sessão chegar. Vale uma vez, por 24 horas.
 */
export const CHAVE_VOLTAR="ped:voltar-depois:v1";
const VALIDADE=24*60*60*1000;
export type Rodada={ids:string[];modo:Modo;titulo:string;minutos?:number};
/** A questão em que a pessoa estava e o que ela tinha marcado (vazio: só estava lendo). */
export type Escolha={id:string;valor:string};
export type Destino={rota:string;rodada?:Rodada;escolha?:Escolha};

/** Só rotas internas, e nunca a capa nem a própria página de conta (seria voltar para o formulário). */
export function rotaVoltar(valor:unknown):string|null{
  if(typeof valor!=="string"||!/^\/[^/\\]/.test(valor)||valor.length>300) return null;
  return /^\/conta(?:[/?]|$)/.test(valor)?null:valor;
}
/** `null` apaga o que havia: quem entra pelo topo, sem convite, vai para a Minha página. */
export function guardarVoltar(destino:Destino|null){
  try{
    if(destino&&rotaVoltar(destino.rota)) localStorage.setItem(CHAVE_VOLTAR,JSON.stringify({...destino,em:Date.now()}));
    else localStorage.removeItem(CHAVE_VOLTAR);
  }catch{ /* sem armazenamento: depois de entrar, vai para a Minha página */ }
}
let trazida:Escolha|undefined;
/** A alternativa marcada antes de entrar: volta marcada, ainda sem confirmar. */
export const escolhaTrazida=()=>trazida;
export const esquecerEscolha=()=>{trazida=undefined};

export function tomarVoltar():Destino|null{
  try{
    const bruto=localStorage.getItem(CHAVE_VOLTAR);
    localStorage.removeItem(CHAVE_VOLTAR);
    const d=JSON.parse(bruto??"null") as (Destino&{em?:number})|null;
    const rota=rotaVoltar(d?.rota);
    if(!d||!rota||!d.em||Date.now()-d.em>=VALIDADE) return null;
    const {rodada:r,escolha:e}=d;
    if(e&&typeof e.id==="string"&&typeof e.valor==="string") trazida=e;
    const valida=r&&Array.isArray(r.ids)&&r.ids.length>0&&r.ids.every(i=>typeof i==="string")&&["treino","simulado"].includes(r.modo);
    return {rota,...(valida?{rodada:{ids:r.ids,modo:r.modo,titulo:String(r.titulo),...(Number(r.minutos)>0?{minutos:Number(r.minutos)}:{})}}:{})};
  }catch{return null}
}
export const rotaAtual=()=>rotaDoEndereco().replace(/^#/,"")||"/";
