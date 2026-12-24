import { useRef } from "react";
import { IndicePagina, VoltarAoTopo } from "../componentes/IndicePagina";
import { ferramentas } from "../../nucleo/catalogo";
import { ConhecaATurma } from "../componentes/ConhecaATurma";
import { secoes } from "../secoes";

export function Sobre() {
  const pagina = useRef<HTMLDivElement>(null);
    return (
    <div ref={pagina} className="pagina estreita pagina-com-indice">
      <h1>O projeto</h1>
      <p className="lide">
        O Ped Questões é um banco de questões de pediatria, com ferramentas de plantão, feito pela mesma casa do Orto Questões.
      </p>
      <IndicePagina alvo={pagina} />
      <section className="bloco">
        <h2>Conheça a Turma</h2>
        <ConhecaATurma />
      </section>
      <section className="bloco">
        <h2>O que já funciona</h2>
        <ul>
          <li><a href="#/treinar">Treino por edição do TEP</a> e cadernos de residência, Revalida e concursos.</li>
          <li>{ferramentas.length} calculadoras em português, todas com testes automáticos.</li>
          <li><a href="#/atlas">Atlas 3D</a> com anatomia de adulto.</li>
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
          O site é material de estudo. As calculadoras, doses, curvas e resumos podem conter erros e não passaram, um a um, por revisão médica. Não use nenhum deles para decidir a conduta de um paciente. Analise caso a caso e confira na fonte, na bula e no protocolo do serviço. A decisão clínica é sempre do médico que atende.
        </p>
      </section>
      <VoltarAoTopo />
    </div>
  );
}
