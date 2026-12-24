import {useSyncExternalStore} from "react";
import {contaPed} from "./imagens";

/**
 * Quem está usando o site agora. "conferindo" é o instante entre abrir a página e a sessão guardada responder: nele
 * nada de convite para entrar, que piscaria na tela de quem já tem conta. Sem servidor de contas configurado
 * (desenvolvimento local), o treino fica livre, como no Orto (contasDisponiveis).
 */
export type Situacao="conferindo"|"visitante"|"ativa";
type Meta=Record<string,unknown>;

function haSessaoGuardada(){
  try{const conta=contaPed();return !!conta&&!!localStorage.getItem("ped-auth-"+new URL(conta.url).hostname)}
  catch{return false}
}
let situacao:Situacao=haSessaoGuardada()?"conferindo":"visitante";
let meta:Meta={};
const mudancas=new EventTarget();
const avisar=()=>mudancas.dispatchEvent(new Event("change"));

export function refletirConta(ativa:boolean){
  situacao=ativa?"ativa":"visitante";
  if(!ativa) meta={};
  avisar();
}
/** Nome e avisos já vistos (user_metadata). Muda também quando a própria conta é atualizada. */
let entrada:string|undefined;
export const ultimaEntrada=()=>entrada;
export function refletirMeta(nova?:Meta,login?:string){entrada=login;meta=nova??{};avisar()}
export const metaDaConta=()=>meta;
export const contaAtiva=()=>situacao==="ativa";
/** Só responde quem entrou na conta (Tales, 22/12/2026). A tabela do que cada um pode está em niveis.ts. */
export const exigeConta=()=>contaPed()!==null&&situacao==="visitante";

/** Entrou, saiu ou trocou de conta, ou mudou os dados dela. */
export const aoMudarConta=(f:()=>void)=>acompanhar(f);
function acompanhar(mudar:()=>void){
  mudancas.addEventListener("change",mudar);
  return ()=>mudancas.removeEventListener("change",mudar);
}
export const usarSituacao=()=>useSyncExternalStore(acompanhar,()=>situacao,()=>"visitante" as Situacao);
export const usarMeta=()=>useSyncExternalStore(acompanhar,metaDaConta,metaDaConta);
export const usarExigeConta=()=>useSyncExternalStore(acompanhar,exigeConta,()=>false);
