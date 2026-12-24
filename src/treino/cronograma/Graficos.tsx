import {useState} from "react";
import {usarLargura} from "../desempenho/graficos";
import {diaDaSemana,diasEntre,somarDias} from "../../util/dia";
import type {DiaFeito,Roteiro} from "../plano/painel";
import type {Plano} from "../ritmo";
import {SEM3,curta,minutosDe,porQuestao,tempo,tinta,corDoTema} from "./apoio";

type Feitos=Map<string,DiaFeito>;
const ultimos14=(hoje:string)=>Array.from({length:14},(_,k)=>somarDias(hoje,k-13));
/** Barra com o topo arredondado e a base reta. */
const barra=(x:number,y:number,w:number,h:number)=>{const r=Math.min(4,h,w/2);return `M${x},${y+h} V${y+r} Q${x},${y} ${x+r},${y} H${x+w-r} Q${x+w},${y} ${x+w},${y+r} V${y+h} Z`};

export function GraficoRitmo({feitos,plano,hoje,meta}:{feitos:Feitos;plano:Plano;hoje:string;meta:number}){
  const [ref,W]=usarLargura<HTMLDivElement>(560);
  const dias=ultimos14(hoje).map(d=>{const f=feitos.get(d);return {d,n:f?.n??0,acerto:f?.validas?Math.round(100*f.certas/f.validas):null,folga:plano.folgas.includes(diaDaSemana(d))}});
  const [foco,focar]=useState(13);
  const teto=Math.max(meta,...dias.map(x=>x.n),10);
  const H=196,base=168,larg=W/14;
  const y=(v:number)=>base-v/teto*(base-18);
  const f=dias[foco],total=dias.reduce((s,x)=>s+x.n,0);
  return <>
    <div className="cg-grafico" ref={ref}><svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Questões respondidas por dia nos últimos 14 dias: ${total} no total. O tempo diário comporta ${meta}.`}>
      <line x1="0" x2={W} y1={base} y2={base} className="cg-g-eixo"/>
      {dias.map((x,i)=><g key={x.d} onMouseEnter={()=>focar(i)} onFocus={()=>focar(i)} onClick={()=>focar(i)} tabIndex={0} role="img" aria-label={`${SEM3[diaDaSemana(x.d)]} ${curta(x.d)}: ${x.folga&&!x.n?"folga":x.n+" questões"}`}>
        <rect x={i*larg} y="0" width={larg} height={H} fill="transparent"/>
        {x.n>0?<path d={barra(i*larg+5,y(x.n),larg-10,base-y(x.n))} className={"cg-g-barra"+(x.n>=meta?" cg-g-barra--meta":"")+(i===foco?" cg-g-foco":"")}/>
          :<rect x={i*larg+5} y={base-2} width={larg-10} height="2" className={x.folga?"cg-g-folga":"cg-g-zero"}/>}
        {i===foco && x.n>0 && <text x={i*larg+larg/2} y={y(x.n)-5} className="cg-g-texto cg-g-texto--foco" textAnchor="middle">{x.n}</text>}
        <text x={i*larg+larg/2} y={H-8} className={"cg-g-texto"+(i===foco?" cg-g-texto--foco":"")} textAnchor="middle">{+x.d.slice(8)}</text>
      </g>)}
      {meta>0 && <><line x1="0" x2={W} y1={y(meta)} y2={y(meta)} className="cg-g-meta"/><text x={W-2} y={y(meta)-4} className="cg-g-texto" textAnchor="end">cabem {meta}</text></>}
    </svg></div>
    <p className="cg-leitura"><b>{SEM3[diaDaSemana(f.d)]} {curta(f.d)}</b>: {f.folga&&!f.n?"folga":<>{f.n} questões{f.acerto!==null?`, ${f.acerto}% de acerto`:""}</>} <span>· 14 dias: {total} questões, média de {Math.round(total/Math.max(1,dias.filter(x=>!x.folga||x.n).length))} por dia de estudo</span></p>
  </>;
}

export function GraficoProgresso({feitos,p,inicio,ritmo,fim}:{feitos:Feitos;p:Roteiro;inicio:string;ritmo:number|null;fim:string|null}){
  const [ref,W]=usarLargura<HTMLDivElement>(560);
  const alvo=Math.max(1,p.total),feitas=p.total-p.pendentes;
  const novasDesde=[...feitos].filter(([d])=>d>=inicio).reduce((s,[,f])=>s+f.novas,0);
  const base0=Math.max(0,feitas-novasDesde);
  const ate=fim && fim>p.hoje?fim:somarDias(p.hoje,Math.max(14,ritmo?Math.ceil(p.pendentes/ritmo):60));
  const total=Math.max(1,diasEntre(inicio,ate));
  const H=196,topo=14,base=172;
  const x=(d:string)=>Math.min(W,Math.max(0,diasEntre(inicio,d)/total*W));
  const y=(v:number)=>base-Math.min(alvo,v)/alvo*(base-topo);
  const pontos:[number,number][]=[[0,y(base0)]];
  let soma=base0;
  for(let d=inicio;d<=p.hoje;d=somarDias(d,1)){soma+=feitos.get(d)?.novas??0;pontos.push([x(somarDias(d,1)),y(soma)])}
  const ultimo=pontos[pontos.length-1];
  const diasEstudo=p.dias.filter(d=>!d.folga && !d.final && d.data>p.hoje && d.data<=ate).length;
  const projetado=ritmo?Math.min(alvo,soma+ritmo*diasEstudo):null;
  const linha=(ps:[number,number][])=>ps.map(([a,b],i)=>`${i?"L":"M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
  return <>
    <div className="cg-grafico" ref={ref}><svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Progresso: ${Math.round(100*feitas/alvo)}% das questões do plano respondidas.`}>
      <line x1="0" x2={W} y1={base} y2={base} className="cg-g-eixo"/><line x1="0" x2={W} y1={topo} y2={topo} className="cg-g-grade"/>
      <text x="2" y={topo-3} className="cg-g-texto">100%</text>
      {fim && <line x1={x(p.hoje)} y1={ultimo[1]} x2={W} y2={y(p.total-p.fora)} className="cg-g-plano"/>}
      {projetado!==null && <line x1={ultimo[0]} y1={ultimo[1]} x2={W} y2={y(projetado)} className="cg-g-proj"/>}
      <path d={`${linha(pontos)} L${ultimo[0]},${base} L0,${base} Z`} className="cg-g-area"/><path d={linha(pontos)} className="cg-g-linha"/>
      <circle cx={ultimo[0]} cy={ultimo[1]} r="4.5" className="cg-g-ponto"/>
      <text x="0" y={H-6} className="cg-g-texto">{curta(inicio)}</text><text x={W} y={H-6} className="cg-g-texto" textAnchor="end">{fim?"última nova ":""}{curta(ate)}</text>
      {ultimo[0]>60 && ultimo[0]<W-110 && <text x={ultimo[0]} y={H-6} className="cg-g-texto cg-g-texto--foco" textAnchor="middle">hoje</text>}
    </svg></div>
    <p className="cg-legenda cg-legenda--grafico"><span className="cg-l-feito">feito: <b>{Math.round(100*feitas/alvo)}%</b></span>
      {fim && <span className="cg-l-plano">o plano leva a <b>{Math.round(100*(p.total-p.fora)/alvo)}%</b></span>}
      {projetado!==null && <span className="cg-l-proj">no seu ritmo você chega a <b>{Math.round(100*projetado/alvo)}%</b></span>}</p>
  </>;
}

export function GraficoAcerto({feitos,hoje,media}:{feitos:Feitos;hoje:string;media:number|null}){
  const [ref,W]=usarLargura<HTMLDivElement>(560);
  const dias=ultimos14(hoje).map((d,i)=>{const f=feitos.get(d);return {d,i,pct:f&&f.validas>=3?Math.round(100*f.certas/f.validas):null,n:f?.validas??0}});
  const com=dias.filter(x=>x.pct!==null);
  const [foco,focar]=useState<number|null>(null);
  if(com.length<2) return <p className="cg-nota">O gráfico aparece com dois dias de estudo (3 respostas ou mais em cada um). Ele mostra se o seu acerto está subindo ou caindo.</p>;
  const H=196,topo=12,base=168,larg=W/14;
  const x=(i:number)=>i*larg+larg/2,y=(v:number)=>base-v/100*(base-topo);
  const f=com.find(c=>c.i===foco)??com[com.length-1];
  const melhor=com.reduce((a,b)=>b.pct!>a.pct!?b:a),pior=com.reduce((a,b)=>b.pct!<a.pct!?b:a);
  return <>
    <div className="cg-grafico" ref={ref}><svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Acerto por dia nos últimos 14 dias: melhor dia ${melhor.pct}%, mais difícil ${pior.pct}%.`}>
      <line x1="0" x2={W} y1={base} y2={base} className="cg-g-eixo"/><line x1="0" x2={W} y1={y(50)} y2={y(50)} className="cg-g-grade"/><line x1="0" x2={W} y1={y(100)} y2={y(100)} className="cg-g-grade"/>
      <text x="2" y={y(100)-2} className="cg-g-texto">100%</text><text x="2" y={y(50)-2} className="cg-g-texto">50%</text>
      {media!==null && <><line x1="0" x2={W} y1={y(media)} y2={y(media)} className="cg-g-meta"/><text x={W-2} y={y(media)-4} className="cg-g-texto" textAnchor="end">média {media}%</text></>}
      <path d={com.map((c,k)=>`${k?"L":"M"}${x(c.i)},${y(c.pct!)}`).join(" ")} className="cg-g-linha"/>
      {com.map(c=><g key={c.i} tabIndex={0} role="img" onMouseEnter={()=>focar(c.i)} onFocus={()=>focar(c.i)} onClick={()=>focar(c.i)} aria-label={`${SEM3[diaDaSemana(c.d)]} ${curta(c.d)}: ${c.pct}% em ${c.n} questões`}>
        <rect x={c.i*larg} y="0" width={larg} height={H} fill="transparent"/><circle cx={x(c.i)} cy={y(c.pct!)} r={c.i===f.i?6:4.5} className="cg-g-ponto"/>
      </g>)}
      {dias.map(d=><text key={d.d} x={x(d.i)} y={H-8} className={"cg-g-texto"+(d.i===f.i?" cg-g-texto--foco":"")} textAnchor="middle">{+d.d.slice(8)}</text>)}
    </svg></div>
    <p className="cg-leitura"><b>{SEM3[diaDaSemana(f.d)]} {curta(f.d)}</b>: {f.pct}% de acerto em {f.n} questões <span>· melhor dia: {melhor.pct}% ({curta(melhor.d)}) · mais difícil: {pior.pct}% ({curta(pior.d)})</span></p>
  </>;
}

