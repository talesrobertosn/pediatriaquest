import {Brisa} from "../../componentes/Brisa";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {ArrowDown,ArrowUp,ChevronDown,ChevronUp,Flame,LocateFixed,TrendingUp,Trophy} from "lucide-react";
import {Insignia} from "./Insignia";
import {cena,pintura,turma} from "./arte";
import type {Linha,Periodo,Ranking} from "./api";
import {TOPO,iniciais,mil,movimento,subidas} from "./regras";

/** Seta e número, sinal de igual ou "novo", com a frase para o leitor de tela e para quem para o cursor em cima. */
export function Seta({l}:{l:Linha}){
  const m=movimento(l);
  if(!m) return null;
  return <span className={"rk-seta rk-seta--"+m.tipo+(m.forte?" rk-seta--forte":"")} title={m.frase}>
    <span aria-hidden="true">{m.tipo==="novo"?"novo":m.tipo==="igual"?"=":<>{m.tipo==="subiu"?<ArrowUp size={13}/>:<ArrowDown size={13}/>}{m.quantas}</>}</span>
    <span className="so-leitor">{m.frase}</span></span>;
}
export function Fogueira({dias}:{dias:number}){
  const arte=pintura("fogueira"),frase=dias+(dias===1?" dia seguido":" dias seguidos")+" de estudo";
  return <span className="rk-fogo" title={frase}>{arte?<img src={arte} alt="" width={34} height={34} loading="lazy" decoding="async"/>:<Flame size={15} aria-hidden="true"/>}
    <span aria-hidden="true">{dias}</span><span className="so-leitor">{frase}</span></span>;
}
function Selos({l,tamanho}:{l:Linha;tamanho:number}){
  if(!l.emblemas?.length&&!l.dias) return null;
  return <span className="rk-selos">{l.emblemas?.map(id=><Insignia key={id} id={id} tamanho={tamanho}/>)}{!!l.dias&&<Fogueira dias={l.dias}/>}</span>;
}
const Nome=({l}:{l:Linha})=><strong className="rk-nome">{l.apelido}{l.voce&&<small className="rk-eu">você</small>}</strong>;

/** A cena do pódio, com a turma no chão, e uma placa embaixo de cada degrau. */
export function Podio({lista,periodo,escuro,children}:{lista:Linha[];periodo:Periodo;escuro:boolean;children?:ReactNode}){
  const {larga,alta,nova}=cena(escuro);
  return <section className="rk-palco" id="rk-podio" tabIndex={-1} aria-label={"Três primeiros, "+(periodo==="semana"?"últimos 7 dias":"geral")}>
    <div className="rk-cena" data-nova={nova||undefined}>
      <picture>{alta&&<source media="(max-width:640px)" srcSet={alta} width={900} height={1100}/>}
        <img className="rk-cena__fundo" src={larga} alt="" width={nova?1920:1620} height={nova?860:540} decoding="async" {...{fetchpriority:"high"}}/></picture><Brisa tipo="festa"/>
      <span className="rk-luzes" aria-hidden="true"><i/><i/><i/><i/><i/></span>
      {turma.map(([quem,arte])=><img key={quem} className={"rk-cena__amigo rk-cena__amigo--"+quem} src={arte} alt="" width={240} height={240} loading="lazy" decoding="async" draggable={false}/>)}
    </div>
    {lista.length>0?<ol className="rk-placas">{lista.slice(0,3).map(l=>{const medalha=pintura("medalha-"+l.posicao);
      return <li key={l.posicao} data-lugar={l.posicao} data-voce={l.voce||undefined}>
        <span className="rk-lugar">{medalha&&<img src={medalha} alt="" width={40} height={40} loading="lazy" decoding="async"/>}{l.posicao}º</span>
        <Nome l={l}/><span className="rk-placas__total"><b>{mil(l.total)}</b> {l.total===1?"questão":"questões"}</span>
        <span className="rk-placas__pe"><Selos l={l} tamanho={60}/><Seta l={l}/></span></li>})}</ol>:children}
  </section>;
}

export function QuemSubiu({lista}:{lista:Linha[]}){
  const quem=subidas(lista),arte=pintura("subiu");
  if(!quem.length) return null;
  return <section className="rk-subiu" aria-labelledby="rk-subiu-t">
    <h2 id="rk-subiu-t">Quem mais subiu</h2>
    <ol>{quem.map(({linha:l,salto,quando,de})=><li key={l.posicao} data-voce={l.voce||undefined}>
      {arte?<img src={arte} alt="" width={40} height={40} loading="lazy" decoding="async"/>:<span className="rk-subiu__icone" aria-hidden="true"><TrendingUp size={20}/></span>}
      <span><Nome l={l}/><small>do {de}º para o {l.posicao}º</small></span>
      <span className="rk-subiu__salto"><b>+{salto}</b><small>{(salto===1?"posição ":"posições ")+quando}</small></span></li>)}</ol>
  </section>;
}

