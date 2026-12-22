import type {Avaliacao} from "./motor";

const OPCOES:[Avaliacao,string][]=[["certa","Acertei"],["parcial","Acertei em parte"],["errada","Errei"]];
const DEPOIS:Record<Avaliacao,string>={
  certa:"Você marcou que acertou.",
  parcial:"Você marcou que acertou em parte: ela volta antes para revisão.",
  errada:"Você marcou que errou: ela entra na Revisão de hoje."
};
/** Discursiva (do Orto): ninguém corrige por você. Depois de ler a resposta esperada, você diz como foi. */
export function Autoavaliacao({valor,avaliar}:{valor?:Avaliacao;avaliar:(v:Avaliacao)=>void}){
  if(valor) return <p className="ped-aviso" role="status">{DEPOIS[valor]}</p>;
  return <div className="ped-auto" role="group" aria-label="Autoavaliação">
    <strong>Comparando com a resposta esperada, você:</strong>
    <div className="ped-linha">{OPCOES.map(([v,nome])=><button key={v} type="button" onClick={()=>avaliar(v)}>{nome}</button>)}</div>
  </div>;
}
