import { Check } from "lucide-react";
import { Objeto } from "../componentes/Objeto";
import { planos, recursos } from "./planosConfig";
import "./planos.css";

const moeda = new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});

export default function Planos(){
  return <div className="pagina ped-planos">
    <header>
      <h1>Planos de estudo</h1>
      <p>Estamos estudando duas formas de acesso ao Ped Questões. Durante os testes, você pode treinar sem contratar um plano.</p>
      <a className="botao principal" href="#/treinar">Treinar agora</a>
    </header>
    <div className="ped-planos__opcoes">
      {planos.map(({titulo,icone,descricao,totalCentavos,condicoes})=>{
        const valor = totalCentavos !== null && Number.isSafeInteger(totalCentavos) && totalCentavos > 0 && condicoes?.trim()
          ? moeda.format(totalCentavos/100) : null;
        return <article key={titulo}>
          <h2><Objeto id={icone}/>{titulo}</h2>
          <p>{descricao}</p>
          <ul>{recursos.map(r=><li key={r}><Check size={18} aria-hidden="true"/>{r}</li>)}</ul>
          <strong>{valor ? "Total de "+valor : "Valores em definição"}</strong>
          {valor && <p>{condicoes}</p>}
          <button className="botao" disabled type="button" aria-describedby="aviso-planos">Assinar</button>
        </article>;
      })}
    </div>
    <p id="aviso-planos">As assinaturas ainda não estão disponíveis. Nenhum pagamento será solicitado.</p>
  </div>;
}
