import {useEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {Check,ChevronLeft,ChevronRight,Clock3} from "lucide-react";
import type {DiaRevisao} from "../../estado/planoRevisao";
import {chaveDoDia,diaDaSemana,FUSO_DIA,inicioDaChave,somarDias} from "../../util/dia";
import {contar,maiuscula,Segmentos} from "../cadernos/Comuns";
import {corDaArea} from "../temas/areas";
import {porDia,type Evento,type Mapa} from "./painel";

/*
 * Calendário da revisão, do Orto (src/paginas/RevisaoCalendario.tsx): o que já foi feito e o que vem pela frente, por
 * semana ou por mês. Tocar num dia abre o detalhe, com revisar, adiantar e só uma área.
 */
const SEMANA=["seg","ter","qua","qui","sex","sáb","dom"];
const nomeDoDia=(k:string)=>new Date(inicioDaChave(k)).toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",timeZone:FUSO_DIA});
const nomeDoMes=(m:string)=>maiuscula(new Date(inicioDaChave(m+"-15")).toLocaleDateString("pt-BR",{month:"long",timeZone:FUSO_DIA}))+" de "+m.slice(0,4);
const segunda=(k:string)=>somarDias(k,-((diaDaSemana(k)+6)%7));
const somarMes=(m:string,n:number)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7);
const revisoes=(n:number)=>n.toLocaleString("pt-BR")+(n===1?" revisão":" revisões");

