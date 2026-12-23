import {useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {Check,ChevronLeft,ChevronRight,List,Star} from "lucide-react";
import {AREAS,NOME_ESTADO,SELO_ANTIGO,novosPrimeiro,estadoDe,parouEm,pctDe,semMovimento,urlResumo,type Leitura,type FichaLivro as Livro} from "./dados";

import {pinturaDaCapa} from "./capas";
import {useTurma} from "../componentes/Turma";

// O catálogo também traz nomes por extenso além das 15 áreas dos filtros.
export const areasNaEstante=(livros:Livro[])=>[...new Set([...Object.keys(AREAS),...livros.map(l=>l.area)])];
const artes=import.meta.glob("../arte/estudo/*.webp",{eager:true,import:"default"}) as Record<string,string>;
const arquivo=(nome:string)=>artes[`../arte/estudo/${nome}.webp`];

function Pintura({tecido,objeto}:{tecido:string;objeto:string}){
  const ref=useRef<HTMLSpanElement>(null);
  const [visivel,mostrar]=useState(false);
  useEffect(()=>{
    const observador=new IntersectionObserver(([item])=>mostrar(item.isIntersecting));
    observador.observe(ref.current!);
    return ()=>observador.disconnect();
  },[]);
  return <span className="bbc-capa__arte" data-noite={tecido.endsWith("-noite")} ref={ref}>
    {visivel&&<>
      <img className="bbc-capa__tecido" src={arquivo(tecido)} alt="" loading="lazy" decoding="async" width={324} height={432}/>
      <img className="bbc-capa__objeto" src={arquivo(objeto)} width={210} height={172} alt="" loading="lazy" decoding="async"/>
    </>}
  </span>;
}

const MAX_FILEIRA=18;

// A faixa inferior comporta três linhas na fonte usual. Mede também depois
// de carregar a fonte para manter quatro linhas abaixo da ilustração.
function TituloCapa({titulo}:{titulo:string}){
  const ref=useRef<HTMLSpanElement>(null);
  const longa=Math.max(...titulo.split(/[\s-]+/).map(p=>p.length));
  const tamanho=Math.min(titulo.length>30?9:titulo.length>21?10.2:11.5,138/longa);
  useEffect(()=>{
    const texto=ref.current!;
    const observador=new ResizeObserver(()=>{
      if(texto.offsetHeight>texto.parentElement!.clientHeight*.24){
        texto.style.fontSize=Math.min(tamanho,7.4)+"cqw";
      }
    });
    observador.observe(texto);
    return ()=>observador.disconnect();
  },[tamanho]);
  return <span ref={ref} className="bbc-capa__titulo" lang="pt-BR" style={{fontSize:tamanho.toFixed(1)+"cqw"}}>{titulo}</span>;
}

export function Capa({livro,leitura,mini=false,favorito=false}:{livro:Livro;leitura?:Leitura;mini?:boolean;favorito?:boolean}){
  const estado=estadoDe(leitura),pct=pctDe(leitura),arte=pinturaDaCapa(livro.area,livro.id,useTurma()?.escuro);
  return <span className={"bbc-capa bbc-capa--"+estado+(mini?" bbc-capa--mini":"")+(arte?" bbc-capa--arte":"")} style={{"--capa":livro.cor} as CSSProperties} aria-hidden="true">
    <span className="bbc-capa__area" style={{fontSize:Math.min(livro.area.length>20?6:7.3,89/Math.max(...livro.area.split(/\s+/).map(p=>p.length))).toFixed(1)+"cqw"}}>{livro.area}</span>
    {arte?<Pintura {...arte}/>
      :<span className="bbc-capa__num">{livro.volume}</span>}
    {!mini&&<TituloCapa key={livro.id} titulo={livro.titulo}/>}
    {!mini&&<span className="bbc-capa__pe">Resumo do TEP</span>}
    {!mini&&favorito&&<span className="bbc-capa__fav"><Star size={13} fill="currentColor"/></span>}
    {!mini&&estado==="concluido"&&<span className="bbc-capa__lido"><Check size={14} strokeWidth={3}/></span>}
    {!mini&&estado==="andamento"&&<span className="bbc-capa__prog"><i style={{width:pct+"%"}}/></span>}
  </span>;
}

export type PropsCatalogo={
  livros:Livro[];filtrados:Livro[];ativos:boolean;area:string;busca:string;
  leituraDe:(l:Livro)=>Leitura|undefined;favoritos:string[];
  questoes:(l:Livro)=>number;erros:{livro:Livro;cobre:number}[];
  aoArea:(a:string)=>void;aoLimpar:()=>void;aoLista:()=>void;aoAbrir:(l:Livro)=>void;
};

export function Catalogo({livros,filtrados,ativos,area,busca,leituraDe,favoritos,questoes,erros,aoArea,aoLimpar,aoLista,aoAbrir}:PropsCatalogo){
  const continuar=useMemo(()=>livros.map(l=>({l,r:leituraDe(l)})).filter(x=>estadoDe(x.r)==="andamento")
    .sort((a,b)=>b.r!.em-a.r!.em).slice(0,12),[livros,leituraDe]);
  const cobrados=useMemo(()=>novosPrimeiro(livros.filter(l=>questoes(l)>0).sort((a,b)=>questoes(b)-questoes(a))).slice(0,MAX_FILEIRA),[livros,questoes]);
  const areas=useMemo(()=>areasNaEstante(livros).map(nome=>({nome,itens:novosPrimeiro(livros.filter(l=>l.area===nome))})).filter(a=>a.itens.length),[livros]);
  const cartao=(l:Livro,extra?:string)=><CartaoResumo key={l.id} livro={l} leitura={leituraDe(l)} favorito={favoritos.includes(l.id)} questoes={questoes(l)} extra={extra} aoAbrir={aoAbrir}/>;
  const plural=(n:number)=>n+(n===1?" resumo":" resumos");
  return <section className="bbc" id="bb-resultados" aria-label="Resumos">
    {continuar.length>0&&!ativos&&<Fileira titulo="Continuar lendo" apoio="Do parágrafo em que você parou." guia="continuar" largo>
      {continuar.map(({l,r})=><CartaoContinuar key={l.id} livro={l} leitura={r}/>)}
    </Fileira>}

    <div className="bbc-filtros" role="group" aria-label="Filtrar por área" data-guia="filtros">
      <button type="button" className="bbc-filtro" aria-pressed={!area} onClick={()=>aoArea("")}>Tudo</button>
      {areas.map(a=><button key={a.nome} type="button" className="bbc-filtro" aria-pressed={area===a.nome} onClick={()=>aoArea(area===a.nome?"":a.nome)}>{a.nome}</button>)}
      <button type="button" className="bbc-filtro bbc-filtro--lista" onClick={aoLista}><List size={15}/> Lista e filtros</button>
    </div>

    {ativos?<>
      <div className="bbc-fileira__cabeca">
        <h2>{area&&!busca.trim()?area:busca.trim()?`Para “${busca.trim()}”`:"Resumos filtrados"}</h2>
        <small>{plural(filtrados.length)}</small>
        <button type="button" className="bbc-fileira__tudo" onClick={aoLimpar}>Ver tudo</button>
      </div>
      {filtrados.length>0&&<div className="bbc-grade">{filtrados.map(l=>cartao(l))}</div>}
    </>:<>
      {erros.length>0&&<Fileira titulo="Cobre seus erros recentes" apoio="Os resumos dos temas das últimas questões que você errou.">
        {erros.map(e=>cartao(e.livro,`cobre ${e.cobre} ${e.cobre===1?"erro seu":"erros seus"}`))}
      </Fileira>}
      {cobrados.length>0&&<Fileira titulo="Mais cobrados nas provas" apoio="Os temas com mais questões classificadas no acervo.">
        {cobrados.map(l=>cartao(l))}
      </Fileira>}
      {areas.map(a=><Fileira key={a.nome} titulo={a.nome} apoio={plural(a.itens.length)} aoVerTudo={()=>aoArea(a.nome)}>
        {a.itens.slice(0,MAX_FILEIRA).map(l=>cartao(l))}
      </Fileira>)}
    </>}
  </section>;
}

/** Uma fileira: título, "Ver tudo" e os cartões deslizando para o lado; no computador, setas nas pontas. */
function Fileira({titulo,apoio,aoVerTudo,guia,largo=false,children}:{titulo:string;apoio?:string;aoVerTudo?:()=>void;guia?:string;largo?:boolean;children:ReactNode}){
  const trilho=useRef<HTMLDivElement>(null);
  const [pontas,definir]=useState({inicio:true,fim:true});
  const medir=()=>{const t=trilho.current;if(t)definir({inicio:t.scrollLeft<8,fim:t.scrollLeft+t.clientWidth>=t.scrollWidth-8})};
  useEffect(()=>{
    medir();
    const t=trilho.current;
    const ro=typeof ResizeObserver!=="undefined"&&t?new ResizeObserver(medir):null;
    if(ro&&t)ro.observe(t);
    return ()=>ro?.disconnect();
  },[]);
  const rolar=(lado:number)=>{const t=trilho.current;if(t)t.scrollBy({left:lado*t.clientWidth*0.85,behavior:semMovimento()?"auto":"smooth"})};
  return <section className={"bbc-fileira"+(largo?" bbc-fileira--larga":"")} aria-label={titulo} data-guia={guia}>
    <div className="bbc-fileira__cabeca">
      <h2>{titulo}</h2>
      {apoio&&<small>{apoio}</small>}
      {aoVerTudo&&<button type="button" className="bbc-fileira__tudo" onClick={aoVerTudo}>Ver tudo</button>}
    </div>
    <div className="bbc-fileira__janela">
      {!pontas.inicio&&<button type="button" className="bbc-seta bbc-seta--esq" aria-label="Ver os anteriores" onClick={()=>rolar(-1)}><ChevronLeft size={20}/></button>}
      <div ref={trilho} className="bbc-fileira__trilho" onScroll={medir}>{children}</div>
      {!pontas.fim&&<button type="button" className="bbc-seta bbc-seta--dir" aria-label="Ver os próximos" onClick={()=>rolar(1)}><ChevronRight size={20}/></button>}
    </div>
  </section>;
}

/** Toque na capa abre a ficha do resumo (como no Orto); com Ctrl ou botão do meio, o link abre o leitor em outra aba. */
function CartaoResumo({livro,leitura,favorito,questoes,extra,aoAbrir}:{livro:Livro;leitura?:Leitura;favorito:boolean;questoes:number;extra?:string;aoAbrir:(l:Livro)=>void}){
  const estado=estadoDe(leitura),pct=pctDe(leitura);
  return <a className={"bbc-cartao bbc-cartao--"+estado} href={urlResumo(livro.id)} data-cap={livro.id}
    onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();aoAbrir(livro)}}
    aria-label={`${livro.titulo}, ${livro.area}, ${livro.minutos} minutos de leitura${questoes?", com questões de prova":""}, ${estado==="andamento"?pct+"% lido":NOME_ESTADO[estado].toLowerCase()}${favorito?", favorito":""}${livro.antigo?", "+SELO_ANTIGO:""}`}>
    <Capa livro={livro} leitura={leitura} favorito={favorito}/>
    <span className="bbc-info">
      <small>{livro.minutos} min{questoes>0&&" · Questões"}</small>
      {extra&&<small className="bbc-info__extra">{extra}</small>}
      {livro.antigo&&<small className="bbc-info__antigo">{SELO_ANTIGO}</small>}
    </span>
  </a>;
}

function CartaoContinuar({livro,leitura}:{livro:Livro;leitura?:Leitura}){
  const pct=pctDe(leitura),parou=parouEm(livro,leitura);
  return <a className="bbc-continuar" href={urlResumo(livro.id)} aria-label={`Continuar ${livro.titulo}, ${pct}% lido${parou?`, parou em ${parou}`:""}`}>
    <Capa livro={livro} leitura={leitura} mini/>
    <span className="bbc-continuar__texto">
      <small>{livro.area}</small>
      <b>{livro.titulo}</b>
      <span>{parou?`Parou em: ${parou}`:"Continue de onde parou"}</span>
      <span className="bbc-continuar__pe"><span className="bbc-barra"><i style={{width:pct+"%"}}/></span><b>{pct}%</b></span>
    </span>
  </a>;
}
