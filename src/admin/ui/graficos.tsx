import {useState,type CSSProperties,type KeyboardEvent} from "react";
import {numero} from "../indicadores";

export type Serie={nome:string;valores:number[]};
/** O alto do eixo, sempre redondo e nunca menor que o maior valor. */
export function teto(maximo:number){
  if(maximo<=4)return 4;
  const casa=10**Math.floor(Math.log10(maximo));
  return [1,2,4,6,8,10].map(n=>n*casa).find(n=>n>=maximo)!;
}
/** Colunas empilhadas. As setas andam de coluna em coluna e o valor é lido em voz alta. */
export function Colunas({titulo,rotulos,series,formato=numero,parcial}:{titulo:string;rotulos:string[];series:Serie[];formato?:(n:number)=>string;parcial?:boolean}){
  const [ativa,escolher]=useState<number|null>(null);
  if(!rotulos.length)return <p className="pn-mudo">Sem dados neste período.</p>;
  const totais=rotulos.map((_,i)=>series.reduce((t,s)=>t+s.valores[i],0));
  const alto=teto(Math.max(...totais)),i=Math.min(ativa??rotulos.length-1,rotulos.length-1),salto=Math.ceil(rotulos.length/7);
  const ultima=i===rotulos.length-1&&parcial;
  function tecla(e:KeyboardEvent){
    const n={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:rotulos.length-1}[e.key];
    if(n===undefined)return;
    e.preventDefault();escolher(Math.max(0,Math.min(rotulos.length-1,n)));
  }
  return <figure className="pn-grafico">
    <figcaption aria-live="polite"><b>{rotulos[i]}</b>{series.map((s,n)=><span key={s.nome}><i className={"s"+n} aria-hidden="true"/>{s.nome}: <strong>{formato(s.valores[i])}</strong></span>)}{series.length>1&&<span>Total: <strong>{formato(totais[i])}</strong></span>}{ultima&&<em>em andamento</em>}</figcaption>
    <div className="pn-area">
      <ol className="pn-eixo" aria-hidden="true">{[1,.5,0].map(f=><li key={f}>{formato(alto*f)}</li>)}</ol>
      <div className="pn-colunas" tabIndex={0} role="group" aria-label={titulo+". Use as setas para ver cada coluna."} onKeyDown={tecla} style={{"--n":rotulos.length} as CSSProperties}>
        {rotulos.map((r,c)=><div key={c} className={(c===i?"ativa":"")+(parcial&&c===rotulos.length-1?" parcial":"")} onPointerEnter={()=>escolher(c)} onClick={()=>escolher(c)} aria-hidden="true">
          <span>{series.map((s,n)=><i key={s.nome} className={"s"+n} style={{height:100*s.valores[c]/alto+"%"}}/>)}</span>
          <small className={(rotulos.length-1-c)/salto%2===1?"some":undefined}>{(rotulos.length-1-c)%salto===0?r:""}</small></div>)}
      </div>
    </div>
    <Dados titulo={titulo} cabecas={["Período",...series.map(s=>s.nome)]} linhas={rotulos.map((r,c)=>[r,...series.map(s=>formato(s.valores[c]))])}/>
  </figure>;
}
export function Dados({titulo,cabecas,linhas}:{titulo:string;cabecas:string[];linhas:string[][]}){
  return <details className="pn-dados"><summary>Ver dados</summary><div><table><caption className="pn-leitor">{titulo}</caption><thead><tr>{cabecas.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{linhas.map(l=><tr key={l[0]}>{l.map((v,i)=>i?<td key={i}>{v}</td>:<th key={i} scope="row">{v}</th>)}</tr>)}</tbody></table></div></details>;
}
/** Barras deitadas, com o valor e a parte do total escritos. */
export function Barras({itens,total,formato=numero}:{itens:{nome:string;valor:number;nota?:string}[];total?:number;formato?:(n:number)=>string}){
  const maior=Math.max(1,...itens.map(i=>i.valor));
  return <ol className="pn-barras">{itens.map(({nome,valor,nota})=><li key={nome}>
    <span>{nome}{nota&&<small>{nota}</small>}</span><i aria-hidden="true"><b style={{width:100*valor/maior+"%"}}/></i>
    <strong>{formato(valor)}{total?<small>{Math.round(100*valor/total)}%</small>:null}</strong></li>)}</ol>;
}
const semana=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
export function Horarios({horas,titulo="Respostas por dia da semana e hora"}:{horas:{dia:number;hora:number;respostas:number}[];titulo?:string}){
  const maior=Math.max(1,...horas.map(h=>h.respostas));
  const valor=(d:number,h:number)=>horas.find(x=>x.dia===d&&x.hora===h)?.respostas??0;
  return <div className="pn-horarios"><table><caption className="pn-leitor">{titulo}</caption>
    <thead><tr><td/>{Array.from({length:24},(_,h)=><th key={h} scope="col">{h%3?<span className="pn-leitor">{h}h</span>:h+"h"}</th>)}</tr></thead>
    <tbody>{semana.map((n,d)=><tr key={n}><th scope="row">{n}</th>{Array.from({length:24},(_,h)=>{const v=valor(d,h);return <td key={h} title={n+", "+h+"h: "+numero(v)} style={{"--f":Math.round(100*v/maior)+"%"} as CSSProperties}><span className="pn-leitor">{numero(v)}</span></td>})}</tr>)}</tbody></table></div>;
}
