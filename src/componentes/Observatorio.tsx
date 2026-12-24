import {useEffect,useState,useRef} from "react";
import dia from "../arte/cenarios/observatorio-dia.webp";
import noite from "../arte/cenarios/observatorio-noite.webp";
import {larguras,tamanhos} from "./cenarioInicio";
import {viagem} from "./viagens";
import "./observatorio.css";

export function useCenarioInicio(inicio:boolean,pausa:boolean){
  const ler=()=>viagem(Date.now(),location.search);
  const [faixa,definir]=useState(()=>inicio?ler():null);
  useEffect(()=>{
    if(!inicio||pausa)return;
    let relogio=0;
    const conferir=()=>{
      clearTimeout(relogio);
      if(document.hidden)return;
      const atual=ler();
      definir(atual);
      relogio=window.setTimeout(conferir,Math.max(1,atual.proxima-Date.now()));
    };
    conferir();
    document.addEventListener("visibilitychange",conferir);
    window.addEventListener("pageshow",conferir);
    return ()=>{
      clearTimeout(relogio);
      document.removeEventListener("visibilitychange",conferir);
      window.removeEventListener("pageshow",conferir);
    };
  },[inicio,pausa]);
  return inicio && faixa ? faixa.cenario : "quarto";
}

const artes=import.meta.glob("../arte/cenarios/observatorio-*.webp",{eager:true,import:"default"}) as Record<string,string>;
const minis=import.meta.glob("../arte/cenarios/mini/observatorio-*.webp",{eager:true,import:"default"}) as Record<string,string>;
/** A pintura no tamanho da tela e, por baixo dela, a miniatura que já vem no código: a cena nunca abre vazia. */
const pintura=(nome:"dia"|"noite")=>({
  srcSet:larguras.map(l=>artes["../arte/cenarios/observatorio-"+nome+(l===2172?"":"-"+l)+".webp"]+" "+l+"w").join(", "),
  sizes:tamanhos,
  style:{background:`url("${minis["../arte/cenarios/mini/observatorio-"+nome+".webp"]}") 0 0 / 100% 100% no-repeat`}
});

const pontos=[[59,21],[61,32],[64,16],[66,28],[70,17],[72,32],[75,24],[78,28],[68,38],[63,27]];
const lampadas=[[49.4,5],[54.6,8.8],[59.9,8.8],[65.1,5],[73,8.7],[79.3,8.7],[84.2,5.3]];

export function Observatorio({escuro}:{escuro:boolean}){
  const [ativo,mudar]=useState(escuro);
  const [visivel,ver]=useState(false);
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const palco=ref.current!;
    const obs=new IntersectionObserver(([v])=>ver(v.isIntersecting));
    obs.observe(palco);
    return ()=>obs.disconnect();
  },[]);
  useEffect(()=>{
    if(ativo===escuro)return;
    let cancelou=false;
    const imagem=new Image();
    const {srcSet,sizes}=pintura(escuro?"noite":"dia");
    imagem.sizes=sizes;
    imagem.srcset=srcSet;
    imagem.src=escuro?noite:dia;
    imagem.decode().then(()=>{if(!cancelou)mudar(escuro)}).catch(()=>{});
    return ()=>{cancelou=true};
  },[escuro,ativo]);
  return <div className="observatorio" aria-hidden="true" ref={ref} data-ativo={visivel} data-luar={ativo}>
    <div className="obs-pintura">
      <img {...{fetchpriority:"high"}} {...pintura(ativo?"noite":"dia")} src={ativo?noite:dia} alt="" draggable={false} decoding="async" width="2172" height="724"/>
      <span className="obs-luz"/>
      {ativo&&<><span className="obs-meteoro"/>{lampadas.map(([x,y],i)=>
        <span className="obs-lampada" key={i} style={{left:x+"%",top:y+"%",animationDelay:-.74*i+"s"}}/>)}</>}
      {pontos.map(([x,y],i)=><span key={i} className="obs-ponto" style={{left:(ativo?x:x-8)+"%",top:(ativo?y:y+35)+"%",
        animationDelay:-i*1.21+"s",animationDuration:((ativo?3:6)+i%4*.83)+"s"}}/>)}
    </div>
  </div>;
}
