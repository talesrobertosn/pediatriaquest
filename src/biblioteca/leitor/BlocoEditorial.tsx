import {FiguraEditorial} from "../../componentes/FiguraEditorial";
import {TextoEditorial,TextoEmLinha} from "../../treino/sessao/TextoEditorial";
import type {Bloco} from "./texto";

const selos:Record<string,string>={confirmado:"Já caiu na prova",clinico:"Clínica",fundamento:"Fundamento"};
const nomes:Record<string,string>={conceito:"Conceito",como:"Como caiu",armadilha:"Armadilha"};

export function BlocoEditorial({bloco:b,abrir}:{bloco:Bloco;abrir:(ids:string[])=>void}){
  const e=b.extra;
  if(b.nivel){
    const Titulo=b.nivel===2?"h2":"h3";
    return <Titulo><TextoEmLinha texto={b.texto}/>{b.radar&&<small className="lr-radar">{selos[b.radar]}</small>}</Titulo>;
  }
  if(e?.tipo==="figura")return <FiguraEditorial {...e} legenda={b.texto}/>;
  if(e?.tipo==="tabela")return <div className="lr-tabela"><b><TextoEmLinha texto={e.titulo}/></b><TextoEditorial texto={b.texto}/></div>;
  if(e?.tipo==="questoes"){
    const {central,relacionadas,treino}=e.ids;
    return <section className="lr-questoes" aria-label="Questões desta seção">
      {e.linhas.map(([nome,s],i)=><p key={i}><b>{nomes[nome]}</b> <TextoEmLinha texto={s}/></p>)}
      <div>{([["Questão central",central],["Relacionadas",relacionadas],["Ped Simulados",treino]] as const).map(([nome,ids])=>
        ids.length>0&&<button key={nome} type="button" onClick={()=>abrir(ids)}>{nome} · {ids.length}</button>)}</div>
    </section>;
  }
  return <TextoEditorial texto={b.texto} aoQuestao={abrir}/>;
}
