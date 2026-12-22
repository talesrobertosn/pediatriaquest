import {useMemo} from "react";
import type {Questao} from "../treino/tipos";
import {contar,montarFila} from "./fila";
import {useIndice} from "./baralhos";
import {useProgresso} from "./progresso";
import "./flashcards.css";

/** No Cronograma: os baralhos dos subtemas das questões do dia, com o que há para hoje. Sem baralho, não aparece nada. */
export function FlashcardsDoDia({ ids, porId }: { ids: string[]; porId: Map<string, Questao> }) {
  const { valor: baralhos } = useIndice();
  const progresso = useProgresso();
  const itens = useMemo(() => {
    const temas = new Set(ids.map(id => porId.get(id)).map(q => q && q.tema + "\n" + q.subtema));
    return (baralhos ?? []).filter(b => temas.has(b.area + "\n" + b.subtema)).map(b => {
      const { novos, aprender, revisar } = contar(montarFila(b.ids, progresso));
      return { ...b, hoje: novos + aprender + revisar };
    }).filter(b => b.hoje > 0).sort((a, b) => b.hoje - a.hoje).slice(0, 4);
  }, [baralhos, progresso, ids, porId]);
  if (!itens.length) return null;
  return <p className="fl-atalho cg-nota"><strong>Flashcards destes temas</strong>
    {itens.map(b => <a key={b.caminho} className="cg-link" href={"#/flashcards/estudar/" + b.caminho}>{b.subtema} ({b.hoje})</a>)}</p>;
}
