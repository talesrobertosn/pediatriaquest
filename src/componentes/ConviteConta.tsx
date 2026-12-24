import {EsperaDaRota} from "./EsperaTurma";
import {rotaDoEndereco} from "../rota";
import {CalendarCheck,ChartNoAxesColumn,Lock,MessageSquareText} from "lucide-react";
import type {ReactNode} from "react";
import {Janela} from "../treino/sessao/Leitura";
import {GRATIS,LIMITES} from "../treino/cota";
import {guardarVoltar,rotaAtual,type Destino} from "../treino/passagem";
import {usarExigeConta,usarSituacao} from "../treino/situacaoConta";
import {Retrato} from "./Retrato";
import gigi from "../arte/turma/leitura-gigi-1.webp";
import "../treino/sessao.css";
import "./convite.css";

/** O que a pessoa queria fazer. Cada convite diz isso, e o que acontece depois de entrar. */
export type Motivo="responder"|"guardar"|"favoritas"|"erros"|"caderno"|"grifo"|"revisao"|"pagina"|"painel"|"temas"|"resumo"|"flashcards"|"calculadora"|"calculadoraPlano"|"cronograma";
const CONVITES:Record<Motivo,{titulo:string;texto:string;volta:string}>={
  responder:{titulo:"Crie sua conta para responder",texto:"Para responder e ver o gabarito com o comentário, é preciso ter uma conta."+(LIMITES?` A conta grátis responde ${GRATIS.questao} questões a cada 24 horas.`:"")+" Criar não pede cartão.",
    volta:"Depois de entrar, você volta para esta mesma questão, com a alternativa que marcou."},
  guardar:{titulo:"Entre para guardar isto",texto:"Favoritas, anotações e o quanto você tem de certeza ficam guardados na sua conta. Criar não pede cartão.",
    volta:"Depois de entrar, você volta para esta mesma questão."},
  favoritas:{titulo:"Entre para ver as suas favoritas",texto:"As questões que você guarda ficam na sua conta, separadas por tema, prontas para treinar de novo.",volta:"Depois de entrar, você volta para esta página."},
  erros:{titulo:"Entre para abrir o seu caderno de erros",texto:"Cada questão que você erra entra aqui sozinha, com o comentário, até você acertar.",volta:"Depois de entrar, você volta para esta página."},
  caderno:{titulo:"Entre para abrir o seu caderno de leitura",texto:"Os trechos que você destaca e as notas que escreve nos resumos ficam juntos aqui.",volta:"Depois de entrar, você volta para esta página."},
  grifo:{titulo:"Entre para guardar isto",texto:"Destaques, notas, marcadores e favoritos dos resumos são de quem tem conta. Criar não pede cartão.",volta:"Depois de entrar, você volta para este mesmo lugar."},
  revisao:{titulo:"Entre para ver a sua revisão",texto:"O que você errou ou respondeu com dúvida volta no dia certo. A fila de cada dia fica na sua conta.",volta:"Depois de entrar, você volta para esta página."},
  pagina:{titulo:"Entre para abrir a sua página",texto:"Perfil, preferências, histórico e cópia dos dados ficam na sua conta.",volta:"Depois de entrar, você volta para esta página."},
  painel:{titulo:"Entre para ver o seu",texto:"Esta página é um exemplo. Com a sua conta, ela mostra as suas respostas, no celular e no computador. Criar não pede cartão.",volta:"Depois de entrar, você volta para esta mesma página, já com os seus dados."},
  temas:{titulo:"Entre para ver a lista inteira",texto:"Com a conta, você vê todas as áreas e todos os assuntos, na ordem do que mais caiu, e treina a partir deles. Criar não pede cartão.",volta:"Depois de entrar, você volta para esta mesma página."},
  resumo:{titulo:"Entre para continuar a leitura",texto:"O começo de cada resumo é aberto. Com a conta, você lê até o fim, em todos eles. Criar não pede cartão.",volta:"Depois de entrar, você volta para este resumo, na parte em que parou."},
  flashcards:{titulo:"Crie sua conta para treinar flashcards",texto:"Cada cartão volta no dia certo para você, e esse calendário fica na sua conta."+(LIMITES?` A conta grátis estuda ${GRATIS.flashcard} cartões a cada 24 horas.`:"")+" Criar não pede cartão.",volta:"Depois de entrar, você volta para este baralho."},
  cronograma:{titulo:"Entre para montar o seu cronograma",texto:"Com a data da prova e o tempo que você tem, ele monta a lista de cada dia. Criar a conta não pede cartão.",volta:"Depois de entrar, você volta para esta página."},
  calculadoraPlano:{titulo:"Entre para usar a calculadora",texto:"Entre para preencher os campos.",volta:"Depois de entrar, você volta para esta mesma calculadora."},
  calculadora:{titulo:"Entre para usar a calculadora",texto:LIMITES?"Com a conta grátis, você usa as curvas de crescimento e a pressão arterial e pode escolher suas favoritas. As demais calculadoras são de quem assina.":"Você pode abrir e ver todas as calculadoras. Para preencher os campos, é preciso ter uma conta. Criar não pede cartão.",volta:"Depois de entrar, você volta para esta mesma calculadora."},
};
/** O que pede assinatura quando o limite está ligado (niveis.ts). */
const DO_ASSINANTE:Partial<Record<Motivo,{titulo:string;texto:string}>>={
  calculadoraPlano:{titulo:"Esta calculadora faz parte do plano",texto:"Com a conta grátis você pode preencher as curvas de crescimento e a pressão arterial. As outras calculadoras ficam abertas para consulta."},
  temas:{titulo:"A lista inteira é de quem assina",texto:"O plano mostra todas as áreas e todos os assuntos, na ordem do que mais caiu, para você treinar a partir deles."},
  resumo:{titulo:"O resumo continua para quem assina",texto:"O começo de cada resumo é aberto. Com o plano, você lê até o fim, em todos eles."},
  cronograma:{titulo:"O seu cronograma faz parte do plano",texto:"Você informa a data da prova e o tempo que tem. Ele monta a lista de cada dia e se ajusta quando você se atrasa."}
};
/** Criar a conta não abre o que é de quem assina: com o limite ligado, o convite leva aos planos. */
function usarConvite(motivo:Motivo,destino?:Volta){
  const ativa=usarSituacao()==="ativa",plano=LIMITES?DO_ASSINANTE[motivo]:undefined;
  return plano?{...plano,volta:"",botoes:<BotoesPlano ativa={ativa} destino={destino}/>}:{...CONVITES[motivo],botoes:<BotoesConta destino={destino}/>};
}
const BotoesPlano=({ativa,destino}:{ativa:boolean;destino?:Volta})=><div className="convite-acoes"><a className="botao principal" href="#/planos">Ver os planos</a>
  {!ativa&&<a className="botao" href="#/conta" onClick={()=>guardarVoltar({rota:rotaAtual(),...destino})}>Já assino, entrar</a>}</div>;
