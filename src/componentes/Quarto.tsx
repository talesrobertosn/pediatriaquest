import { Ambiente, Animado, proprias, type Acao } from "./Animado";
import { useEffect, useState } from "react";
import { useTurma } from "./Turma";
import { Maximize2, Minimize2, Pause, Play } from "lucide-react";
import verticalDia from "../arte/casa/celular-dia.webp";
import verticalNoite from "../arte/casa/celular-noite.webp";
import dia from "../arte/turma/dia.webp";
import noite from "../arte/turma/noite.webp";
import { Personagem, type Quem } from "./Personagem";
import { nomes } from "./Turma";
import "./Quarto.css";

const ordem: Quem[] = ["gigi", "pepe", "tata"];
const acoes:Record<string,Acao>={aceno:"aceno",pensando:"pensa",festa:"comemora"};
const gestos = ["aceno","esconde","pensando","festa","soneca"];
function Ator({ quem, pausa, rodada, vitrine }: { quem: Quem; pausa: boolean; rodada: number; vitrine: boolean }) {
  const { acompanhar } = useTurma();
  const [toque, tocar] = useState(0);
  const [gesto, mostrar] = useState("");
  useEffect(() => {
    if (pausa || !(toque + rodada)) return mostrar("");
    mostrar(gestos[(toque + rodada - 1) % gestos.length]);
    const timer = setTimeout(() => mostrar(""), 2400);
    return () => clearTimeout(timer);
  }, [toque, rodada, pausa]);
  return <button type="button" data-gesto={gesto} className={"ator ator-" + quem} aria-label={nomes[quem] + " • próximo gesto"}
    disabled={vitrine && pausa} onClick={() => { if (!vitrine) acompanhar(quem); if (!pausa) tocar(t => t+1); }}>
    {!pausa && gesto && !acoes[gesto] ?
      <span className="resposta-turma" key={toque+rodada}><Personagem quem={quem} movimento={gesto} quieto/></span> :
      <Animado personagem={quem} tamanho="100%" acao={pausa ? "parado" : acoes[gesto] || proprias[quem]}/>}
  </button>;
}

export function Quarto({vitrine=false}:{vitrine?:boolean}) {
  const {escuro, trocar, pausa, parar} = useTurma();
  const [vertical, ampliar] = useState(false);
  const [rodada, proxima] = useState(0);
  const luz = escuro ? "Ver de dia" : "Ver à noite";
  return (
    <div className={vertical ? "quarto-turma vertical" : "quarto-turma"} role="group" aria-label="Quarto da turma" data-noite={escuro} data-pausa={pausa}>
      <picture><source media="(max-width:600px)" srcSet={verticalDia}/><img className="cenario" src={dia} alt="" width={1168} height={657} decoding="async" {...{fetchpriority:!escuro?"high":"low"}}/></picture>
      <picture><source media="(max-width:600px)" srcSet={verticalNoite}/><img className="cenario lunar" src={noite} alt="" width={1168} height={657} decoding="async" {...{fetchpriority:escuro?"high":"low"}}/></picture>
      <Ambiente/>
      <button type="button" title={luz} aria-label={luz} className="abajur" onClick={trocar} />
      {ordem.map((quem) => <Ator key={quem} quem={quem} pausa={pausa} rodada={rodada} vitrine={vitrine} />)}
      <div className="controle-quarto">
        <button className="ampliar" type="button" aria-label={vertical ? "Recolher quarto" : "Ampliar quarto"} aria-expanded={vertical} onClick={() => ampliar(!vertical)}>
          {vertical ? <Minimize2/> : <Maximize2/>}
        </button>
        <button type="button" aria-label={pausa?"Retomar animações":"Pausar animações"} onClick={()=>parar(!pausa)}>
          {pausa?<Play/>:<Pause/>}
        </button>
        <button type="button" disabled={pausa} aria-label="Outra reação da turma" title="Outra reação da turma" onClick={() => proxima(r => r + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l10-7zM19 5v14"/></svg>
        </button>
      </div>
    </div>
  );
}
