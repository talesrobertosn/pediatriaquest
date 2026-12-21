import { ferramentas } from "../../nucleo/registro";
import { Personagem } from "../componentes/Personagem";
import { secoes } from "../secoes";

const destaques = ["hidratacao-manutencao", "apgar", "pecarn-menor-2", "taxa-infusao-glicose"];

export const Inicio = () => (
  <>
    <section className="heroi">
      <div>
        <h1>Pediatria para a prova e para o plantão.</h1>
        <p className="lide">
          Questões oficiais comentadas, revisão no dia certo e cronograma até a prova. E os escores e as contas do plantão na palma da mão.
        </p>
        <div className="acoes">
          <a className="botao principal" href="#/calculadoras">Abrir as calculadoras</a>
          <a className="botao" href="#/sobre">Ver em que pé está</a>
        </div>
        <p className="nota">Site em construção. Hoje funcionam as calculadoras; o banco de questões vem em seguida.</p>
      </div>
      <div className="turma-viva" role="img" aria-label="A Turma do Ped Questões: Gigi, a girafa; Pepê, o bebê; e Tatá, o tatu-bola.">
        <Personagem quem="gigi" roteiro={["orelhas", "oculos", "curiosa", "festa"]} tamanho={230} />
        <Personagem quem="pepe" roteiro={["aceno", "palmas", "esconde", "festa"]} tamanho={230} />
        <Personagem quem="tata" roteiro={["farejo", "passos", "bola", "festa"]} tamanho={230} />
      </div>
    </section>

    <section className="bloco">
      <h2>Uso no plantão</h2>
      <div className="grade">
        {destaques.map((id) => {
          const f = ferramentas.find((x) => x.id === id);
          if (!f) return null;
          return (
            <a className="cartao" key={f.id} href={"#/calculadoras/" + f.id}>
              <span className="etiqueta">{f.grupo}</span>
              <h3>{f.nome}</h3>
              <p>{f.descricao}</p>
            </a>
          );
        })}
      </div>
      <p><a href="#/calculadoras">Ver as {ferramentas.length} calculadoras</a></p>
    </section>

    <section className="bloco">
      <h2>O que vem a seguir</h2>
      <ul className="lista-falta">
        {secoes.filter((s) => !s.pronto).map((s) => (
          <li key={s.id}>
            <a href={"#/" + s.id}>{s.nome}</a>
            <span>{s.resumo}</span>
          </li>
        ))}
      </ul>
    </section>
  </>
);
