import { CapaInvestiga } from "../investiga/Capa";
import {DOSES_LIBERADAS} from "../calculadoras/liberacao";
import {Nuvem} from "../componentes/Nuvem";


export function Calculadoras(){
  return <div className="pagina calc-inicio">
    {DOSES_LIBERADAS && <><a className="botao" href="#/calculadoras/eletrolitos">Mesa de eletrólitos</a><a className="botao" href="#/calculadoras/doses">Doses pediátricas</a></>}
    <Nuvem/>
    {__INVESTIGA_PED__ && <a className="botao" style={{marginBlock:20}} href="#/investiga"><CapaInvestiga/> Investiga</a>}
  </div>;
}
