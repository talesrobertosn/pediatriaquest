import {DetalhesDoCeu} from "./DetalhesDoCeu";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {useTurma} from "./Turma";

type Efeito="folhas"|"po"|"ceu"|"luz"|"vaga";
export function Brisa({tipo}:{tipo:Efeito}){
  const {pausa,escuro,sossego}=useTurma();
  const ref=useRef<HTMLSpanElement>(null);
  const [visivel,mostrar]=useState(false);
  useEffect(()=>{
    const alvo=ref.current;
    if(!alvo)return;
    const obs=new IntersectionObserver(([item])=>mostrar(item.isIntersecting));
    obs.observe(alvo);
    return ()=>obs.disconnect();
  },[]);
  const efeito=escuro&&(tipo==="folhas"||tipo==="luz")?"vaga":tipo;
  return <span ref={ref} className="ped-brisa" data-efeito={efeito} aria-hidden="true">
    {visivel&&!pausa&&!sossego&&<DetalhesDoCeu key={String(escuro)} alvo={ref}/>}
    {visivel&&!pausa&&!sossego&&Array.from({length:efeito==="ceu"?0:efeito==="folhas"?2:4},(_,i)=>
      <i key={i} style={{left:(6+i*37%88)+"%",animationDelay:-i*2.73+"s",
        animationDuration:(9+i%5)+"s",
        "--nivel":(14+i*19%67)+"%","--deriva":(i%2?1:-1)*(16+i*5)+"px"} as CSSProperties}/>)}
  </span>;
}
