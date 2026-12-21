import { Objeto } from "../componentes/Objeto";
import { useState } from "react";
import { ferramentas } from "../../nucleo/registro";

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const Calculadoras = () => {
  const [busca, setBusca] = useState("");
  const termo = semAcento(busca.trim());
  const visiveis = ferramentas.filter((f) => !termo || semAcento(f.nome + " " + f.grupo + " " + f.descricao).includes(termo));
  const grupos = [...new Set(visiveis.map((f) => f.grupo))];
  return (
    <div className="pagina">
      <h1>Calculadoras</h1>
      <p className="lide">Escores, regras e contas do dia a dia. Sempre abertas, sem cadastro.</p>
      <div className="campo busca">
        <label htmlFor="busca">Buscar calculadora</label>
        <input id="busca" type="search" placeholder="Buscar por nome, tema ou descrição" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
      </div>
      <p className="contagem" aria-live="polite">
        {visiveis.length === 0 ? "Nenhuma calculadora com esse nome." : visiveis.length === 1 ? "1 calculadora" : `${visiveis.length} calculadoras`}
      </p>
      {grupos.map((g) => (
        <section className="bloco" key={g}>
          <h2>{g}</h2>
          <div className="grade">
            {visiveis.filter((f) => f.grupo === g).map((f) => (
              <a className="cartao" key={f.id} href={"#/calculadoras/" + f.id}>
                <Objeto id={f.id}/><h3>{f.nome}</h3>
                <p>{f.descricao}</p>
                <span className="publico">{f.publico}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
