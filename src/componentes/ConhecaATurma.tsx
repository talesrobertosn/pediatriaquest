import { useState } from "react";
import { movimentosDe, Personagem, type Quem } from "./Personagem";

const turma: { quem: Quem; nome: string; papel: string }[] = [
  { quem: "pepe", nome: "Pepê", papel: "O bebê. Comemora cada acerto com você." },
  { quem: "gigi", nome: "Gigi", papel: "A girafa de óculos. Gosta de estudar e de explicar." },
  { quem: "tata", nome: "Tatá", papel: "O tatu-bola socorrista. Fica de plantão nas calculadoras." }
];

const Cartao = ({ quem, nome, papel }: { quem: Quem; nome: string; papel: string }) => {
  const movimentos = movimentosDe(quem);
  const [escolhido, setEscolhido] = useState(movimentos[0].id);
  return (
    <article>
      <Personagem quem={quem} movimento={escolhido} tamanho={200} descrever />
      <h3>{nome}</h3>
      <p>{papel}</p>
      <div className="movimentos">
        {movimentos.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === escolhido} onClick={() => setEscolhido(m.id)}>{m.nome}</button>
        ))}
      </div>
    </article>
  );
};

export const ConhecaATurma = () => (
  <div className="conheca">
    {turma.map((t) => <Cartao key={t.quem} {...t} />)}
  </div>
);
