import {useEffect,useState} from "react";
import {Animado} from "./Animado";
import {useTurma} from "./Turma";
import "./esperaTurma.css";

/** Como em EsperaPixel do Orto, a cena não pisca nas transições rápidas e nunca segura a próxima página. */
export function EsperaTurma({children,compacta=false}:{children:string;compacta?:boolean}){
  const {guia}=useTurma();
  const [visivel,mostrar]=useState(false);
  useEffect(()=>{
    const timer=window.setTimeout(()=>mostrar(true),250);
    return ()=>window.clearTimeout(timer);
  },[]);
  return <div className={"et-espera"+(compacta?" et-espera--curta":"")} role="status">
    <span className="et-rotulo">{children}</span>
    {visivel&&<div className="et-cena" aria-hidden="true">
      <Animado compacto personagem={guia} acao={guia==="gigi"?"aceno":"pensa"} tamanho="100%"/>
    </div>}
  </div>;
}
