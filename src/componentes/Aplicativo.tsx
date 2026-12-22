import { useEffect, useState } from "react";
import "./aplicativo.css";

type Convite = Event & {prompt(): Promise<void>};
const chave="ped-aplicativo";
function podeConvidar(){
  try{
    const anterior=localStorage.getItem(chave);
    if(!anterior)localStorage.setItem(chave,"visitou");
    return anterior==="visitou";
  }catch{return false}
}

// Uma visita por abertura do documento, mesmo com remontagem ou troca de rota.
const oferecer=import.meta.env.PROD && podeConvidar();
const instalado=()=>matchMedia("(display-mode: standalone)").matches||
  (navigator as Navigator & {standalone?:boolean}).standalone;
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);

function observarVersao(avisar:(versao:ServiceWorker)=>void){
  const servico=navigator.serviceWorker;
  const base=import.meta.env.BASE_URL;
  const controle=new AbortController();
  const {signal}=controle;
  servico.register(base+"ped-offline.js",{scope:base,updateViaCache:"none"}).then(registro=>{
    if(signal.aborted)return;
    function verificar(){
      if(registro.waiting&&registro.active)avisar(registro.waiting);
    }
    function acompanhar(){
      registro.installing?.addEventListener("statechange",verificar,{signal});
      verificar();
    }
    acompanhar();
    registro.addEventListener("updatefound",acompanhar,{signal});
    let ultima=Date.now();
    document.addEventListener("visibilitychange",()=>{
      if(!document.hidden&&Date.now()-ultima>3600000){
        ultima=Date.now();
        void registro.update().catch(()=>undefined);
      }
    },{signal});
  }).catch(()=>undefined);
  return ()=>controle.abort();
}

export function Aplicativo({pagina}:{pagina?:string}){
  const [versao,avisar]=useState<ServiceWorker>();
  const [convite,guardar]=useState<Convite>();
  const [oculto,ocultar]=useState(!oferecer||!!instalado());
  useEffect(()=>{
    const receber=(e:Event)=>{e.preventDefault();guardar(e as Convite)};
    const concluir=()=>ocultar(true);
    window.addEventListener("beforeinstallprompt",receber);
    window.addEventListener("appinstalled",concluir);
    const parar="serviceWorker" in navigator?observarVersao(avisar):undefined;
    return ()=>{
      parar?.();
      window.removeEventListener("beforeinstallprompt",receber);
      window.removeEventListener("appinstalled",concluir);
    };
  },[]);
  function atualizar(){
    if(versao?.state!=="installed")return location.reload();
    navigator.serviceWorker.addEventListener("controllerchange",()=>location.reload(),{once:true});
    versao.postMessage("atualizar");
  }
  function dispensar(){
    ocultar(true);
    try{localStorage.setItem(chave,"dispensou")}catch{/* Vale nesta abertura. */}
  }
  if(["admin","sessao","questao","simulado-nacional","conta"].includes(pagina??""))return null;
  if(versao)return <aside className="ped-app" aria-label="Atualização">
    <span role="status">Há uma nova versão do Ped Questões.</span>
    <button onClick={atualizar}>Atualizar</button>
  </aside>;
  if(pagina||oculto||(!convite&&!ios()))return null;
  return <aside className="ped-app" aria-label="Instalar Ped Questões">
    <img src={import.meta.env.BASE_URL+"gigi-q-192.png"} alt="" decoding="async" loading="lazy" width="40" height="40"/>
    <span>{convite?"Abra o Ped Questões pela tela de início.":<>Para instalar, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.</>}</span>
    <div>
      {convite&&<button onClick={()=>{void convite.prompt().catch(()=>undefined);guardar(undefined)}}>Instalar</button>}
      <button className="dispensar" onClick={dispensar}>Não mostrar mais</button>
    </div>
  </aside>;
}