/** Os números dos últimos 7 dias comparados com os 7 anteriores, em quadros pequenos. */
export function Resumo14({feitos,plano,hoje,minutos}:{feitos:Feitos;plano:Plano;hoje:string;minutos:number}){
  const de=(ini:number,fim:number)=>{
    let n=0,c=0,v=0,dias=0,estudo=0;
    for(let k=ini;k<fim;k++){
      const d=somarDias(hoje,-k),f=feitos.get(d);
      if(!plano.folgas.includes(diaDaSemana(d))) estudo++;
      if(f){n+=f.n;c+=f.certas;v+=f.validas;dias++}
    }
    return {n,pct:v>=5?Math.round(100*c/v):null,dias,estudo,erros:v-c};
  };
  const s1=de(0,7),s2=de(7,14);
  const seta=(a:number|null,b:number|null)=>a===null||b===null||a===b?"":a>b?` · subiu ${a-b}`:` · caiu ${b-a}`;
  return <dl className="cg-quadros">
      <div><dt>Questões</dt><dd><b>{s1.n}</b><small>antes: {s2.n}{seta(s1.n,s2.n)}</small></dd></div>
      <div><dt>Acerto</dt><dd><b>{s1.pct!==null?s1.pct+"%":"—"}</b><small>antes: {s2.pct!==null?s2.pct+"%":"—"}{seta(s1.pct,s2.pct)}{s1.pct!==null&&s2.pct!==null&&s1.pct!==s2.pct?" pts":""}</small></dd></div>
      <div><dt>Dias estudados</dt><dd><b>{s1.dias}</b><small>de {s1.estudo} dias de estudo</small></dd></div>
      <div><dt>Tempo estimado</dt><dd><b>{s1.n?tempo(minutosDe(s1.n,minutos)):"0 min"}</b><small>{porQuestao(minutos)} por questão</small></dd></div>
      <div><dt>Erros na semana</dt><dd><b>{s1.erros}</b><small>voltam para refazer</small></dd></div>
      <div><dt>Por dia estudado</dt><dd><b>{s1.dias?Math.round(s1.n/s1.dias):0}</b><small>questões em média</small></dd></div>
    </dl>;
}

