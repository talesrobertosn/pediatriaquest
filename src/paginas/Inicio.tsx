import {Animado} from "../componentes/Animado";
import {fraseGratis,usarMeuAcesso} from "../treino/cota";
import {guardarVoltar} from "../treino/passagem";
import {FaixaAtalhos} from "../inicio/FaixaAtalhos";
import {FaixaRanking} from "../inicio/FaixaRanking";
import {Acervo} from "../inicio/Acervo";
import {maisDeQuestoes} from "../totalQuestoes";
import {ProvasPorObjetivo} from "../inicio/ProvasPorObjetivo";
import {Chamada} from "../treino/nacional/Chamada";
import {usarContaAtiva} from "../componentes/AcessoConta";
import {lazy,Suspense,useCallback,useState,type ReactNode} from "react";
import {ArrowRight,CalendarCheck,CornerUpLeft,Zap} from "lucide-react";
import {usarProximidade} from "../inicio/usarProximidade";
import {Personagem} from "../componentes/Personagem";
import {Quarto} from "../componentes/Quarto";
import {nomes,Sossego,useTurma} from "../componentes/Turma";
import {duracao} from "../treino/ritmo";
import {Amostra} from "../inicio/Amostra";
import {destinoDaRodada,iniciarSessao,usarAcervo,usarEstudo,usarResumo} from "../inicio/dados";
import "../inicio/inicio.css";

/*
 * Página inicial, no molde da inicial do Orto Questões: duas páginas numa só.
 * - Visitante: a proposta, o tamanho do acervo, a prova dele, o método, uma questão, os resumos, as ferramentas, o R4, o plano e o convite.
 * - Quem entrou na conta: a próxima ação, os atalhos, a sequência, o progresso numa folha só e, depois, o acervo.
 * Uma linguagem só, de livro ilustrado: a pintura inteira, sem véu por cima, e o texto no papel. São duas formas: o
 * cartão (pintura em cima) e a página aberta (pintura ao lado). Escuro, só o quarto da turma no topo.
 */
const Vitrine=lazy(()=>import("../inicio/Vitrine"));
const CompletarPerfil=lazy(()=>import("../componentes/CompletarPerfil"));
const Painel=lazy(()=>import("../inicio/Painel"));

