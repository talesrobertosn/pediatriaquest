import {Brisa} from "../../componentes/Brisa";
import {Ator} from "../../componentes/Quarto";
import {proprias} from "../../componentes/Animado";
import {useTurma} from "../../componentes/Turma";
import dia from "../../arte/casa/estacao-dia.webp";
import noite from "../../arte/casa/estacao-noite.webp";
import {VITRINE_MAXIMO,type Item} from "./album";
import {Medalha} from "./Medalha";
import "./sala.css";

export function SalaDaTurma({ganhos,vitrine,editar}:{ganhos:Item[];vitrine:number[];editar:()=>void}){
  const {escuro,pausa}=useTurma();
  const mural=vitrine.length
    ? vitrine.flatMap(id=>ganhos.filter(e=>e.id===id))
    : [...ganhos].sort((a,b)=>(b.em??0)-(a.em??0)).slice(0,VITRINE_MAXIMO);
  const legenda=mural.length
    ? (vitrine.length?"Na vitrine":"Conquistas recentes")+": "+mural.map(e=>e.nome).join(", ")+"."
    : "Responda à primeira questão para ganhar um emblema.";
  return <section className="estacao" aria-label="Sala da Turma">
    <div className="quarto-turma estacao-cena" data-noite={escuro} data-pausa={pausa}>
      <img className="estacao-pintura" src={escuro?noite:dia} alt="Sala de leitura na antiga estação de trem" width="1360" height="765" decoding="async" loading="lazy"/>
      <Brisa tipo="po"/><span className="estacao-luz" aria-hidden="true"/>
      <button type="button" className="estacao-mural" onClick={editar} aria-label="Escolher emblemas para o mural" aria-haspopup="dialog">
        {mural.length?mural.map(e=><Medalha key={e.id} id={e.id} tamanho={80}/>):<span aria-hidden="true">+</span>}
      </button>
      {(["gigi","pepe","tata"] as const).map(quem=>
        <Ator key={quem} quem={quem} pausa={pausa} pose={proprias[quem]} vitrine/>)}
    </div>
    <h2>Sala da Turma</h2>
    <p>{legenda} Toque na turma para conversar.</p>
  </section>;
}
