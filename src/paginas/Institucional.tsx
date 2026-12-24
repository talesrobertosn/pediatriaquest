import Contato from "../suporte/Contato";
import Privacidade from "./Privacidade";
import Termos from "./Termos";

export default function Institucional({pagina}:{pagina:"termos"|"privacidade"|"contato"}){
  return pagina==="contato"?<Contato/>:pagina==="termos"?<Termos/>:<Privacidade/>;
}
