import {memo} from "react";
import {createPortal} from "react-dom";
import type {Questao} from "../tipos";

export function linhasDaFolha(questoes:Questao[]){
  return questoes.map((q,i)=>({
    numero:i+1,
    letras:q.prova.tipo==="discursiva"?"":(q.letras??"ABCDEFGHIJKLMNOPQRSTUVWXYZ").slice(0,q.alternativas?.length??q.letras?.length??0)
  }));
}

/** Fora da raiz do aplicativo para imprimir apenas a folha, sem dados da sessão ou correção. */
export const FolhaRespostas=memo(function FolhaRespostas({questoes,titulo}:{questoes:Questao[];titulo:string}){
  return createPortal(<section className="ped-folha-respostas" aria-hidden="true">
    <h1>Ped Questões · Folha de respostas</h1>
    <p>{titulo}</p>
    <p>Nome ______________________________________ Data ____ / ____ / ______</p>
    <p>Siga a numeração da sessão. Nas questões objetivas, marque uma letra. Transfira as respostas para a tela antes de encerrar.</p>
    <div>{linhasDaFolha(questoes).map(({numero,letras})=>
      <div key={numero} className={letras?"":"discursiva"}><b>{numero}</b>
        {letras?[...letras].map(l=><span key={l}>{l}</span>):"Resposta escrita"}
      </div>)}</div>
  </section>,document.body);
});
