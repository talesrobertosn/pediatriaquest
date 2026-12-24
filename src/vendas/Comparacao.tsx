import {Check} from "lucide-react";
import {GRATIS} from "../treino/cota";

/** Sem conta, conta grátis e assinante: a divisão por recurso. As travas estão em treino/niveis.ts. */
const linhas:[string,...(string|boolean)[]][]=[
  ["Ler as questões",true,true,true],
  ["Responder, com gabarito e comentário",false,GRATIS.questao+" a cada 24\u00a0horas","Sem limite"],
  ["Revisão, caderno de erros, favoritas e desempenho",false,true,true],
  ["Flashcards","Só a lista",GRATIS.flashcard+" a cada 24\u00a0horas","Sem limite"],
  ["Resumos","Primeira parte","Primeira parte","Inteiros"],
  ["Temas que mais caem","Começo da lista","Começo da lista","Lista inteira"],
  ["Cronograma até a prova","Exemplo","Exemplo",true],
  ["Como a turma respondeu",false,false,true],
  ["Simulado Nacional, quando abrir",false,"Primeira edição","Todas as edições"],
  ["Atlas 3D","Ossos","Ossos e músculos","Todas as camadas"],
  ["Exantemas e vacinas",true,true,true],
  ["Calculadoras em teste, para estudo","Só ver","Curvas e pressão","Todas"]
];
const colunas=["Sem conta","Conta grátis","Assinante"];
const celula=(v:string|boolean)=>typeof v==="string"?v:v?<><Check size={17} aria-hidden="true"/><span className="vd-compara__lido">Sim</span></>:<><span aria-hidden="true">–</span><span className="vd-compara__lido">Não</span></>;

/** Do Orto (Assinatura.tsx, "Gratuito × assinante"), com a coluna de quem ainda não entrou. */
export function Comparacao(){
  return <div className="vd-compara" role="table" aria-labelledby="vd-compara" data-revelar>
    <div className="vd-compara__linha vd-compara__cabeca" role="row">
      <span role="columnheader" className="vd-compara__rotulo">Recurso</span>
      {colunas.map(c=><span key={c} role="columnheader">{c}</span>)}
    </div>
    {linhas.map(([rotulo,...valores])=><div key={rotulo} className="vd-compara__linha" role="row">
      <span role="rowheader" className="vd-compara__rotulo">{rotulo}</span>
      {valores.map((v,i)=><span key={i} role="cell">{celula(v)}</span>)}
    </div>)}
  </div>;
}
