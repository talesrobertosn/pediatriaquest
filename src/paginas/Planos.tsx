import {Brisa} from "../componentes/Brisa";
import {Retrato} from "../componentes/Retrato";
import {lazy,Suspense,useEffect,useRef,useState,type CSSProperties,type ReactNode,type RefObject} from "react";
import {ArrowRight,Check,LockKeyhole,Mail,ShieldCheck} from "lucide-react";
import gigi from "../arte/turma/caderno-gigi.webp";
import tata from "../arte/turma/leitura-tata-1.webp";
import pepe from "../arte/turma/leitura-pepe-1.webp";
import ambulancia from "../arte/capas/emergencia.webp";
import estetoscopio from "../arte/estudo/estetoscopio.webp";
import casa from "../arte/estudo/casa.webp";
import infectologia from "../arte/capas/infectologia.webp";
import respiratorio from "../arte/capas/respiratorio.webp";
import crescimento from "../arte/capas/crescimento-e-nutricao.webp";
import atlas from "../arte/novidades/atlas.webp";
import exantemas from "../arte/novidades/exantemas.webp";
import vacinas from "../arte/novidades/vacinas.webp";
import calculadoras from "../arte/novidades/calculadoras.webp";
import dificeis from "../arte/novidades/dificeis.webp";
import desempenho from "../arte/casa/desempenho-dia.webp";
import {useTurma} from "../componentes/Turma";
import {usarNome} from "../treino/nome";
import {maisDeQuestoes} from "../totalQuestoes";
import {GRATIS,LIMITES} from "../treino/cota";
import {CartoesPlanos} from "../vendas/CartoesPlanos";
import {Comparacao} from "../vendas/Comparacao";
import {Gerenciar} from "../vendas/Gerenciar";
import {RenovacaoPix} from "../vendas/RenovacaoPix";
import {Demonstracao} from "../vendas/Demonstracao";
import {IconeCartao,IconePix} from "../vendas/IconesPagamento";
import {PreviaCronograma} from "../vendas/PreviaCronograma";
import {SecaoBiblioteca} from "../vendas/SecaoBiblioteca";
import {SeletorR4} from "../vendas/SeletorR4";
import {objetivos} from "../vendas/objetivos";
import {plano,planos,porMes,reais,vendasAbertas,type Plano} from "../vendas/planos";
import {dia} from "../vendas/cobranca";
import {usarCompra,type Compra} from "../vendas/usarCompra";
import {guardarVoltar} from "../treino/passagem";
import {lerConsulta,trocarConsulta} from "../rota";
import {areasQueCaem,assuntosQueCaem} from "../vendas/temas";
import {usarRevelar} from "../vendas/usarRevelar";
import "./planos.css";

/** A janela de pagamento só é baixada por quem vai comprar. */
const Checkout=lazy(()=>import("../vendas/Checkout"));

const cenarios=import.meta.glob<string>("../arte/{casa/{calculadoras,treinar,varanda},quadros/flashcards,investiga/capa}-{dia,noite}.webp",{eager:true,import:"default"});
/** O cenário acompanha o tema, como nas outras páginas: de dia no claro, de noite no escuro. */
const usarCenario=(nome:string)=>cenarios[`../arte/${nome}-${useTurma().escuro?"noite":"dia"}.webp`];

/*
 * Página de vendas: a do Orto Questões (src/paginas/Assinatura.tsx), com os textos, a arte e as regras do Ped. Os planos
 * ficam no topo e voltam no fim. O nome vem da conta aberta (usarNome) e some ao sair ou trocar de conta: nada dele é
 * guardado aqui. Só o total geral de questões aparece; nenhuma contagem por área, prova ou tema.
 * Com as vendas fechadas, nenhum botão compra. Voltar do Mercado Pago para esta página não prova pagamento: o acesso
 * vem sempre de ped_minha_assinatura (vendas/usarCompra.ts).
 */
