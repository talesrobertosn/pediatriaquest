import {lembrar,Nuvem} from "../componentes/Nuvem";
import { useEffect } from "react";
import { Objeto } from "../componentes/Objeto";
import { ferramentaPorId } from "../../nucleo/registro";
import { FormularioFerramenta } from "../componentes/FormularioFerramenta";
import { NaoEncontrada } from "./NaoEncontrada";

export const Calculadora = ({ id }: { id: string }) => {
  const f = ferramentaPorId(id);
  useEffect(() => {
    if (f) lembrar(f.id);
  }, [f]);
  if (!f) return <NaoEncontrada />;
  return (
    <div className="pagina calc-detalhe">
      <div className="calc-voltar"><a href="#/calculadoras">← Calculadoras</a><span>{f.grupo}</span></div>
      <details className="calc-trocar"><summary>Trocar calculadora</summary><Nuvem atual={id}/></details>
      <div className="calc-titulo"><Objeto id={id}/><h1>{f.nome}</h1></div>
      <p className="publico">{f.publico}</p>
      <p className="calc-desc">{f.descricao}</p>
      <FormularioFerramenta key={f.id} ferramenta={f} />
      <section className="bloco detalhes">
        <h2>Como é calculado</h2>
        {f.metodo && <p>{f.metodo}</p>}
        <p><strong>Cuidado:</strong> {f.cuidado}</p>
        <p className="origem">
          Motor de cálculo: {f.origem.projeto}, licença {f.origem.licenca} (<a href="#/creditos">créditos</a>).
          Revisão clínica: {f.revisao === "aprovada" ? "aprovada" : "pendente"}.
        </p>
      </section>
    </div>
  );
};
