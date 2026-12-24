import {useEffect,useRef,useState,type CSSProperties} from "react";
import {Check,Star} from "lucide-react";
import {estadoDe,pctDe,type Leitura,type FichaLivro as Livro} from "./dados";
import {pinturaDaCapa} from "./capas";
import {useTurma} from "../componentes/Turma";
import "./capa.css";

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
