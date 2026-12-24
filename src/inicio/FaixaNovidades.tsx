import {ArrowRight} from "lucide-react";
import {href} from "../componentes/portal/rotas";
import {Cabeca} from "./Comuns";
import {novidades,novo} from "./novidades";

/** As últimas novidades, em texto: as pinturas ficam com as ferramentas. */
export function FaixaNovidades(){
  return <section className="ini-nivel" aria-labelledby="titulo-novidades">
    <Cabeca id="titulo-novidades" titulo="Novidades"/>
    <ul className="ini-novas">
      {novidades.slice(0,4).map(n=><li key={n.titulo}><a href={href(n.destino)}>
        <small>{n.categoria}{novo(n.data)&&" · novo"}</small>
        <strong>{n.titulo} <ArrowRight size={15} aria-hidden="true"/></strong>
        <span>{n.frase}</span>
      </a></li>)}
    </ul>
  </section>;
}
