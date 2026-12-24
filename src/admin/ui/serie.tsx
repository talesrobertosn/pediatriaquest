import {useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from "react";
import {numero} from "../indicadores";
import {Dados} from "./graficos";

/** Os gráficos de Crescimento e Metas, trazidos do Orto (ui/torres.tsx e ui/linhas.tsx) com as cores do Ped. */
export type Cor="agua"|"castanho"|"azul"|"claro";
export type Torre={curto:string;longo:string;partes:number[];previsto?:number;meta?:number;parcial?:boolean;nota?:string};
type Formato=(n:number)=>string;

function usarLargura(){
  const caixa=useRef<HTMLDivElement>(null),[largura,medir]=useState(640);
  useLayoutEffect(()=>{
    if(!caixa.current)return;
    const r=new ResizeObserver(([e])=>medir(Math.max(240,Math.round(e.contentRect.width))));
    r.observe(caixa.current);
    return ()=>r.disconnect();
  },[]);
  return {caixa,largura};
}
/** As setas, Home e End andam de ponto em ponto; Esc fecha. */
function tecla(e:KeyboardEvent,atual:number|null,n:number,ir:(i:number|null)=>void){
  const i=atual??n-1,alvo:Record<string,number|null>={Home:0,End:n-1,Escape:null,ArrowLeft:atual===null?i:Math.max(0,i-1),ArrowRight:Math.min(n-1,i+1)};
  if(!(e.key in alvo))return;
  e.preventDefault();ir(alvo[e.key]);
}
function degrau(maximo:number,inteiros:boolean){
  const bruto=maximo/4,pot=10**Math.floor(Math.log10(bruto)),n=bruto/pot;
  const passo=(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*pot;
  return inteiros?Math.max(1,Math.ceil(passo)):passo;
}
/** Colunas com o número em cima, a parte prevista hachurada e, quando há, o traço da meta. */
export function Torres({titulo,pontos,series,formato=numero,altura=230,previsto="Projeção",meta="Meta"}:{
  titulo:string;pontos:Torre[];series:{nome:string;cor:Cor}[];formato?:Formato;altura?:number;previsto?:string;meta?:string;
}){
  const {caixa,largura}=usarLargura(),[ativo,escolher]=useState<number|null>(null),id=useId(),n=pontos.length;
  const feito=(p:Torre)=>p.partes.reduce((t,v)=>t+v,0),alto=(p:Torre)=>feito(p)+(p.previsto??0);
  const curto=(v:number)=>formato(v).replace(/,00$/,"").replace(/^R\$\s?/,"");
  const maior=Math.max(1,...pontos.map(p=>Math.max(alto(p),p.meta??0))),passo=degrau(maior,true),max=Math.ceil(maior/passo)*passo;
  const esq=Math.max(30,curto(max).length*7+10),topo=22,baixo=26,w=largura-esq-4,h=altura-topo-baixo,coluna=w/n,barra=Math.max(4,Math.min(coluna*.62,56));
  const y=(v:number)=>topo+h-v/max*h,centro=(i:number)=>esq+coluna*(i+.5);
  const cabe=coluna>=Math.max(...pontos.map(p=>curto(alto(p)).length))*6.6+4,salto=Math.max(1,Math.ceil(n/Math.max(1,Math.floor(w/48))));
  const temPrevisto=pontos.some(p=>p.previsto),temMeta=pontos.some(p=>p.meta!==undefined),p=ativo===null?null:pontos[ativo];
  return <figure className="cm-grafico" ref={caixa}>
    {(series.length>1||temPrevisto||temMeta)&&<ul className="cm-legenda" aria-hidden="true">{series.map(s=><li key={s.nome}><i className={"cm-"+s.cor}/>{s.nome}</li>)}
      {temPrevisto&&<li><i className="cm-previsto"/>{previsto}</li>}{temMeta&&<li><i className="cm-traco"/>{meta}</li>}</ul>}
    <div className="cm-area">
      <svg viewBox={`0 0 ${largura} ${altura}`} height={altura} role="img" aria-labelledby={id} tabIndex={0} onKeyDown={e=>tecla(e,ativo,n,escolher)} onPointerLeave={()=>escolher(null)} onBlur={()=>escolher(null)}>
        <title id={id}>{titulo+". Use as setas para ver cada coluna. Os números também estão em Ver dados."}</title>
        <defs><pattern id={id+"h"} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" className="cm-hachura"/><path d="M0 0V6"/></pattern></defs>
        {Array.from({length:Math.round(max/passo)+1},(_,k)=>k*passo).map(v=><g key={v}><path className={v?"grade":"base"} d={`M${esq} ${y(v)}H${largura-4}`}/><text x={esq-8} y={y(v)+4} textAnchor="end">{curto(v)}</text></g>)}
        {pontos.map((t,i)=>{
          let soma=0;const x=centro(i)-barra/2,total=feito(t);
          return <g key={i} className={(ativo===i?"ativa ":"")+(t.parcial?"parcial":"")} onPointerEnter={()=>escolher(i)} onPointerDown={()=>escolher(i)}>
            <rect className="alvo" x={esq+coluna*i} y={topo} width={coluna} height={h}/>
            {t.partes.map((v,k)=>{const de=soma;soma+=v;return v>0&&<rect key={k} className={"cm-"+series[k].cor} x={x} y={y(soma)} width={barra} height={Math.max(1,y(de)-y(soma)-(de?2:0))} rx={Math.min(4,barra/4)}/>})}
            {!!t.previsto&&<rect className="previsto" fill={`url(#${id}h)`} x={x} y={y(total+t.previsto)} width={barra} height={Math.max(1,y(total)-y(total+t.previsto)-(total?2:0))} rx={Math.min(4,barra/4)}/>}
            {!!t.meta&&<path className="meta" d={`M${x-5} ${y(t.meta)}h${barra+10}`}/>}
            {cabe&&alto(t)>0&&<text className="valor" x={centro(i)} y={y(alto(t))-7} textAnchor="middle">{curto(alto(t))}</text>}
            {(n-1-i)%salto===0&&<text x={centro(i)} y={altura-8} textAnchor="middle">{t.curto}</text>}
          </g>;
        })}
      </svg>
      {p&&<div className="cm-dica" role="status" style={{left:`clamp(100px,${centro(ativo!)/largura*100}%,calc(100% - 100px))`}}><b>{p.longo}{p.parcial?", em andamento":""}</b>
        {series.map((s,k)=><span key={s.nome}><i className={"cm-"+s.cor}/>{s.nome}<strong>{formato(p.partes[k])}</strong></span>)}
        {!!p.previsto&&<span><i className="cm-previsto"/>{previsto}<strong>{formato(p.previsto)}</strong></span>}
        {series.length>1&&<span>Total<strong>{formato(feito(p))}</strong></span>}
        {p.meta!==undefined&&<span><i className="cm-traco"/>{meta}<strong>{formato(p.meta)}</strong></span>}{p.nota&&<small>{p.nota}</small>}</div>}
    </div>
    <Dados titulo={titulo} cabecas={["Período",...series.map(s=>s.nome),...(temPrevisto?[previsto]:[]),...(temMeta?[meta]:[])]}
      linhas={pontos.map(t=>[t.longo,...t.partes.map(formato),...(temPrevisto?[t.previsto?formato(t.previsto):""]:[]),...(temMeta?[t.meta===undefined?"":formato(t.meta)]:[])])}/>
  </figure>;
}
export type PontoLinha={rotulo:string;valores:(number|null)[];nota?:string};
export function Linhas({titulo,pontos,series,formato=numero,altura=240}:{titulo:string;pontos:PontoLinha[];series:{nome:string;tracejada?:boolean;cor?:Cor}[];formato?:Formato;altura?:number}){
  const {caixa,largura}=usarLargura(),[ativo,escolher]=useState<number|null>(null),id=useId(),n=pontos.length;
  const curto=(v:number)=>formato(v).replace(/,00$/,"").replace(/^R\$\s?/,"");
  const maior=Math.max(1,...pontos.flatMap(p=>p.valores.map(v=>v??0))),passo=degrau(maior,maior>4),max=Math.ceil(maior/passo)*passo;
  const esq=Math.max(34,curto(max).length*7+10),dir=14,topo=12,baixo=28,x=(i:number)=>esq+i/Math.max(1,n-1)*(largura-esq-dir),y=(v:number)=>altura-baixo-v/max*(altura-topo-baixo);
  const salto=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((largura-esq)/64)))),ultimo=pontos.reduce((m,q,i)=>q.valores[0]===null?m:i,0),p=pontos[ativo??ultimo],cores=["agua","castanho","azul"] as const;
  const caminho=(k:number)=>{let solto=true;return pontos.map((q,i)=>{const v=q.valores[k];if(v===null){solto=true;return ""}const s=(solto?"M":"L")+x(i)+" "+y(v);solto=false;return s}).join("")};
  return <figure className="cm-grafico" ref={caixa}>
    <figcaption className="cm-leitura" aria-live="polite"><b>{p.rotulo}</b>{series.map((s,k)=><span key={s.nome}><i className={"risco cm-"+(s.cor??cores[k])+(s.tracejada?" tracejada":"")} aria-hidden="true"/>{s.nome}: <strong>{p.valores[k]===null?"sem valor":formato(p.valores[k])}</strong></span>)}{p.nota&&<small>{p.nota}</small>}</figcaption>
    <svg viewBox={`0 0 ${largura} ${altura}`} height={altura} role="img" aria-labelledby={id} tabIndex={0} onKeyDown={e=>tecla(e,ativo??ultimo,n,escolher)} onPointerLeave={()=>escolher(null)} onBlur={()=>escolher(null)}
      onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();escolher(Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left-esq)/(r.width-esq-dir)*(n-1)))))}}>
      <title id={id}>{titulo+". Use as setas para ver cada ponto. Os números também estão em Ver dados."}</title>
      {Array.from({length:Math.round(max/passo)+1},(_,k)=>k*passo).map(v=><g key={v}><path className={v?"grade":"base"} d={`M${esq} ${y(v)}H${largura-dir}`}/><text x={esq-8} y={y(v)+4} textAnchor="end">{curto(v)}</text></g>)}
      {pontos.map((q,i)=>q.nota&&<path key={i} className="aviso" d={`M${x(i)} ${topo}V${altura-baixo}`}/>)}
      {series.map((s,k)=><path key={s.nome} className={"linha cm-"+(s.cor??cores[k])+(s.tracejada?" tracejada":"")} d={caminho(k)}/>)}
      {pontos.map((q,i)=>(n-1-i)%salto===0&&<text key={i} x={x(i)} y={altura-8} textAnchor={i===n-1?"end":"middle"}>{q.rotulo}</text>)}
      {ativo!==null&&<><path className="guia" d={`M${x(ativo)} ${topo}V${altura-baixo}`}/>{pontos[ativo].valores.map((v,k)=>v!==null&&<circle key={k} className={"cm-"+(series[k].cor??cores[k])} cx={x(ativo)} cy={y(v)} r="4.5"/>)}</>}
    </svg>
    <Dados titulo={titulo} cabecas={["Período",...series.map(s=>s.nome)]} linhas={pontos.map(q=>[q.rotulo,...q.valores.map(v=>v===null?"":formato(v))])}/>
  </figure>;
}
/** "+12 (+30%)" ou "3 a menos": a cor nunca vem sozinha. */
export function Variacao({atual,antes,formato=numero}:{atual:number;antes:number;formato?:Formato}){
  const d=atual-antes;
  if(!d)return <span className="cm-var">igual</span>;
  return <span className={"cm-var "+(d>0?"sobe":"desce")}>{d>0?"+":"-"}{formato(Math.abs(d))}{antes>0&&Math.abs(d)/antes<10?" ("+(d>0?"+":"-")+Math.round(100*Math.abs(d)/antes)+"%)":""}</span>;
}
