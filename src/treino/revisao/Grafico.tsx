import {useState} from "react";
import {colunaPath,setas,tetoRedondo,usarLargura} from "../desempenho/graficos";

export type Serie={nome:string;valores:(number|null)[];linha?:boolean};
const inteira=(d:string)=>d.split("-").reverse().join("/"), curta=(d:string)=>d.slice(8)+"/"+d.slice(5,7);

/** Colunas e linhas por dia. O mesmo valor aparece no desenho, na legenda (toque, cursor ou setas) e na tabela. */
export function Grafico({datas,series,rotulo,porcentagem=false,teto:pedido,inicial}:{datas:string[];series:Serie[];rotulo:string;porcentagem?:boolean;teto?:number|null;inicial?:number}){
  const [ref,largura]=usarLargura<HTMLDivElement>(560);
  // Quando a janela avança, a mesma posição pode passar a indicar outra data.
  const [selecao,selecionar]=useState<string|null>(null);
  const indice=selecao===null?-1:datas.indexOf(selecao);
  const ativo=indice<0?null:indice;
  const definir=(i:number)=>selecionar(datas[i]);
  const maior=Math.max(0,...series.flatMap(s=>s.valores.map(v=>v??0)));
  // Um teto muito acima do que foi feito achataria as colunas: aí ele não é desenhado.
  const teto=pedido!=null&&pedido<=3*maior?pedido:null;
  const alto=porcentagem?100:tetoRedondo(Math.max(teto??0,maior));
  const H=190,E=46,D=10,T=12,B=26, fatia=(largura-E-D)/Math.max(1,datas.length);
  const x=(i:number)=>E+(i+.5)*fatia, y=(v:number)=>T+(1-v/alto)*(H-T-B);
  const mostrado=Math.min(ativo??inicial??datas.length-1,datas.length-1), colunas=series.filter(s=>!s.linha), w=Math.min(18,fatia*.76/Math.max(1,colunas.length));
  const passo=Math.max(1,Math.ceil(datas.length/(largura<400?3:6)));
  const caminho=(v:(number|null)[])=>{let d="",antes=false;v.forEach((n,i)=>{if(n===null){antes=false;return}d+=(antes?"L":"M")+x(i)+" "+y(n);antes=true});return d};
  const valor=(v:number|null)=>v===null?"sem dados":v.toLocaleString("pt-BR")+(porcentagem?"%":"");
  return <figure className="rv-grafico">
    {(series.length>1||teto!=null)&&<div className="rv-grafico__legenda">{series.map((s,i)=><span key={s.nome}><i data-serie={i} data-linha={s.linha||undefined}/>{s.nome}</span>)}
      {teto!=null&&<span><i data-serie="teto"/>Teto de agora: {teto}</span>}</div>}
    <div ref={ref} className="rv-grafico__area" tabIndex={0} role="group" aria-label={rotulo+". Use as setas para percorrer os dias; a tabela vem logo abaixo."} onKeyDown={e=>setas(e,mostrado,datas.length,definir)}>
      <svg width={largura} height={H} viewBox={`0 0 ${largura} ${H}`} aria-hidden="true" onMouseLeave={()=>selecionar(null)}>
        <rect className="rv-grafico__faixa" x={E+mostrado*fatia} y={T} width={fatia} height={H-T-B}/>
        {[0,.5,1].map(f=><g key={f}><line className="rv-grafico__grade" x1={E} x2={largura-D} y1={y(f*alto)} y2={y(f*alto)}/>
          <text x={E-7} y={y(f*alto)+4} textAnchor="end">{(f*alto).toLocaleString("pt-BR")}{porcentagem?"%":""}</text></g>)}
        {teto!=null&&<line className="rv-grafico__teto" x1={E} x2={largura-D} y1={y(teto)} y2={y(teto)}/>}
        {colunas.map((s,j)=><g key={s.nome} data-serie={series.indexOf(s)}>{s.valores.map((v,i)=>v?<path key={i} d={colunaPath(x(i)+(j-colunas.length/2)*w,y(v),Math.max(1.5,w-1.5),y(0)-y(v))}/>:null)}</g>)}
        {series.filter(s=>s.linha).map(s=><g key={s.nome} data-serie={series.indexOf(s)} data-linha>
          <path d={caminho(s.valores)}/>{s.valores.map((v,i)=>v===null?null:<circle key={i} cx={x(i)} cy={y(v)} r={i===mostrado?4.5:datas.length>40?1.6:3}/>)}</g>)}
        {datas.map((d,i)=><g key={d}>{(i===datas.length-1||i%passo===0&&datas.length-1-i>=passo)&&<text x={x(i)} y={H-7} textAnchor={i===datas.length-1&&datas.length>10?"end":"middle"}>{curta(d)}</text>}
          <rect x={E+i*fatia} y={0} width={fatia} height={H} fill="transparent" onMouseEnter={()=>definir(i)} onClick={()=>definir(i)}/></g>)}
      </svg>
    </div>
    <figcaption aria-live="polite"><b>{inteira(datas[mostrado])}</b> · {series.map(s=>s.nome+": "+valor(s.valores[mostrado])).join(" · ")}</figcaption>
    <details className="rv-tabela"><summary>Ver em tabela</summary><div><table><caption className="so-leitor">{rotulo}</caption>
      <thead><tr><th scope="col">Dia</th>{series.map(s=><th scope="col" key={s.nome}>{s.nome}</th>)}</tr></thead>
      <tbody>{datas.map((d,i)=>series.some(s=>s.valores[i])&&<tr key={d}><th scope="row">{inteira(d)}</th>{series.map(s=><td key={s.nome}>{valor(s.valores[i])}</td>)}</tr>)}</tbody></table>
      <p className="rv-nota">Dias sem nada ficam fora da tabela.</p></div></details>
  </figure>;
}
