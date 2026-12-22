import {useEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {ArrowRight,BookOpen,ChartNoAxesColumn,Check,ChevronDown,Info,Search,Signal,SignalHigh,SignalLow,SignalMedium,
  Table2,Target,TrendingDown,TrendingUp,Zap} from "lucide-react";
import gigiDia from "../../arte/turma/temas-gigi-dia.webp";
import gigiNoite from "../../arte/turma/temas-gigi-noite.webp";
import vazioDia from "../../arte/turma/temas-vazio-dia.webp";
import vazioNoite from "../../arte/turma/temas-vazio-noite.webp";
import {useTurma} from "../../componentes/Turma";
import {EmblemaArea} from "./EmblemaArea";
import {Objeto} from "../../componentes/Objeto";
import type {Estado} from "../desempenho/metricas";
import {edicoesTep} from "../desempenho/frequencia";
import {gravar,ler} from "../historico";
import {corDaArea,ehUmaDas13,indiceDeResumos,semAcento,type ResumoCurto} from "./areas";
import {PERIODOS,QUESTOES_POR_TREINO,marca,montarRanking,paraTreinar,prioridade,recortar,
  type Area,type Assunto,type Marca,type Nivel} from "./ranking";
import "./temas.css";

const NIVEIS:Nivel[]=[4,3,2,1];
const ROTULO_NIVEL:Record<Nivel,string>={4:"Prioridade máxima",3:"Prioridade alta",2:"Prioridade média",1:"Prioridade baixa"};
const EXPLICA_NIVEL:Record<Nivel,string>={
  4:"O quarto dos assuntos da área com mais questões. Comece por eles.",
  3:"O segundo quarto: ainda bastante cobrados.",
  2:"O terceiro quarto: caem de vez em quando.",
  1:"O quarto com menos questões. Deixe para depois."
};
const ICONE_NIVEL={4:Signal,3:SignalHigh,2:SignalMedium,1:SignalLow};
const TOP=20;
const CHAVE_PERIODO="ped:temas:periodo";
const CHAVE_COMENTADAS="ped:temas:so-comentadas";

const num=(n:number)=>n.toLocaleString("pt-BR");
const questoes=(n:number)=>num(n)+(n===1?" questão":" questões");
const edicoesTexto=(n:number)=>num(n)+(n===1?" edição":" edições");
const listar=(nomes:(string|number)[])=>nomes.length<2?nomes.join(""):nomes.slice(0,-1).join(", ")+" e "+nomes[nomes.length-1];
const corDe=(area:string)=>({"--tq-cor":corDaArea(area)}) as CSSProperties;

/** Selo de prioridade: texto e ícone de barras, nunca só a cor. */
function SeloNivel({nivel}:{nivel:Nivel}) {
  const Icone=ICONE_NIVEL[nivel];
  return <span className={"tq-nivel tq-nivel--"+nivel}><Icone size={14} aria-hidden="true"/>{ROTULO_NIVEL[nivel]}</span>;
}

function SeloTendencia({t}:{t:Assunto["tendencia"]}) {
  if(!t) return null;
  return <span className={"tq-tendencia tq-tendencia--"+t}>
    {t==="alta"?<TrendingUp size={12} aria-hidden="true"/>:<TrendingDown size={12} aria-hidden="true"/>}{t==="alta"?"em alta":"em queda"}</span>;
}

/** Quantas questões do assunto já têm comentário publicado. */
const comentadas=(m:Marca)=>m.comentadas===m.total?"todas comentadas":m.comentadas?num(m.comentadas)+(m.comentadas===1?" comentada":" comentadas"):"comentários em preparo";

/** O que a pessoa já fez no assunto, em uma frase curta. */
function progresso(m:Marca):string {
  if(!m.feitas) return "ainda não visto";
  const base=m.feitas===m.total?"você fez todas":"você fez "+num(m.feitas)+" de "+num(m.total);
  return m.acerto===null?base:base+", "+m.acerto+"% de acerto";
}

/** Parte da área em cada edição contada: colunas com leitura por toque, foco ou tabela. */
function AoLongoDasEdicoes({area}:{area:Area}) {
  const [tabela,alternar]=useState(false);
  const [foco,focar]=useState<number|null>(null);
  const pontos=area.porEdicao;
  if(pontos.length<3) return null;
  const maximo=Math.max(...pontos.map(p=>p.pct),1);
  const teto=Math.ceil(maximo/5)*5;
  const p=foco===null?null:pontos[foco];
  const metade=Math.floor(pontos.length/2);
  const media=(lista:typeof pontos)=>100*lista.reduce((s,x)=>s+x.n,0)/Math.max(1,lista.reduce((s,x)=>s+x.total,0));
  const antes=media(pontos.slice(0,metade)), depois=media(pontos.slice(metade));
  const um=(n:number)=>n.toLocaleString("pt-BR",{maximumFractionDigits:1});
  return <div className="tq-serie">
    <div className="tq-serie__cabeca">
      <div><h3>Ao longo das edições</h3>
        <p>Parte de {area.nome.toLocaleLowerCase("pt-BR")} nas questões contadas de cada edição.</p></div>
      <button type="button" className="tq-alternar" aria-pressed={tabela} onClick={()=>alternar(!tabela)}>
        {tabela?<ChartNoAxesColumn size={15}/>:<Table2 size={15}/>}{tabela?"Ver gráfico":"Ver tabela"}</button>
    </div>
    {tabela?<div className="tq-rolagem"><table className="tq-tabela">
      <caption className="tq-leitor">Questões de {area.nome} por edição do TEP</caption>
      <thead><tr><th scope="col">Edição</th><th scope="col">Da área</th><th scope="col">Contadas</th><th scope="col">Parte</th></tr></thead>
      <tbody>{pontos.map(x=><tr key={x.ano}><th scope="row">TEP {x.ano}</th><td>{x.n}</td><td>{x.total}</td><td>{um(x.pct)}%</td></tr>)}</tbody>
    </table></div>:<>
      <div className="tq-colunas" style={{gridTemplateColumns:"repeat("+pontos.length+",minmax(0,1fr))"}} onMouseLeave={()=>focar(null)}>
        <span className="tq-colunas__teto" aria-hidden="true">{teto}%</span>
        {pontos.map((x,i)=><button type="button" key={x.ano} className="tq-coluna" aria-pressed={foco===i}
          aria-label={"TEP "+x.ano+": "+questoes(x.n)+" de "+x.total+", "+um(x.pct)+"%"}
          onMouseEnter={()=>focar(i)} onFocus={()=>focar(i)} onBlur={()=>focar(null)} onClick={()=>focar(i)}>
          <span style={{height:(x.pct/teto*100)+"%"}}/></button>)}
      </div>
      <div className="tq-colunas__eixo" aria-hidden="true"><span>{pontos[0].ano}</span><span>{pontos[metade].ano}</span><span>{pontos[pontos.length-1].ano}</span></div>
      <p className="tq-serie__leitura" role="status">{p
        ?<><b>TEP {p.ano}</b> · {questoes(p.n)} de {p.total} contadas ({um(p.pct)}%)</>
        :<>Primeira metade das edições: {um(antes)}%. Segunda metade: {um(depois)}%. Toque numa coluna para ver a edição.</>}</p>
    </>}
  </div>;
}

export function Temas({itens,comecar}:{itens:Estado[];comecar:(lista:Estado[])=>void}) {
  const edicoes=useMemo(()=>edicoesTep(itens),[itens]);
  const {escuro}=useTurma();
  const [salvo,salvar]=useState(()=>ler<string>(CHAVE_PERIODO,"todas"));
  const periodo=recortar(edicoes,salvo).length?salvo:"todas";
  const escolherPeriodo=(v:string)=>{salvar(v);gravar(CHAVE_PERIODO,v)};
  const [soComentadas,limitar]=useState(()=>ler<boolean>(CHAVE_COMENTADAS,false)===true);
  const ranking=useMemo(()=>montarRanking(recortar(edicoes,periodo)),[edicoes,periodo]);
  const [areaNome,definirArea]=useState("");
  const [tabela,alternarTabela]=useState(false);
  const [verTodos,abrir]=useState<Record<string,boolean>>({});
  const [busca,digitar]=useState("");
  const [resumos,carregar]=useState<ResumoCurto[]>([]);
  const detalheRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const c=new AbortController();
    // Só para saber quais assuntos têm resumo. Sem a lista, a tela funciona sem o botão.
    fetch(import.meta.env.BASE_URL+"biblioteca-tep.json",{signal:c.signal})
      .then(r=>r.ok?r.json():[]).then((l:ResumoCurto[])=>carregar(l.map(({id,titulo})=>({id,titulo})))).catch(()=>{});
    return ()=>c.abort();
  },[]);
  const resumoDe=useMemo(()=>indiceDeResumos(resumos),[resumos]);
  const marcas=useMemo(()=>new Map(ranking.assuntos.map(a=>[a.chave,marca(a.itens)])),[ranking]);
  const fezAlgo=useMemo(()=>ranking.assuntos.some(a=>marcas.get(a.chave)!.feitas>0),[ranking,marcas]);

  const semTemas=edicoes.filter(e=>!e.contadas.length).sort((a,b)=>a.ano-b.ano);
  const questoesSemTemas=semTemas.reduce((s,e)=>s+e.itens.length,0);
  const avisoRecentes=semTemas.length>0&&<>As edições de {listar(semTemas.map(e=>e.ano))} ({questoes(questoesSemTemas)}) ainda não têm nenhuma questão com tema e ficam fora de qualquer período.</>;

  if(!ranking.base) return <section className="tq"><div className="tq-vazio">
    <img className="tq-vazio__arte" src={escuro?vazioNoite:vazioDia} alt="" width={200} height={150} decoding="async" draggable={false}/>
    <div><h2>Ainda não há questões com tema para contar</h2>
      <p>O ranking aparece aqui assim que as objetivas do TEP forem classificadas por área e por assunto. Enquanto isso, você pode treinar por edição.</p>
      <a className="botao principal" href="#/treinar">Treinar por prova <ArrowRight size={16}/></a></div>
  </div></section>;

  const {areas,assuntos}=ranking;
  const area=areas.find(a=>a.nome===areaNome)??areas[0];
  const anoMin=ranking.edicoes[0].ano, anoMax=ranking.edicoes[ranking.edicoes.length-1].ano;
  const anos=anoMin===anoMax?String(anoMin):anoMin+" a "+anoMax;
  const umaEdicao=ranking.edicoes.length===1;
  const maxPct=Math.max(...areas.map(a=>a.pct),1);
  const nAreas13=areas.filter(a=>ehUmaDas13(a.nome)).length;
  const outras=areas.length-nAreas13;
  const top=assuntos.slice(0,TOP);
  const topTreinados=top.filter(a=>marcas.get(a.chave)!.feitas>0).length;
  const comTendencia=assuntos.some(a=>a.tendencia);

  function escolher(nome:string) {
    definirArea(nome);
    // No celular o detalhe fica abaixo do gráfico: leva a pessoa até ele.
    requestAnimationFrame(()=>{
      const el=detalheRef.current;
      if(!el) return;
      const topo=el.getBoundingClientRect().top;
      if(topo>window.innerHeight*0.6||topo<0)
        el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
      el.focus({preventScroll:true});
    });
  }

  const treinar=(lista:Estado[])=>comecar(paraTreinar(lista,soComentadas));
  const semTreino=(m:Marca)=>soComentadas&&!m.comentadas;
  const totalComentadas=[...marcas.values()].reduce((s,m)=>s+m.comentadas,0);
  function acoes(a:Assunto,curto:boolean) {
    const r=resumoDe(a.nome);
    return <span className="tq-acoes">
      {r&&<a className="tq-acao tq-acao--leve" href={"#/resumos/"+encodeURIComponent(r.id)} aria-label={"Ler o resumo: "+r.titulo}>
        <BookOpen size={15} aria-hidden="true"/><span className={curto?"tq-leitor":"tq-acao__mais"}>Ler o resumo</span></a>}
      <button type="button" className="tq-acao" disabled={semTreino(marcas.get(a.chave)!)} title={semTreino(marcas.get(a.chave)!)?"Ainda sem questão comentada":undefined} onClick={()=>treinar(a.itens)} aria-label={"Treinar este tema: "+a.nome}>
        <span>Treinar<span className="tq-acao__mais">{curto?"":" este tema"}</span></span><ArrowRight size={14} aria-hidden="true"/></button>
    </span>;
  }
  const presenca=(a:Assunto)=>umaEdicao?"":" · "+a.presenca+" de "+edicoesTexto(ranking.edicoes.length)+" · última em "+a.ultimoAno;
  function linha(a:Assunto) {
    const m=marcas.get(a.chave)!;
    const feito=m.feitas>0;
    return <li key={a.chave} className={"tq-foco"+(feito?" tq-foco--feito":"")}>
      <span className="tq-foco__marca" aria-hidden="true">{feito?<Check size={14}/>:null}</span>
      <span className="tq-foco__nome">
        <strong>{a.nome}<SeloTendencia t={a.tendencia}/></strong>
        <span className="tq-meta">{questoes(a.n)} · {comentadas(m)}{presenca(a)}
          {fezAlgo&&<> · <span className={feito?"tq-foco__feito":"tq-foco__novo"}>{progresso(m)}</span></>}</span>
      </span>
      {acoes(a,false)}
    </li>;
  }

  const mArea=marca(area.itens);
  const lugarArea=areas.indexOf(area)+1;
  const grupos=NIVEIS.map(n=>({n,lista:area.assuntos.filter(a=>a.nivel===n)})).filter(g=>g.lista.length);
  const visiveis=verTodos[area.nome]?grupos:grupos.filter(g=>g.n>=3);
  const escondidos=grupos.filter(g=>!visiveis.includes(g)).reduce((s,g)=>s+g.lista.length,0);
  const maximos=area.assuntos.filter(a=>a.nivel===4);
  const maximosTreinados=maximos.filter(a=>marcas.get(a.chave)!.feitas>0).length;
  const nomeMin=area.nome.toLocaleLowerCase("pt-BR");
  const fraseArea=!fezAlgo?"Os "+maximos.length+" assuntos de prioridade máxima são um bom ponto de partida em "+nomeMin+"."
    :!mArea.feitas?"Você ainda não respondeu questões de "+nomeMin+"."
    :"Você fez "+num(mArea.feitas)+" de "+questoes(mArea.total)+" de "+nomeMin+(mArea.acerto===null?"":", com "+mArea.acerto+"% de acerto")+
      ". Dos "+maximos.length+" assuntos de prioridade máxima, já treinou "+maximosTreinados+".";

  const sugeridos=[...assuntos].sort((a,b)=>fezAlgo?prioridade(b,marcas.get(b.chave)!)-prioridade(a,marcas.get(a.chave)!):b.n-a.n).slice(0,3);
  const termo=semAcento(busca);
  const achados=termo?assuntos.filter(a=>semAcento(a.nome+" "+a.area).includes(termo)):top;
  const lugarGeral=new Map(assuntos.map((a,i)=>[a.chave,i+1]));
  const duasMaiores=areas.slice(0,2);

  return <div className="tq">
    <section className="tq-heroi" aria-labelledby="tq-titulo">
      <div className="tq-heroi__texto">
        <p className="tq-selo">Temas que mais caem · TEP</p>
        <h2 id="tq-titulo">Estude primeiro o que o TEP mais cobrou</h2>
        <p className="tq-heroi__lead">O que as provas objetivas cobraram, área por área e assunto por assunto.</p>
        <p>Contamos uma por uma as <b>{num(ranking.base)}</b> questões objetivas de {edicoesTexto(ranking.edicoes.length)} do TEP ({anos}) que
          já têm tema no acervo: {nAreas13} áreas{outras>0?" e um grupo de outros temas":""}, {num(assuntos.length)} assuntos.</p>
        {fezAlgo&&<p className="tq-heroi__pessoal"><Target size={16} aria-hidden="true"/>
          {topTreinados?"Você já treinou "+(topTreinados===top.length?"todos os":topTreinados+" dos")+" "+top.length+" assuntos que mais caíram."
            :"Que tal começar pelo primeiro dos "+top.length+" assuntos que mais caíram?"}</p>}
      </div>
      <div className="tq-heroi__lado">
        <img className="tq-heroi__gigi" src={escuro?gigiNoite:gigiDia} alt="" width={260} height={195} decoding="async" draggable={false}/>
        <ol className="tq-passos" aria-label="Como usar esta página">
          <li><span className="tq-numero" aria-hidden="true">1</span><span><strong>Escolha a área</strong><span>A barra mostra quanto ela ocupou das provas.</span></span></li>
          <li><span className="tq-numero" aria-hidden="true">2</span><span><strong>Veja os assuntos que mais caíram</strong><span>Em ordem, do mais cobrado para o menos.</span></span></li>
          <li><span className="tq-numero" aria-hidden="true">3</span><span><strong>Treine ou leia o resumo</strong><span>O treino começa pelas questões que você ainda não fez.</span></span></li>
        </ol>
      </div>
    </section>

    <section className="tq-periodo" aria-label="Período contado">
      <div className="tq-periodo__opcoes" role="group" aria-label="Escolha o período">
        <span className="tq-rotulo">Período</span>
        {PERIODOS.map(([id,nome])=><button type="button" key={id} aria-pressed={periodo===id} onClick={()=>escolherPeriodo(id)}>{nome}</button>)}
        <select aria-label="Ver uma edição só" value={PERIODOS.some(([id])=>id===periodo)?"":periodo} onChange={e=>escolherPeriodo(e.target.value||"todas")}>
          <option value="">Uma edição…</option>
          {edicoes.filter(e=>e.contadas.length).map(e=><option key={e.id} value={e.id}>TEP {e.ano}</option>)}
        </select>
      </div>
      <label className="tq-comentadas"><input type="checkbox" checked={soComentadas} disabled={!totalComentadas&&!soComentadas}
        onChange={e=>{limitar(e.target.checked);gravar(CHAVE_COMENTADAS,e.target.checked)}}/>
        <span>Treinar só questões com comentário<small>{totalComentadas?questoes(totalComentadas)+" neste período. A contagem dos temas não muda.":"Ainda não há questões comentadas neste período."}</small></span></label>
      <p className="tq-conta" role="status"><Info size={16} aria-hidden="true"/><span>
        <b>Entram na conta {num(ranking.base)} de {num(ranking.objetivas)} objetivas</b> {umaEdicao?"do TEP "+anoMin:"das "+ranking.edicoes.length+" edições de "+anos}
        {ranking.semClassificacao>0?<>; {questoes(ranking.semClassificacao)} {umaEdicao?"desta edição":"dessas edições"} ainda {ranking.semClassificacao===1?"está":"estão"} sem tema</>:null}. {avisoRecentes} Frequência
        passada não garante a prova seguinte.</span></p>
    </section>

    <section className="tq-sugestao" aria-labelledby="tq-sug-titulo">
      <header className="tq-cabeca"><span className="tq-numero" aria-hidden="true"><Zap size={15}/></span><div>
        <h2 id="tq-sug-titulo">{fezAlgo?"O que estudar agora":"Por onde começar"}</h2>
        <p>{fezAlgo?"Pesa o quanto o assunto caiu, o quanto você erra e o quanto falta fazer.":"Os três assuntos com mais questões neste período."}</p>
      </div></header>
      <ol className="tq-sugestao__lista">
        {sugeridos.map(a=>{
          const m=marcas.get(a.chave)!;
          return <li key={a.chave} style={corDe(a.area)}>
            <strong>{a.nome}</strong>
            <span className="tq-meta">{a.area} · {questoes(a.n)} · {comentadas(m)}{fezAlgo?" · "+progresso(m):""}</span>
            {acoes(a,true)}
          </li>;
        })}
      </ol>
    </section>

    <section className="tq-legenda" aria-labelledby="tq-legenda-titulo">
      <h2 id="tq-legenda-titulo">Como ler a prioridade</h2>
      <p>Dentro de cada área, os assuntos são divididos em quatro partes pela quantidade de questões. É uma ordem de estudo, não uma chance de cair.</p>
      <ul className="tq-legenda__lista">{NIVEIS.map(n=><li key={n}><SeloNivel nivel={n}/><span>{EXPLICA_NIVEL[n]}</span></li>)}</ul>
    </section>

    <section className="tq-explorar" aria-labelledby="tq-areas-titulo">
      <div className="tq-grafico">
        <header className="tq-cabeca"><span className="tq-numero" aria-hidden="true">1</span><div>
          <h2 id="tq-areas-titulo">Ranking das áreas</h2>
          <p>Quanto cada área ocupa das {num(ranking.base)} questões contadas. Toque numa área para ver os assuntos dela.</p>
        </div></header>
        <button type="button" className="tq-alternar" aria-pressed={tabela} onClick={()=>alternarTabela(!tabela)}>
          {tabela?<ChartNoAxesColumn size={15}/>:<Table2 size={15}/>}{tabela?"Ver como gráfico":"Ver como tabela"}</button>
        {tabela?<table className="tq-tabela">
          <caption className="tq-leitor">Questões por área, da que mais caiu para a que menos caiu</caption>
          <thead><tr><th scope="col">Lugar</th><th scope="col">Área</th><th scope="col">Questões</th><th scope="col">Parte</th></tr></thead>
          <tbody>{areas.map((a,i)=><tr key={a.nome} aria-current={a===area?"true":undefined}>
            <td>{i+1}º</td>
            <th scope="row"><button type="button" className="tq-tabela__area" onClick={()=>escolher(a.nome)}><EmblemaArea area={a.nome}/>{a.nome}</button></th>
            <td>{num(a.n)}</td><td>{num(a.pct)}%</td>
          </tr>)}</tbody>
        </table>:<ol className="tq-barras">{areas.map((a,i)=>{
          const atual=a===area;
          return <li key={a.nome}><button type="button" className={"tq-barra"+(atual?" tq-barra--atual":"")} style={corDe(a.nome)}
            aria-pressed={atual} aria-controls="tq-detalhe" onClick={()=>escolher(a.nome)}>
            <span className="tq-barra__lugar">{i+1}º</span>
            <EmblemaArea area={a.nome}/>
            <span className="tq-barra__nome"><strong>{a.nome}</strong><span className="tq-meta">{questoes(a.n)}</span></span>
            <span className="tq-barra__trilho" aria-hidden="true"><span className="tq-barra__marca" style={{width:(a.pct/maxPct*100)+"%"}}/></span>
            <span className="tq-barra__pct">{num(a.pct)}%</span>
          </button></li>;
        })}</ol>}
      </div>

      <div className="tq-detalhe" id="tq-detalhe" ref={detalheRef} tabIndex={-1} aria-labelledby="tq-detalhe-titulo" style={corDe(area.nome)}>
        <header className="tq-cabeca"><span className="tq-numero" aria-hidden="true">2</span><div>
          <p className="tq-detalhe__sobre">{lugarArea}º lugar · {num(area.pct)}% das questões contadas</p>
          <h2 id="tq-detalhe-titulo">{area.nome}</h2>
          <p>{questoes(area.n)} · {area.assuntos.length} {area.assuntos.length===1?"assunto":"assuntos"}</p>
        </div><EmblemaArea area={area.nome}/></header>
        <p className="tq-detalhe__pessoal">{fraseArea}</p>
        <AoLongoDasEdicoes key={area.nome+periodo} area={area}/>
        {visiveis.map(g=><div key={g.n} className="tq-grupo">
          <div className="tq-grupo__cabeca"><SeloNivel nivel={g.n}/><span className="tq-meta">{g.lista.length} {g.lista.length===1?"assunto":"assuntos"}</span></div>
          <ul className="tq-focos">{g.lista.map(linha)}</ul>
        </div>)}
        {escondidos>0&&<button type="button" className="tq-alternar tq-mais" onClick={()=>abrir(v=>({...v,[area.nome]:true}))}>
          <ChevronDown size={15}/>Ver os outros {escondidos} assuntos (prioridade média e baixa)</button>}
        <button type="button" className="botao principal tq-area__treinar" disabled={semTreino(mArea)} onClick={()=>treinar(area.itens)}>
          <Zap size={16}/>Treinar a área inteira</button>
        <p className="tq-meta">Cada treino abre até {QUESTOES_POR_TREINO} questões: primeiro as que você ainda não fez, depois os seus erros.</p>
      </div>
    </section>

    <section className="tq-top" aria-labelledby="tq-top-titulo">
      <header className="tq-cabeca"><span className="tq-numero" aria-hidden="true">3</span><div>
        <h2 id="tq-top-titulo">{termo?"Assuntos encontrados":"Tempo curto? Os "+top.length+" assuntos com mais questões"}</h2>
        <p>{termo?achados.length+" de "+assuntos.length+" assuntos, com o lugar no ranking geral.":"Somando todas as áreas, do mais frequente para o menos."}</p>
      </div>
        <label className="tq-busca"><Search size={17} aria-hidden="true"/>
          <input type="search" aria-label="Buscar assunto ou área" placeholder="Buscar assunto ou área" value={busca} onChange={e=>digitar(e.target.value)}/></label>
      </header>
      {!achados.length&&<div className="tq-top__nada"><img src={escuro?vazioNoite:vazioDia} alt="" width={160} height={120} loading="lazy" decoding="async" draggable={false}/>
        <p>Nenhum assunto com esse nome nas questões contadas. <button type="button" className="tq-link" onClick={()=>digitar("")}>Limpar a busca</button></p></div>}
      <ol className="tq-top__lista">{achados.map(a=>{
        const m=marcas.get(a.chave)!;
        const feito=m.feitas>0;
        return <li key={a.chave} className="tq-top__item" style={corDe(a.area)}>
          <span className="tq-top__posicao">{lugarGeral.get(a.chave)}</span>
          <span className="tq-top__nome"><strong>{a.nome}<SeloTendencia t={a.tendencia}/></strong>
            <span className="tq-meta">{feito&&<span className="tq-top__visto" aria-hidden="true"><Check size={13}/></span>}
              <span className="tq-ponto" aria-hidden="true"/>{a.area} · {questoes(a.n)} · {comentadas(m)}{fezAlgo?" · "+progresso(m):""}</span></span>
          {acoes(a,true)}
        </li>;
      })}</ol>
    </section>

    <section className="tq-proximo" aria-label="Próximos passos">
      <a className="tq-proximo__cartao" href="#/cronograma"><Objeto id="cronograma"/>
        <span><strong>Leve esta ordem para o cronograma</strong><span>Monte as metas da semana começando pelas áreas e pelos assuntos que mais caíram.</span></span>
        <ArrowRight size={18} aria-hidden="true"/></a>
      <a className="tq-proximo__cartao" href="#/revisao"><Objeto id="revisao"/>
        <span><strong>Revisão</strong><span>O que você errou ou marcou com dúvida volta no dia certo. A fila de hoje está aqui.</span></span>
        <ArrowRight size={18} aria-hidden="true"/></a>
      <a className="tq-proximo__cartao" href="#/resumos"><Objeto id="resumos"/>
        <span><strong>Resumos do TEP</strong><span>{resumos.length?resumos.length+" resumos em prévia, aguardando revisão clínica.":"Biblioteca em prévia, aguardando revisão clínica."} Os assuntos com resumo têm o botão de leitura ao lado.</span></span>
        <ArrowRight size={18} aria-hidden="true"/></a>
    </section>

    <section className="tq-perguntas" aria-labelledby="tq-perguntas-titulo">
      <h2 id="tq-perguntas-titulo">Perguntas rápidas</h2>
      <dl>
        <div><dt>De onde vêm os números?</dt>
          <dd>Das provas objetivas do TEP que estão no acervo. Cada questão com área e assunto conta uma vez. O número ao lado de cada assunto
            é quantas questões dele há no período escolhido; a porcentagem da área é a parte dela nesse total. As discursivas e as provas de outras instituições não entram.</dd></div>
        <div><dt>O que fica de fora?</dt>
          <dd>{ranking.semClassificacao>0?<>Neste período, {questoes(ranking.semClassificacao)} ainda sem tema. </>:null}{avisoRecentes||"Todas as edições do acervo já têm questões com tema."} A
            classificação está em andamento e alguns assuntos ainda aparecem com dois nomes parecidos, o que divide a contagem deles.</dd></div>
        <div><dt>Isso garante o que vai cair?</dt>
          <dd>Não. O ranking mostra o que mais caiu nas provas passadas e serve para decidir por onde começar; não é previsão nem chance de cair.
            {duasMaiores.length===2&&<> {duasMaiores[0].nome} e {duasMaiores[1].nome.toLocaleLowerCase("pt-BR")} somam {num(Math.round((duasMaiores[0].pct+duasMaiores[1].pct)*10)/10)}% do que foi contado, mas os assuntos de prioridade baixa também caem.</>}
            {comTendencia?" As marcas em alta e em queda comparam as cinco edições mais recentes do período com as anteriores, só para assuntos com cinco questões ou mais.":""}</dd></div>
      </dl>
    </section>
  </div>;
}
