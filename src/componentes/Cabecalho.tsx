import marca from "../arte/marca.webp";
import { Moon, Sun, Pause, Play } from "lucide-react";
import { useTurma, nomes, amigos } from "./Turma";
import { Personagem } from "./Personagem";
import { Navegacao } from "./Navegacao";
import { AcessoConta } from "./AcessoConta";

/** O topo do site, na estrutura do Orto Questões: a marca, os destinos com o Menu e, à direita, as preferências. */
export const Cabecalho = (_: { atual?: string }) => {
  const { escuro, trocar, pausa, parar, guia, acompanhar } = useTurma();
  const luz = escuro ? "Modo dia" : "Modo noite";
  const movimento = pausa ? "Retomar animações" : "Pausar animações";
  return (
    <header className="cabecalho">
      <div className="cabecalho-dentro cabecalho__interno">
        <a className="marca cabecalho__marca" href="#/" aria-label="Ped Questões, página inicial"><img src={marca} alt="" width="900" height="300"/><img className="letras-noite" src={marca} alt="" aria-hidden="true"/></a>
        <Navegacao />
        <div className="preferencias cabecalho__acoes">
          <AcessoConta />
          <button className="escolha" aria-label={"Trocar companhia. Agora com " + nomes[guia]} title={"Trocar companhia • " + nomes[guia]}
            onClick={() => acompanhar(amigos[(amigos.indexOf(guia)+1) % amigos.length])}>
            <Personagem quem={guia} tamanho={36} movimento="retrato" />
          </button>
          <button onClick={() => parar(!pausa)} aria-label={movimento} title={movimento}>{pausa ? <Play/> : <Pause/>}</button>
          <button onClick={trocar} aria-label={luz} title={luz}>{escuro ? <Sun/> : <Moon/>}</button>
        </div>
      </div>
    </header>
  );
};
