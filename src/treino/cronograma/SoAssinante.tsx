import {CorteConta} from "../../componentes/ConviteConta";
import {PreviaCronograma} from "../../vendas/PreviaCronograma";
import {useTurma} from "../../componentes/Turma";
import {CenaTopo} from "./Formulario";
import {planoMontado} from "../ritmo";
import "../cronograma.css";
import "../../paginas/planos.css";

/**
 * O cronograma para quem tem conta grátis: a montagem de exemplo da página de planos, que não guarda nada, e o convite.
 * Não usa a página modelo do visitante (modelo/gaveta.ts) de propósito: com a conta aberta, o plano inventado poderia ir
 * para a cópia da conta. O plano que a pessoa já montou continua guardado e volta quando ela assinar.
 */
export default function SoAssinante(){
  const {escuro}=useTurma();
  return <div className="cg cg-aberto">
    <section className="cg-topo cg-topo--form"><CenaTopo escuro={escuro} pose="marca"/><div className="cg-topo__texto">
      <p className="cg-topo__selo">Veja como funciona</p>
      <h1>Cronograma até a prova</h1>
      <p className="cg-topo__sub">{planoMontado()?"O cronograma que você montou continua guardado e volta como estava quando você assinar.":"Escolha quantas questões cabem no seu dia e veja como o tempo se divide até a prova."}</p></div></section>
    <div className="vd vd-solta"><PreviaCronograma semBotao/></div>
    <CorteConta motivo="cronograma"/>
  </div>;
}
