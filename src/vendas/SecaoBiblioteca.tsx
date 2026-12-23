import {useEffect,useState} from "react";
import {ArrowRight,Check} from "lucide-react";
import capa from "../arte/capas/adolescencia.webp";
import lombadas from "../arte/turma/lombadas.webp";
import {biblioteca,type ResumoBiblioteca} from "../inicio/dados";
import {usarProximidade} from "../inicio/usarProximidade";
import {trecho} from "./temas";

const como=[
  ["Primeiro, as provas","Antes do texto, lemos o que o TEP já perguntou sobre o tema e onde a questão costuma confundir."],
  ["Depois, o texto na ordem do que cai","O que a prova mais cobra vem com mais profundidade, sem cortar o fundamento que explica o porquê."],
  ["No meio do texto, a prova","Os quadros “Na prova” dizem o que procurar no enunciado. As afirmações trazem o livro ou o documento usado."]
];
const usar=[
  ["Leia antes das questões.","No cronograma, os resumos dos temas do dia aparecem antes do treino."],
  ["Errou, volte ao tema.","Do comentário você chega ao resumo, quando ele existe, e retoma o treino."],
  ["Leia do seu jeito.","Marque trechos, faça anotações e continue de onde parou."]
];

/** A biblioteca, como na página do Orto (SecaoBiblioteca.tsx): três passos e, ao lado, um trecho real no papel. */
export function SecaoBiblioteca(){
  const {alvo,perto}=usarProximidade();
  const [resumos,definir]=useState<ResumoBiblioteca[]>([]);
  useEffect(()=>{if(!perto)return;let vivo=true;biblioteca().then(l=>{if(vivo)definir(l)},()=>{});return ()=>{vivo=false}},[perto]);
  return <section ref={alvo} className="vd-secao vd-bib" aria-labelledby="vd-titulo-bib">
    <header className="vd-cabeca" data-revelar><p className="vd-sobre">Biblioteca de resumos</p>
      <h2 id="vd-titulo-bib">O livro de referência, <em>na ordem em que a prova cobra.</em></h2>
      <p>Resumos escritos a partir do que o TEP já perguntou, com os livros citados. Você lê sabendo o que procurar.</p></header>
    <div className="vd-bib__grade">
      <ol className="vd-bib__passos">{como.map(([titulo,texto],i)=><li key={titulo} data-revelar><span className="px-numero" aria-hidden="true">{i+1}</span><div><h3>{titulo}</h3><p>{texto}</p></div></li>)}</ol>
      <a className="vd-bib__cartao" href={"#/resumos/"+trecho.id} data-revelar>
        <span className="vd-bib__fonte"><img src={capa} alt="" width={52} height={52} loading="lazy" decoding="async"/>{trecho.fonte}</span>
        <span className="vd-bib__texto">{trecho.texto}</span>
        <span className="vd-bib__questao"><span className="vd-bib__selo">Na prova</span><span className="vd-bib__conceito">{trecho.naProva[0].toUpperCase()+trecho.naProva.slice(1)}</span></span>
        <span className="vd-bib__legenda">Trecho real do resumo. <b>Ler o resumo <ArrowRight size={13} aria-hidden="true"/></b></span>
      </a>
    </div>
    <div className="vd-bib__estudo" data-revelar>
      <div><h3>Como usar para estudar</h3>
        <ul className="vd-lista">{usar.map(([titulo,texto])=><li key={titulo}><Check size={16} aria-hidden="true"/><span><strong>{titulo}</strong> {texto}</span></li>)}</ul>
        <p className="vd-nota">Material de estudo, ainda em revisão pela pediatra. Não use para orientar atendimento.</p></div>
      <div className="vd-bib__estante">
        <img className="vd-bib__lombadas" src={lombadas} alt="" width={1248} height={512} loading="lazy" decoding="async"/>
        <p className="vd-bib__estante-titulo">Já na estante</p>
        {resumos.length>0&&<ul>{resumos.slice(0,6).map(r=><li key={r.id}><a href={"#/resumos/"+encodeURIComponent(r.id)}><i aria-hidden="true"/><span>{r.titulo}</span><small>~{r.minutos} min</small></a></li>)}</ul>}
        <a className="vd-link vd-bib__todos" href="#/resumos">Ver a estante inteira <ArrowRight size={14} aria-hidden="true"/></a>
      </div>
    </div>
  </section>;
}
