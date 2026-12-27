import type {ReactNode} from "react";
import {ArrowRight} from "lucide-react";
import {ferramentas} from "../../nucleo/catalogo";
import {Objeto} from "../componentes/Objeto";
import {AteAProva,Cabeca,Cena} from "./Comuns";
import {Estante} from "./Estante";
import {Quadros} from "./Quadros";
import {Especialidades} from "./Especialidades";
import {FaixaNovidades} from "./FaixaNovidades";
import {usarCatalogo,numerosDoAcervo} from "./dados";

const passos=[
  {objeto:"treinar",titulo:"Questões de provas oficiais",texto:"TEP, residência R4 e R1, Revalida e concursos, cada prova no seu lugar."},
  {objeto:"livro",titulo:"Revisão no dia certo",texto:"Errou, a questão volta logo. Acertou com certeza, só bem mais tarde."},
  {objeto:"cronograma",titulo:"Cronograma até a prova",texto:"A lista de cada dia, com as suas folgas e o tempo que você tem."},
  {objeto:"desempenho",titulo:"Seu desempenho por tema",texto:"Onde você acerta, onde erra e o que treinar a seguir."},
];

/** As seções da vitrine do visitante, abaixo das ferramentas. */
export default function Vitrine({amostra}:{amostra:ReactNode}){
  const provas=usarCatalogo();
  const n=provas?numerosDoAcervo(provas):null;
  return <>
    <section className="ini-nivel ini-metodo" aria-labelledby="ini-metodo-titulo">
      <Cabeca id="ini-metodo-titulo" centro titulo="O que o Ped Questões faz por você" texto="Do primeiro enunciado ao dia da prova, o estudo segue um caminho só."/>
      <ol className="ini-jornada">
        {passos.map((p,i)=><li key={p.titulo}>
          <span className="ini-jornada__marco" aria-hidden="true"><Objeto id={p.objeto}/><b>{i+1}</b></span>
          <h3>{p.titulo}</h3>
          <p>{p.texto}</p>
        </li>)}
      </ol>
    </section>

    {amostra}
    <Estante/>
    <Quadros/>
    <Especialidades/>
    <AteAProva/>
    <FaixaNovidades/>

    <section className="ini-nivel ini-aberta ini-aberta--virada" aria-labelledby="ini-convite-titulo">
      <Cena lugar="convite"/>
      <div className="ini-aberta__papel">
        <h2 id="ini-convite-titulo">Comece pela primeira questão</h2>
        <p>Escolha uma prova ou um tema e responda. A revisão e o cronograma se organizam a partir das suas respostas.</p>
        <div className="ini-aberta__acoes"><a className="botao principal" href="#/treinar">Treinar questões <ArrowRight size={18} aria-hidden="true"/></a>
          <a className="link-casa" href="#/planos">Conhecer os planos</a></div>
      </div>
    </section>

    <section className="ini-nivel ini-sobre" aria-labelledby="ini-sobre-titulo">
      <h2 id="ini-sobre-titulo">Ped Questões: banco de questões de pediatria para o TEP, a residência e os concursos</h2>
      <p>O Ped Questões reúne provas do Título de Especialista em Pediatria, de residência com pré-requisito (R4), de acesso direto (R1), do Revalida, do Enamed e de concursos para pediatra{n?<>, com o TEP de {n.de} a {n.ate}</>:null}.
        Estude por prova ou por tema, revise o que errou e acompanhe o seu desempenho. As {ferramentas.length} calculadoras ainda aguardam revisão clínica.</p>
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
