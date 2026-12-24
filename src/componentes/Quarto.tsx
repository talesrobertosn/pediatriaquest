import {Observatorio,useObservatorio} from "./Observatorio";
import { Ambiente, Animado, proprias, type Acao } from "./Animado";
import { useEffect, useRef, useState } from "react";
import { useTurma } from "./Turma";
import { Maximize2, Minimize2 } from "lucide-react";
import { Personagem, type Quem } from "./Personagem";
import { nomes } from "./Turma";
import { sortear } from "./repertorio";
import "./Quarto.css";

const ordem: Quem[] = ["gigi", "pepe", "tata"];
const acoes:Record<string,Acao>={aceno:"aceno",pensando:"pensa",festa:"comemora",escuta:"escuta",concorda:"concorda",surpresa:"surpresa"};
const gestos = ["aceno","escuta","esconde","concorda","pensando","surpresa","festa","soneca"];
function Ator({ quem, pausa, vitrine }: { quem: Quem; pausa: boolean; vitrine: boolean }) {
  const { acompanhar } = useTurma();
  const anterior = useRef("");
  const [gesto, mostrar] = useState("");
  useEffect(() => {
    if (pausa || !gesto) return mostrar("");
    const timer = setTimeout(() => mostrar(""), 2400);
    return () => clearTimeout(timer);
  }, [gesto, pausa]);
  return <button type="button" data-gesto={gesto} className={"ator ator-" + quem} aria-label={nomes[quem] + " • próximo gesto"}
    disabled={vitrine && pausa} onClick={() => { if (!vitrine) acompanhar(quem); if (!pausa) {
      anterior.current = sortear(gestos, anterior.current);
      mostrar(anterior.current);
    } }}>
    {!pausa && gesto && !acoes[gesto] ?
      <span className="resposta-turma" key={gesto}><Personagem quem={quem} movimento={gesto} quieto/></span> :
      <Animado personagem={quem} tamanho="100%" acao={pausa ? "parado" : acoes[gesto] || proprias[quem]}/>}
  </button>;
}

export function Quarto({vitrine=false,inicio=false}:{vitrine?:boolean;inicio?:boolean}) {
  const {escuro, trocar, pausa} = useTurma();
  const observatorio=useObservatorio(inicio,pausa);
  const [vertical, ampliar] = useState(false);
  const luz = escuro ? "Ver de dia" : "Ver à noite";
  return (
    <div className={vertical ? "quarto-turma vertical" : "quarto-turma"} role="group" aria-label={observatorio?"Observatório da turma":"Quarto da turma"} data-noite={escuro} data-pausa={pausa}>
      {observatorio?<Observatorio escuro={escuro}/>:<Ambiente/>}
      {!observatorio&&<button type="button" title={luz} aria-label={luz} className="abajur" onClick={trocar} />}
      {ordem.map((quem) => <Ator key={quem} quem={quem} pausa={pausa} vitrine={vitrine} />)}
      <div className="controle-quarto">
        <button className="ampliar" type="button" aria-label={vertical ? "Recolher cenário" : "Ampliar cenário"} aria-expanded={vertical} onClick={() => ampliar(!vertical)}>
          {vertical ? <Minimize2/> : <Maximize2/>}
        </button>
      </div>
    </div>
  );
}
