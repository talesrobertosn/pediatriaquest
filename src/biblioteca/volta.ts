import type {MouseEvent} from "react";

// Cada entrada da aba guarda apenas a posição da tela. A sessão continua sendo
// a do motor de treino, na gaveta da conta, sem respostas no endereço.
type Vista={leitura:boolean;naProva:boolean};
type Ponto={vista?:Vista;id:string;topo:number;esquerda:number;abertos:number[];painel:boolean};
export function pontoDeVolta(id:string):Ponto|undefined{
  const ponto=typeof history!=="undefined"&&history.state?.pedPonto;
  return ponto?.id===id?ponto:undefined;
}
export function abrirComVolta(e:MouseEvent<HTMLElement>,id:string,leitor?:HTMLElement,vista?:Vista){
  const link=(e.target as Element).closest("a");
  const destino=link?.getAttribute("href");
  if(!destino?.startsWith("#/")||e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  const raiz=leitor??e.currentTarget.querySelector(".ped-comentario")??e.currentTarget;
  const ponto:Ponto={id,vista,topo:leitor?.scrollTop??window.scrollY,esquerda:leitor?.scrollLeft??0,
    abertos:[...raiz.querySelectorAll("details")].flatMap((d,i)=>d.open?[i]:[]),
    painel:!!raiz.querySelector(".ped-resumo__painel")};
  const origem=location.hash;
  history.replaceState({...history.state,pedPonto:ponto},"");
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
