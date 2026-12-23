import {useEffect,useRef,useState,type CSSProperties,type ReactNode,type RefObject} from "react";
import {ArrowRight,Check,Clock3,House,LockKeyhole,Mail,ShieldCheck,Smartphone} from "lucide-react";
import livros from "../arte/estudo/livros.webp";
import lupa from "../arte/estudo/lupa.webp";
import relogio from "../arte/cronograma/mini-simulado.webp";
import gigi from "../arte/turma/leitura-gigi-1.webp";
import varandaDia from "../arte/quadros/flashcards-dia.webp";
import varandaNoite from "../arte/quadros/flashcards-noite.webp";
import {Objeto} from "../componentes/Objeto";
import {useTurma} from "../componentes/Turma";
import {usarNome} from "../treino/nome";
import {maisDeQuestoes} from "../totalQuestoes";
import {CartoesPlanos} from "../vendas/CartoesPlanos";
import {Demonstracao} from "../vendas/Demonstracao";
import {IconeCartao,IconePix} from "../vendas/IconesPagamento";
import {PreviaCronograma} from "../vendas/PreviaCronograma";
import {SecaoBiblioteca} from "../vendas/SecaoBiblioteca";
import {SeletorR4} from "../vendas/SeletorR4";
import {objetivos} from "../vendas/objetivos";
import {plano,planos,porMes,reais,vendasAbertas} from "../vendas/planos";
import {areasQueCaem,assuntosQueCaem} from "../vendas/temas";
import {usarRevelar} from "../vendas/usarRevelar";
import "./planos.css";

/*
 * Página de vendas: a do Orto Questões (src/paginas/Assinatura.tsx), com os textos, a arte e as regras do Ped. Os planos
 * ficam no topo e voltam no fim. O nome vem da conta aberta (usarNome) e some ao sair ou trocar de conta: nada dele é
 * guardado aqui. Só o total geral de questões aparece; nenhuma contagem por área, prova ou tema.
 * Com as vendas fechadas, nenhum botão compra.
 */
const calmo=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function irPara(id:string){
  const alvo=document.getElementById(id);
  alvo?.scrollIntoView({block:"start",behavior:calmo()?"auto":"smooth"});
  alvo?.focus({preventScroll:true});
}

export default function Planos(){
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
  const melhor=planos.find(p=>p.destaque)!;
  return <div className="vd" ref={raiz}>
    <Topo alvo={topo} nome={nome}/>
    <Demonstracao nome={nome}/>
    <Tempo/>
    <Cronograma/>
    <Temas/>
    <SecaoBiblioteca/>
    <Provas/>
    <Simulados/>
    <Flashcards/>
    <Recursos/>
    <Garantia/>
    <Duvidas/>
    <Fim alvo={fim} nome={nome}/>
    <div className={"vd-barra"+(barra?" vd-barra--visivel":"")}>
      <span className="vd-barra__preco"><strong>{reais(porMes(melhor))}</strong>/mês<span className="vd-barra__extra"> no {melhor.nome.toLowerCase()}</span></span>
      <span className="vd-barra__garantia">{vendasAbertas?"Pix ou cartão":"As assinaturas ainda não abriram"}</span>
      <button type="button" className="botao vd-botao-destaque" onClick={()=>irPara("planos")}>Ver os 3 planos</button>
    </div>
  </div>;
}

function Cabeca({id,sobre,titulo,children}:{id:string;sobre:string;titulo:ReactNode;children?:ReactNode}){
  return <header className="vd-cabeca" data-revelar><p className="vd-sobre">{sobre}</p><h2 id={id}>{titulo}</h2>{children&&<p>{children}</p>}</header>;
}

