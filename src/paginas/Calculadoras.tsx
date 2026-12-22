import { CapaInvestiga } from "../investiga/Capa";
import {DOSES_LIBERADAS} from "../calculadoras/liberacao";
import {Objeto} from "../componentes/Objeto";
import {Nuvem} from "../componentes/Nuvem";

import {ferramentas} from "../../nucleo/catalogo";

export function Calculadoras(){
  const grupos=[...new Set(ferramentas.map(f=>f.grupo))];
  return <div className="pagina calc-inicio">
    {DOSES_LIBERADAS && <><a className="botao" href="#/calculadoras/eletrolitos">Mesa de eletrólitos</a><a className="botao" href="#/calculadoras/doses">Doses pediátricas</a></>}
    <Nuvem/>
    {__INVESTIGA_PED__ && <a className="botao" style={{marginBlock:20}} href="#/investiga"><CapaInvestiga/> Gigi Investiga</a>}
    <details className="calc-catalogo">
      <summary>Explorar por área e indicação</summary>
      {grupos.map(g=><section className="bloco" key={g}>
        <h2>{g}</h2>
        <div className="grade">{ferramentas.filter(f=>f.grupo===g).map(f=>
          <a className="cartao" key={f.id} href={"#/calculadoras/"+f.id}>
            <Objeto id={f.id}/><h3>{f.nome}</h3><p>{f.descricao}</p><span className="publico">{f.publico}</span>
          </a>)}</div>
      </section>)}
    </details>
  </div>;
}
