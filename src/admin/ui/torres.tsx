import {useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from "react";
import {numero} from "../indicadores";
import type {IdPlano} from "../dados/dinheiro";
import {Dados} from "./graficos";

/** Torres, composição e variação do Orto (ui/torres.tsx), com as cores do Ped. */
export type Cor="agua"|"castanho"|"azul"|"cinza"|"claro";
export const corDoPlano:Record<IdPlano,Cor>={mensal:"agua",semestral:"azul",anual:"castanho"};
export type Torre={curto:string;longo:string;partes:number[];previsto?:number;marca?:number;parcial?:boolean;nota?:string};
type Formato=(n:number)=>string;
export const enxuto=(t:string)=>t.replace(/,00$/,"");
const semMoeda=(t:string)=>enxuto(t).replace(/^R\$\s?/,"");
function degrau(max:number){
  const bruto=max/4,pot=10**Math.floor(Math.log10(Math.max(bruto,1))),n=bruto/pot;
  return Math.max(1,(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*pot);
}
/** O número escrito em cima de cada coluna e, hachurado, o que ainda pode entrar. As setas andam entre as colunas. */
export function Torres({titulo,pontos,series,formato=numero,altura=240,previsto="Ainda previsto",marca}:{titulo:string;pontos:Torre[];series:{nome:string;cor:Cor}[];formato?:Formato;altura?:number;previsto?:string;marca?:string}){
  const caixa=useRef<HTMLDivElement>(null),[largura,medir]=useState(640),[ativo,escolher]=useState<number|null>(null),id=useId(),n=pontos.length;
  useLayoutEffect(()=>{
    const r=new ResizeObserver(([e])=>medir(Math.max(240,Math.round(e.contentRect.width))));
    r.observe(caixa.current!);
    return ()=>r.disconnect();
  },[]);
  const feito=(p:Torre)=>p.partes.reduce((t,v)=>t+v,0),alto=(p:Torre)=>feito(p)+(p.previsto??0);
  const maximo=Math.max(1,...pontos.map(p=>Math.max(alto(p),p.marca??0))),passo=degrau(maximo),max=Math.ceil(maximo*1.04/passo)*passo;
  const esq=Math.max(30,semMoeda(formato(max)).length*7+10),topo=24,h=altura-topo-26,coluna=(largura-esq-4)/n,barra=Math.max(4,Math.min(coluna*.62,60));
  const y=(v:number)=>topo+h-v/max*h,centro=(i:number)=>esq+coluna*(i+.5);
  const cabe=coluna>=Math.max(...pontos.map(p=>semMoeda(formato(Math.round(alto(p)))).length))*6.6+4,salto=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((largura-esq)/52))));
  const temPrevisto=pontos.some(p=>p.previsto),p=ativo===null?null:pontos[ativo];
  function tecla(e:KeyboardEvent){
    const atual=ativo??n,alvo:Record<string,number|null>={ArrowLeft:Math.max(0,atual-1),ArrowRight:Math.min(n-1,atual+1),Home:0,End:n-1,Escape:null};
    if(!(e.key in alvo))return;
    e.preventDefault();escolher(alvo[e.key]);
  }
  return <div className="gx-torres" ref={caixa}>
    {(series.length>1||temPrevisto||marca)&&<ul className="gx-legenda" aria-hidden="true">{series.map(s=><li key={s.nome}><i className={"gx-"+s.cor}/>{s.nome}</li>)}{temPrevisto&&<li><i className="gx-hachura"/>{previsto}</li>}{marca&&<li><i className="gx-marca"/>{marca}</li>}</ul>}
    <div className="gx-area">
      <svg viewBox={"0 0 "+largura+" "+altura} height={altura} role="img" aria-label={titulo+". Use as setas para ver cada coluna."} tabIndex={0} onKeyDown={tecla} onPointerLeave={()=>escolher(null)} onBlur={()=>escolher(null)}>
        <defs><pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="1" y1="0" x2="1" y2="6" className="gx-traco"/></pattern></defs>
        {Array.from({length:Math.round(max/passo)+1},(_,i)=>i*passo).map(v=><g key={v}><line x1={esq} x2={largura-4} y1={y(v)} y2={y(v)} className={v?"gx-grade":"gx-base"}/><text x={esq-7} y={y(v)+4} textAnchor="end">{semMoeda(formato(v))}</text></g>)}
        {pontos.map((t,i)=>{
          let soma=0;const x=centro(i)-barra/2,total=feito(t);
          return <g key={i} className={i===ativo?"ativa":undefined} onPointerEnter={()=>escolher(i)} onPointerDown={()=>escolher(i)}>
            <rect className="gx-alvo" x={esq+coluna*i} y={topo} width={coluna} height={h}/>
            {t.partes.map((v,k)=>{const de=soma;soma+=v;return v>0&&<rect key={k} className={"gx-"+series[k].cor} x={x} y={y(soma)} width={barra} height={Math.max(1,y(de)-y(soma)-(de?2:0))} rx={Math.min(4,barra/4)}/>})}
            {!!t.previsto&&<rect className="gx-previsto" fill={"url(#"+id+")"} x={x} y={y(total+t.previsto)} width={barra} height={Math.max(1,y(total)-y(total+t.previsto)-(total?2:0))} rx={Math.min(4,barra/4)}/>}
            {!!t.marca&&<line className="gx-marca" x1={x-3} x2={x+barra+3} y1={y(t.marca)} y2={y(t.marca)}/>}
            {cabe&&alto(t)>0&&<text className="gx-valor" x={centro(i)} y={y(alto(t))-7} textAnchor="middle">{semMoeda(formato(Math.round(alto(t))))}</text>}
            {(n-1-i)%salto===0&&<text className={t.parcial?"gx-valor":undefined} x={centro(i)} y={altura-8} textAnchor="middle">{t.curto}</text>}
          </g>;
        })}
      </svg>
      {p&&ativo!==null&&<div className="gx-dica" role="status" style={{left:Math.min(84,Math.max(16,100*centro(ativo)/largura))+"%"}}><b>{p.longo}</b>
        {series.map((s,k)=><span key={s.nome}><i className={"gx-"+s.cor}/>{s.nome}<strong>{formato(Math.round(p.partes[k]))}</strong></span>)}
        {!!p.previsto&&<span><i className="gx-hachura"/>{previsto}<strong>{formato(Math.round(p.previsto))}</strong></span>}
        {series.length>1&&<span>Total<strong>{formato(Math.round(alto(p)))}</strong></span>}{marca&&<span><i className="gx-marca"/>{marca}<strong>{formato(Math.round(p.marca??0))}</strong></span>}{p.nota&&<small>{p.nota}</small>}</div>}
    </div>
    <Dados titulo={titulo} cabecas={["Período",...series.map(s=>s.nome),...(temPrevisto?[previsto]:[]),...(marca?[marca]:[])]} linhas={pontos.map(t=>[t.longo,...t.partes.map(v=>formato(Math.round(v))),...(temPrevisto?[formato(Math.round(t.previsto??0))]:[]),...(marca?[formato(Math.round(t.marca??0))]:[])])}/>
  </div>;
}
/** Uma barra só, repartida, com o número e a parte de cada um embaixo. */
export function Composicao({rotulo,partes,formato=numero}:{rotulo:string;partes:{nome:string;valor:number;cor:Cor;nota?:string;abrir?:()=>void}[];formato?:Formato}){
  const total=partes.reduce((t,p)=>t+p.valor,0);
  return <div className="gx-comp"><div role="img" aria-label={rotulo+": "+partes.map(p=>p.nome+" "+formato(p.valor)).join(", ")}>{partes.map(p=>p.valor>0&&<i key={p.nome} className={"gx-"+p.cor} style={{flexGrow:p.valor}}/>)}</div>
    <ul>{partes.map(p=>{
      const dentro=<><i className={"gx-"+p.cor} aria-hidden="true"/><span>{p.nome}{p.nota&&<small>{p.nota}</small>}</span><b>{formato(p.valor)}</b><em>{total?Math.round(100*p.valor/total):0}%</em></>;
      return <li key={p.nome}>{p.abrir?<button type="button" onClick={p.abrir}>{dentro}</button>:<div>{dentro}</div>}</li>})}</ul></div>;
}
export function Variacao({atual,anterior,formato=numero,desce}:{atual:number;anterior:number;formato?:Formato;desce?:boolean}){
  const d=atual-anterior;
  if(!d)return <span className="gx-var">igual</span>;
  const sinal=d>0?"+":"-",parte=anterior>0?Math.round(100*Math.abs(d)/anterior):null;
  return <span className={"gx-var "+(d>0!==!!desce?"bom":"ruim")}>{sinal+enxuto(formato(Math.abs(d)))}{parte!==null&&parte<1000&&" ("+sinal+parte+"%)"}</span>;
}
