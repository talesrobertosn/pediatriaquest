import {DOSES_LIBERADAS} from "../calculadoras/liberacao";
import {Objeto} from "../componentes/Objeto";
import {Nuvem} from "../componentes/Nuvem";
import {Passeio} from "../componentes/Passeio";
import {ferramentas} from "../../nucleo/catalogo";

export function Calculadoras(){
  const grupos=[...new Set(ferramentas.map(f=>f.grupo))];
  return <div className="pagina calc-inicio">
    <div className="calc-abertura">
      <div><span className="etiqueta">Acesso rápido</span><h1>Calculadoras</h1></div>
      <Passeio rota="calculadoras"/>
    </div>
    <a className="botao" href="#/calculadoras/curvas">Curvas de crescimento</a>
    {DOSES_LIBERADAS && <><a className="botao" href="#/calculadoras/eletrolitos">Mesa de eletrólitos</a><a className="botao" href="#/calculadoras/doses">Doses pediátricas</a></>}
    <Nuvem/>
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
