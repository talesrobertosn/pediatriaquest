import { ferramentas } from "../../nucleo/registro";
import { ConhecaATurma } from "../componentes/ConhecaATurma";
import { secoes } from "../secoes";

export const Sobre = () => (
  <div className="pagina estreita">
    <h1>O projeto</h1>
    <p className="lide">
      O Ped Questões é um banco de questões de pediatria, com ferramentas de plantão, feito pela mesma casa do Orto Questões.
    </p>
    <section className="bloco">
      <h2>Conheça a Turma</h2>
      <ConhecaATurma />
    </section>
    <section className="bloco">
      <h2>O que já funciona</h2>
      <ul>
        <li><a href="#/treinar">Treino por edição do TEP</a> e cadernos de residência.</li>
        <li>{ferramentas.length} calculadoras em português, todas com testes automáticos.</li>
        <li>Modo dia e modo noite, no celular e no computador.</li>
      </ul>
    </section>
    <section className="bloco">
      <h2>O que ainda falta</h2>
      <ul>
        {secoes.filter((s) => !s.pronto).map((s) => (
          <li key={s.id}><strong>{s.nome}:</strong> {s.falta}</li>
        ))}
        <li><strong>Conta e assinatura:</strong> ainda não existem.</li>
      </ul>
    </section>
    <section className="bloco">
      <h2>Aviso de uso clínico</h2>
      <p>
        Nenhuma calculadora deste site foi revisada pela pediatra responsável. Enquanto essa revisão não acontecer, o site é só para teste e não deve ser usado com paciente.
      </p>
    </section>
  </div>
);