/** O Mercado Pago devolve a pessoa com estes dados no endereço. Servem só para avisar que a confirmação pode demorar. */
const voltouDoPagamento=()=>typeof location!=="undefined"&&(new URLSearchParams(location.search).has("preapproval_id")||lerConsulta().has("preapproval_id"));
type Venda={compra:Compra;escolher:(p:Plano)=>void;rotulo:(p:Plano)=>string;ocupado:boolean;verPix:()=>void};
const calmo=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function irPara(id:string){
  const alvo=document.getElementById(id);
  alvo?.scrollIntoView({block:"start",behavior:calmo()?"auto":"smooth"});
  alvo?.focus({preventScroll:true});
}

import {usarVisitaPlanos} from "../vendas/visitaPlanos";
export default function Planos(){
  usarVisitaPlanos();
  const nome=usarNome();
  const raiz=useRef<HTMLDivElement>(null),topo=useRef<HTMLElement>(null),fim=useRef<HTMLElement>(null);
  const [barra,mostrarBarra]=useState(false);
  // A barra com o preço aparece quando nem o topo nem os planos do fim estão na tela.
  useEffect(()=>{
    const alvos=[topo.current,fim.current].filter(x=>x!==null);
    if(typeof IntersectionObserver==="undefined"||alvos.length<2) return;
    const vistos=new Map<Element,boolean>();
    const o=new IntersectionObserver(l=>{
      for(const e of l) vistos.set(e.target,e.isIntersecting);
      mostrarBarra(vistos.size===alvos.length&&![...vistos.values()].some(Boolean));
    },{rootMargin:"-80px 0px 0px 0px"});
    alvos.forEach(a=>o.observe(a));
    return ()=>o.disconnect();
  },[]);
  usarRevelar(raiz);
  const compra=usarCompra();
  const [escolhido,escolherPlano]=useState<Plano|null>(null);
  const {conta,entrando,lendo,assinatura,pix}=compra,ativa=!!assinatura?.ativa,renovar=ativa&&!!assinatura?.renovar;
  // Sair ou trocar de conta fecha a compra.
  useEffect(()=>escolherPlano(null),[conta]);
  // Quem criou a conta a partir de um plano volta para ele.
  useEffect(()=>{
    if(!vendasAbertas||!conta||lendo) return;
    const pedido=planos.find(p=>p.id===lerConsulta().get("plano"));
    if(!pedido) return;
    trocarConsulta("");
    if(!ativa||renovar) escolherPlano(pedido);
  },[conta,lendo,ativa,renovar]);
  const venda:Venda={compra,ocupado:entrando||lendo,
    rotulo:p=>entrando||lendo?"Conferindo…":conta?(renovar?"Renovar com o ":"Assinar o ")+p.nome.toLowerCase():"Criar conta e assinar",
    verPix:()=>pix&&escolherPlano(pix.plano),
    escolher:p=>{
      if(!vendasAbertas||(ativa&&!renovar)||entrando||lendo) return;
      if(!conta){guardarVoltar({rota:"/planos?plano="+p.id});location.hash="#/conta/criar";return}
      // Um código encerrado não fica no caminho de uma compra nova; um que ainda espera, continua.
      if(pix&&pix.estado!=="pending") compra.esquecerPix();
      escolherPlano(pix?.estado==="pending"?pix.plano:p);
    }};
  const melhor=planos.find(p=>p.destaque)!;
  return <div className="vd" ref={raiz}>
    <Topo alvo={topo} nome={nome} venda={venda}/>
    <Demonstracao nome={nome}/>
    <Tempo/>
    <Cronograma/>
    <Temas/>
    <SecaoBiblioteca/>
    <Provas/>
    <Simulados/>
    <Flashcards/>
    <Recursos/>
    {LIMITES&&<section className="vd-secao" aria-labelledby="vd-compara">
      <Cabeca id="vd-compara" sobre="Conta grátis ou assinatura" titulo={<>O que abre <em>em cada uma.</em></>}>Dá para estudar todos os dias sem pagar. A assinatura tira os limites e abre o cronograma, os resumos inteiros e a lista completa do que mais cai.</Cabeca>
      <Comparacao/>
      <p className="vd-nota">As {GRATIS.questao} questões e os {GRATIS.flashcard} flashcards voltam 24 horas depois do primeiro. Refazer e revisar também contam.</p>
    </section>}
    <Garantia/>
    <Duvidas/>
    <Fim alvo={fim} nome={nome} venda={venda}/>
    {vendasAbertas&&conta&&escolhido&&<Suspense fallback={null}><Checkout key={conta+escolhido.id} plano={escolhido} compra={compra} fechar={()=>escolherPlano(null)}/></Suspense>}
    {!ativa&&<div className={"vd-barra"+(barra?" vd-barra--visivel":"")}>
      <span className="vd-barra__preco"><strong>{reais(porMes(melhor))}</strong>/mês<span className="vd-barra__extra"> no {melhor.nome.toLowerCase()}</span></span>
      <span className="vd-barra__garantia">{vendasAbertas?"Pix ou cartão":"As assinaturas ainda não abriram"}</span>
      <button type="button" className="botao vd-botao-destaque" onClick={()=>irPara("planos")}>Ver os 3 planos</button>
    </div>}
  </div>;
}

