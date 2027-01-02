import {useEffect,useState} from "react";
import {chaveDoDia} from "../../util/dia";
import {gravar,ler} from "../historico";
import type {Retrato} from "./Analise";

function lerRetratos(chave:string):Retrato[]{
  const dados=ler<unknown>(chave,[]);
  return Array.isArray(dados)?dados.filter((o):o is Retrato=>
    typeof o?.dia==="string" && Number.isFinite(o.vencidas) && Number.isFinite(o.pendentes)):[];
}

/** Só exibe dias persistidos. Voltar a uma aba antiga não deve sobrescrever outra aba. */
export function usarRetratos(chave:string,hoje:string,vencidas:number,pendentes:number){
  const [retratos,mostrar]=useState<Retrato[]>([]);
  const [erro,avisar]=useState(false);
  useEffect(()=>{
    let falhou=false;
    let anterior:Retrato|undefined;
    function atualizar(incluir:boolean){
      const salvos=lerRetratos(chave);
      const atual=salvos.find(o=>o.dia===hoje);
      const substituido=atual?.pendentes!==anterior?.pendentes || atual?.vencidas!==anterior?.vencidas;
      const igual=atual?.pendentes===pendentes && atual.vencidas===vencidas;
      const tentar=incluir || (falhou && !substituido && chaveDoDia()===hoje);
      falhou=false;
      if(tentar && !igual && (pendentes || salvos.length)){
        const novos=[...salvos.filter(o=>o.dia!==hoje),{dia:hoje,vencidas,pendentes}].slice(-180);
        falhou=!gravar(chave,novos);
        anterior=atual;
        mostrar(falhou?salvos:novos);
      }else mostrar(salvos);
      avisar(falhou);
    }
    function voltar(){if(!document.hidden) atualizar(false)}
    function mudou(e:StorageEvent){
      if(e.key!==null && e.key!==chave) return;
      // A restauração ou limpeza em outra aba tem precedência sobre uma tentativa pendente.
      falhou=false;
      atualizar(false);
    }
    atualizar(true);
    window.addEventListener("storage",mudou);
    window.addEventListener("focus",voltar);
    window.addEventListener("pageshow",voltar);
    document.addEventListener("visibilitychange",voltar);
    return ()=>{
      window.removeEventListener("storage",mudou);
      window.removeEventListener("focus",voltar);
      window.removeEventListener("pageshow",voltar);
      document.removeEventListener("visibilitychange",voltar);
    };
  },[chave,hoje,vencidas,pendentes]);
  return {retratos,erro};
}
