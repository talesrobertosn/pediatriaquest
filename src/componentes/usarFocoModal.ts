import {useLayoutEffect,useRef} from "react";

function controles(el:HTMLElement){
  return Array.from(el.querySelectorAll<HTMLElement>(
    "a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true]"
  )).filter(c=>c.tabIndex>=0&&!c.matches(":disabled")&&!c.closest("[inert]")&&
    c.getClientRects().length&&getComputedStyle(c).visibility==="visible");
}

function circular(el:HTMLElement,e:Pick<KeyboardEvent,"key"|"defaultPrevented"|"preventDefault"|"shiftKey">){
  if(e.key!=="Tab"||e.defaultPrevented)return;
  const lista=controles(el);
  const i=lista.findIndex(c=>c===document.activeElement);
  if(i<0||i===(e.shiftKey?0:lista.length-1)){
    e.preventDefault();
    (lista.at(e.shiftKey?-1:0)??el).focus();
  }
}

export function tabularDialogo(e:React.KeyboardEvent<HTMLDialogElement>){
  circular(e.currentTarget,e);
}

// Para caixas desenhadas sobre a página. Os <dialog> usam showModal do navegador.
const pilha:HTMLElement[]=[];
export function usarFocoModal(aberto=true){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!aberto||!el)return;
    const anterior=document.activeElement;
    // Um filho pode montar junto com o Atlas, antes do efeito do pai.
    const filho=pilha.findIndex(p=>el.contains(p));
    pilha.splice(filho<0?pilha.length:filho,0,el);
    const ativa=()=>pilha.at(-1)===el&&!document.querySelector("dialog[open]");
    function tecla(e:KeyboardEvent){
      if(ativa()&&el)circular(el,e);
    }
    const entrar=()=>{
      if(ativa()&&!el.contains(document.activeElement))
        (controles(el)[0]??el).focus({preventScroll:true});
    };
    // Aguarda o posicionamento da caixa e a montagem de eventuais filhos.
    queueMicrotask(entrar);
    document.addEventListener("keydown",tecla);
    document.addEventListener("focusin",entrar);
    return ()=>{
      document.removeEventListener("keydown",tecla);
      document.removeEventListener("focusin",entrar);
      pilha.splice(pilha.indexOf(el),1);
      if(anterior instanceof HTMLElement&&anterior.isConnected)anterior.focus({preventScroll:true});
    };
  },[aberto]);
  return ref;
}