function Cabeca({id,sobre,titulo,children}:{id:string;sobre:string;titulo:ReactNode;children?:ReactNode}){
  return <header className="vd-cabeca" data-revelar><p className="vd-sobre">{sobre}</p><h2 id={id}>{titulo}</h2>{children&&<p>{children}</p>}</header>;
}

/** Quem já assina vê o próprio plano no lugar dos preços, como em "Minha assinatura" do Orto. */
function MinhaAssinatura({venda}:{venda:Venda}){
  const {compra}=venda,a=compra.assinatura!,{plano:id,ate}=a,espera=compra.pix?.estado==="pending"?compra.pix:null;
  return <section className="vd-minha" aria-labelledby="vd-minha">
    <p className="vd-sobre">Sua assinatura</p>
    <h2 id="vd-minha">{id?"Plano "+plano(id).nome.toLowerCase():"Acesso"} ativo até {dia(ate!)}</h2>
    <p>{a.renova?a.meio==="pix"?"Depois do Pix, a assinatura segue no cartão e renova sozinha até você cancelar.":"No cartão, a assinatura renova sozinha até você cancelar.":
      a.meio==="cartao"?"A renovação está cancelada. O acesso termina nesta data, sem nova cobrança.":"Foi pago por Pix. O acesso termina nesta data e não há cobrança automática."}</p>
    {espera?<p className="vd-aviso" role="status"><span><strong>Você tem um Pix esperando.</strong> É do plano {espera.plano.nome.toLowerCase()}, de {reais(espera.plano.centavos)}.</span> <button type="button" className="botao" onClick={venda.verPix}>Ver o código</button></p>:<RenovacaoPix a={a}/>}
    <div><a className="botao vd-botao-destaque" href="#/cronograma">Abrir o cronograma</a><a className="botao vd-botao-contorno" href="#/contato?assunto=assinatura">Falar sobre a assinatura</a></div>
    <p><a className="botao" href="#/minha-pagina/assinatura">Dados da assinatura</a></p>
    {!a.renovar&&<details className="vd-consulta"><summary>Comparar planos e preços</summary><ul>{planos.map(p=><li key={p.id}><strong>{p.nome}</strong> · {reais(p.centavos)} por {p.tamanho}</li>)}</ul></details>}
    <Gerenciar compra={compra}/>
  </section>;
}
/** O que a pessoa precisa saber antes dos preços: Pix esperando, volta do cartão ou falha ao consultar a conta. */
function Avisos({venda:{compra,verPix}}:{venda:Venda}){
  const [voltou]=useState(voltouDoPagamento),[vendo,ver]=useState(false);
  const {conta,pix,falhou,lendo}=compra;
  if(!vendasAbertas||!conta) return null;
  const conferir=async()=>{ver(true);await compra.conferir();ver(false)};
  if(pix?.estado==="pending") return <p className="vd-aviso" role="status"><span><strong>Você tem um Pix esperando.</strong> É do plano {pix.plano.nome.toLowerCase()}, de {reais(pix.plano.centavos)}.</span> <button type="button" className="botao" onClick={verPix}>Ver o código</button></p>;
  if(!lendo&&compra.assinatura?.renova&&!compra.assinatura.ativa) return <div className="vd-aviso"><span role="status"><strong>Há uma assinatura no cartão sem pagamento confirmado.</strong> O Mercado Pago pode tentar cobrar de novo. Se não quiser continuar, cancele.</span> <Gerenciar compra={compra}/></div>;
  if(!lendo&&(voltou||falhou)) return <p className="vd-aviso" role="status"><span>{voltou?<><strong>Ainda não recebemos a confirmação do cartão.</strong> Se você concluiu no Mercado Pago, ela pode levar alguns minutos. Não precisa pagar de novo.</>:
    <><strong>Não conseguimos ver a sua assinatura agora.</strong> Se você já assina, não precisa pagar de novo.</>}</span> <button type="button" className="botao" disabled={vendo} onClick={()=>void conferir()}>{vendo?"Conferindo…":"Conferir de novo"}</button></p>;
  return null;
}

