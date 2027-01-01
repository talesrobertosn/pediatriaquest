import type {MouseEvent} from "react";
import {rotaDoLink} from "../rota";

// Cada entrada da aba guarda apenas a posição da tela. A sessão continua sendo
// a do motor de treino, na gaveta da conta, sem respostas no endereço.
type Vista={leitura:boolean;naProva:boolean};
type Ponto={vista?:Vista;id:string;topo:number;esquerda:number;abertos:number[]};
export function pontoDeVolta(id:string):Ponto|undefined{
  const ponto=typeof history!=="undefined"&&history.state?.pedPonto;
  return ponto?.id===id?ponto:undefined;
}
function capturar(id:string,raiz:Element,vista?:Vista,leitor?:HTMLElement){
  const ponto:Ponto={id,vista,topo:leitor?.scrollTop??window.scrollY,esquerda:leitor?.scrollLeft??0,
    abertos:[...raiz.querySelectorAll("details")].flatMap((d,i)=>d.open?[i]:[])};
  return ponto;
}

// O Chrome copia o histórico antes de pagehide. A posição da recarga fica só nesta aba.
const chave="ped:recarga-comentario:v1";
export function guardarRecarga(sessao:string,id:string,raiz:Element,vista:Vista){
  try{
    const ponto=capturar(id,raiz,vista);
    sessionStorage.setItem(chave,JSON.stringify({sessao,rota:location.hash,ponto}));
  }catch{ /* A sessão já está guardada pelo motor, mesmo sem espaço para a posição. */ }
}

export function lerRecarga(sessao:string,id:string):Ponto|undefined{
  try{
    const entrada=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming|undefined;
    if(entrada?.type!=="reload")return;
    const salvo=JSON.parse(sessionStorage.getItem(chave)??"null");
    if(salvo?.sessao===sessao&&salvo.rota===location.hash&&salvo.ponto?.id===id&&
      Number.isFinite(salvo.ponto.topo)&&Array.isArray(salvo.ponto.abertos))return salvo.ponto;
  }catch{ /* Sem posição anterior. */ }
}

export function prepararRecarga(ponto?:Ponto){
  try{sessionStorage.removeItem(chave)}catch{ /* Armazenamento indisponível. */ }
  if(ponto&&!history.state?.pedPonto)history.replaceState({...history.state,pedPonto:ponto},"");
}

export function abrirComVolta(e:MouseEvent<HTMLElement>,id:string,leitor?:HTMLElement,vista?:Vista){
  const link=(e.target as Element).closest("a");
  const destino=rotaDoLink(link?.getAttribute("href"));
  if(!destino||e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  const raiz=leitor??e.currentTarget.querySelector(".ped-comentario")??e.currentTarget;
  const origem=location.hash;
  history.replaceState({...history.state,pedPonto:capturar(id,raiz,vista,leitor)},"");
  e.preventDefault();
  location.hash=destino;
  history.replaceState({pedOrigem:origem},"");
}

export function restaurar(ponto:Ponto,raiz:HTMLElement,leitor=false){
  raiz.querySelectorAll("details").forEach((d,i)=>{d.open=ponto.abertos.includes(i)});
  (leitor?raiz:window).scrollTo({top:ponto.topo,left:ponto.esquerda,behavior:"instant"});
  const {pedPonto,...resto}=history.state;
  history.replaceState(resto,"");
}
export function voltar(e:MouseEvent){
  if(e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  e.preventDefault();
  history.back();
}
