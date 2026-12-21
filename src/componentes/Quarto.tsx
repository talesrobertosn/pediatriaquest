import { useEffect, useState } from "react";
import { useTurma } from "./Turma";
import { Maximize2, Minimize2 } from "lucide-react";
import verticalDia from "../arte/casa/celular-dia.webp";
import verticalNoite from "../arte/casa/celular-noite.webp";
import dia from "../arte/turma/dia.webp";
import noite from "../arte/turma/noite.webp";
import gigi from "../arte/turma/gigi-quadros.webp";
import pepe from "../arte/turma/pepe-quadros.webp";
import tata from "../arte/turma/tata-quadros.webp";
import roteiros from "../arte/turma/movimentos/animacoes.json";
import "./Quarto.css";

const folhas = { gigi, pepe, tata };
const nomes = { gigi: "Gigi", pepe: "Pepê", tata: "Tatá" };
type Bicho = keyof typeof folhas;
const ordem: Bicho[] = ["gigi", "pepe", "tata"];
function Ator({ quem, pausa, escuro, rodada }: {
  quem: Bicho; pausa: boolean; escuro: boolean; rodada: number
}) {
  const { acompanhar } = useTurma();
  const [toque, tocar] = useState(0);
  const [quadro, mostrar] = useState(0);
  const [acao, nomear] = useState("Em repouso");
  useEffect(() => {
    if (pausa) return;
    const lista = roteiros[quem];
    const indice = ordem.indexOf(quem);
    let tempo: number;
    let vez = 0;
    const tocarCena = () => {
      const inicial = escuro ? [3, 4, 3] : [2, 0, 0];
      const id = toque ? (toque - 1) % lista.length : rodada ? (rodada - 1) % lista.length : inicial[indice];
      const cena = lista[(id + vez) % lista.length];
      nomear(cena.nome);
      let pos = 0;
      function avançar() {
        if (pos < cena.quadros.length) {
          mostrar(cena.quadros[pos]);
          tempo = window.setTimeout(avançar, cena.quadros[pos + 1]);
          pos += 2;
        } else {
          vez++;
          mostrar(0);
          nomear("Em repouso");
          tempo = window.setTimeout(tocarCena, 950 + indice * 360 + Math.random() * 1450);
        }
      }
      avançar();
    };
    mostrar(0);
    tempo = window.setTimeout(tocarCena, toque || rodada ? 0 : 360 + indice * 450);
    return () => window.clearTimeout(tempo);
  }, [escuro, pausa, quem, rodada, toque]);

  return (
    <button type="button" className={"ator ator-" + quem} aria-label={nomes[quem] + " • próximo gesto"}
      title={nomes[quem] + " • " + acao}
      onClick={() => {
        acompanhar(quem);
        if (pausa) mostrar((q) => (q + 1) % 12);
        else tocar((t) => t + 1);
      }}>
      <span className="desenho" style={{
        backgroundImage: "url(" + folhas[quem] + ")",
        backgroundPosition: (quadro % 4) * 100 / 3 + "% " + Math.floor(quadro / 4) * 50 + "%"
      }} />
    </button>
  );
}

export function Quarto() {
  const {escuro, trocar, pausa, parar: pausar} = useTurma();
  const [vertical, ampliar] = useState(false);
  const [rodada, proxima] = useState(0);
  const luz = escuro ? "Ver de dia" : "Ver à noite";
  return (
    <div className={vertical ? "quarto-turma vertical" : "quarto-turma"} role="group" aria-label="Quarto da turma" data-noite={escuro} data-pausa={pausa}>
      <picture>{vertical && <source media="(max-width:600px)" srcSet={verticalDia}/>}<img className="cenario" src={dia} alt="" /></picture>
      <picture>{vertical && <source media="(max-width:600px)" srcSet={verticalNoite}/>}<img className="cenario lunar" src={noite} alt="" /></picture>
      <button type="button" title={luz} aria-label={luz} className="abajur" onClick={trocar} />
      {ordem.map((quem) => <Ator key={quem + rodada} quem={quem} escuro={escuro} pausa={pausa} rodada={rodada} />)}
      <div className="controle-quarto">
        <button className="ampliar" type="button" aria-label={vertical ? "Recolher quarto" : "Ampliar quarto"} aria-expanded={vertical} onClick={() => ampliar(!vertical)}>
          {vertical ? <Minimize2/> : <Maximize2/>}
        </button>
        <button type="button" aria-label="Outra reação da turma" title="Outra reação da turma" onClick={() => { pausar(false); proxima(r => r + 1); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l10-7zM19 5v14"/></svg>
        </button>
      </div>
    </div>
  );
}
