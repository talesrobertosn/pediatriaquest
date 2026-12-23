import {useEffect,useState,type ReactNode} from "react";
import {ArrowRight,Check,RotateCcw,X} from "lucide-react";
import {ferramentas} from "../../nucleo/catalogo";
import {idadesDeEstudo,registros} from "../biblioteca/vacinas/estudo";
import type {Calendario} from "../../scripts/vacinas/formato.mjs";
import {investigacao} from "../componentes/portal/rotas";
import {useTurma} from "../componentes/Turma";
import {usarProximidade} from "./usarProximidade";
import {CARTAS,CASO,MANCHAS} from "./amostras";
import esqueleto from "../arte/quadros/esqueleto.webp";
import "./quadros.css";

const cenas=import.meta.glob(["../arte/quadros/*-{dia,noite}.webp","../arte/casa/{calculadoras,ranking}-{dia,noite}.webp"],{eager:true,import:"default"}) as Record<string,string>;

/** Um quadro do Início: a cena da ferramenta ao fundo e um pedaço dela funcionando por cima. */
function Quadro({nome,cena,destino,titulo,texto,chamada,selo,children}:{nome:string;cena:string;destino:string;titulo:ReactNode;texto:string;chamada:string;selo?:string;children?:ReactNode}){
  const {escuro}=useTurma();
  const arte=(h:string)=>cenas[`../arte/quadros/${cena}-${h}.webp`]??cenas[`../arte/casa/${cena}-${h}.webp`];
  return <section className="qd" data-quadro={nome} aria-labelledby={"qd-"+nome}>
    <img className="qd-cena" src={arte(escuro?"noite":"dia")} alt="" width="1600" height="640" loading="lazy" decoding="async" draggable={false}/>
    <div className="qd-texto">
      {selo&&<p className="qd-selo">{selo}</p>}
      <h3 id={"qd-"+nome}><a href={"#"+destino}>{titulo}</a></h3>
      <p>{texto}</p>
      <a className="qd-ir" href={"#"+destino} aria-label={chamada}>{chamada} <ArrowRight size={17} aria-hidden="true"/></a>
    </div>
    {children&&<div className="qd-vivo">{children}</div>}
  </section>;
}

function Manchas(){
  const [n,ir]=useState(0),[resposta,responder]=useState("");
  const m=MANCHAS[n];
  return <div className="qd-mancha">
    <figure><img key={m.arquivo} src={import.meta.env.BASE_URL+"figuras/"+m.arquivo} alt={"Foto de lesão de pele para reconhecer"} width="320" height="300" loading="lazy" decoding="async"/></figure>
    <div>
      <strong>{m.pista}</strong>
      <div className="qd-opcoes">{m.opcoes.map(o=><button key={o} type="button" disabled={!!resposta} data-certa={!!resposta&&o===m.certa} data-errada={resposta===o&&o!==m.certa} onClick={()=>responder(o)}>
        {o}{!!resposta&&o===m.certa&&<Check size={16} aria-label="Resposta certa"/>}{resposta===o&&o!==m.certa&&<X size={16} aria-label="Sua resposta"/>}</button>)}</div>
      <p role="status">{resposta?<><a href={"#/exantemas/"+m.id}>Ver a ficha</a> <button type="button" onClick={()=>{ir((n+1)%MANCHAS.length);responder("")}}>Outra foto</button></>:m.fonte}</p>
    </div>
  </div>;
}

