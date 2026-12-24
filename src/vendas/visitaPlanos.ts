import {useEffect} from "react";
import {contaDoEstudo} from "../treino/historico";
import {usarSituacao} from "../treino/situacaoConta";
import {contaPed} from "../treino/imagens";

export function usarVisitaPlanos(){
  const situacao=usarSituacao(),id=contaDoEstudo();
  useEffect(()=>{
    const conta=contaPed();
    if(!conta||!id||situacao!=="ativa")return;
    let ativo=true,enviado=false;
    async function registrar(){
      if(document.hidden||enviado||!conta)return;
      enviado=true;
      try{
        const {iniciar}=await import("../treino/PainelConta");
        if(ativo&&id===contaDoEstudo()){
          const {error}=await iniciar(conta.url,conta.chave).rpc("ped_vi_planos");
          if(error)enviado=false;
        }
      }catch{enviado=false}
    }
    void registrar();
    window.addEventListener("online",registrar);
    document.addEventListener("visibilitychange",registrar);
    return ()=>{ativo=false;window.removeEventListener("online",registrar);document.removeEventListener("visibilitychange",registrar)};
  },[situacao,id]);
}
