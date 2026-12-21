import { useEffect } from "react";
import { Objeto } from "../componentes/Objeto";
import { ferramentaPorId } from "../../nucleo/registro";
import { FormularioFerramenta } from "../componentes/FormularioFerramenta";
import { NaoEncontrada } from "./NaoEncontrada";

export const Calculadora = ({ id }: { id: string }) => {
  const f = ferramentaPorId(id);
  useEffect(() => {
    if (f) sessionStorage.setItem("ped-ultima", f.id);
  }, [f]);
  if (!f) return <NaoEncontrada />;
  return (
    <div className="pagina estreita">
      <p className="migalha"><a href="#/calculadoras">Calculadoras</a> · {f.grupo}</p>
      <Objeto id={id}/><h1>{f.nome}</h1>
      <p className="publico">{f.publico}</p>
      <p className="lide">{f.descricao}</p>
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