function Topo({alvo,nome,venda}:{alvo:RefObject<HTMLElement>;nome:string;venda:Venda}){
  const cenario=usarCenario("casa/calculadoras");
  return <section className="vd-heroi" ref={alvo} aria-labelledby="vd-titulo">
    <div className="vd-cena"><img src={cenario} alt="" width={1254} height={410} decoding="async" {...{fetchpriority:"high"}} draggable={false}/><Brisa tipo="luz"/></div>
    <div className="vd-heroi__texto">
      <p className="tr-heroi__selo">Planos do Ped Questões, banco de questões de pediatria</p>
      <h1 id="vd-titulo">{nome?nome+", o":"O"} plantão já ocupa o seu dia. <em>O que estudar, deixe com a gente.</em></h1>
      <p className="vd-heroi__lide">Você diz a data da prova e quanto tempo tem. O cronograma monta a lista de cada dia com <strong>{maisDeQuestoes}</strong>, contando os simulados, e você só abre e faz.</p>
    </div>
    <div className="vd-heroi__lado" aria-hidden="true">
      <Retrato cena="leitura" className="vd-ator--gigi" src={gigi} alt="" width={560} height={560} decoding="async" {...{fetchpriority:"high"}} draggable={false}/>
      <Retrato cena="descanso" className="vd-ator--tata" src={tata} alt="" width={420} height={420} decoding="async" {...{fetchpriority:"high"}} draggable={false}/>
    </div>
    <div className="vd-heroi__planos" id="planos" tabIndex={-1} role="group" aria-label="Planos e preços">
      {venda.compra.assinatura?.ativa?<MinhaAssinatura venda={venda}/>:<Avisos venda={venda}/>}
      {(!venda.compra.assinatura?.ativa||venda.compra.assinatura.renovar)&&<CartoesPlanos aberta={vendasAbertas} local="topo" aoEscolher={venda.escolher} rotulo={venda.rotulo} ocupado={venda.ocupado}/>}
      {!vendasAbertas&&<p className="vd-abertura--faixa"><LockKeyhole size={18} aria-hidden="true"/><span><strong>As assinaturas ainda não abriram.</strong> Nada é cobrado hoje, e você pode treinar durante a fase de testes.</span></p>}
      <ul className="vd-confianca" aria-label={vendasAbertas?"Pagamento e garantia":"Como será o pagamento"}>
        <li className="vd-confianca__pix"><IconePix/> <span><strong>Pix</strong>, pagamento único pelo período</span></li>
        <li className="vd-confianca__cartao"><IconeCartao/> <span><strong>Cartão</strong>, pelo Mercado Pago</span></li>
        <li><ShieldCheck size={16} aria-hidden="true"/> <span><strong>7 dias</strong> para desistir e receber de volta</span></li>
      </ul>
      <Rodape/>
    </div>
  </section>;
}

function Rodape(){
  return <div className="vd-compra-rodape">
    <button type="button" className="vd-link-botao" onClick={()=>irPara("experimentar")}>Experimentar uma questão <ArrowRight size={16} aria-hidden="true"/></button>
    <p className="vd-suporte"><Mail size={15} aria-hidden="true"/><span>Dúvida sobre os planos?</span> <a href="#/contato">Fale com a gente</a></p>
  </div>;
}

