import {useLayoutEffect,useRef,useState} from "react";

/** Ao expandir, o Tab seguinte deve continuar nos novos registros. */
export function usarLotes(tamanho:number){
  const [limite,mostrar]=useState(tamanho);
  const primeiraNova=useRef<HTMLAnchorElement>(null);
  useLayoutEffect(()=>{
    if(limite>tamanho)primeiraNova.current?.focus();
  },[limite,tamanho]);
  return {
    limite,
    reiniciar:()=>mostrar(tamanho),
    ampliar:()=>mostrar(limite+tamanho),
    foco:(indice:number)=>indice===limite-tamanho?primeiraNova:undefined,
  };
}
