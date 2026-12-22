import {CalendarCheck,ChartNoAxesColumn,MessageSquareText} from "lucide-react";
import type {ReactNode} from "react";
import {Janela} from "../treino/sessao/Leitura";
import {guardarVoltar,rotaAtual,type Destino} from "../treino/passagem";
import {usarExigeConta,usarSituacao} from "../treino/situacaoConta";
import gigi from "../arte/turma/leitura-gigi-1.webp";
import "../treino/sessao.css";
import "./convite.css";

/** Os dois botões do convite, com o destino guardado para depois de entrar. */
function Botoes({destino}:{destino:()=>Destino}){
  const guardar=()=>guardarVoltar(destino());
  return <div className="convite-acoes">
    <a className="botao principal" href="#/conta/criar" onClick={guardar}>Criar conta</a>
    <a className="botao" href="#/conta" onClick={guardar}>Já tenho conta, entrar</a>
  </div>;
}

/**
 * Questões e sessões de treino só com conta (do Orto, src/componentes/ExigeConta.tsx). Quem chega sem conta vê o
 * convite e volta para a mesma página depois de entrar.
 */
export function ExigeConta({caminho,children}:{caminho:string;children:ReactNode}){
  const exige=usarExigeConta();
  if(usarSituacao()==="conferindo") return <p role="status">Conferindo sua conta…</p>;
  if(!exige) return <>{children}</>;
  // A sessão de um visitante mora só no espaço dele: depois de entrar, o lugar certo é montar a sessão.
  const rota=caminho.startsWith("/sessao/")?"/treinar":caminho;
  return <section className="convite-conta" aria-labelledby="convite-titulo">
    <img src={gigi} alt="" width="150" height="150"/>
    <h1 id="convite-titulo">Entre para responder às questões</h1>
    <p>As questões das provas, com o gabarito e o comentário, ficam disponíveis para quem tem conta. Criar a conta não pede cartão.</p>
    <ul>
      <li><MessageSquareText aria-hidden="true"/>Depois de cada resposta, o comentário explica a certa e as erradas</li>
      <li><CalendarCheck aria-hidden="true"/>O que você errou ou marcou com dúvida volta no dia certo</li>
      <li><ChartNoAxesColumn aria-hidden="true"/>Responda no celular e continue no computador, com o mesmo desempenho</li>
    </ul>
    <Botoes destino={()=>({rota})}/>
    <a className="convite-saida" href="#/temas">Ver os temas que mais caem</a>
  </section>;
}

/**
 * Aparece quando alguém sem conta confirma uma resposta (do Orto, src/componentes/PortaoConta.tsx). Fechar não perde
 * nada: a alternativa continua marcada, só não é registrada nem revela o gabarito.
 */
export function PortaoConta({fechar,destino}:{fechar:()=>void;destino?:Omit<Destino,"rota">&{rota?:string}}){
  return <Janela titulo="Crie sua conta para responder" fechar={fechar}>
    <p>Para responder, é preciso ter uma conta. Criar não pede cartão.</p>
    <p>Depois de entrar, você volta para esta mesma questão, com a alternativa que marcou.</p>
    <Botoes destino={()=>({rota:rotaAtual(),...destino})}/>
  </Janela>;
}
