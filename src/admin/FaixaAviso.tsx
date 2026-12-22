import {tons,valido,type Aviso} from "./avisos";
import "./faixa.css";

export function FaixaAviso({aviso,previa=false,dispensar}:{aviso:Aviso;previa?:boolean;dispensar?:()=>void}){
  if(!previa&&!valido(aviso))return null;
  return <div className={"ped-comunicado ped-comunicado-"+aviso.tom}>
    <b>{tons[aviso.tom]}</b>{" "}{aviso.texto.trim()||"O texto do aviso aparece aqui."}{" "}
    {aviso.destino&&(previa?<u>{aviso.rotulo?.trim()||"Ver agora"}</u>:<a href={aviso.destino}>{aviso.rotulo}</a>)}
    {dispensar&&<button type="button" onClick={dispensar}>Fechar aviso</button>}
  </div>;
}
