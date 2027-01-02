import {useEffect,useLayoutEffect,useMemo,useRef,useState,type FocusEvent,type CSSProperties,type ReactNode} from "react";
import {Check,ChevronLeft,ChevronRight,List,Star} from "lucide-react";
import {areaDoCatalogo,gruposDaEstante,NOME_ESTADO,SELO_ANTIGO,novosPrimeiro,estadoDe,parouEm,pctDe,semMovimento,linkResumo,type Leitura,type FichaLivro as Livro} from "./dados";

import {Capa} from "./Capa";
export {Capa};

const MAX_FILEIRA=18;

// O navegador pode considerar visível um botão com apenas alguns pixels na faixa.
// Mova só a faixa horizontal, sem reposicionar a página ao trocar de foco.
function revelarFoco({target,currentTarget}:FocusEvent<HTMLDivElement>){
  alinharFaixa(target,currentTarget);
}

function alinharFaixa(target:Element,currentTarget:HTMLElement){
  if(!target.matches(":focus-visible")||currentTarget.scrollWidth<=currentTarget.clientWidth)return;
  const faixa=currentTarget.getBoundingClientRect(),item=target.getBoundingClientRect();
  const comSetas=currentTarget.classList.contains("bbc-fileira__trilho")&&matchMedia("(min-width:860px) and (hover:hover)").matches;
  const margem=Math.min(comSetas?36:8,Math.max(0,(faixa.width-item.width)/2));
  const esquerda=item.left-faixa.left-margem,direita=item.right-faixa.right+margem;
  if(esquerda<0||direita>0)currentTarget.scrollLeft+=esquerda<0?Math.floor(esquerda):Math.ceil(direita);
}

function revelarAposMudanca(catalogo:HTMLElement|null){
  const alvo=document.activeElement;
  if(!alvo||!catalogo?.contains(alvo)||!alvo.matches(":focus-visible"))return;
  const faixa=alvo.closest<HTMLElement>(".bbc-filtros,.bbc-fileira__trilho");
  alvo.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  if(faixa)alinharFaixa(alvo,faixa);
}

export type PropsCatalogo={
  livros:Livro[];filtrados:Livro[];ativos:boolean;area:string;busca:string;
  leituraDe:(l:Livro)=>Leitura|undefined;favoritos:string[];
  questoes:(l:Livro)=>number;erros:{livro:Livro;cobre:number}[];
  aoArea:(a:string)=>void;aoLimpar:()=>void;aoLista:()=>void;aoAbrir:(l:Livro)=>void;
};

