import etica from "../../arte/turma/etica.webp";
import {emblemaDaArea} from "./areas";

/** Ética tem pintura própria. A caixa da folha original continua reservada a Outros temas. */
export function EmblemaArea({area}:{area:string}){
  const n=emblemaDaArea(area);
  const estilo=area==="Ética e proteção da criança"
    ? {backgroundImage:"url("+etica+")",backgroundSize:"contain",backgroundPosition:"center"}
    : {backgroundPosition:(n%4)*100/3+"% "+Math.floor(n/4)*100/3+"%"};
  return <span className="tq-emblema" aria-hidden="true" style={estilo}/>;
}
