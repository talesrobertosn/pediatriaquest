import { Personagem } from "../componentes/Personagem";
import type { Secao } from "../secoes";

export const EmConstrucao = ({ secao }: { secao: Secao }) => (
  <div className="pagina estreita">
    <h1>{secao.nome}</h1>
    <p className="lide">{secao.resumo}</p>
    <div className="aviso-construcao">
      <Personagem quem="tata" movimento="passos" tamanho={160} />
      <h2>Ainda em construção</h2>
      <p>{secao.falta}</p>
      <p><a className="botao" href="#/calculadoras">Enquanto isso, abrir as calculadoras</a></p>
    </div>
  </div>
);
