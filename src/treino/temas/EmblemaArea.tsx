/**
 * O brinquedo ilustrado de cada área (folha src/arte/turma/areas.webp, 4 x 4 casas, nesta ordem).
 * Área sem desenho na folha (hoje só "Ética e proteção da criança") ganha um disco liso na cor dela.
 * É enfeite: o nome da área está sempre escrito ao lado. O tamanho vem do CSS de quem usa.
 */
const ORDEM=["Neonatologia","Infectologia","Respiratório","Crescimento e nutrição","Imunizações","Emergências","Adolescência",
  "Cardiologia","Gastroenterologia","Neurologia","Hemato-oncologia","Endocrinologia","Nefrologia","Outros temas"];
const SEM_DESENHO=["Ética e proteção da criança"];

export function EmblemaArea({area}:{area:string}){
  if(SEM_DESENHO.includes(area)) return <span className="tq-emblema tq-emblema--liso" aria-hidden="true"/>;
  const i=ORDEM.indexOf(area), n=i<0?13:i;
  return <span className="tq-emblema" aria-hidden="true" style={{backgroundPosition:(n%4)*100/3+"% "+Math.floor(n/4)*100/3+"%"}}/>;
}
