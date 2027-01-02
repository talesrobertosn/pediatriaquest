import {useEffect,useState} from "react";
import {msAteAmanha} from "../util/dia";

/** Mantém o ritmo de um minuto, antecipando a virada de São Paulo mesmo após uma suspensão. */
export function usarRelogio(){
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{
    let timer:number;
    function conferir(){
      window.clearTimeout(timer);
      const instante=Date.now();
      atualizar(instante);
      timer=window.setTimeout(conferir,Math.min(60000,msAteAmanha(instante)+100));
    }
    function aoVoltar(){if(!document.hidden) conferir()}
    conferir();
    document.addEventListener("visibilitychange",aoVoltar);
    window.addEventListener("focus",conferir);
    window.addEventListener("pageshow",conferir);
    return ()=>{
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange",aoVoltar);
      window.removeEventListener("focus",conferir);
      window.removeEventListener("pageshow",conferir);
    };
  },[]);
  return [agora,atualizar] as const;
}
