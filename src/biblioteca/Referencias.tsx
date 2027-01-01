import {textoDaReferencia,type Referencia} from "./dados";
import {dadosReferencia} from "../treino/sessao/enderecoReferencia";

function referencia(r:Referencia){
  if(typeof r==="string")return r;
  const {link,pagina,capitulo}=dadosReferencia(r);
  const local=textoDaReferencia({...r,livro:"",pagina,capitulo});
  const rotulo=<><b>{r.livro||link}</b>{local&&", "+local}</>;
  return link?<a href={link} target="_blank" rel="noopener noreferrer">{rotulo} (abre em nova aba)</a>:rotulo;
}

/** As referências de livro de um resumo do padrão novo: obra, edição, capítulo e página, na ordem em que foram lidas. */
export function Referencias({lista,nivel=2}:{lista?:Referencia[];nivel?:number}){
  if(!lista?.length)return null;
  return <section className="te-referencias" aria-label="Referências">
    <div className="te-referencias__titulo" role="heading" aria-level={nivel}>Referências</div>
    <ol>{lista.map((r,i)=><li key={i}>{referencia(r)}</li>)}</ol>
    <p>Todo o texto foi escrito a partir destes capítulos. Quando o livro não tem página impressa, a referência indica volume, seção e capítulo.</p>
  </section>;
}
