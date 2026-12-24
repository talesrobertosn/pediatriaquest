import {useEffect,type RefObject} from "react";

/**
 * Entrada por rolagem, como na página de vendas do Orto: cada elemento com `data-revelar` ganha `vd-visto` ao chegar à
 * tela. A classe `vd-anima` só entra quando há IntersectionObserver e a pessoa não pediu menos movimento; sem ela,
 * tudo aparece de uma vez.
 */
export function usarRevelar(raiz:RefObject<HTMLElement>){
  useEffect(()=>{
    const el=raiz.current;
    if(!el||typeof IntersectionObserver==="undefined"||window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("vd-anima");
    const o=new IntersectionObserver(l=>{
      for(const e of l) if(e.isIntersecting){e.target.classList.add("vd-visto");o.unobserve(e.target)}
    },{rootMargin:"0px 0px -8% 0px",threshold:.08});
    el.querySelectorAll("[data-revelar]:not(.vd-visto)").forEach(alvo=>o.observe(alvo));
    return ()=>o.disconnect();
  },[raiz]);
}
