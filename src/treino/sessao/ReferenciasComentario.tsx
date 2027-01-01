import {dadosReferencia} from "./enderecoReferencia";
import type {Questao} from "../tipos";

type Referencia=NonNullable<Questao["referencias"]>[number];

function referencia(r:Referencia){
  if(typeof r==="string")return r;
  const {link,pagina,capitulo}=dadosReferencia(r);
  const local=/^\d/.test(pagina)?"p. "+pagina:pagina;
  const texto=[r.livro,r.edicao,capitulo,local]
    .filter(Boolean).join(". ");
  return link?<a href={link} target="_blank" rel="noopener noreferrer">{texto||link} (abre em nova aba)</a>:texto;
}

export function ReferenciasComentario({lista}:{lista:Referencia[]}){
  return <details className="ped-apoio__referencias">
    <summary>Referências · {lista.length}</summary>
    <ol>{lista.map((r,i)=><li key={i}>{referencia(r)}</li>)}</ol>
  </details>;
}
