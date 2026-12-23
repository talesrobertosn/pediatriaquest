import {useEffect,useRef,useState,type ReactNode,type RefObject} from "react";
import {ArrowDown,ArrowRight,CalendarDays,Check,CreditCard,Clock3,House,QrCode,ShieldCheck,Smartphone} from "lucide-react";
import {Personagem} from "../componentes/Personagem";
import {Objeto} from "../componentes/Objeto";
import {AteAProva,Cena,Estante} from "../inicio/Comuns";
import {usarNome} from "../treino/nome";
import {listaProgramas,programas,urlR4} from "../treino/programasR4";
import {maisDeQuestoes} from "../totalQuestoes";
import {CartoesPlanos} from "../vendas/CartoesPlanos";
import {Demonstracao} from "../vendas/Demonstracao";
import {objetivos,type Objetivo} from "../vendas/objetivos";
import {plano,planos,porMes,reais,vendasAbertas} from "../vendas/planos";
import "../inicio/inicio.css";
import "./planos.css";

/*
 * Página de vendas, com as partes da do Orto Questões. A pessoa diz a prova, experimenta um comentário e só depois
 * vê o preço. O nome vem da conta aberta (usarNome) e some ao sair ou trocar de conta: nada dele é guardado aqui.
 * Só o total geral de questões aparece; nenhuma contagem por área, prova ou tema.
 * Com as vendas fechadas, nenhum botão compra.
 */
const artes=import.meta.glob<string>("../arte/objetivos/*.webp",{eager:true,import:"default"});
const artesR4=import.meta.glob<string>("../arte/r4/*.webp",{eager:true,import:"default"});
const calmo=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function irPara(id:string){
  const alvo=document.getElementById(id);
  alvo?.scrollIntoView({block:"start",behavior:calmo()?"auto":"smooth"});
  alvo?.focus({preventScroll:true});
}

export default function Planos(){
  const nome=usarNome();
  const [objetivo,escolher]=useState<Objetivo|null>(null);
  const topo=useRef<HTMLElement>(null),oferta=useRef<HTMLElement>(null);
  const [barra,mostrarBarra]=useState(false);
  // A barra com o preço aparece quando nem o topo nem os planos estão na tela.
  useEffect(()=>{
    const alvos=[topo.current,oferta.current].filter(x=>x!==null);
    if(typeof IntersectionObserver==="undefined"||alvos.length<2) return;
    const vistos=new Map<Element,boolean>();
    const o=new IntersectionObserver(l=>{
      for(const e of l) vistos.set(e.target,e.isIntersecting);
      mostrarBarra(vistos.size===alvos.length&&![...vistos.values()].some(Boolean));
    },{rootMargin:"-80px 0px 0px 0px"});
    alvos.forEach(a=>o.observe(a));
    return ()=>o.disconnect();
  },[]);
  const melhor=planos.find(p=>p.destaque)!;
  return <div className="ini vd">
    <Topo alvo={topo} nome={nome} objetivo={objetivo} escolher={escolher}/>
    <Demonstracao nome={nome}/>
    <Tempo/>
    <Cronograma/>
    <Ferramentas/>
    <section className="vd-secao" aria-labelledby="vd-resumos">
      <Cabeca id="vd-resumos" sobre="Biblioteca de resumos" titulo="Errou o tema? Leia o resumo e volte.">Cada resumo segue o que o TEP já cobrou e cita os livros usados.</Cabeca>
      <Estante semNumeros/>
    </section>
    <Oferta alvo={oferta}/>
    <Garantia/>
    <Duvidas/>
    <section className="vd-secao vd-convite" aria-labelledby="vd-convite">
      <Personagem quem="gigi" movimento="aceno" tamanho={132} quieto/>
      <div><h2 id="vd-convite">Vamos montar seu primeiro treino{nome&&", "+nome}?</h2>
        <p>{objetivo?`Já deixamos separado: ${objetivo.nome}.`:"Escolha a prova e comece por poucas questões."} {vendasAbertas?"":"Nada é cobrado hoje."}</p>
        <a className="botao principal" href={objetivo?.destino??"#/treinar"}>{objetivo?"Abrir meu treino":"Montar meu treino"} <ArrowRight size={18} aria-hidden="true"/></a></div>
    </section>
    <div className="vd-barra" data-visivel={barra}>
      <p><strong>{reais(porMes(melhor))}</strong> por mês no plano {melhor.nome.toLowerCase()}<span>{reais(melhor.centavos)} por ano<i>. {vendasAbertas?"Pix ou cartão":"As assinaturas ainda não abriram"}</i></span></p>
      <button type="button" className="botao principal" onClick={()=>irPara("planos")}>Ver os 3 planos</button>
    </div>
  </div>;
}