function Vacinas(){
  const {alvo,perto}=usarProximidade();
  const [c,definir]=useState<Calendario|null>(null),[i,mudar]=useState(1);
  useEffect(()=>{if(!perto)return;const x=new AbortController();
    fetch(import.meta.env.BASE_URL+"vacinas/calendario.json",{signal:x.signal}).then(r=>r.ok?r.json():null).then(definir,()=>{});return()=>x.abort()},[perto]);
  const idades=c?idadesDeEstudo(c):[],idade=idades[i]??"";
  const doses=c?registros(c,idade,"pni"):[];
  return <div className="qd-caderneta" ref={alvo as never}>
    <label>Calendário do PNI <output>{idade||"…"}</output>
      <input type="range" min={0} max={c?idades.length-1:20} disabled={!c} value={i} aria-valuetext={idade} onChange={e=>mudar(e.target.valueAsNumber)}/></label>
    <ul aria-live="polite">{doses.slice(0,6).map(r=><li key={r.chave}><b>{r.v.nome.split(/ \(|; /)[0]}</b> <span>{r.d.rotulo}</span></li>)}
      {doses.length>6&&<li>e mais {doses.length-6}</li>}{c&&!doses.length&&<li>Sem dose do PNI nesta idade.</li>}</ul>
  </div>;
}

function Investigacao(){
  const [n,revelar]=useState(2),[resposta,responder]=useState("");
  const vistos=resposta?CASO.achados.length:n;
  return <div className="qd-caso">
    <ol aria-live="polite">{CASO.achados.map((a,i)=><li key={a} data-virada={i<vistos}>{i<vistos?a:<span aria-hidden="true">?</span>}</li>)}</ol>
    {resposta?<p role="status"><b>{resposta===CASO.certa?"Isso. ":"Era outra. "}</b>{CASO.certa}. <a href="#/investiga">Resolver outro caso</a></p>:<>
      <div className="qd-opcoes">{CASO.opcoes.map(o=><button key={o} type="button" onClick={()=>responder(o)}>{o}</button>)}</div>
      {n<CASO.achados.length&&<button type="button" className="qd-mais" onClick={()=>revelar(n+1)}>Pedir mais um achado</button>}</>}
  </div>;
}

function Cartas(){
  const [n,ir]=useState(0),[virada,virar]=useState(false);
  const c=CARTAS[n];
  return <div className="qd-carta">
    <button type="button" data-virada={virada} aria-label={virada?"Ver a pergunta":"Virar o cartão"} onClick={()=>virar(!virada)}>
      <span aria-hidden={virada}>{c.frente}<small>Toque para virar</small></span>
      <span aria-hidden={!virada}>{c.verso}<small>{c.fonte}</small></span>
    </button>
    {virada&&<button type="button" className="qd-mais" onClick={()=>{virar(false);ir((n+1)%CARTAS.length)}}><RotateCcw size={15} aria-hidden="true"/> Próximo cartão</button>}
  </div>;
}

function Lousa(){
  const d=__TEMAS_PED__;
  return <ol className="qd-lousa">{d?.lista.slice(0,5).map((t,i)=><li key={t.nome}><b aria-hidden="true">{i+1}</b><span>{t.nome}</span><small>{t.edicoes} de {d.edicoes} edições</small></li>)}</ol>;
}

/** Calculadoras em destaque: as mais usadas no plantão. */
const contas=["apgar","pecarn-menor-2","hidratacao-manutencao","taxa-infusao-glicose"];
const curtos:Record<string,string>={"hidratacao-manutencao":"Hidratação","pecarn-menor-2":"PECARN","taxa-infusao-glicose":"Infusão de glicose"};

export function Quadros(){
  return <section className="ini-nivel qd-parede" aria-labelledby="qd-titulo">
    <h2 id="qd-titulo">Ferramentas do plantão e da prova</h2>
    <div className="qd-grade">
      <Quadro nome="exantemas" cena="exantemas" destino="/exantemas" titulo="Que mancha é esta?" chamada="Abrir o manual de exantemas"
        texto="Marque o que você viu e o manual mostra o que combina, com foto e página do livro."><Manchas/></Quadro>
      <Quadro nome="vacinas" cena="vacinas" destino="/vacinas" titulo="O que toma nesta idade?" chamada="Abrir o calendário"
        texto="PNI, SBP e SBIm lado a lado, com a caderneta para treinar."><Vacinas/></Quadro>
      <Quadro nome="atlas" cena="atlas" destino="/atlas" titulo="Gire, aproxime, toque no osso" chamada="Abrir o Atlas 3D"
        texto="Ossos, músculos, nervos e vasos em três dimensões."><img className="qd-osso" src={esqueleto} alt="Esqueleto do Atlas 3D" width="431" height="1100" loading="lazy" decoding="async"/></Quadro>
      {investigacao&&<Quadro nome="investiga" cena="investiga" destino="/investiga" titulo="Feche o caso com menos pistas" chamada="Abrir o Investiga"
        texto="Da queixa à hipótese, uma pergunta por vez."><Investigacao/></Quadro>}
      <Quadro nome="flashcards" cena="flashcards" destino="/flashcards" titulo="Lembre antes de virar" chamada="Estudar flashcards"
        texto="O cartão volta no dia em que você começaria a esquecer."><Cartas/></Quadro>
      <Quadro nome="temas" cena="temas" destino="/temas" titulo="O que o TEP mais cobra" chamada="Ver todos os temas"
        texto="Contado prova a prova. Comece pelo que mais cai."><Lousa/></Quadro>
      <Quadro nome="calculadoras" cena="calculadoras" destino="/calculadoras" titulo="A conta do plantão, passo a passo" chamada="Abrir calculadoras" selo="Em teste"
        texto="Ainda sem revisão da pediatra: não usar com paciente.">
        <ul className="qd-contas">{contas.map(id=>ferramentas.find(f=>f.id===id)).map(f=>f&&<li key={f.id}><a href={"#/calculadoras/"+f.id}>{curtos[f.id]??f.nome}</a></li>)}</ul></Quadro>
      <Quadro nome="conquistas" cena="ranking" destino="/conquistas" titulo="Cada dia de estudo vira emblema" chamada="Ver conquistas"
        texto="Da primeira questão aos sete dias seguidos."/>
    </div>
  </section>;
}
