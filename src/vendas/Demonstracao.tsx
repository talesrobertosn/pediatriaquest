import {useEffect,useRef,useState} from "react";
import {BookOpen,Check,RotateCcw,Search,Target,X} from "lucide-react";
import folha from "../arte/novidades/prova.webp";
import {exemplo} from "./exemplo";

/** Responder e ver o comentário. Vive só na tela: não grava tentativa, conta nem endereço. */
export function Demonstracao({nome}:{nome:string}){
  const [marcada,marcar]=useState("");
  const resultado=useRef<HTMLHeadingElement>(null);
  const primeira=useRef<HTMLButtonElement>(null);
  const mexeu=useRef(false);
  useEffect(()=>{
    if(!mexeu.current) return;
    (marcada?resultado:primeira).current?.focus({preventScroll:true});
  },[marcada]);
  const escolher=(letra:string)=>{mexeu.current=true;marcar(letra)};
  const minha=exemplo.opcoes.find(o=>o.letra===marcada);
  const certa=exemplo.opcoes.find(o=>o.letra===exemplo.certa)!;
  const acertou=marcada===exemplo.certa;
  // A alternativa que a pessoa marcou vem primeiro: é a dúvida dela.
  const outras=exemplo.opcoes.filter(o=>o.letra!==exemplo.certa).sort((a,b)=>Number(b.letra===marcada)-Number(a.letra===marcada));
  const [antes,pista,depois]=exemplo.enunciado;
  return <section className="vd-secao vd-demo" id="experimentar" tabIndex={-1} aria-labelledby="vd-demo">
    <header className="vd-cabeca" data-revelar><p className="vd-sobre">O valor está no comentário</p>
      <h2 id="vd-demo">Ficou entre duas alternativas? <em>É aí que o comentário faz diferença.</em></h2>
      <p>Saber que errou é pouco. O comentário mostra o que decidia a questão e por que a sua alternativa parecia certa. {nome?nome+", responda":"Responda"} esta e veja.</p></header>
    <div className="vd-demo__quadro" data-revelar data-respondida={!!marcada}>
      <div className="vd-demo__questao">
        <p className="vd-previa__presente">Exemplo sem conteúdo médico, só para mostrar como funciona</p>
        <p className="vd-demo__enunciado">{antes}{marcada?<mark>{pista}</mark>:pista}{depois}</p>
        <ul className="vd-demo__opcoes">{exemplo.opcoes.map((o,i)=>{
          const estado=!marcada?"":o.letra===exemplo.certa?"certa":o.letra===marcada?"errada":"";
          return <li key={o.letra}><button type="button" ref={i===0?primeira:undefined} data-estado={estado} aria-disabled={!!marcada} aria-pressed={marcada===o.letra}
            onClick={()=>{if(!marcada)escolher(o.letra)}}>
            <b>{o.letra}</b><span>{o.texto}</span>
            {estado&&<span className="vd-demo__marca">{estado==="certa"?<Check size={18} aria-hidden="true"/>:<X size={18} aria-hidden="true"/>}{estado==="certa"?"Correta":"Você marcou"}</span>}
          </button></li>})}</ul>
        {marcada&&<button type="button" className="botao vd-botao-contorno" onClick={()=>escolher("")}><RotateCcw size={16} aria-hidden="true"/> Responder de novo</button>}
      </div>
      {minha?<div className="vd-demo__comentario">
        <h3 ref={resultado} tabIndex={-1}>{acertou?"Você acertou. Confira se foi pelo motivo certo.":`Você marcou a ${marcada}. Veja o que aconteceu.`}</h3>
        <dl>
          {!acertou&&<div data-tom="errada"><dt><X size={18} aria-hidden="true"/> Por que não é a sua, {minha.texto}</dt><dd>{minha.porque} {minha.quando}</dd></div>}
          <div data-tom="pista"><dt><Search size={18} aria-hidden="true"/> Qual detalhe decide a questão</dt><dd>“{pista}”. O trecho está destacado no enunciado.</dd></div>
          <div data-tom="certa"><dt><Target size={18} aria-hidden="true"/> Por que é a {certa.letra}, {certa.texto}</dt><dd>{certa.porque}</dd></div>
          {outras.filter(o=>acertou||o.letra!==marcada).map(o=><div key={o.letra}><dt>E a {o.letra}, {o.texto}?</dt><dd>{o.porque} {o.quando}</dd></div>)}
          <div><dt><BookOpen size={18} aria-hidden="true"/> Onde revisar</dt><dd>Numa questão de pediatria, aqui ficam os livros usados e o resumo do tema, quando existem.</dd></div>
        </dl>
      </div>:<div className="vd-demo__espera">
        <img src={folha} alt="" width="612" height="304" loading="lazy" decoding="async"/>
        <p><strong>Marque uma alternativa.</strong> O comentário aparece aqui e começa pela que você escolher.</p>
      </div>}
    </div>
    <p className="vd-nota">Nem toda questão tem comentário. Eles começaram pelo TEP, citam os livros usados e ainda passarão pela revisão da pediatra.</p>
  </section>;
}
