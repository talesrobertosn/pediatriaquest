import { Objeto } from "../componentes/Objeto";
import { secoes } from "../secoes";

const grupos = ["Estudar", "Plantão", "Acompanhar", "Projeto"] as const;

export const Menu = () => (
  <div className="pagina">
    <h1>Menu</h1>
    {grupos.map((g) => (
      <section className="bloco" key={g}>
        <h2>{g}</h2>
        <div className="grade">
          {secoes.filter((s) => s.grupo === g).map((s) => (
            <a className="cartao" key={s.id} href={"#/" + s.id}>
              <Objeto id={s.id}/><h3>{s.nome}</h3>
              <p>{s.resumo}</p>
              {!s.pronto && <span className="etiqueta suave">Em construção</span>}
            </a>
          ))}
        </div>
      </section>
    ))}
  </div>
);