const momentos=[
  [ambulancia,"No descanso do plantão","Quinze minutos viram dez questões do assunto certo. Sem escolher filtro, sem pensar no que fazer."],
  [estetoscopio,"Entre um paciente e outro","Abre no celular, faz algumas, fecha. O site guarda onde você parou e o plano conta o que já foi feito."],
  [casa,"À noite, em casa","Senta, faz a lista do dia e descansa. O que fica para amanhã já está marcado."]
] as const;
function Tempo(){
  const cenario=usarCenario("casa/treinar");
  return <section className="vd-secao vd-tempo" aria-labelledby="vd-tempo">
    <Cabeca id="vd-tempo" sobre="O que mais falta na escala" titulo={<>Não falta vontade. <em>Falta tempo.</em></>}>Plantão, enfermaria, ambulatório, sala de parto. Quando sobra meia hora, o pior é gastar dez minutos decidindo o que estudar. O plano existe para isso: cada minuto livre vira a questão certa.</Cabeca>
    <div className="vd-tempo__grade">
      <ul className="vd-momentos">{momentos.map(([arte,quando,texto])=><li key={quando} className="vd-momento" data-revelar>
        <img src={arte} alt="" width={68} height={68} loading="lazy" decoding="async" draggable={false}/><div><h3>{quando}</h3><p>{texto}</p></div></li>)}</ul>
      <div className="vd-promessa" data-revelar>
        <img src={cenario} alt="" width={1254} height={410} loading="lazy" decoding="async" draggable={false}/>
        <Brisa tipo="po"/>
        <p className="vd-promessa__texto"><strong>A promessa é simples:</strong> você abre o site e o dia de hoje já está pronto. Faz, fecha, segue a vida. O repertório vem do treino de todo dia, um pouco por vez.</p>
      </div>
    </div>
  </section>;
}

const passos=[
  ["Você conta a sua rotina","A data da prova, quanto tempo tem por dia e como é a sua semana. Dia de plantão vira dia leve.",["Cinco perguntas, uma vez só","Muda quando a escala mudar"]],
  ["Todo dia, a lista pronta","Os resumos do tema, as revisões que vencem e as questões novas, com o tempo de cada parte.",["Hoje e a semana na tela","Mais peso onde você erra"]],
  ["O plano se ajusta sozinho","Não terminou o dia? As questões voltam para a fila e o plano divide de novo pelos dias que restam.",["Mini-simulado a cada duas semanas","Reta final só para rever"]]
] as const;
function Cronograma(){
  return <section className="vd-secao vd-cronograma" aria-labelledby="vd-cronograma">
    <Cabeca id="vd-cronograma" sobre="O coração do plano" titulo={<>O cronograma que <em>decide por você.</em></>}>Feito para quem não tem tempo de montar plano. Você abre, faz a lista do dia e pronto. Na prática, funciona assim:</Cabeca>
    <ol className="vd-passos">{passos.map(([titulo,texto,itens],i)=><li key={titulo} className="vd-passo" data-revelar>
      <span className="px-numero" aria-hidden="true">{i+1}</span><h3>{titulo}</h3><p>{texto}</p>
      <ul>{itens.map(x=><li key={x}><Check size={14} aria-hidden="true"/> {x}</li>)}</ul>
    </li>)}</ol>
    <PreviaCronograma/>
  </section>;
}

