import {useState,type ReactNode,type SyntheticEvent} from "react";
import "./imagem-recuperavel.css";

/** Só acompanha o foco se a pessoa ainda estiver no controle que vai sair. */
function acompanhar(controle:HTMLElement){
  const figura=controle.closest("figure");
  if(!figura?.contains(document.activeElement))return;
  requestAnimationFrame(()=>{
    if(figura.isConnected&&document.activeElement===document.body)
      figura.querySelector<HTMLElement>("a,button")?.focus({preventScroll:true});
  });
}

/** A troca do controle mantém a legenda e o bloco de leitura. */
export function ImagemRecuperavel({titulo="Figura",children}:{titulo?:string;children:(falhar:(e:SyntheticEvent<HTMLImageElement>)=>void)=>ReactNode}){
  const [falha,definir]=useState(false);
  if(!falha)return children(e=>{acompanhar(e.currentTarget);definir(true)});
  return <div className="imagem-repetir" role="status">
    <p>{titulo} indisponível.</p>
    <button type="button" aria-label={"Tentar carregar "+titulo.toLowerCase()+" de novo"} onClick={e=>{
      acompanhar(e.currentTarget);
      definir(false);
    }}>Tentar de novo</button>
  </div>;
}
