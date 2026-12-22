import {useEffect,useState} from "react";
import type {configurarConta} from "../treino/configConta";
import {publicado,type Publicado} from "./avisos";
import {FaixaAviso} from "./FaixaAviso";

declare const __CONTA_PED__:ReturnType<typeof configurarConta>;
const chave="ped:aviso-dispensado:v1";

export default function AvisoSite(){
  const [aviso,exibir]=useState<Publicado>();
  const [fechado,fechar]=useState(()=>{
    try{return localStorage.getItem(chave)}catch{return null}
  });
  useEffect(()=>{
    const conf=__CONTA_PED__;
    if(!conf)return;
    let pedido:AbortController|undefined;
    async function consultar(){
      if(!conf||document.hidden||!navigator.onLine)return;
      pedido?.abort();
      const controle=pedido=new AbortController();
      try{
        const resp=await fetch(conf.url+"/rest/v1/rpc/ped_aviso_atual",{
          method:"POST",headers:{apikey:conf.chave,"Content-Type":"application/json"},body:"{}",
          credentials:"omit",referrerPolicy:"no-referrer",signal:controle.signal
        });
        const a=resp.ok?await resp.json():null;
        if(!controle.signal.aborted)exibir(publicado(a)?a:undefined);
      }catch{if(!controle.signal.aborted)exibir(undefined)}
    }
    function mudou(e:StorageEvent){if(e.key===chave)fechar(e.newValue)}
    void consultar();
    const timer=setInterval(consultar,300000);
    document.addEventListener("visibilitychange",consultar);
    window.addEventListener("online",consultar);
    window.addEventListener("storage",mudou);
    return ()=>{
      pedido?.abort();clearInterval(timer);
      document.removeEventListener("visibilitychange",consultar);
      window.removeEventListener("online",consultar);
      window.removeEventListener("storage",mudou);
    };
  },[]);
  useEffect(()=>{
    if(!aviso?.fim)return;
    let timer:number;
    const fim=Date.parse(aviso.fim);
    function conferir(){
      const restante=fim-Date.now();
      if(restante<=0)exibir(undefined);
      else timer=window.setTimeout(conferir,Math.min(restante,86400000));
    }
    conferir();
    return ()=>clearTimeout(timer);
  },[aviso]);
  if(!aviso||aviso.id===fechado||aviso.fim&&Date.parse(aviso.fim)<=Date.now())return null;
  return <FaixaAviso aviso={aviso} dispensar={()=>{
    fechar(aviso.id);
    try{localStorage.setItem(chave,aviso.id)}catch{/* Dispensado apenas nesta aba. */}
  }}/>;
}