const artesDasAreas=[infectologia,respiratorio,crescimento];
function Temas(){
  return <section className="vd-secao vd-temas" aria-labelledby="vd-temas">
    <div>
      <Cabeca id="vd-temas" sobre="Temas que mais caem" titulo={<>Sabemos o que já caiu. <em>Você estuda isso primeiro.</em></>}>Contamos as questões objetivas do TEP, uma por uma, e vimos quantas vezes cada área e cada assunto apareceram. É uma ordem de estudo pelo que já foi cobrado. Não garante a próxima prova.</Cabeca>
      <ul className="vd-temas__fatos" data-revelar>
        <li><strong>1º lugar</strong><span>é de {areasQueCaem[0].nome.toLowerCase()}, seguida de {areasQueCaem[1].nome.toLowerCase()}.</span></li>
        <li><strong>4 níveis</strong><span>de prioridade em cada área, da máxima à baixa, assunto por assunto.</span></li>
        <li><strong>1 toque</strong><span>em qualquer assunto e começa o treino só dele.</span></li>
      </ul>
      <a className="vd-link" href="#/temas" data-revelar>Ver a página dos temas <ArrowRight size={14} aria-hidden="true"/></a>
    </div>
    <figure className="vd-ranking" data-revelar aria-label="Começo do ranking das áreas do TEP">
      <figcaption>Ranking das áreas <small>pelo que o TEP já cobrou</small></figcaption>
      <ol>
        {areasQueCaem.map((a,i)=><li key={a.nome} style={{"--largura":a.barra+"%"} as CSSProperties}><img src={artesDasAreas[i]} alt="" width={54} height={54} loading="lazy" decoding="async"/><span className="vd-ranking__nome"><span><b>{i+1}º</b>{a.nome}</span><i/></span></li>)}
        {[64, 58, 52].map((l,i)=><li key={l} className="vd-ranking__oculto" aria-hidden="true" style={{"--largura":l+"%"} as CSSProperties}><span/><span className="vd-ranking__nome">██████████<i/></span></li>)}
      </ol>
      <div className="vd-ranking__assuntos"><p>Os assuntos campeões:</p>
        <ul>{assuntosQueCaem.map(n=><li key={n}>{n}</li>)}<li className="vd-ranking__trava"><LockKeyhole size={12} aria-hidden="true"/> o ranking completo, com a sua conta</li></ul></div>
    </figure>
  </section>;
}

function Provas(){
  return <section className="vd-secao vd-temas vd-provas" aria-labelledby="vd-provas">
    <div>
      <Cabeca id="vd-provas" sobre="Provas oficiais" titulo={<>Uma casa só, <em>para a prova que você vai fazer.</em></>}>Escolha a sua e treine com o que aquela banca já perguntou, por edição ou por tema.</Cabeca>
      <ul className="vd-provas__lista" data-revelar>{objetivos.map(o=><li key={o.id}><a href={o.destino}><strong>{o.nome}</strong><span>{o.titulo}</span><ArrowRight size={16} aria-hidden="true"/></a></li>)}</ul>
    </div>
    <SeletorR4/>
  </section>;
}

const engenharia=[
  ["Estudamos a banca","Lemos as provas já aplicadas: os assuntos que voltam, o tamanho do enunciado e o tipo de alternativa que derruba."],
  ["Entendemos como ela pergunta","Para cada tema, vemos o que costuma ser cobrado e onde está a armadilha."],
  ["Escrevemos as questões","A partir disso e dos livros, escrevemos questões novas no formato do TEP, com comentário."]
];
function Simulados(){
  const cenario=usarCenario("investiga/capa");
  return <section className="vd-secao vd-engenharia" aria-labelledby="vd-simulados">
    <div className="vd-engenharia__arte" aria-hidden="true" data-revelar><img src={cenario} alt="" width={900} height={506} loading="lazy" decoding="async" draggable={false}/><Brisa tipo="po"/></div>
    <div>
      <Cabeca id="vd-simulados" sobre="Ped Questões Simulados" titulo={<>Engenharia reversa <em>da banca.</em></>}>As provas oficiais acabam. Para você treinar além delas, escrevemos questões do jeito que a prova costuma perguntar.</Cabeca>
      <ol className="vd-engenharia__passos">{engenharia.map(([titulo,texto],i)=><li key={titulo} data-revelar><span className="px-numero" aria-hidden="true">{i+1}</span><div><h3>{titulo}</h3><p>{texto}</p></div></li>)}</ol>
      <p className="vd-nota" data-revelar>Não são questões oficiais, e isso está indicado na tela. <a href="#/treinar?prova=objetiva&ped=1">Abrir os simulados</a></p>
    </div>
  </section>;
}

