import { Objeto } from "../componentes/Objeto";
import type { Secao } from "../secoes";

export const EmConstrucao = ({ secao }: { secao: Secao }) => (
  <div className="pagina estreita">
    <h1>{secao.nome}</h1>
    <p className="lide">{secao.resumo}</p>
    <div className="aviso-construcao">
      <Objeto id={secao.id} />
      <h2>Ainda em construção</h2>
      <p>{secao.falta}</p>
      <p><a className="botao" href="#/calculadoras">Abrir calculadoras</a></p>
    </div>
  </div>
);