/** Planos na inicial. Visitante e conta gratuita veem o convite; assinante vê a própria assinatura, sem convite de compra. */
function FaixaPlanos({aluno=false}:{aluno?:boolean}){
  const {guia}=useTurma(),acesso=usarMeuAcesso();
  const assinante=aluno&&!!acesso?.assinante,ate=assinante&&acesso?.ate?new Date(acesso.ate):null;
  return <aside className="ini-planos" aria-label="Planos">
    <span className="ini-planos__pet" aria-hidden="true"><Animado compacto personagem={guia} acao="aceno" tamanho="100%"/></span>
    <div className="ini-planos__texto">
      <strong>{assinante?"Seu acesso completo está ativo":aluno?"Quer estudar sem limite?":"Estude sem limite com a gente"}</strong>
      <span>{assinante?(ate?"Vale até "+ate.toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric",timeZone:"America/Sao_Paulo"})+". ":"")+"Bom estudo.":"Questões comentadas, resumos e flashcards à vontade. Escolha o plano que cabe no seu tempo até a prova."}</span>
    </div>
    <div className="ini-planos__acoes">
      {assinante?<><a className="botao" href="#/minha-pagina/assinatura">Dados da assinatura</a><a className="link-casa" href="#/planos">Comparar planos</a></>:
        <><a className="botao principal" href="#/planos">Ver os planos <ArrowRight size={18} aria-hidden="true"/></a>{aluno&&<a className="link-casa" href="#/minha-pagina/assinatura">Já assinei</a>}</>}
    </div>
  </aside>;
}

const INCENTIVOS=["Um pouco por dia leva longe.","Sessões curtas e frequentes fixam mais do que maratonas.","O que você errou volta primeiro: é ali que o estudo rende.",
  "Uma questão lida com calma vale mais do que dez no automático.","O intervalo entre as revisões também faz parte do estudo."];

interface Acao {selo:string; titulo:string; detalhe:ReactNode; botao:ReactNode; destino?:string; aoClicar?:()=>void; progresso?:{feitas:number;total:number}}

export function Inicio(){
  const {guia,pausa}=useTurma();
  const aluno=usarContaAtiva();
  const {agora,dados}=usarEstudo();
  const {questoes,erro}=usarAcervo(aluno);
  const {alvo,perto}=usarProximidade<HTMLSpanElement>(!aluno);
  const resumo=usarResumo(aluno?questoes:null,dados,agora);
  const [amostra,acompanhar]=useState<{emJogo:boolean;acertou:boolean|null}>({emJogo:false,acertou:null});
  const aoMudar=useCallback((e:{emJogo:boolean;acertou:boolean|null})=>acompanhar(a=>a.emJogo===e.emJogo&&a.acertou===e.acertou?a:e),[]);
  const hoje=new Date(agora);
  const dataHoje=hoje.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",timeZone:"America/Sao_Paulo"});
  const legenda=<p className="legenda">Toque na turma para conversar e escolher sua companhia. <b>Agora com {nomes[guia]}.</b></p>;
  const reserva=<div className="ini-reserva" role="status">Abrindo a página…</div>;

  if(!aluno){
    const quadroAmostra=<section className="ini-nivel ini-experimente" aria-labelledby="ini-experimente-titulo">
      <Amostra aoMudar={aoMudar}/>
      <div className="ini-experimente__lado">
        <Personagem quem={guia} tamanho={130} quieto={amostra.acertou===null}
          movimento={amostra.acertou===null?"pensando":amostra.acertou?"festa":"aceno"}/>
        <h2 id="ini-experimente-titulo">Responda uma agora</h2>
        <p>Junto com a resposta, você diz se tinha certeza. É isso que decide quando a questão volta.</p>
        <ul>
          <li><b>Errou?</b> A questão volta no mesmo dia.</li>
          <li><b>Ficou em dúvida?</b> Volta em poucos dias.</li>
          <li><b>Tinha certeza?</b> Só reaparece bem mais tarde.</li>
        </ul>
      </div>
    </section>;
    return <div className="ini ini--vitrine">
      <section className="heroi ini-heroi" aria-labelledby="ini-titulo">
        <div className="boas-vindas">
          <span className="data-dia">TEP, R4, Revalida e concursos</span>
          <h1 id="ini-titulo">Pediatria para a prova <em>e o plantão.</em></h1>
          <p className="lide"><strong>{maisDeQuestoes[0].toUpperCase()+maisDeQuestoes.slice(1)}</strong> do TEP, das residências R4 e R1, do Revalida, de concursos para pediatra e de simulados, com revisão no dia certo e um cronograma até a prova.</p>
          <div className="acoes">
            <a className="botao principal" href="#/conta/criar" onClick={()=>guardarVoltar({rota:"/treinar"})}>Criar conta grátis <ArrowRight size={19} aria-hidden="true"/></a>
            <a className="botao botao--contorno" href="#/treinar">Ver as questões</a>
            <a className="link-casa" href="#/conta">Já tenho conta, entrar</a>
          </div>
          <p className="ini-gratis">Conta grátis: {fraseGratis}</p>
        </div>
        <div className="palco"><Sossego ativo={amostra.emJogo}><Quarto inicio vitrine/></Sossego></div>
        <p className="legenda ini-gratis ini-gratis--celular">Conta grátis: {fraseGratis}</p>
        {!amostra.emJogo && <p className="legenda ini-toque">Toque na turma para conversar.</p>}
      </section>
      <FaixaPlanos/><Chamada/>
      <Acervo/>
      <ProvasPorObjetivo/>
      <FaixaRanking/>

      <span ref={alvo} aria-hidden="true" style={{display:"block"}}/>
      {perto&&<Suspense fallback={reserva}><Vitrine amostra={quadroAmostra}/></Suspense>}
    </div>;
  }

  const hora=Number(new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",hourCycle:"h23",timeZone:"America/Sao_Paulo"}).format(hoje));
  const saudacao=hora<6||hora>=18?"Boa noite":hora<12?"Bom dia":"Boa tarde";
  const comecar=(ids:string[])=>()=>{if(questoes)iniciarSessao(questoes,ids)};
  let acao:Acao|null=null;
  let depois=false;
  if(resumo){
    const {pendente,dia,lote,revisarHoje,novas,sequencia,planoPersonalizado}=resumo;
    if(pendente){
      const {rodada,estado}=pendente;
      const feitas=rodada.ids.filter(id=>estado!.itens[id]?.valor?.trim()).length;
      depois=revisarHoje.length>0;
      acao={selo:"Continue de onde parou",titulo:rodada.titulo,detalhe:<>Questão {estado!.pos+1} de {rodada.ids.length}. {feitas/rodada.ids.length>=.7?"Falta pouco para fechar.":"Siga do ponto em que parou."}</>,
        botao:<><CornerUpLeft size={19} aria-hidden="true"/> Retomar {rodada.modo}</>,destino:destinoDaRodada(rodada),progresso:{feitas,total:rodada.ids.length}};
    }
    else if(planoPersonalizado&&dia?.folga) acao={selo:"Cronograma de hoje",titulo:"Hoje é dia de folga",detalhe:"O plano não marcou nada para hoje. Se quiser, monte um treino livre.",
      botao:<>Montar um treino <ArrowRight size={19} aria-hidden="true"/></>,destino:"#/treinar"};
    else if(planoPersonalizado&&lote.length){
      acao={selo:"Cronograma de hoje",titulo:dia.final?"Revisão da reta final":"Treino de hoje",
        detalhe:<>{dia.revisar.length} para rever · {dia.novas.length} novas · cerca de {Math.ceil(lote.length*duracao)} min.</>,
        botao:<><CalendarCheck size={19} aria-hidden="true"/> Começar o treino de hoje</>,aoClicar:comecar(lote)};
    }
    else if(revisarHoje.length) acao={selo:sequencia.metaHojeAtingida?"Meta cumprida, agora a revisão":"Revisão de hoje",
      titulo:revisarHoje.length===1?"1 questão para rever":revisarHoje.length.toLocaleString("pt-BR")+" questões para rever",
      detalhe:"O que você errou ou marcou com dúvida volta no dia certo. Rever hoje é o que fixa.",
      botao:<><CalendarCheck size={19} aria-hidden="true"/> Revisar agora</>,aoClicar:comecar(revisarHoje)};
    else if(novas.length) acao={selo:sequencia.metaHojeAtingida?"Meta de hoje cumprida":"Treino rápido",
      titulo:sequencia.metaHojeAtingida?"Quer ir além hoje?":novas.length+" questões novas do TEP",
      detalhe:INCENTIVOS[hoje.getDate()%INCENTIVOS.length],
      botao:<><Zap size={19} aria-hidden="true"/> Treinar {novas.length} {novas.length===1?"questão":"questões"}</>,aoClicar:comecar(novas)};
    else acao={selo:"Tudo em dia",titulo:"Nada pendente por hoje",detalhe:"Se quiser seguir, monte um treino livre com os filtros.",
      botao:<>Montar um treino <ArrowRight size={19} aria-hidden="true"/></>,destino:"#/treinar"};
  }
  const pct=acao?.progresso?Math.min(100,Math.round(acao.progresso.feitas/acao.progresso.total*100)):0;
  const ate=resumo?.rot.ate??null;
  return <div className="ini ini--painel">
    <section className="heroi ini-heroi ini-heroi--painel" aria-labelledby="ini-titulo">
      <div className="boas-vindas">
        <header className="ini-saudacao">
          <span className="data-dia">{dataHoje}</span>
          <h1 id="ini-titulo">{saudacao}! Vamos <em>continuar?</em></h1>
          <p className="lide">{ate!==null&&ate>0?<>Faltam <strong>{ate} {ate===1?"dia":"dias"}</strong> para o TEP. </>:null}{INCENTIVOS[(hoje.getDate()+2)%INCENTIVOS.length]}</p>
        </header>
        <div className="ini-missao" aria-busy={!acao&&!erro}>
          {acao?<>
            <p className="ini-missao__selo">{acao.selo}</p>
            <h2>{acao.titulo}</h2>
            <p className="ini-missao__detalhe">{acao.detalhe}</p>
            {acao.progresso&&<div className="ini-missao__progresso">
              <span className="ini-barra" role="img" aria-label={acao.progresso.feitas+" de "+acao.progresso.total+" respondidas"}><span style={{width:pct+"%"}}/></span>
              <span><strong>{acao.progresso.feitas}</strong> de {acao.progresso.total}</span>
            </div>}
            <div className="ini-missao__acoes">
              {acao.destino?<a className="botao" href={acao.destino}>{acao.botao}</a>:<button type="button" className="botao" onClick={acao.aoClicar}>{acao.botao}</button>}
              {depois&&resumo&&<a className="ini-missao__depois" href="#/revisao">Depois: {resumo.revisarHoje.length} para rever hoje <ArrowRight size={14} aria-hidden="true"/></a>}
            </div>
          </>:erro?<>
            <p className="ini-missao__selo">Acervo indisponível</p>
            <p className="ini-missao__detalhe">Não foi possível abrir as provas agora.</p>
            <div className="ini-missao__acoes"><button type="button" className="botao" onClick={()=>location.reload()}>Tentar novamente</button></div>
          </>:<p className="ini-missao__detalhe">Preparando o seu dia…</p>}
        </div>
      </div>
      <div className="palco"><Quarto inicio/></div>
      {legenda}
    </section>
    <FaixaAtalhos resumo={resumo}/>
    <Suspense fallback={reserva}><Painel resumo={resumo} questoes={questoes} erro={erro} avisos={<><FaixaPlanos aluno/><Chamada/><FaixaRanking/><Suspense fallback={null}><CompletarPerfil/></Suspense></>}/></Suspense>
  </div>;
}
