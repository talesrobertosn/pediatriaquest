import {INTERVALOS,dominada,type RegistroQuestao} from "../../estado/revisao";
import type {Turma} from "../turma";
import {hashTexto} from "./ordemAlternativas";
import type {Confianca} from "./motor";

/** O que a tela diz depois da resposta (do Orto, Resultado em src/componentes/CartaoQuestao.tsx). */
export type Devolutiva={tipo:"acerto"|"erro"|"neutro";rotulo:string;frase:string;detalhe?:string};
const maiuscula=(s:string)=>s[0].toLocaleUpperCase("pt-BR")+s.slice(1);
const ELOGIOS=["Boa","Isso","Muito bem","Mandou bem"];

export function devolutiva({id,nome,certa,gabarito,marcada,turma,discursiva,emBranco,provavel=false,comentada=true}:{
  id:string;nome:string;certa:boolean|null;gabarito?:string;marcada?:string;turma:Turma|null;discursiva:boolean;emBranco:boolean;provavel?:boolean;comentada?:boolean;
}):Devolutiva{
  const chamar=(texto:string)=>nome?nome+", "+texto:maiuscula(texto);
  const chave=provavel?"a resposta provável":"o gabarito";
  const acerto=turma?.acerto??null;
  if(emBranco&&!discursiva) return {tipo:"neutro",rotulo:"Em branco",frase:gabarito?chamar(chave+" é "+gabarito+"."):"Você deixou esta sem resposta."};
  if(discursiva) return certa===null
    ?{tipo:"neutro",rotulo:"Resposta registrada",frase:comentada?chamar("compare a sua resposta com a resposta esperada."):"Sua resposta ficou guardada. A resposta esperada desta questão ainda está em preparo."}
    :certa?{tipo:"acerto",rotulo:"Você acertou",frase:chamar("resposta registrada como acerto.")}
    :{tipo:"erro",rotulo:"Para revisar",frase:chamar("resposta registrada como erro.")};
  if(certa===null) return {tipo:"neutro",rotulo:"Sem nota",frase:"Esta questão está sem gabarito confirmado e não entra no seu desempenho."};
  if(certa){
    // A mesma questão elogia sempre do mesmo jeito: a frase não muda quando a tela se redesenha.
    const elogio=ELOGIOS[hashTexto(id)%ELOGIOS.length]+(nome?", "+nome:"");
    return {tipo:"acerto",rotulo:"Você acertou",
      frase:elogio+", você acertou"+(acerto!==null&&acerto<=40?" uma questão que a maioria erra.":acerto!==null&&acerto<=60?" uma questão que muita gente erra.":"."),
      detalhe:(provavel?"Resposta provável ":"Gabarito ")+gabarito+"."};
  }
  return {tipo:"erro",rotulo:"Para revisar",frase:chamar(chave+" é "+gabarito+"."),
    detalhe:"Você marcou "+marcada+(comentada?": o comentário mostra a diferença.":".")+
      (acerto===null?"":acerto<=40?" A maioria também erra esta.":acerto>=80?" Quase todo mundo acerta esta: vale reler com calma.":"")};
}

/** Quando a questão volta, em uma frase (qz-volta do Orto). */
export function quandoVolta(r:RegistroQuestao|undefined,certa:boolean|null,confianca:Confianca="seguro"):string|null{
  if(certa===null||!r) return null;
  if(!certa) return "Entrou na Revisão de hoje. Leia a explicação e tente de novo em outra sessão.";
  if(dominada(r)) return "Você passou por todas as revisões desta questão. Ela sai da fila.";
  if(confianca==="chute") return "Acerto por chute: ela volta amanhã para você confirmar o raciocínio.";
  if(confianca==="duvida") return "Acerto com dúvida: ela volta antes para reforçar o conceito.";
  const dias=INTERVALOS.seguro[Math.max(0,(r.sequencia??1)-1)];
  return "Acerto seguro registrado. Ela volta em "+dias+" dias.";
}

/** Acertos seguidos nas últimas respostas corrigidas desta sessão. Comemora só no 5 e no 10, como no Orto. */
export function fraseDaSequencia(seguidas:number,nome:string):string|null{
  const inicio=nome?nome+", ":"";
  const texto=seguidas===5?inicio+"cinco seguidas.":seguidas===10?inicio+"dez seguidas. Ritmo de prova.":null;
  return texto&&maiuscula(texto);
}