function Topo({alvo,nome}:{alvo:RefObject<HTMLElement>;nome:string}){
  return <section className="vd-heroi" ref={alvo} aria-labelledby="vd-titulo">
    <div className="vd-heroi__texto">
      <p className="tr-heroi__selo">Planos do Ped Questões</p>
      <h1 id="vd-titulo">{nome?nome+", o":"O"} plantão já ocupa o seu dia. <em>O que estudar, deixe com a gente.</em></h1>
      <p className="vd-heroi__lide">Você diz a data da prova e quanto tempo tem. O cronograma monta a lista de cada dia, e você só abre e faz: entre um paciente e outro, no descanso do plantão ou à noite em casa.</p>
    </div>
    <aside className="vd-heroi__lado" aria-label="O acervo">
      <img src={livros} alt="" width={64} height={64} decoding="async" {...{fetchpriority:"high"}} draggable={false}/>
      <p className="vd-total"><strong>{maisDeQuestoes[0].toUpperCase()+maisDeQuestoes.slice(1)}</strong> <span>para treinar, contando os simulados.</span></p>
    </aside>
    <div className="vd-heroi__planos" id="planos" tabIndex={-1} role="group" aria-label="Planos e preços">
      <CartoesPlanos aberta={vendasAbertas} local="topo"/>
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
  [Clock3,"No descanso do plantão","Quinze minutos viram dez questões do assunto certo. Sem escolher filtro, sem pensar no que fazer."],
  [Smartphone,"Entre um paciente e outro","Abre no celular, faz algumas, fecha. O site guarda onde você parou e o plano conta o que já foi feito."],
  [House,"À noite, em casa","Senta, faz a lista do dia e descansa. O que fica para amanhã já está marcado."]
] as const;
function Tempo(){
  return <section className="vd-secao vd-tempo" aria-labelledby="vd-tempo">
    <Cabeca id="vd-tempo" sobre="O que mais falta na escala" titulo={<>Não falta vontade. <em>Falta tempo.</em></>}>Plantão, enfermaria, ambulatório, sala de parto. Quando sobra meia hora, o pior é gastar dez minutos decidindo o que estudar. O plano existe para isso: cada minuto livre vira a questão certa.</Cabeca>
    <div className="vd-tempo__grade">
      <ul className="vd-momentos">{momentos.map(([Icone,quando,texto])=><li key={quando} className="vd-momento" data-revelar>
        <span className="vd-momento__icone"><Icone size={20} aria-hidden="true"/></span><div><h3>{quando}</h3><p>{texto}</p></div></li>)}</ul>
      <div className="vd-promessa" data-revelar>
        <img src={relogio} alt="" width={72} height={72} loading="lazy" decoding="async" draggable={false}/>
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
      <figcaption><Objeto id="desempenho"/> Ranking das áreas <small>pelo que o TEP já cobrou</small></figcaption>
      <ol>
        {areasQueCaem.map((a,i)=><li key={a.nome} style={{"--largura":a.barra+"%"} as CSSProperties}><b>{i+1}º</b><span className="vd-ranking__nome">{a.nome}<i/></span></li>)}
        {[64, 58, 52].map((l,i)=><li key={l} className="vd-ranking__oculto" aria-hidden="true" style={{"--largura":l+"%"} as CSSProperties}><b>{i+4}º</b><span className="vd-ranking__nome">██████████<i/></span></li>)}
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
  return <section className="vd-secao vd-engenharia" aria-labelledby="vd-simulados">
    <div className="vd-engenharia__arte" aria-hidden="true" data-revelar><img src={lupa} alt="" width={180} height={150} loading="lazy" decoding="async" draggable={false}/></div>
    <div>
      <Cabeca id="vd-simulados" sobre="Ped Questões Simulados" titulo={<>Engenharia reversa <em>da banca.</em></>}>As provas oficiais acabam. Para você treinar além delas, escrevemos questões do jeito que a prova costuma perguntar.</Cabeca>
      <ol className="vd-engenharia__passos">{engenharia.map(([titulo,texto],i)=><li key={titulo} data-revelar><span className="px-numero" aria-hidden="true">{i+1}</span><div><h3>{titulo}</h3><p>{texto}</p></div></li>)}</ol>
      <p className="vd-nota" data-revelar>Não são questões oficiais, e isso está indicado na tela. <a href="#/treinar?prova=objetiva&ped=1">Abrir os simulados</a></p>
    </div>
  </section>;
}

function Flashcards(){
  const {escuro}=useTurma();
  return <section className="vd-secao vd-flash" aria-labelledby="vd-flash">
    <div>
      <Cabeca id="vd-flash" sobre="Revisão e flashcards" titulo={<>O que você erra <em>volta na hora certa.</em></>}>Você responde e diz se teve certeza. O que errou volta logo; o que acertou com certeza volta bem mais tarde.</Cabeca>
      <ul className="vd-lista" data-revelar>{["Revisão marcada sem planilha nem anotação","Caderno de erros montado sozinho","Um flashcard leva segundos: cabe na fila do café"].map(x=><li key={x}><Check size={15} aria-hidden="true"/> {x}</li>)}</ul>
      <a className="vd-link" href="#/flashcards" data-revelar>Conhecer os flashcards <ArrowRight size={14} aria-hidden="true"/></a>
    </div>
    <img className="vd-flash__capa" src={escuro?varandaNoite:varandaDia} alt="" width={520} height={325} loading="lazy" decoding="async" data-revelar/>
  </section>;
}

const recursos=[
  ["desempenho","Desempenho por tema","Seu acerto em cada área, os temas que estão ficando para trás e onde vale gastar o próximo minuto.","/desempenho",""],
  ["plantao","Atlas 3D","Anatomia de um adulto para girar, aproximar e explorar por camadas, no navegador.","/atlas",""],
  ["livro","Manual de exantemas","Monte o quadro da criança e compare as doenças lado a lado.","/exantemas",""],
  ["vacinas","Vacinas","O calendário vacinal por idade.","/vacinas","Prévia"],
  ["revisao","Caderno de erros","As questões que você errou, juntas, para refazer até acertar.","/erros",""],
  ["taxa","Calculadoras","Para estudo. Ainda não foram revisadas pela pediatra: não use com paciente.","/calculadoras","Em teste"]
] as const;
function Recursos(){
  return <section className="vd-secao" aria-labelledby="vd-recursos">
    <Cabeca id="vd-recursos" sobre="Tudo o que vem junto" titulo={<>E para saber <em>se você está pronto.</em></>}>Os três planos liberam tudo isto. Nenhum recurso fica de fora do mensal.</Cabeca>
    <div className="vd-recursos">{recursos.map(([objeto,titulo,texto,destino,estado])=><a key={titulo} className="vd-recurso" href={"#"+destino} data-revelar>
      <Objeto id={objeto}/><h3>{titulo}{estado&&<small>{estado}</small>}</h3><p>{texto}</p><span className="vd-recurso__ver">Ver como funciona <ArrowRight size={13} aria-hidden="true"/></span></a>)}</div>
  </section>;
}

