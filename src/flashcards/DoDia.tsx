import {useMemo} from "react";
import type {Questao} from "../treino/tipos";
import {sugestoesDoDia} from "./fila";
import {useIndice} from "./baralhos";
import {useProgresso} from "./progresso";
import "./flashcards.css";

/** No Cronograma: os baralhos dos subtemas das questões do dia, com o que há para hoje. Sem baralho, não aparece nada. */
export function FlashcardsDoDia({ ids, porId, agora }: { agora:number; ids: string[]; porId: Map<string, Questao> }) {
  const { valor: baralhos } = useIndice();
  const progresso = useProgresso();
  const itens = useMemo(() => {
    const temas = new Set(ids.map(id => porId.get(id)).map(q => q && q.tema + "\n" + q.subtema));
    const relacionados=(baralhos??[]).filter(b=>temas.has(b.area+"\n"+b.subtema));
    return sugestoesDoDia(relacionados,progresso,agora);
  }, [baralhos, progresso, ids, porId, agora]);
  if (!itens.length) return null;
  return <p className="fl-atalho cg-nota"><strong>Flashcards sugeridos para hoje</strong>
    {itens.map(({baralho:b,rever,novos})=><a key={b.caminho} className="cg-link" href={"#/flashcards/estudar/"+b.caminho}>
      {b.subtema} ({[rever && rever+" para rever",novos && novos+(novos===1?" novo":" novos")].filter(Boolean).join(", ")})
    </a>)}
    <small>Os cartões são opcionais e ficam fora da meta de questões.</small>
  </p>;
}