export function Calendario({mapa,eventos,plano,folgas,agora,dia,minutos,curta,aoRevisar}:{mapa:Mapa;eventos:Evento[];plano:Map<string,DiaRevisao>;folgas:number[];agora:number;
  dia?:{chave:string};minutos:(n:number)=>number;curta:number;aoRevisar:(ids:string[],titulo:string)=>void}){
  const hoje=chaveDoDia(agora);
  const [visao,mudarVisao]=useState<"semana"|"mes">("semana");
  const [fixado,fixar]=useState<string|null>(null);
  const detalhe=useRef<HTMLElement>(null);
  useEffect(()=>{if(dia) fixar(dia.chave)},[dia]);
  const feitos=useMemo(()=>porDia(eventos),[eventos]);
  const minimo=somarDias(hoje,-182), ultimo=[...plano.values()].reduce((m,d)=>d.ids.length&&d.chave>m?d.chave:m,hoje);
  // A seleção determina as duas grades, inclusive quando a semana cruza o mês.
  // Sem uma escolha manual, o calendário acompanha a virada do dia.
  const escolhido=fixado===null?hoje:fixado<minimo?minimo:fixado;
  const inicio=segunda(escolhido),mes=escolhido.slice(0,7);
  const selecionado=useRef<HTMLButtonElement>(null);
  const exibido=useRef<typeof dia>(undefined);
  useEffect(()=>{
    if(!dia || dia===exibido.current || escolhido!==dia.chave || !selecionado.current) return;
    // O atalho do histórico deve levar o teclado para o dia da nova grade.
    exibido.current=dia;
    selecionado.current.focus({preventScroll:true});
    selecionado.current.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  },[dia,escolhido]);
  const montar=(k:string)=>{
    const passado=k<hoje, feito=feitos.get(k), previstas=plano.get(k)?.ids??[], ids=passado?feito?.ids??[]:previstas;
    return {k,passado,feito,ids,previsto:plano.get(k),folga:folgas.includes(diaDaSemana(k)),areas:contar(ids.map(id=>mapa.get(id)?.tema??"Outros temas"))};
  };
  const chaves=visao==="semana"?Array.from({length:7},(_,i)=>somarDias(inicio,i))
    :Array.from({length:new Date(Date.UTC(+mes.slice(0,4),+mes.slice(5),0)).getUTCDate()},(_,i)=>mes+"-"+String(i+1).padStart(2,"0"));
  const celulas=chaves.map(montar), recuo=visao==="mes"?(diaDaSemana(chaves[0])+6)%7:0;
  const totalFeitas=celulas.reduce((s,c)=>s+(c.feito?.feitas??0),0), previstas=celulas.reduce((s,c)=>s+(c.passado?0:c.ids.length),0);
  const legenda=[...new Set(celulas.flatMap(c=>c.areas.map(a=>a[0])))];
  function andar(n:number){
    if(visao==="semana"){
      const novo=somarDias(inicio,7*n);
      fixar(segunda(hoje)===novo?null:novo);
    }else{
      const novo=somarMes(mes,n);
      fixar(hoje.startsWith(novo)?null:novo+"-01");
    }
  }
  const antes=visao==="semana"?somarDias(inicio,-1)>=minimo:mes>minimo.slice(0,7), depois=visao==="semana"?somarDias(inicio,7)<=ultimo:mes<ultimo.slice(0,7);
  const c=montar(escolhido), n=c.ids.length, ehHoje=escolhido===hoje;
  function abrir(k:string){
    fixar(k===hoje?null:k);
    // No celular o detalhe fica embaixo da grade: só rola quando ele está fora da vista.
    if(matchMedia("(max-width: 52rem)").matches) requestAnimationFrame(()=>{const r=detalhe.current?.getBoundingClientRect();if(r&&(r.top>innerHeight-180||r.top<0)) detalhe.current?.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})});
  }

  return <div className="rv-cal rv-folha">
    <header className="rv-cal__topo">
      <div><h3 aria-live="polite">{visao==="semana"?"Semana de "+inicio.slice(8)+"/"+inicio.slice(5,7):nomeDoMes(mes)}</h3>
        <p>{totalFeitas||previstas?[totalFeitas?totalFeitas+(totalFeitas===1?" feita":" feitas"):"",previstas?previstas+(previstas===1?" prevista":" previstas"):""].filter(Boolean).join(" · "):"Nada "+(visao==="semana"?"nesta semana":"neste mês")}</p></div>
      <div className="rv-cal__nav">
        <Segmentos nome="Visão do calendário" valor={visao} aoMudar={v=>mudarVisao(v)} opcoes={[["semana","Semana"],["mes","Mês"]]}/>
        <span><button type="button" className="cd-leve" disabled={!antes} aria-label={visao==="semana"?"Semana anterior":"Mês anterior"} onClick={()=>andar(-1)}><ChevronLeft size={18}/></button>
          <button type="button" className="cd-leve" onClick={()=>fixar(null)}>Hoje</button>
          <button type="button" className="cd-leve" disabled={!depois} aria-label={visao==="semana"?"Próxima semana":"Próximo mês"} onClick={()=>andar(1)}><ChevronRight size={18}/></button></span>
      </div>
    </header>
    <div className="rv-cal__corpo">
      <div>
        <ol className="rv-cal__semana" aria-hidden="true">{SEMANA.map(s=><li key={s}>{s}</li>)}</ol>
        <ol className="rv-cal__grade" data-visao={visao}>
          {Array.from({length:recuo},(_,i)=><li key={"v"+i} aria-hidden="true"/>)}
          {celulas.map(d=>{const q=d.ids.length, fora=d.k<minimo;
            return <li key={d.k}><button type="button" ref={d.k===escolhido?selecionado:null} disabled={fora} data-tempo={d.k===hoje?"hoje":d.passado?"passado":"futuro"} aria-pressed={d.k===escolhido} aria-current={d.k===hoje?"date":undefined} onClick={()=>abrir(d.k)}
              aria-label={nomeDoDia(d.k)+", "+(q?revisoes(q)+(d.passado?(q===1?" feita":" feitas"):(q===1?" prevista":" previstas")):d.folga&&!d.passado?"folga":"nada")+d.areas.slice(0,3).map(([a,x])=>", "+a+" "+x).join("")}>
              <span className="rv-cal__dia" aria-hidden="true">{SEMANA[(diaDaSemana(d.k)+6)%7]}</span>
              <span className="rv-cal__num">{+d.k.slice(8)}{d.passado&&q>0&&<Check size={12} aria-hidden="true"/>}</span>
              {q>0?<b>{q}</b>:d.folga&&!d.passado?<small>folga</small>:null}
              {q>0&&<span className="rv-cal__faixa" aria-hidden="true">{d.areas.map(([a,x])=><i key={a} style={{flexGrow:x,background:corDaArea(a)}}/>)}</span>}
            </button></li>})}
        </ol>
        {legenda.length>0&&<ul className="rv-legenda" aria-label="Áreas">{legenda.map(a=><li key={a}><i style={{background:corDaArea(a)}}/>{a}</li>)}</ul>}
      </div>
      <section className="rv-cal__detalhe" ref={detalhe} aria-live="polite">
        <p className="rv-cal__data">{maiuscula(nomeDoDia(escolhido))}{ehHoje&&<b>hoje</b>}</p>
        <h4>{c.passado?n?revisoes(n)+(n===1?" feita":" feitas"):"Sem revisões":n?revisoes(n)+", cerca de "+minutos(n)+" min":c.folga?"Folga do seu ritmo":"Nada vence neste dia"}</h4>
        {ehHoje&&!!c.feito?.feitas&&<p><b>{c.feito.feitas} já {c.feito.feitas===1?"feita":"feitas"} hoje.</b>{n?" As de baixo ainda estão reservadas.":""}</p>}
        {!c.passado&&!!c.previsto?.atrasadas&&<p>{c.previsto.atrasadas} {c.previsto.atrasadas===1?"venceu em dia anterior e foi trazida":"venceram em dias anteriores e foram trazidas"} para cá.</p>}
        {!n&&<p>{c.passado?"Nenhuma revisão feita neste dia.":c.folga?"O que venceria neste dia passa para o próximo dia de revisão.":"Escolha outro dia ou avance com questões novas."}</p>}
        {c.feito?.acerto!=null&&<p><b>{c.feito.acerto}% de acerto</b> nas revisões deste dia.</p>}
        {c.areas.length>0&&<ul>{c.areas.map(([a,x])=><li key={a} style={{"--cor":corDaArea(a)} as CSSProperties}><i aria-hidden="true"/><span><b>{x}</b> de {a}</span>
          {!c.passado&&c.areas.length>1&&<button type="button" className="cd-vinculo" aria-label={"Revisar só as de "+a} onClick={()=>aoRevisar(c.ids.filter(id=>(mapa.get(id)?.tema??"Outros temas")===a),"Só "+a)}>Só esta</button>}</li>)}</ul>}
        {!c.passado&&n>0&&<div className="rv-acoes"><button type="button" className="cd-botao" onClick={()=>aoRevisar(c.ids,ehHoje?"Revisão de hoje":"Revisão adiantada")}>{ehHoje?"Revisar as de hoje":"Adiantar este dia"}</button>
          {n>curta&&<button type="button" className="cd-leve" onClick={()=>aoRevisar(c.ids.slice(0,curta),"Sessão de cinco minutos")}><Clock3 size={16} aria-hidden="true"/> Só 5 minutos</button>}</div>}
      </section>
    </div>
  </div>;
}
