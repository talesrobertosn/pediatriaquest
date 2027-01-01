import type {Questao} from "../tipos";

type Referencia=NonNullable<Questao["referencias"]>[number];

function endereco(valor?:string){
  if(!valor||!/^https?:\/\//i.test(valor))return;
  try{
    const url=new URL(valor);
    if(!url.username&&!url.password)return url.href;
  }catch{ /* Sem destino válido, a referência continua legível. */ }
}

function referencia(r:Referencia){
  if(typeof r==="string")return r;
  const pagina=String(r.pagina??"").trim();
  const linkPagina=endereco(pagina);
  const link=endereco(r.url)??linkPagina;
  const local=/^\d/.test(pagina)?"p. "+pagina:pagina;
  const texto=[r.livro,r.edicao,r.capitulo,linkPagina&&linkPagina===link?"":local]
    .filter(Boolean).join(". ");
  return link?<a href={link} target="_blank" rel="noopener noreferrer">{texto||link} (abre em nova aba)</a>:texto;
}

export function ReferenciasComentario({lista}:{lista:Referencia[]}){
  return <details className="ped-apoio__referencias">
    <summary>Referências · {lista.length}</summary>
    <ol>{lista.map((r,i)=><li key={i}>{referencia(r)}</li>)}</ol>
  </details>;
}
