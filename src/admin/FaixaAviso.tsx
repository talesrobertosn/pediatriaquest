import {tons,valido,type Aviso} from "./avisos";
import "./faixa.css";

export function FaixaAviso({aviso,previa=false}:{aviso:Aviso;previa?:boolean}){
  if(!previa&&!valido(aviso))return null;
  return <div className={"ped-comunicado ped-comunicado-"+aviso.tom}>
    <b>{tons[aviso.tom]}</b>{" "}{aviso.texto.trim()||"O texto do aviso aparece aqui."}{" "}
    {aviso.destino&&(previa?<u>{aviso.rotulo?.trim()||"Ver agora"}</u>:<a href={aviso.destino}>{aviso.rotulo}</a>)}
  </div>;
}
