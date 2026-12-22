import type {Questao} from "../tipos";
import type {RegistroQuestao} from "../../estado/revisao";

/** Até dez questões da mesma área: primeiro os erros em aberto, depois as inéditas, depois as demais. */
export function questoesDoTema(questoes:Questao[],tema:string,registros:Record<string,RegistroQuestao>,excluir:ReadonlySet<string>=new Set(),limite=10):string[]{
  const ordem=(q:Questao)=>registros[q.id]?.c===false?0:registros[q.id]?2:1;
  return questoes.filter(q=>q.tema===tema&&(q.prova.tipo==="objetiva"||q.prova.tipo==="simulado")&&!!q.gabarito&&!excluir.has(q.id))
    .sort((a,b)=>ordem(a)-ordem(b)).slice(0,limite).map(q=>q.id);
}
