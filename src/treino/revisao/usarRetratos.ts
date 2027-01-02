import {useEffect,useState} from "react";
import {chaveDoDia} from "../../util/dia";
import {gravar,ler} from "../historico";
import {dataValida} from "../ritmo";
import type {Retrato} from "./Analise";

// A ordem de gravação pode mudar se o relógio retroceder. A última ocorrência
// válida de cada dia representa a fila daquele dia. Os totais não se somam.
function porData(dados:unknown[]){
  const porDia=new Map<string,Retrato>();
  for(const item of dados){
    if(!item || typeof item!=="object") continue;
    const r=item as Retrato;
    if(dataValida(r.dia) && Number.isSafeInteger(r.vencidas) && Number.isSafeInteger(r.pendentes)
      && r.vencidas>=0 && r.vencidas<=r.pendentes) porDia.set(r.dia,r);
  }
  return porDia;
}

function recentes(porDia:Map<string,Retrato>){
  return [...porDia.keys()].sort().slice(-180).map(dia=>porDia.get(dia)!);
}

/** Só exibe dias persistidos. Voltar a uma aba antiga não deve sobrescrever outra aba. */
export function usarRetratos(chave:string,hoje:string,vencidas:number,pendentes:number){
  const [retratos,mostrar]=useState<Retrato[]>([]);
  const [erro,avisar]=useState(false);
  useEffect(()=>{
    let falhou=false;
    let anterior:Retrato|undefined;
    function atualizar(incluir:boolean){
      const bruto=ler<unknown>(chave,[]);
      const dados=Array.isArray(bruto)?bruto:[];
      const dias=porData(dados);
      const salvos=recentes(dias);
      const atual=dias.get(hoje);
      const substituido=atual?.pendentes!==anterior?.pendentes || atual?.vencidas!==anterior?.vencidas;
      const igual=atual?.pendentes===pendentes && atual.vencidas===vencidas;
      const tentar=incluir || (falhou && !substituido && chaveDoDia()===hoje);
      falhou=false;
      let novos=salvos;
      if(tentar && !igual && (pendentes || salvos.length)){
        dias.set(hoje,{dia:hoje,vencidas,pendentes});
        novos=recentes(dias);
      }
      // O índice conserva os objetos lidos. Só a ordem, o conteúdo ou a quantidade
      // diferentes justificam regravar, evitando trocas repetidas entre abas.
      if(tentar && novos.length && (novos.length!==dados.length || novos.some((r,i)=>r!==dados[i]))){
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