function Cabeca({id,sobre,titulo,children}:{id:string;sobre:string;titulo:ReactNode;children?:ReactNode}){
  return <header className="vd-cabeca"><p className="ini-selo">{sobre}</p><h2 id={id}>{titulo}</h2>{children&&<p>{children}</p>}</header>;
}

function Topo({alvo,nome,objetivo,escolher}:{alvo:RefObject<HTMLElement>;nome:string;objetivo:Objetivo|null;escolher:(o:Objetivo)=>void}){
  return <section className="vd-topo" ref={alvo} aria-labelledby="vd-titulo">
    <div className="vd-topo__quadro">
      <Cena lugar="varanda"/>
      <span className="vd-topo__turma" aria-hidden="true">{(["pepe","gigi","tata"] as const).map(q=><Personagem key={q} quem={q} movimento="aceno" tamanho={q==="gigi"?210:150} quieto/>)}</span>
      <div className="vd-topo__texto">
        <p className="ini-selo ini-selo--claro">Planos do Ped Questões</p>
        <h1 id="vd-titulo">{nome?<>{nome}, para qual prova <em>você está estudando?</em></>:<>Para qual prova <em>você está estudando?</em></>}</h1>
        <p>São {maisDeQuestoes}, contando os simulados. Você treina para a sua prova e entende por que errou.</p>
        <p className="vd-topo__acoes"><button type="button" className="botao principal" onClick={()=>irPara("experimentar")}>Experimentar uma questão <ArrowDown size={17} aria-hidden="true"/></button>
          <button type="button" className="vd-topo__link" onClick={()=>irPara("planos")}>Ver planos e preços</button></p>
      </div>
    </div>
    <div className="vd-objetivos" role="group" aria-label="Escolha a sua prova">{objetivos.map(o=>
      <button key={o.id} type="button" aria-pressed={objetivo?.id===o.id} onClick={()=>escolher(o)}>
        <img src={artes[`../arte/objetivos/${o.id}.webp`]} alt="" width="900" height="600" loading="lazy" decoding="async"/><span>{o.nome}</span></button>)}</div>
    <div aria-live="polite">{objetivo&&<div className="vd-escolhido" key={objetivo.id}>
      <div><h2>{objetivo.titulo}</h2><p>{objetivo.texto}</p></div>
      <a className="botao principal" href={objetivo.destino}>Treinar agora <ArrowRight size={17} aria-hidden="true"/></a>
      {objetivo.id==="r4"&&<ul className="vd-r4" aria-label="Especialidades do R4">{listaProgramas.filter(id=>id!=="geral").map(id=>
        <li key={id}><a href={urlR4(id)}><img src={artesR4[`../arte/r4/${id}.webp`]} alt="" width="900" height="600" loading="lazy" decoding="async"/>{programas[id].replace(/ Pediátrica$/,"")}</a></li>)}</ul>}
    </div>}</div>
  </section>;
}

function Oferta({alvo}:{alvo:RefObject<HTMLElement>}){
  return <section className="vd-secao vd-oferta" id="planos" tabIndex={-1} ref={alvo} aria-labelledby="vd-oferta">
    <Cabeca id="vd-oferta" sobre="Planos" titulo="Escolha por quanto tempo vai estudar">Os três liberam os mesmos recursos. Muda o tempo e o valor por mês.</Cabeca>
    {!vendasAbertas&&<p className="vd-aviso"><CalendarDays size={20} aria-hidden="true"/><span><b>As assinaturas ainda não abriram.</b> Nada é cobrado hoje, e você pode treinar durante a fase de testes.</span></p>}
    <CartoesPlanos aberta={vendasAbertas}/>
    <ul className="vd-confianca" aria-label={vendasAbertas?"Pagamento e garantia":"Como será o pagamento"}>
      <li><QrCode size={18} aria-hidden="true"/><span><b>Pix</b>, pagamento único pelo período</span></li>
      <li><CreditCard size={18} aria-hidden="true"/><span><b>Cartão</b>, pelo Mercado Pago</span></li>
      <li><ShieldCheck size={18} aria-hidden="true"/><span><b>7 dias</b> para desistir e receber de volta</span></li>
    </ul>
    <p className="vd-nota">Dúvida sobre os planos? <a href="#/contato">Fale com a gente</a>.</p>
  </section>;
}