type Volta=Omit<Destino,"rota">&{rota?:string};

/** Os dois botões do convite, com o destino guardado para depois de entrar. */
export function BotoesConta({destino}:{destino?:Volta}){
  const guardar=()=>guardarVoltar({rota:rotaAtual(),...destino});
  return <div className="convite-acoes">
    <a className="botao principal" href="#/conta/criar" onClick={guardar}>Criar conta</a>
    <a className="botao" href="#/conta" onClick={guardar}>Já tenho conta, entrar</a>
  </div>;
}

/** Enquanto a sessão guardada é conferida, nem a tela do visitante nem a de quem entrou: nada pisca. */
export function AguardaConta({children}:{children:ReactNode}){
  return usarSituacao()==="conferindo"?<EsperaDaRota rota={rotaDoEndereco().replace(/^#\/?/,"").split("?")[0].split("/")}/>:<>{children}</>;
}

/**
 * Página que só existe com conta (do Orto, src/componentes/ExigeConta.tsx). Quem chega sem conta vê o convite e volta
 * para a mesma página depois de entrar.
 */
export function ExigeConta({caminho,sobre,children}:{caminho:string;sobre:Motivo;children:ReactNode}){
  const exige=usarExigeConta();
  if(!exige) return <AguardaConta>{children}</AguardaConta>;
  const {titulo,texto}=CONVITES[sobre];
  return <section className="convite-conta" aria-labelledby="convite-titulo">
    <Retrato cena="leitura" src={gigi} alt="" width="150" height="150" decoding="async" loading="lazy"/>
    <h1 id="convite-titulo">{titulo}</h1>
    <p>{texto}</p>
    <ul>
      <li><MessageSquareText aria-hidden="true"/>Depois de cada resposta, o comentário explica a certa e as erradas</li>
      <li><CalendarCheck aria-hidden="true"/>O que você errou ou marcou com dúvida volta no dia certo</li>
      <li><ChartNoAxesColumn aria-hidden="true"/>Responda no celular e continue no computador, com o mesmo desempenho</li>
    </ul>
    <BotoesConta destino={{rota:caminho}}/>
    <a className="convite-saida" href="#/treinar">Ver as questões antes</a>
  </section>;
}

/**
 * A janela do convite, sobre o que a pessoa estava vendo (do Orto, src/componentes/PortaoConta.tsx). Fechar não perde
 * nada: a alternativa continua marcada, só não é registrada nem revela o gabarito.
 */
export function PortaoConta({fechar,destino,motivo="responder"}:{fechar:()=>void;destino?:Volta;motivo?:Motivo}){
  const {titulo,texto,volta,botoes}=usarConvite(motivo,destino);
  return <Janela titulo={titulo} fechar={fechar}>
    <p>{texto}</p>
    {volta&&<p>{volta}</p>}
    {botoes}
  </Janela>;
}

/**
 * Onde a parte aberta termina (do Orto, FimDaPrevia em biblioteca/PortaLeitura.tsx): linhas esmaecidas no lugar do que
 * falta, sem o conteúdo de verdade na página, e o convite por cima.
 */
export function CorteConta({motivo,destino,children}:{motivo:Motivo;destino?:Volta;children?:ReactNode}){
  const {titulo,texto,volta,botoes}=usarConvite(motivo,destino);
  return <section className="corte-conta" aria-label={titulo}>
    <div className="corte-conta__linhas" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i}/>)}</div>
    <div className="corte-conta__cartao">
      <span className="corte-conta__selo"><Lock size={18} aria-hidden="true"/></span>
      <h2>{titulo}</h2>
      <p>{texto} {volta}</p>
      {children}
      {botoes}
    </div>
  </section>;
}