function Flashcards(){
  const cenario=usarCenario("quadros/flashcards");
  return <section className="vd-secao vd-flash" aria-labelledby="vd-flash">
    <div>
      <Cabeca id="vd-flash" sobre="Revisão e flashcards" titulo={<>O que você erra <em>volta na hora certa.</em></>}>Você responde e diz se teve certeza. O que errou volta logo; o que acertou com certeza volta bem mais tarde.</Cabeca>
      <ul className="vd-lista" data-revelar>{["Revisão marcada sem planilha nem anotação","Caderno de erros montado sozinho","Um flashcard leva segundos: cabe na fila do café"].map(x=><li key={x}><Check size={15} aria-hidden="true"/> {x}</li>)}</ul>
      <a className="vd-link" href="#/flashcards" data-revelar>Conhecer os flashcards <ArrowRight size={14} aria-hidden="true"/></a>
    </div>
    <img className="vd-flash__capa" src={cenario} alt="" width={1600} height={640} loading="lazy" decoding="async" data-revelar/><Brisa tipo="ceu"/>
  </section>;
}

const recursos=[
  [desempenho,"Desempenho por tema","Seu acerto em cada área, os temas que estão ficando para trás e onde vale gastar o próximo minuto.","/desempenho",""],
  [atlas,"Atlas 3D","Anatomia de um adulto para girar, aproximar e explorar por camadas, no navegador.","/atlas",""],
  [exantemas,"Manual de exantemas","Monte o quadro da criança e compare as doenças lado a lado.","/exantemas",""],
  [vacinas,"Vacinas","O calendário vacinal por idade.","/vacinas","Prévia"],
  [dificeis,"Caderno de erros","As questões que você errou, juntas, para refazer até acertar.","/erros",""],
  [calculadoras,"Calculadoras","Escores, curvas e contas, passo a passo. Apenas para estudo.","/calculadoras"]
] as const;
function Recursos(){
  return <section className="vd-secao" aria-labelledby="vd-recursos">
    <Cabeca id="vd-recursos" sobre="Tudo o que vem junto" titulo={<>E para saber <em>se você está pronto.</em></>}>Os três planos liberam tudo isto{LIMITES?", e parte também abre na conta grátis":""}. Nenhum recurso fica de fora do mensal.</Cabeca>
    <div className="vd-recursos">{recursos.map(([arte,titulo,texto,destino,estado])=><a key={titulo} className="vd-recurso" href={"#"+destino} data-revelar>
      <img src={arte} alt="" width={612} height={304} loading="lazy" decoding="async"/><h3>{titulo}{estado&&<small>{estado}</small>}</h3><p>{texto}</p><span className="vd-recurso__ver">Ver como funciona <ArrowRight size={13} aria-hidden="true"/></span></a>)}</div>
  </section>;
}

function Garantia(){
  return <section className="vd-garantia" aria-labelledby="vd-garantia">
    <div className="vd-garantia__selo" aria-hidden="true" data-revelar><strong>7</strong><span>dias de garantia</span></div>
    <div className="vd-garantia__texto">
      <p className="vd-sobre">Para experimentar sem risco</p>
      <h2 id="vd-garantia">Não gostou? O dinheiro volta.</h2>
      <p>{vendasAbertas?"Você tem":"Quando as assinaturas abrirem, você terá"} 7 dias depois da compra para desistir, sem justificar, e receber o valor inteiro de volta, no Pix ou no cartão.</p>
      <p className="vd-nota">Suas respostas, revisões e desempenho continuam guardados. <a href="#/condicoes-assinatura">Ler as Condições da Assinatura</a></p>
    </div>
  </section>;
}