function Garantia(){
  return <section className="vd-garantia" aria-labelledby="vd-garantia">
    <div className="vd-garantia__selo" aria-hidden="true" data-revelar><strong>7</strong><span>dias de garantia</span></div>
    <div className="vd-garantia__texto">
      <p className="vd-sobre">Para experimentar sem risco</p>
      <h2 id="vd-garantia">Não gostou? O dinheiro volta.</h2>
      <p>{vendasAbertas?"Você tem":"Quando as assinaturas abrirem, você terá"} 7 dias depois da compra para desistir, sem justificar, e receber o valor inteiro de volta, no Pix ou no cartão.</p>
      <p className="vd-nota">Suas respostas, revisões e desempenho continuam guardados.</p>
    </div>
  </section>;
}

function Duvidas(){
  const [m,s,a]=[plano("mensal"),plano("semestral"),plano("anual")];
  const itens:[string,ReactNode][]=[
    ["Qual plano escolher?",<>Os três liberam os mesmos recursos. O mensal custa {reais(m.centavos)} por mês. O semestral, {reais(s.centavos)} a cada 6 meses, o que dá {reais(porMes(s))} por mês. O anual, {reais(a.centavos)} por ano, o que dá {reais(porMes(a))} por mês. Se você ainda não sabe quanto tempo vai estudar, comece pelo mensal.</>],
    ...(!vendasAbertas?[["Já posso assinar?",<>Ainda não. Esta página mostra os planos e os valores, mas nenhum pagamento é aceito. Enquanto isso, <a href="#/treinar">treine à vontade</a>.</>] as [string,ReactNode]]:[]),
    ["Serve para o TEP e para o R4? E para outras provas?",<>Sim. O acervo tem as provas do Título de Especialista em Pediatria, da residência com pré-requisito em Pediatria (R4), do acesso direto (R1), do Revalida e de concursos para pediatra, cada uma no seu lugar.</>],
    ["Todas as questões têm comentário?",<>Não. Os comentários começaram pelo TEP e continuam sendo escritos. Eles citam os livros usados, mas ainda não passaram pela revisão da pediatra. As outras provas têm a resposta da banca. Quando a banca não divulgou o gabarito, a resposta aparece como provável ou provisória.</>],
    ["O que são os Ped Questões Simulados?",<>Provas montadas com questões escritas pelo Ped Questões, no formato do TEP. Não são questões oficiais, e isso está indicado na tela.</>],
    ["Posso usar junto com um curso?",<>Pode. O Ped Questões não é um curso: é onde você treina com as provas e organiza o que estudar a cada dia.</>],
    ["Funciona no celular?",<>Sim, no celular, no tablet e no computador, sem instalar nada.</>],
    ["Posso usar as calculadoras no atendimento?",<>Não. As calculadoras são uma versão de teste e ainda não foram revisadas pela pediatra. Servem só para estudo.</>]
  ];
  return <section className="vd-secao vd-faq" aria-labelledby="vd-duvidas">
    <Cabeca id="vd-duvidas" sobre="Dúvidas" titulo="Perguntas frequentes">As respostas que decidem a compra, sem letra miúda.</Cabeca>
    <div className="vd-faq__lista" data-revelar>{itens.map(([p,r])=><details key={p}><summary>{p}</summary><p>{r}</p></details>)}</div>
  </section>;
}

function Fim({alvo,nome}:{alvo:RefObject<HTMLElement>;nome:string}){
  return <section className="vd-final" ref={alvo} aria-labelledby="vd-final">
    <div className="vd-final__cabeca" data-revelar>
      <img className="vd-final__gigi" src={gigi} alt="" width={96} height={96} loading="lazy" decoding="async" draggable={false}/>
      <div><h2 id="vd-final">{nome?nome+", que tal":"Que tal"} deixar o próximo dia de estudo pronto?</h2>
        <p>Mensal, semestral ou anual: os três liberam os mesmos recursos.</p></div>
    </div>
    <CartoesPlanos aberta={vendasAbertas} local="final"/>
    <p className="vd-final__gratis">{vendasAbertas?"Ainda não é a hora?":"Nada é cobrado hoje."} <a href="#/treinar">{vendasAbertas?"Comece por um treino":"Comece agora por um treino"}</a>.</p>
    <Rodape/>
  </section>;
}