export function FaltaPorTema({p}:{p:Roteiro}){
  const soma=new Map<string,number>();
  for(const d of p.dias) for(const id of d.novas){const t=p.porId.get(id)!;soma.set(t,(soma.get(t)??0)+1)}
  const lista=[...soma].map(([nome,n])=>({nome,n})).sort((a,b)=>b.n-a.n);
  if(!lista.length) return <p className="cg-nota">Nenhuma questão nova agendada.</p>;
  const maior=lista[0].n,total=lista.reduce((s,a)=>s+a.n,0);
  return <>
    <div className="cg-pilhada" role="img" aria-label={"Parte de cada tema nas questões novas agendadas"}>{lista.map(a=><i key={a.nome} style={{flexGrow:Math.round(100*a.n/total),background:corDoTema(a.nome)}} title={`${a.nome}: ${Math.round(100*a.n/total)}%`}/>)}</div>
    <ul className="cg-falta">{lista.map(a=><li key={a.nome} style={tinta(a.nome)}>
      <strong>{a.nome}</strong><span className="cg-trilho cg-trilho--area" aria-hidden="true"><i style={{width:`${Math.round(a.n/maior*100)}%`}}/></span><b>{Math.round(100*a.n/total)}%</b>
    </li>)}</ul>
  </>;
}