function Duvidas(){
  const [m,s,a]=[plano("mensal"),plano("semestral"),plano("anual")];
  const itens:[string,ReactNode][]=[
    ["Qual plano escolher?",<>Os três liberam os mesmos recursos. O mensal custa {reais(m.centavos)} por mês. O semestral, {reais(s.centavos)} a cada 6 meses, o que dá {reais(porMes(s))} por mês. O anual, {reais(a.centavos)} por ano, o que dá {reais(porMes(a))} por mês. Se você ainda não sabe quanto tempo vai estudar, comece pelo mensal.</>],
    ...(!vendasAbertas?[["Já posso assinar?",<>Ainda não. Esta página mostra os planos e os valores, mas nenhum pagamento é aceito. Enquanto isso, <a href="#/treinar">{LIMITES?"treine com a conta grátis":"treine à vontade"}</a>.</>] as [string,ReactNode]]:[]),
    ...(LIMITES?[["O que dá para usar sem pagar?",<>Com a conta grátis, você responde {GRATIS.questao} questões e estuda {GRATIS.flashcard} flashcards a cada 24 horas, com revisão, caderno de erros e desempenho. A tabela acima mostra tudo.</>],
      ["O que acontece com os meus dados se eu parar de assinar?",<>Suas respostas, revisões e o cronograma que você montou continuam guardados. A conta volta a ser grátis, e o que é do plano reabre se você assinar de novo.</>]] as [string,ReactNode][]:[]),
    ["O plano renova sozinho?",<>No cartão, sim, no fim de cada período, até você cancelar nesta página. No Pix, não: é um pagamento único. Nos 7 dias finais do Pix, dá para pagar o período seguinte ou passar para o cartão, sem perder nenhum dia.</>],
    ["Serve para o TEP e para o R4? E para outras provas?",<>Sim. O acervo tem as provas do Título de Especialista em Pediatria, da residência com pré-requisito em Pediatria (R4), do acesso direto (R1), do Revalida e de concursos para pediatra, cada uma no seu lugar.</>],
    ["Todas as questões têm comentário?",<>Não. Os comentários começaram pelo TEP e continuam sendo escritos. Eles citam os livros usados, mas ainda não passaram pela revisão da pediatra. As outras provas têm a resposta da banca. Quando a banca não divulgou o gabarito, a resposta aparece como provável ou provisória.</>],
    ["O que são os Ped Questões Simulados?",<>Provas montadas com questões escritas pelo Ped Questões, no formato do TEP. Não são questões oficiais, e isso está indicado na tela.</>],
    ["Posso usar junto com um curso?",<>Pode. O Ped Questões não é um curso: é onde você treina com as provas e organiza o que estudar a cada dia.</>],
    ["Funciona no celular?",<>Sim, no celular, no tablet e no computador, sem instalar nada.</>],
    ["Posso usar as calculadoras no atendimento?",<>Não. Elas servem só para estudo e não passaram por revisão médica individual. O resultado não substitui a avaliação de cada paciente, a bula nem o protocolo do serviço, e a decisão clínica é sempre de quem atende.</>]
  ];
  return <section className="vd-secao vd-faq" aria-labelledby="vd-duvidas">
    <Cabeca id="vd-duvidas" sobre="Dúvidas" titulo="Perguntas frequentes">As respostas que decidem a compra, sem letra miúda.</Cabeca>
    <div className="vd-faq__lista" data-revelar>{itens.map(([p,r])=><details key={p}><summary>{p}</summary><p>{r}</p></details>)}</div>
  </section>;
}

function Fim({alvo,nome,venda}:{alvo:RefObject<HTMLElement>;nome:string;venda:Venda}){
  const cenario=usarCenario("casa/varanda");
  return <section className="vd-final" ref={alvo} aria-labelledby="vd-final">
    <div className="vd-cena"><img src={cenario} alt="" width={1254} height={410} loading="lazy" decoding="async" draggable={false}/><Brisa tipo="luz"/></div>
    <div className="vd-final__cabeca">
      <div><h2 id="vd-final">{nome?nome+", que tal":"Que tal"} deixar o próximo dia de estudo pronto?</h2>
        <p>Mensal, semestral ou anual: os três liberam os mesmos recursos.</p></div>
      <Retrato cena="leitura" className="vd-final__pepe" src={pepe} alt="" width={420} height={420} loading="lazy" decoding="async" draggable={false}/>
    </div>
    {!venda.compra.assinatura?.ativa&&<CartoesPlanos aberta={vendasAbertas} local="final" aoEscolher={venda.escolher} rotulo={venda.rotulo} ocupado={venda.ocupado}/>}
    <p className="vd-final__gratis">{vendasAbertas?"Ainda não é a hora?":"Nada é cobrado hoje."} <a href="#/treinar">{vendasAbertas?"Comece por um treino":"Comece agora por um treino"}</a>.</p>
    <Rodape/>
  </section>;
}
