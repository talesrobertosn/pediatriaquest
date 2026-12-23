import {useEffect,useState} from "react";

type Config={url:string;chave:string};
type Estado="consultando"|"ativo"|"desativado"|"falha";

// Consulta apenas a disponibilidade. Nunca repete um login ou um envio de e-mail.
export async function consultarGoogle({url,chave}:Config,sinal:AbortSignal):Promise<Estado>{
  try{
    const r=await fetch(url+"/auth/v1/settings",{headers:{apikey:chave},signal:sinal});
    if(!r.ok)return "falha";
    const dados=await r.json();
    const ativo=dados?.external?.google;
    return typeof ativo!=="boolean"?"falha":ativo?"ativo":"desativado";
  }catch{return "falha"}
}

export function usarOpcaoGoogle(config:Config|null){
  const [estado,definir]=useState<Estado>("consultando");
  const [tentativa,repetir]=useState(0);
  function tentar(){
    definir("consultando");
    repetir(n=>n+1);
  }
  useEffect(()=>{
    if(!config)return;
    let atual=true;
    const controle=new AbortController();
    const prazo=window.setTimeout(()=>controle.abort(),8000);
    void consultarGoogle(config,controle.signal).then(resultado=>{
      window.clearTimeout(prazo);
      if(atual)definir(resultado);
    });
    return ()=>{
      atual=false;
      window.clearTimeout(prazo);
      controle.abort();
    };
  },[config,tentativa]);
  useEffect(()=>{
    if(estado!=="falha")return;
    window.addEventListener("online",tentar,{once:true});
    return ()=>window.removeEventListener("online",tentar);
  },[estado]);
  return {estado,tentar};
}
