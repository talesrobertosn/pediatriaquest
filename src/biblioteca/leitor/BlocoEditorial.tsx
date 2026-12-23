import {FiguraEditorial} from "../../componentes/FiguraEditorial";
import {TextoEditorial,TextoEmLinha,type AoQuestao} from "../../treino/sessao/TextoEditorial";
import type {Bloco} from "./texto";

const selos:Record<string,string>={confirmado:"Já caiu na prova",clinico:"Clínica",fundamento:"Fundamento"};
const nomes:Record<string,string>={conceito:"Conceito",como:"Como caiu",armadilha:"Armadilha"};

export function BlocoEditorial({bloco:b,acoes}:{bloco:Bloco;acoes:AoQuestao}){
  const e=b.extra;
  if(b.nivel){
    const Titulo=b.nivel===2?"h2":"h3";
    return <Titulo><TextoEmLinha aoQuestao={acoes} texto={b.texto}/>{b.radar&&<small className="lr-radar">{selos[b.radar]}</small>}</Titulo>;
  }
  if(e?.tipo==="figura")return <FiguraEditorial {...e} legenda={b.texto}/>;
  if(e?.tipo==="tabela")return <div className="lr-tabela"><b><TextoEmLinha aoQuestao={acoes} texto={e.titulo}/></b><TextoEditorial aoQuestao={acoes} texto={b.texto}/></div>;
  if(e?.tipo==="questoes"){
    const {central,relacionadas,treino}=e.ids;
    return <section className="lr-questoes" aria-label="Questões desta seção">
      {e.linhas.map(([nome,s],i)=><p key={i}><b>{nomes[nome]}</b> <TextoEmLinha aoQuestao={acoes} texto={s}/></p>)}
      <div>{([["Questão central",central],["Relacionadas",relacionadas],["Ped Simulados",treino]] as const).map(([nome,ids])=>
        ids.some(acoes.existe)&&<button key={nome} type="button" onClick={()=>acoes.abrir(ids.filter(acoes.existe))}>{nome} · {ids.filter(acoes.existe).length}</button>)}</div>
    </section>;
  }
  return <TextoEditorial texto={b.texto} aoQuestao={acoes}/>;
}
