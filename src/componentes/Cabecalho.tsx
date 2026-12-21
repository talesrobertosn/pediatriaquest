import marca from "../arte/marca.webp";
import { Moon, Sun, Pause, Play } from "lucide-react";
import { useTurma, nomes, amigos } from "./Turma";
import { Personagem } from "./Personagem";
import { Navegacao } from "./Navegacao";

export const Cabecalho = ({ atual }: { atual: string }) => {
  const { escuro, trocar, pausa, parar, guia, acompanhar } = useTurma();
  const luz = escuro ? "Modo dia" : "Modo noite";
  const movimento = pausa ? "Retomar animações" : "Pausar animações";
  return (
    <header className="cabecalho">
      <div className="cabecalho-dentro">
        <a className="marca" href="#/"><img src={marca} alt="Ped Questões" /></a>
        <Navegacao atual={atual} />
        <div className="preferencias">
          <button className="escolha" aria-label={"Trocar companhia. Agora com " + nomes[guia]} title={"Trocar companhia • " + nomes[guia]}
            onClick={() => acompanhar(amigos[(amigos.indexOf(guia)+1) % amigos.length])}>
            <Personagem quem={guia} tamanho={36} movimento={guia === "pepe" ? "aceno" : guia === "gigi" ? "oculos" : "farejo"} />
          </button>
          <button onClick={() => parar(!pausa)} aria-label={movimento} title={movimento}>{pausa ? <Play/> : <Pause/>}</button>
          <button onClick={trocar} aria-label={luz} title={luz}>{escuro ? <Sun/> : <Moon/>}</button>
        </div>
      </div>
    </header>
  );
};
