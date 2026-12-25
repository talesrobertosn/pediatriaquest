import {cartao} from "../componentes/pinturas";
import {useState} from "react";
import {ArrowRight,ChevronLeft,ChevronRight} from "lucide-react";
import {ehPrograma,listaProgramas,programas,urlR4,type Programa} from "../treino/programasR4";

const artes=import.meta.glob<string>("../arte/r4/*.webp",{eager:true,import:"default"});
const areas:Programa[]=listaProgramas.filter(id=>id!=="geral");

/** R4 na venda: uma especialidade por vez, com uma arte só, grande. */
export function SeletorR4(){
  const [area,mudar]=useState<Programa>("neonatologia");
  const ir=(passo:number)=>mudar(areas[(areas.indexOf(area)+passo+areas.length)%areas.length]);
  return <div className="vd-r4" role="group" aria-label="Residência R4 por especialidade" data-revelar>
    <img key={area} {...cartao(artes,`../arte/r4/${area}.webp`,1050)} alt="" width="900" height="600" loading="lazy" decoding="async"/>
    <div className="vd-r4__escolha">
      <label>Especialidade do R4<select value={area} onChange={e=>{if(ehPrograma(e.target.value))mudar(e.target.value)}}>
        {areas.map(id=><option key={id} value={id}>{programas[id]}</option>)}</select></label>
      <button type="button" aria-label="Especialidade anterior" onClick={()=>ir(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>
      <button type="button" aria-label="Próxima especialidade" onClick={()=>ir(1)}><ChevronRight size={20} aria-hidden="true"/></button>
    </div>
    <div aria-live="polite"><h3>{programas[area]}</h3><p>As provas de pré-requisito em Pediatria para esse programa, separadas das outras.</p></div>
    <a className="botao botao--largo vd-botao-verde" href={urlR4(area)}>Treinar para essa seleção <ArrowRight size={16} aria-hidden="true"/></a>
  </div>;
}
