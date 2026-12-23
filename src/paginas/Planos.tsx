import {useEffect,useMemo,useRef,useState,type ReactNode,type RefObject} from "react";
import {ArrowRight,CalendarDays,Check,CreditCard,Clock3,House,QrCode,ShieldCheck,Smartphone} from "lucide-react";
import {Personagem} from "../componentes/Personagem";
import {Objeto} from "../componentes/Objeto";
import {AteAProva,Cena,Estante} from "../inicio/Comuns";
import {numerosDoAcervo,usarCatalogo} from "../inicio/dados";
import {usarProximidade} from "../inicio/usarProximidade";
import {lerDados} from "../treino/historico";
import {listaProgramas} from "../treino/programasR4";
import {milQuestoes} from "../totalQuestoes";
import {areasCobradas,type AreaCobrada} from "../vendas/areas";
import {CartoesPlanos} from "../vendas/CartoesPlanos";
import {plano,planos,porMes,reais,vendasAbertas} from "../vendas/planos";
import "../inicio/inicio.css";
import "./planos.css";

/*
 * Página de vendas, na ordem da do Orto Questões: topo com os três planos, o tempo de quem estuda,
 * o cronograma, o que mais cai, os resumos, as ferramentas, a garantia, as dúvidas e os planos de novo.
 * Só promete o que o site já faz. Com as vendas fechadas, nenhum botão compra.
 */
export default function Planos(){
  const topo=useRef<HTMLElement>(null),fim=useRef<HTMLElement>(null);
  const [barra,mostrarBarra]=useState(false);
  // A barra com o preço aparece entre o topo e os planos do fim, para nunca repetir os cartões na tela.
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
  const melhor=planos.find(p=>p.destaque)!;
  return <div className="ini vd">
    <Topo alvo={topo}/>
    <Tempo/>
    <Cronograma/>
    <Areas/>
    <section className="vd-secao" aria-labelledby="vd-resumos">
      <Cabeca id="vd-resumos" sobre="Biblioteca de resumos" titulo="Leia o tema antes de treinar">Cada resumo segue o que o TEP já cobrou e cita os livros usados.</Cabeca>
      <Estante/>
    </section>
    <Ferramentas/>
    <Garantia/>
    <Duvidas/>
    <section className="vd-secao vd-final" aria-labelledby="vd-final" ref={fim}>
      <header className="vd-final__cabeca">
        <Personagem quem="gigi" movimento="aceno" tamanho={104} quieto/>
        <div><h2 id="vd-final">Deixe o próximo dia de estudo pronto</h2>
          <p>Mensal, semestral ou anual: os três liberam os mesmos recursos. Muda só o tempo e o valor por mês.</p></div>
      </header>
      <CartoesPlanos local="final" aberta={vendasAbertas}/>
      <p className="vd-nota">Ainda não é a hora? <a href="#/treinar">Continue treinando</a>.</p>
    </section>
    <div className="vd-barra" data-visivel={barra}>
      <p><strong>{reais(porMes(melhor))}</strong> por mês no plano {melhor.nome.toLowerCase()}<span>{vendasAbertas?"Pix ou cartão":"As assinaturas ainda não abriram"}</span></p>
      <button type="button" className="botao principal" onClick={()=>{
        const alvo=document.getElementById("planos");
        alvo?.scrollIntoView({block:"start"});alvo?.focus({preventScroll:true});
      }}>Ver os 3 planos</button>
    </div>
  </div>;
}

function Cabeca({id,sobre,titulo,children}:{id:string;sobre:string;titulo:ReactNode;children?:ReactNode}){
  return <header className="vd-cabeca"><p className="ini-selo">{sobre}</p><h2 id={id}>{titulo}</h2>{children&&<p>{children}</p>}</header>;
}

function Topo({alvo}:{alvo:RefObject<HTMLElement>}){
  const catalogo=usarCatalogo(),n=catalogo?numerosDoAcervo(catalogo):null;
  const feitas=useMemo(()=>{const h=lerDados().historico;return Array.isArray(h)?new Set(h.map(r=>r.id)).size:0},[]);
  return <section className="vd-topo" ref={alvo} aria-labelledby="vd-titulo">
    <div className="vd-topo__quadro">
      <Cena lugar="varanda"/>
      <span className="vd-topo__turma" aria-hidden="true">{(["pepe","gigi","tata"] as const).map(q=><Personagem key={q} quem={q} movimento="aceno" tamanho={q==="gigi"?210:150} quieto/>)}</span>
      <div className="vd-topo__texto">
        <p className="ini-selo ini-selo--claro">Planos do Ped Questões</p>
        <h1 id="vd-titulo">{feitas>=10?<>Você já respondeu {feitas.toLocaleString("pt-BR")} questões. <em>Deixe o plano escolher a próxima.</em></>:
          <>O plantão já ocupa o seu dia. <em>O que estudar, deixe com a gente.</em></>}</h1>
        <p>Você diz a data da prova e quanto tempo tem. O cronograma monta a lista de cada dia, e você só abre e faz: entre um paciente e outro, no plantão ou à noite em casa.</p>
      </div>
    </div>
    <div className="vd-oferta" id="planos" tabIndex={-1} role="group" aria-label="Escolha do plano">
      {!vendasAbertas&&<p className="vd-aviso"><CalendarDays size={20} aria-hidden="true"/><span><b>As assinaturas ainda não abriram.</b> Nada é cobrado hoje, e você pode treinar durante a fase de testes.</span></p>}
      <CartoesPlanos local="topo" aberta={vendasAbertas}/>
      <ul className="vd-confianca" aria-label={vendasAbertas?"Pagamento e garantia":"Como será o pagamento"}>
        <li><QrCode size={18} aria-hidden="true"/><span><b>Pix</b>, pagamento único pelo período</span></li>
        <li><CreditCard size={18} aria-hidden="true"/><span><b>Cartão</b>, pelo Mercado Pago</span></li>
        <li><ShieldCheck size={18} aria-hidden="true"/><span><b>7 dias</b> para desistir e receber de volta</span></li>
      </ul>
      <p className="vd-nota">Dúvida sobre os planos? <a href="#/contato">Fale com a gente</a>.</p>
    </div>
    <dl className="vd-numeros" aria-busy={!n}>
      <div><dt>questões, com os simulados</dt><dd>+{milQuestoes} mil</dd></div>
      <div><dt>provas anteriores</dt><dd>{n?n.cadernos.toLocaleString("pt-BR"):"…"}</dd></div>
      <div><dt>edições do TEP</dt><dd>{n?n.edicoesTep:"…"}</dd></div>
      <div><dt>especialidades no R4</dt><dd>{listaProgramas.filter(id=>id!=="geral").length}</dd></div>
    </dl>
  </section>;
}