export function Catalogo({livros,filtrados,ativos,area,busca,leituraDe,favoritos,questoes,erros,aoArea,aoLimpar,aoLista,aoAbrir}:PropsCatalogo){
  const tela=useMemo(()=>typeof matchMedia==="undefined"?null:matchMedia("(max-width:859px)"),[]);
  const [estreita,definirEstreita]=useState(!!tela?.matches);
  const catalogo=useRef<HTMLElement>(null);
  const atalho=useRef<HTMLButtonElement>(null);
  const reposicionar=useRef(false);
  useEffect(()=>{
    let largura=window.innerWidth,quadro=0;
    const ajustar=()=>{
      // O atalho muda de posição no DOM para respeitar a ordem de Tab.
      reposicionar.current=!!atalho.current?.matches(":focus-visible");
      definirEstreita(!!tela?.matches);
    };
    const redimensionar=()=>{
      if(largura===window.innerWidth)return;
      largura=window.innerWidth;
      cancelAnimationFrame(quadro);
      quadro=requestAnimationFrame(()=>revelarAposMudanca(catalogo.current));
    };
    tela?.addEventListener("change",ajustar);
    window.addEventListener("resize",redimensionar);
    return ()=>{
      tela?.removeEventListener("change",ajustar);
      window.removeEventListener("resize",redimensionar);
      cancelAnimationFrame(quadro);
    };
  },[tela]);
  useLayoutEffect(()=>{
    if(!reposicionar.current)return;
    reposicionar.current=false;
    if(document.activeElement!==document.body)return;
    atalho.current?.focus({preventScroll:true});
    revelarAposMudanca(catalogo.current);
  },[estreita]);
  const lista=<button ref={atalho} type="button" className="bbc-filtro bbc-filtro--lista" onClick={aoLista}><List size={15}/> Lista e filtros</button>;
  const continuar=useMemo(()=>livros.map(l=>({l,r:leituraDe(l)})).filter(x=>estadoDe(x.r)==="andamento")
    .sort((a,b)=>b.r!.em-a.r!.em).slice(0,12),[livros,leituraDe]);
  const cobrados=useMemo(()=>novosPrimeiro(livros.filter(l=>questoes(l)>0).sort((a,b)=>questoes(b)-questoes(a))).slice(0,MAX_FILEIRA),[livros,questoes]);
  const areas=useMemo(()=>gruposDaEstante(livros),[livros]);
  const cartao=(l:Livro,extra?:string)=><CartaoResumo key={l.id} livro={l} leitura={leituraDe(l)} favorito={favoritos.includes(l.id)} questoes={questoes(l)} extra={extra} aoAbrir={aoAbrir}/>;
  const plural=(n:number)=>n+(n===1?" resumo":" resumos");
  return <section ref={catalogo} className="bbc" id="bb-resultados" aria-label="Resumos">
    {continuar.length>0&&!ativos&&<Fileira titulo="Continuar lendo" apoio="Do parágrafo em que você parou." guia="continuar" largo>
      {continuar.map(({l,r})=><CartaoContinuar key={l.id} livro={l} leitura={r}/>)}
    </Fileira>}

    <div className="bbc-filtros" role="group" aria-label="Filtrar por área" data-guia="filtros" onFocus={revelarFoco}>
      {estreita&&lista}
      <button type="button" className="bbc-filtro" aria-pressed={!area} onClick={()=>aoArea("")}>Tudo</button>
      {areas.map(a=><button key={a.nome} type="button" className="bbc-filtro" aria-pressed={area===a.nome} onClick={()=>aoArea(area===a.nome?"":a.nome)}>{a.nome}</button>)}
      {!estreita&&lista}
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
      <div ref={trilho} className="bbc-fileira__trilho" onScroll={medir} onFocus={revelarFoco}>{children}</div>
      {!pontas.fim&&<button type="button" className="bbc-seta bbc-seta--dir" aria-label="Ver os próximos" onClick={()=>rolar(1)}><ChevronRight size={20}/></button>}
    </div>
  </section>;
}

/** Toque na capa abre a ficha do resumo (como no Orto); com Ctrl ou botão do meio, o link abre o leitor em outra aba. */
function CartaoResumo({livro,leitura,favorito,questoes,extra,aoAbrir}:{livro:Livro;leitura?:Leitura;favorito:boolean;questoes:number;extra?:string;aoAbrir:(l:Livro)=>void}){
  const estado=estadoDe(leitura),pct=pctDe(leitura);
  return <a className={"bbc-cartao bbc-cartao--"+estado} href={linkResumo(livro.id)} data-cap={livro.id}
    onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();aoAbrir(livro)}}
    aria-label={`${livro.titulo}, ${areaDoCatalogo(livro.area)}, ${livro.minutos} minutos de leitura${questoes?", com questões de prova":""}, ${estado==="andamento"?pct+"% lido":NOME_ESTADO[estado].toLowerCase()}${favorito?", favorito":""}${livro.antigo?", "+SELO_ANTIGO:""}`}>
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
  return <a className="bbc-continuar" href={linkResumo(livro.id)} aria-label={`Continuar ${livro.titulo}, ${pct}% lido${parou?`, parou em ${parou}`:""}`}>
    <Capa livro={livro} leitura={leitura} mini/>
    <span className="bbc-continuar__texto">
      <small>{areaDoCatalogo(livro.area)}</small>
      <b>{livro.titulo}</b>
      <span>{parou?`Parou em: ${parou}`:"Continue de onde parou"}</span>
      <span className="bbc-continuar__pe"><span className="bbc-barra"><i style={{width:pct+"%"}}/></span><b>{pct}%</b></span>
    </span>
  </a>;
}