const momentos=[
  [Clock3,"No intervalo do plantão","Quinze minutos viram algumas questões do assunto certo, sem montar filtro nem escolher tema."],
  [Smartphone,"Entre um paciente e outro","Abra no celular, responda e feche. O site guarda onde você parou."],
  [House,"À noite, em casa","Faça a lista do dia e pare tranquilo: o que ficou para amanhã já está marcado."]
] as const;
function Tempo(){
  return <section className="vd-secao vd-duas" aria-labelledby="vd-tempo">
    <Cabeca id="vd-tempo" sobre="Para quem está na escala" titulo={<>O plantão já ocupa o seu dia. <em>O que estudar, deixe com a gente.</em></>}>Quando sobra meia hora, o pior é gastar dez minutos decidindo por onde começar.</Cabeca>
    <ul className="vd-momentos">{momentos.map(([Icone,quando,texto])=><li key={quando}><Icone size={22} aria-hidden="true"/><div><h3>{quando}</h3><p>{texto}</p></div></li>)}</ul>
  </section>;
}

const passos=[
  ["Você conta a sua rotina","A data da prova, os minutos de cada dia e os dias de folga.",["Dia de plantão pode virar dia leve","Muda quando a sua escala mudar"]],
  ["Todo dia, a lista pronta","Questões novas por tema e as revisões no dia em que vencem.",["Hoje e a semana inteira na tela","Os temas se alternam para fixar"]],
  ["O plano se ajusta","Respondeu a mais ou a menos, ele refaz a conta e redistribui o que falta.",["Semana difícil tem ritmo menor","Reta final reservada para rever"]]
] as const;
function Cronograma(){
  return <section className="vd-secao" aria-labelledby="vd-cronograma">
    <Cabeca id="vd-cronograma" sobre="O coração do plano" titulo={<>O cronograma que <em>decide por você</em></>}>Abra, faça a lista do dia e pronto. Na prática, funciona assim:</Cabeca>
    <ol className="vd-passos">{passos.map(([titulo,texto,itens],i)=><li key={titulo}>
      <b aria-hidden="true">{i+1}</b><h3>{titulo}</h3><p>{texto}</p>
      <ul>{itens.map(x=><li key={x}><Check size={16} aria-hidden="true"/>{x}</li>)}</ul>
    </li>)}</ol>
    <AteAProva/>
  </section>;
}

const ferramentas=[
  ["revisao","Revisão e caderno de erros","O que você errou volta logo. O que você acertou com certeza volta bem mais tarde.","/revisao",""],
  ["treinar","Temas que mais caem","Infectologia, respiratório, neonatologia: veja o que o TEP já cobrou e comece por aí. Não garante a próxima prova.","/temas",""],
  ["desempenho","Desempenho por tema","Seu acerto em cada área e o que vale treinar a seguir.","/desempenho",""],
  ["livro","Flashcards","Cartões rápidos para memorizar, com a revisão marcada.","/flashcards",""],
  ["treinar","Simulados","Provas no formato do TEP, com questões escritas pelo Ped Questões e identificadas na tela.","/treinar?prova=objetiva&ped=1",""],
  ["plantao","Atlas 3D","Anatomia de um adulto para girar, aproximar e explorar por camadas.","/atlas",""],
  ["vacinas","Vacinas","O calendário vacinal por idade.","/vacinas","Prévia"],
  ["livro","Manual de exantemas","Monte o quadro da criança e compare as doenças.","/exantemas",""],
  ["plantao","Calculadoras","Para estudo. Ainda não foram revisadas pela pediatra: não use com paciente.","/calculadoras","Em teste"]
] as const;
function Ferramentas(){
  return <section className="vd-secao" aria-labelledby="vd-ferramentas">
    <Cabeca id="vd-ferramentas" sobre="Tudo o que vem junto" titulo="O mesmo acesso nos três planos">Nenhum recurso fica de fora do mensal.</Cabeca>
    <ul className="vd-ferramentas">{ferramentas.map(([objeto,titulo,texto,destino,estado])=><li key={titulo}><a href={"#"+destino}>
      <Objeto id={objeto}/><h3>{titulo}{estado&&<small>{estado}</small>}</h3><p>{texto}</p><b>Abrir <ArrowRight size={15} aria-hidden="true"/></b>
    </a></li>)}</ul>
  </section>;
}

function Garantia(){
  return <section className="vd-secao vd-garantia" aria-labelledby="vd-garantia">
    <p className="vd-garantia__selo" aria-hidden="true"><strong>7</strong>dias</p>
    <div>
      <h2 id="vd-garantia">Não gostou? O dinheiro volta.</h2>
      <p>{vendasAbertas?"Você tem":"Quando as assinaturas abrirem, você terá"} 7 dias depois da compra para desistir, sem justificar, e receber o valor inteiro de volta. Suas respostas, revisões e desempenho continuam guardados.</p>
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
  return <section className="vd-secao vd-duvidas" aria-labelledby="vd-duvidas">
    <Cabeca id="vd-duvidas" sobre="Dúvidas" titulo="Perguntas frequentes"/>
    <dl>{itens.map(([p,r])=><div key={p}><dt>{p}</dt><dd>{r}</dd></div>)}</dl>
  </section>;
}
