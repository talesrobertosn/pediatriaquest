import {useEffect,useRef,useState} from "react";

/** Monta uma vez, assim que a seção se aproxima da janela. */
export function usarProximidade<T extends HTMLElement=HTMLElement>(ativo=true){
  const alvo=useRef<T>(null);
  const [perto,ativar]=useState(false);
  useEffect(()=>{
    if(!ativo)return;
    if(!alvo.current || typeof IntersectionObserver==="undefined"){ativar(true);return}
    const observador=new IntersectionObserver(entradas=>{
      if(entradas.some(e=>e.isIntersecting)){
        ativar(true);
        observador.disconnect();
      }
    },{rootMargin:"160px"});
    observador.observe(alvo.current);
    return ()=>observador.disconnect();
  },[ativo]);
  return {alvo,perto};
}
