import { secoes } from "../secoes";

const grupos = ["Estudar", "Plantão", "Acompanhar", "Projeto"] as const;

export const Rodape = () => (
  <footer className="rodape">
    <div className="rodape-dentro">
      {grupos.map((g) => (
        <div key={g}>
          <h2>{g}</h2>
          <ul>
            {secoes.filter((s) => s.grupo === g).map((s) => (
              <li key={s.id}><a href={"#/" + s.id}>{s.nome}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </div>
    <p className="rodape-legal">
      Ferramentas de apoio ao estudo e ao plantão; não substituem o julgamento clínico. Da mesma casa do Orto Questões.
    </p>
  </footer>
);
