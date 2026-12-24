import {Observatorio,useObservatorio} from "./Observatorio";
import { Ambiente, Animado, proprias, type Acao } from "./Animado";
import { useRef, useState } from "react";
import { tocarNaTurma, useGesto } from "./conversa";
import { useTurma } from "./Turma";
import { Maximize2, Minimize2 } from "lucide-react";
import { Personagem, type Quem } from "./Personagem";
import { nomes } from "./Turma";
import "./Quarto.css";

const ordem: Quem[] = ["gigi", "pepe", "tata"];
const acoes:Record<string,Acao>={aceno:"aceno",pensando:"pensa",festa:"comemora",escuta:"escuta",concorda:"concorda",surpresa:"surpresa"};
const convites: Record<Quem,string> = {gigi:"ouvir uma dica",pepe:"ouvir uma brincadeira",tata:"ouvir um resmungo"};
function Ator({ quem, pausa, vitrine }: { quem: Quem; pausa: boolean; vitrine: boolean }) {
  const { acompanhar, sossego } = useTurma();
  const ref = useRef<HTMLButtonElement>(null);
  const gesto = useGesto(ref);
  return <button type="button" ref={ref} data-gesto={gesto} className={"ator ator-" + quem} aria-label={nomes[quem] + ", " + convites[quem]}
    disabled={sossego} onClick={e => { if (!vitrine) acompanhar(quem); void tocarNaTurma(quem, e.currentTarget); }}>
    {!pausa && gesto && !acoes[gesto] ?
      <span className="resposta-turma" key={gesto}><Personagem quem={quem} movimento={gesto} quieto/></span> :
      <Animado personagem={quem} tamanho="100%" acao={pausa ? "parado" : acoes[gesto] || proprias[quem]}/>}
  </button>;
}

export function Quarto({vitrine=false,inicio=false}:{vitrine?:boolean;inicio?:boolean}) {
  const {escuro, trocar, pausa, sossego} = useTurma();
  const observatorio=useObservatorio(inicio,pausa);
  const [vertical, ampliar] = useState(false);
  const luz = escuro ? "Ver de dia" : "Ver à noite";
  return (
    <div className={vertical ? "quarto-turma vertical" : "quarto-turma"} role="group" aria-label={observatorio?"Observatório da turma":"Quarto da turma"} data-noite={escuro} data-pausa={pausa} data-sossego={sossego}>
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
