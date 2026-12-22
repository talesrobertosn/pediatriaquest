import {ArrowRight} from "lucide-react";
import {ferramentas} from "../../nucleo/catalogo";
import {Objeto} from "../componentes/Objeto";
import {Personagem} from "../componentes/Personagem";
import {useTurma} from "../componentes/Turma";
import type {Questao} from "../treino/tipos";
import {AteAProva,Banners,Cabeca,CartaoCronograma,Estante,MaisCobrados,QuadroTurma} from "./Comuns";
import {usarCatalogo,numerosDoAcervo} from "./dados";

const passos=[
  {objeto:"treinar",titulo:"Questões de provas oficiais",texto:"As provas do TEP, edição por edição, com o gabarito da banca. Os comentários estão em preparo."},
  {objeto:"livro",titulo:"Revisão no dia certo",texto:"Errou, a questão volta logo. Acertou com certeza, só bem mais tarde."},
  {objeto:"cronograma",titulo:"Cronograma até a prova",texto:"A lista de cada dia, com as suas folgas e o tempo que você tem."},
  {objeto:"desempenho",titulo:"Seu desempenho por tema",texto:"Onde você acerta, onde erra e o que treinar a seguir."},
];

/** As seções da vitrine do visitante, abaixo do quarto e da questão de amostra. */
export default function Vitrine({questoes}:{questoes:Questao[]|null}){
  const provas=usarCatalogo();
  const {guia}=useTurma();
  const n=provas?numerosDoAcervo(provas):null;
  return <>
      <section className="ini-nivel ini-acervo" aria-label="O que há no acervo">
        <p className="ini-rotulo">No acervo</p>
        <dl className="ini-acervo__numeros" aria-busy={!n}>
          <div><dt>edições do TEP{n?", de "+n.de+" a "+n.ate:""}</dt><dd>{n?n.edicoesTep:"…"}</dd></div>
          <div><dt>calculadoras em teste</dt><dd>{ferramentas.length}</dd></div>
        </dl>
        <ul className="ini-acervo__provas" aria-label="Provas no acervo">
          {n?n.grupos.map(g=><li key={g.nome}>{g.nome}</li>):<li aria-hidden="true">&nbsp;</li>}
        </ul>
      </section>

    <section className="ini-nivel ini-metodo" aria-labelledby="ini-metodo-titulo">
      <Cabeca id="ini-metodo-titulo" centro titulo="O que o Ped Questões faz por você" texto="Do primeiro enunciado ao dia da prova, o estudo segue um caminho só."/>
      <ol className="ini-jornada">
        {passos.map((p,i)=><li key={p.titulo}>
          <span className="ini-jornada__marco" aria-hidden="true"><Objeto id={p.objeto}/><b>{i+1}</b></span>
          <h3>{p.titulo}</h3>
          <p>{p.texto}</p>
        </li>)}
      </ol>
      <p className="ini-metodo__nota">O Ped Questões está em fase de teste. <a href="#/planos">Conheça os planos em estudo</a>.</p>
    </section>

    <section className="ini-nivel" aria-labelledby="ini-dentro-titulo">
      <Cabeca id="ini-dentro-titulo" titulo="Por dentro do site"/>
      <Banners/>
      <div className="ini-galeria">
        <Estante/>
        <QuadroTurma/>
      </div>
      <MaisCobrados questoes={questoes}/>
    </section>

    <section className="ini-nivel" aria-labelledby="ini-plano-titulo">
      <Cabeca id="ini-plano-titulo" titulo="Um plano até a prova"/>
      <CartaoCronograma/>
      <AteAProva/>
    </section>

    <section className="ini-nivel ini-convite" aria-labelledby="ini-convite-titulo">
      <Personagem quem={guia} movimento="aceno" tamanho={120} quieto/>
      <div>
        <h2 id="ini-convite-titulo">Comece pela primeira questão.</h2>
        <p>Escolha uma prova ou um tema e responda. A revisão e o cronograma se organizam a partir das suas respostas.</p>
      </div>
      <a className="botao principal" href="#/treinar">Treinar questões <ArrowRight size={18} aria-hidden="true"/></a>
    </section>

    <section className="ini-nivel ini-sobre" aria-labelledby="ini-sobre-titulo">
      <h2 id="ini-sobre-titulo">Ped Questões: questões de pediatria para o TEP</h2>
      <p>O Ped Questões reúne provas do Título de Especialista em Pediatria e outras provas de pediatria{n?<>, com o TEP de {n.de} a {n.ate}</>:null}.
        Estude por prova ou por tema, revise o que errou e acompanhe o seu desempenho. As {ferramentas.length} calculadoras e os resumos ainda aguardam revisão clínica.</p>
      <nav aria-label="Conheça o acervo e organize o estudo">
        <h3>Páginas por assunto</h3>
        <ul>
          <li><a href="#/treinar/provas">Treinar por prova</a></li>
          <li><a href="#/temas">Temas que mais caem</a></li>
          <li><a href="#/resumos">Resumos do TEP</a></li>
          <li><a href="#/cronograma">Cronograma</a></li>
          <li><a href="#/calculadoras">Calculadoras</a></li>
          <li><a href="#/sobre">O projeto</a></li>
          <li><a href="#/creditos">Créditos</a></li>
        </ul>
      </nav>
    </section>
  </>;
}
