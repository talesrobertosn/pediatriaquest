import {Retrato} from "../../componentes/Retrato";
import {useMemo} from "react";
import {ArrowRight} from "lucide-react";
import gigiDia from "../../arte/turma/temas-gigi-dia.webp";
import gigiNoite from "../../arte/turma/temas-gigi-noite.webp";
import {CorteConta} from "../../componentes/ConviteConta";
import {useTurma} from "../../componentes/Turma";
import {edicoesTep} from "../desempenho/frequencia";
import type {Estado} from "../desempenho/metricas";
import {montarRanking,paraTreinar,recortar} from "./ranking";
import {SeloTendencia,corDe,edicoesTexto} from "./Temas";
import {Detalhes,usarDificuldade} from "./Comparacao";
import {ABERTOS} from "./dificuldade";
import "./temas.css";

/** Quantos assuntos o visitante vê. O resto não vai para a página. */
export {ABERTOS};

/** Temas que mais caem para quem ainda não entrou: o começo da lista e, no lugar do resto, o convite. */
export function TemasVisitante({itens,comecar}:{itens:Estado[];comecar:(lista:Estado[])=>void}){
  const {escuro}=useTurma();
  const {base,edicoes,assuntos:lista}=useMemo(()=>montarRanking(recortar(edicoesTep(itens),"todas")),[itens]);
  const {assuntos,controle,leituras}=usarDificuldade(lista,true);
  if(!base) return <p>Ainda não há questões com tema para contar. <a href="#/treinar">Montar um treino</a></p>;
  return <div className="tq">
    <section className="tq-heroi" aria-labelledby="tq-titulo">
      <div className="tq-heroi__texto">
        <p className="tq-selo">Temas que mais caem · TEP</p>
        <h1 id="tq-titulo">Estude primeiro o que o TEP mais cobrou</h1>
        <p className="tq-heroi__lead">Contamos uma por uma as questões objetivas de <b>{edicoesTexto(edicoes.length)}</b> do TEP, de {edicoes[0].ano} a {edicoes[edicoes.length-1].ano}.</p>
        <p>Aqui está o começo da lista. É uma ordem de estudo pelo que já caiu; não garante a próxima prova.</p>
      </div>
      <div className="tq-heroi__lado"><Retrato cena="curiosidade" className="tq-heroi__gigi" src={escuro?gigiNoite:gigiDia} alt="" width={260} height={195} decoding="async" draggable={false} {...{fetchpriority:"high"}}/></div>
    </section>
    <section className="tq-top" aria-labelledby="tq-top-titulo">
      <header className="tq-cabeca"><div>
        <h2 id="tq-top-titulo">Os {ABERTOS} assuntos que mais caíram</h2>
        {controle}
      </div></header>
      <ol className="tq-top__lista">{assuntos.map((a,i)=><li key={a.chave} className="tq-top__item" style={corDe(a.area)}>
        <span className="tq-top__posicao">{i+1}</span>
        <span className="tq-top__nome"><strong>{a.nome}<SeloTendencia t={a.tendencia}/></strong>
          <span className="tq-meta"><span className="tq-ponto" aria-hidden="true"/>{a.area}</span>
          <Detalhes leitura={leituras.get(a.chave)}/></span>
        <span className="tq-acoes"><button type="button" className="tq-acao" onClick={()=>comecar(paraTreinar(a.itens,false))} aria-label={"Ver questões deste tema: "+a.nome}>
          <span>Ver questões</span><ArrowRight size={14} aria-hidden="true"/></button></span>
      </li>)}</ol>
    </section>
    <CorteConta motivo="temas"/>
  </div>;
}