const momentos=[
  [Clock3,"No intervalo do plantão","Quinze minutos viram algumas questões do assunto certo, sem montar filtro nem escolher tema."],
  [Smartphone,"Entre um paciente e outro","Abra no celular, responda e feche. O site guarda onde você parou."],
  [House,"À noite, em casa","Faça a lista do dia e pare tranquilo: o que ficou para amanhã já está marcado."]
] as const;
function Tempo(){
  return <section className="vd-secao vd-duas" aria-labelledby="vd-tempo">
    <Cabeca id="vd-tempo" sobre="Para quem está na escala" titulo={<>Não falta vontade. <em>Falta tempo.</em></>}>Plantão, enfermaria, ambulatório e consultório. Quando sobra meia hora, o pior é gastar dez minutos decidindo o que estudar.</Cabeca>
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

const pct=(v:number)=>v.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%";
function Areas(){
  const {alvo,perto}=usarProximidade();
  const catalogo=usarCatalogo();
  const [areas,definir]=useState<AreaCobrada[]|null>(null);
  const [falhou,falhar]=useState(false);
  useEffect(()=>{
    if(!perto||!catalogo) return;
    const c=new AbortController();
    fetch(import.meta.env.BASE_URL+"provas/temas.json",{signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(t=>definir(areasCobradas(catalogo,t)),()=>{if(!c.signal.aborted)falhar(true)});
    return ()=>c.abort();
  },[perto,catalogo]);
  // "Outros temas" reúne o que não cabe nas áreas: fica na conta, mas não é uma área para mostrar.
  const lista=areas?.filter(a=>a.nome!=="Outros temas").slice(0,6);
  return <section className="vd-secao vd-duas" ref={alvo} aria-labelledby="vd-areas">
    <div>
      <Cabeca id="vd-areas" sobre="Temas que mais caem" titulo={<>Veja o que já caiu. <em>Estude isso primeiro.</em></>}>Contamos as questões objetivas do TEP, uma por uma, por área e por assunto. É uma ordem de estudo pelo que já caiu; não garante a próxima prova.</Cabeca>
      <a className="botao" href="#/temas">Ver os temas <ArrowRight size={17} aria-hidden="true"/></a>
    </div>
    <figure className="vd-ranking" aria-busy={!areas&&!falhou}>
      <figcaption>Parte de cada área nas objetivas do TEP</figcaption>
      {falhou?<p className="ini-nota">Não foi possível carregar a contagem agora. <a href="#/temas">Abrir a página de temas</a></p>:
      <ol>{(lista??Array.from({length:6},()=>null)).map((a,i)=><li key={a?.nome??i}>
        <span>{a?.nome??"\u00a0"}</span><b>{a?pct(a.pct):"\u00a0"}</b>
        <i aria-hidden="true"><i style={{width:a&&lista?100*a.pct/lista[0].pct+"%":0}}/></i>
      </li>)}</ol>}
    </figure>
  </section>;
}

const ferramentas=[
  ["treinar","Todas as provas em um lugar só","TEP, R4, R1, Revalida e concursos. As objetivas do TEP têm a maior parte dos comentários; os das outras provas ainda estão por vir.","/treinar"],
  ["revisao","Revisão e caderno de erros","O que você errou volta logo. O que você acertou com certeza volta bem mais tarde.","/revisao"],
  ["desempenho","Desempenho por tema","Seu acerto em cada área e o que vale treinar a seguir.","/desempenho"],
  ["livro","Flashcards","Cartões rápidos para memorizar, com a revisão marcada.","/flashcards"],
  ["plantao","Atlas 3D","Anatomia de um adulto para girar, aproximar e explorar por camadas.","/atlas"],
  ["vacinas","Vacinas e manual de exantemas","Calendário por idade e fotos de lesões de pele para reconhecer.","/vacinas"]
] as const;
function Ferramentas(){
  return <section className="vd-secao" aria-labelledby="vd-ferramentas">
    <Cabeca id="vd-ferramentas" sobre="Tudo o que vem junto" titulo="O mesmo acesso nos três planos">Nenhum recurso fica de fora do mensal.</Cabeca>
    <ul className="vd-ferramentas">{ferramentas.map(([objeto,titulo,texto,destino])=><li key={titulo}><a href={"#"+destino}>
      <Objeto id={objeto}/><h3>{titulo}</h3><p>{texto}</p><b>Ver como funciona <ArrowRight size={15} aria-hidden="true"/></b>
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
    ["Todas as questões têm comentário?",<>Não. Os comentários começaram pelo TEP e continuam sendo escritos. As outras provas têm a resposta da banca. Quando a banca não divulgou o gabarito, a resposta aparece como provável ou provisória.</>],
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
