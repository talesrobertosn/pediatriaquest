import {milQuestoes} from "../totalQuestoes";
import {listaProgramas} from "../treino/programasR4";
import {numerosDoAcervo,usarCatalogo} from "./dados";

/** O tamanho do acervo, logo abaixo do topo. Os números saem do catálogo. */
export function Acervo(){
  const provas=usarCatalogo();
  const n=provas?numerosDoAcervo(provas):null;
  return <section className="ini-nivel ini-acervo" aria-label="O que há no acervo">
    <dl className="ini-acervo__numeros" aria-busy={!n}>
      <div><dt>questões, com os simulados</dt><dd>+{milQuestoes} mil</dd></div>
      <div><dt>provas anteriores</dt><dd>{n?n.cadernos.toLocaleString("pt-BR"):"…"}</dd></div>
      <div><dt>edições do TEP{n?", de "+n.de+" a "+n.ate:""}</dt><dd>{n?n.edicoesTep:"…"}</dd></div>
      <div><dt>especialidades no R4</dt><dd>{listaProgramas.filter(id=>id!=="geral").length}</dd></div>
    </dl>
  </section>;
}
