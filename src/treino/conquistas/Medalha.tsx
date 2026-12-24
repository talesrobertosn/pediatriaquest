import {Retrato} from "../../componentes/Retrato";
import {cenaDaPose} from "../../componentes/repertorio";
import type {ReactNode} from "react";
import {useTurma} from "../../componentes/Turma";
import type {Quem} from "../../componentes/Personagem";

const artes=import.meta.glob("../../arte/emblemas/*.webp",{eager:true,import:"default"}) as Record<string,string>;
const poses=import.meta.glob("../../arte/turma/{estudando,trofeu,pensando,retrato,festa,soneca,aceno}-*.webp",{eager:true,import:"default"}) as Record<string,string>;

/** Medalha ilustrada de um emblema (arte pronta, em src/arte/emblemas). Bloqueada, fica acinzentada. */
export function Medalha({id,tamanho=72,bloqueada=false,rotulo=""}:{id:number;tamanho?:number;bloqueada?:boolean;rotulo?:string}){
  return <img className={"medalha"+(bloqueada?" medalha--bloqueada":"")} src={artes[`../../arte/emblemas/${String(id).padStart(2,"0")}.webp`]}
    width={tamanho} height={tamanho} alt={rotulo} loading="lazy" decoding="async" draggable={false}/>;
}

/** Pose da turma: acompanha a ficha, os selos e o aviso de conquista. */
export function Pose({quem,pose,tamanho=96}:{quem?:Quem;pose:"estudando"|"trofeu"|"pensando"|"retrato"|"festa"|"soneca"|"aceno";tamanho?:number}){
  const {guia}=useTurma();
  return <Retrato cena={cenaDaPose(pose,quem??guia)} className="pose" src={poses[`../../arte/turma/${pose}-${quem??guia}.webp`]} width={tamanho} height={tamanho} alt="" draggable={false} decoding="async" loading="lazy"/>;
}

export function Barra({valor,meta,rotulo}:{valor:number;meta:number;rotulo:string}){
  const n=(v:number)=>v.toLocaleString("pt-BR");
  return <span className="barra-meta" role="img" aria-label={`${rotulo}: ${n(Math.min(valor,meta))} de ${n(meta)}`}>
    <span><i style={{width:Math.min(100,Math.round(valor/meta*100))+"%"}}/></span><small>{n(Math.min(valor,meta))} / {n(meta)}</small>
  </span>;
}
export const Vazio=({children}:{children:ReactNode})=><p className="vazio-suave">{children}</p>;