function Pessoa({l,maior}:{l:Linha;maior:number}){
  return <li id={l.voce?"rk-eu":undefined} tabIndex={l.voce?-1:undefined} data-voce={l.voce||undefined}>
    <span className="rk-linhas__lugar"><b>{l.posicao}º</b><Seta l={l}/></span>
    <span className="rk-iniciais" aria-hidden="true">{iniciais(l.apelido)}</span>
    <span className="rk-linhas__quem"><Nome l={l}/><Selos l={l} tamanho={48}/></span>
    <span className="rk-linhas__total"><b>{mil(l.total)}<span className="so-leitor">{l.total===1?" questão":" questões"}</span></b>
      <i aria-hidden="true"><i style={{width:Math.max(3,l.total/maior*100)+"%"}}/></i></span></li>;
}

function rolar(id:string){
  const alvo=document.getElementById(id);
  alvo?.scrollIntoView({block:"center",behavior:document.documentElement.dataset.pausa==="true"||matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  alvo?.focus({preventScroll:true});
}

/** Do 4º lugar em diante: os 50 primeiros e, a pedido, até o 100º. Quem está depois recebe a própria linha no fim. */
export function Lista({r,periodo,pedido}:{r:Ranking;periodo:Periodo;pedido:number}){
  const [inteira,abrir]=useState(false),procurando=useRef(false);
  const eu=r.lista.find(l=>l.voce)??(r.voce.linha&&r.voce.linha.posicao>r.lista.length?r.voce.linha:null);
  const visiveis=r.lista.slice(3,inteira?undefined:TOPO),fora=eu&&eu.posicao>r.lista.length?eu:null;
  const maior=r.lista[0]?.total??1,comparou=r.lista.some(l=>movimento(l));
  function encontrar(){
    if(!eu) return;
    if(eu.posicao>TOPO&&!fora&&!inteira){procurando.current=true;abrir(true);return}
    rolar(eu.posicao<=3?"rk-podio":"rk-eu");
  }
  useEffect(()=>{if(pedido) encontrar()},[pedido]);
  useEffect(()=>{if(procurando.current){procurando.current=false;rolar("rk-eu")}},[inteira]);
  if(!visiveis.length) return null;
  return <section className="rk-lista" aria-labelledby="rk-lista-t">
    <header><div><h2 id="rk-lista-t">Classificação</h2>
        <p>Do 4º ao {visiveis[visiveis.length-1].posicao}º, por questões diferentes{periodo==="semana"?" nos últimos 7 dias":""}</p></div>
      <div className="rk-acoes">{eu&&<button type="button" className="rk-botao" onClick={encontrar}><LocateFixed size={16} aria-hidden="true"/>Encontrar minha posição</button>}
        <button type="button" className="rk-botao" onClick={()=>rolar("rk-podio")}><Trophy size={16} aria-hidden="true"/>Voltar ao pódio</button></div></header>
    {r.movimento&&(comparou?<details className="rk-legenda"><summary>Como ler as setas</summary>
      <ul><li><span className="rk-seta rk-seta--subiu" aria-hidden="true"><ArrowUp size={13}/>2</span> subiu duas posições</li>
        <li><span className="rk-seta rk-seta--desceu" aria-hidden="true"><ArrowDown size={13}/>1</span> desceu uma posição</li>
        <li><span className="rk-seta rk-seta--igual" aria-hidden="true">=</span> manteve a posição</li>
        <li><span className="rk-seta rk-seta--novo" aria-hidden="true">novo</span> entrou na lista agora</li>
        {r.lista.some(l=>l.dias)&&<li><span className="rk-fogo" aria-hidden="true"><Flame size={15}/>7</span> dias seguidos de estudo</li>}</ul>
      <p>A comparação é com o último dia registrado.</p></details>:
      <p className="rk-legenda">As setas de quem subiu e desceu aparecem a partir de amanhã. Hoje fica registrada a posição de cada um.</p>)}
    <ol className="rk-linhas" start={4}>{visiveis.map(l=><Pessoa key={l.posicao} l={l} maior={maior}/>)}</ol>
    {r.lista.length>TOPO&&<button type="button" className="rk-botao rk-mais" aria-expanded={inteira} onClick={()=>abrir(!inteira)}>
      {inteira?<ChevronUp size={17} aria-hidden="true"/>:<ChevronDown size={17} aria-hidden="true"/>}{inteira?"Mostrar só os 50 primeiros":"Mostrar até o "+r.lista.length+"º"}</button>}
    {fora&&<ol className="rk-linhas rk-linhas--fora" start={fora.posicao} aria-label="Sua posição"><Pessoa l={fora} maior={maior}/></ol>}
  </section>;
}
