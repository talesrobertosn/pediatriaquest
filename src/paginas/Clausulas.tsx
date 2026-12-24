import {useRef,type ReactNode} from "react";
import {IndicePagina,VoltarAoTopo} from "../componentes/IndicePagina";
import {caixaPronta,endereco} from "./contato";
import "./institucional.css";
import "./condicoes.css";

/** Um item numerado: o número em negrito e o texto logo depois. */
export const I=({n,children}:{n:string;children:ReactNode})=><p><strong>{n}.</strong> {children}</p>;
/** O canal de atendimento nos textos. O e-mail só aparece quando a caixa já recebe mensagens. */
export const Canal=()=>caixaPronta?<><a href="#/contato">Contato</a> ou pelo e-mail <a href={"mailto:"+endereco}>{endereco}</a></>:<a href="#/contato">Contato</a>;
export const Tabela=({nome,colunas,linhas}:{nome:string;colunas:string[];linhas:ReactNode[][]})=><div className="condicoes-tabela" tabIndex={0} role="group" aria-label={nome}><table>
  <thead><tr>{colunas.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
  <tbody>{linhas.map((l,i)=><tr key={i}><th scope="row">{l[0]}</th>{l.slice(1).map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
/** Página de texto longo: título, versão, resumo em linguagem simples, sumário e cláusulas (do Orto, Termos.tsx). */
export function Documento({titulo,versao,resumo,abertura,children}:{titulo:string;versao:ReactNode;resumo:ReactNode;abertura:ReactNode;children:ReactNode}){
  const pagina=useRef<HTMLElement>(null);
  return <article className="pagina estreita institucional condicoes" ref={pagina}>
    <h1>{titulo}</h1>
    {versao}
    {abertura}
    <section className="institucional-bloco" aria-labelledby="doc-resumo">
      <h2 id="doc-resumo">Resumo em linguagem simples</h2>
      <p>O resumo ajuda na leitura e não substitui o texto completo. O que vale são as cláusulas numeradas.</p>
      <ul>{resumo}</ul>
    </section>
    <IndicePagina alvo={pagina} titulo="Sumário"/>
    <VoltarAoTopo/>
    {children}
  </article>;
}
