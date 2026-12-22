import {corDaArea,emblemaDaArea} from "./areas";

/**
 * O brinquedo ilustrado de cada área (folha src/arte/turma/areas.webp, 4 x 4 casas, nesta ordem).
 * Área sem desenho na folha (hoje só "Ética e proteção da criança") ganha um disco liso na cor dela.
 * É enfeite: o nome da área está sempre escrito ao lado. O tamanho vem do CSS de quem usa.
 */
const SEM_DESENHO=["Ética e proteção da criança"];

export function EmblemaArea({area}:{area:string}){
  if(SEM_DESENHO.includes(area)) return <span className="tq-emblema tq-emblema--liso" style={{backgroundColor:corDaArea(area)}} aria-hidden="true"/>;
  const n=emblemaDaArea(area);
  return <span className="tq-emblema" aria-hidden="true" style={{backgroundPosition:(n%4)*100/3+"% "+Math.floor(n/4)*100/3+"%"}}/>;
}
