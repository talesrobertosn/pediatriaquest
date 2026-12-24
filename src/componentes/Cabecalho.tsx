import marca from "../arte/marca-504.webp";
import { Moon, Sun } from "lucide-react";
import { useTurma } from "./Turma";
import { Navegacao } from "./Navegacao";
import { AcessoConta } from "./AcessoConta";
import { usarMeuAcesso } from "../treino/cota";
import { rotaDoEndereco } from "../rota";

/** O topo do site, na estrutura do Orto Questões: a marca, os destinos com o Menu e, à direita, as preferências. */
export const Cabecalho = (_: { atual?: string }) => {
  const { escuro, trocar } = useTurma();
  // Como no Orto: quem já assina não precisa do convite no topo; o link continua no Menu e no rodapé.
  const assinante = usarMeuAcesso()?.assinante === true;
  const luz = escuro ? "Modo dia" : "Modo noite";
  return (
    <header className="cabecalho">
      <div className="cabecalho-dentro cabecalho__interno">
        <a className="marca cabecalho__marca" href="#/" aria-label="Ped Questões, página inicial"><img src={marca} alt="" width="900" height="300" decoding="async" {...{fetchpriority:"high"}}/><img className="letras-noite" src={marca} alt="" aria-hidden="true" width={900} height={300} decoding="async" {...{fetchpriority:"high"}}/></a>
        <Navegacao />
        <div className="preferencias cabecalho__acoes">
          {!assinante && <a className="cabecalho__planos" href="#/planos" aria-current={/^#\/planos(?:[/?]|$)/.test(rotaDoEndereco()) ? "page" : undefined}>Planos</a>}
          <AcessoConta />
          <button onClick={trocar} aria-label={luz} title={luz}>{escuro ? <Sun/> : <Moon/>}</button>
        </div>
      </div>
    </header>
  );
};
