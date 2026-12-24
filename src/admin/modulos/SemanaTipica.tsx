import {useMemo,useState} from "react";
import {numero} from "../indicadores";
import {reais} from "../dados/dinheiro";
import {diaDaSemana,diasSemana,gradeSemanal,mediaSemanal,porDia} from "../dados/negocio";
import {diaDe} from "../dados/tempo";
import {usarFonte} from "../dados/usarFonte";
import type {Negocio} from "../dados/usarNegocio";
import {Horarios} from "../ui/graficos";
import {Escolha,Faixa,Quadro} from "../ui/kit";

const um=(v:number)=>v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const redondo=(v:number)=>reais(Math.round(v/100)*100).replace(/,00$/,"");
const no=(i:number)=>(i>=5?"no ":"na ")+diasSemana[i].toLowerCase();
/** A semana típica do Orto (modulos/semanaTipica.tsx): o que esperar de cada dia, só com dias completos. */
export function SemanaTipica({n,grade}:{n:Negocio;grade?:boolean}){
  const [ver,mudar]=useState<"estudo"|"cadastros"|"compras">("cadastros"),permanencia=usarFonte("permanencia");
  const d=useMemo(()=>{
    const agora=Date.now(),hoje=diaDe(agora),cadastros=n.publico.map(p=>Date.parse(p.cadastro)),dias=porDia(cadastros.map(em=>({em,n:1})),cadastros.reduce((m,t)=>diaDe(t)<m?diaDe(t):m,hoje),agora);
    // Antes da primeira venda não há o que esperar de assinatura nem de dinheiro.
    const compras=n.compras??[],venda=compras.length?diaDe(compras[0].em):null,estudo=(n.jornada?.dias??[]).slice((n.jornada?.dias??[]).findIndex(x=>x.pessoas>0));
    const coluna=(nome:string,cor:string,serie:{dia:string;n:number}[],formato=um)=>({nome,cor,formato,medias:mediaSemanal(serie,hoje),hoje:serie.at(-1)?.n??0});
    return {hoje:diaDaSemana(hoje),cadastros,compras:compras.filter(c=>c.tipo==="nova").map(c=>c.em),completos:dias.length-1,colunas:[coluna("Cadastros","agua",dias),
      ...(venda&&venda<hoje?[coluna("Assinantes novos","castanho",porDia(compras.filter(c=>c.tipo==="nova").map(c=>({em:c.em,n:1})),venda,agora)),coluna("Recebido","castanho",porDia(compras.map(c=>({em:c.em,n:c.centavos})),venda,agora),redondo)]:[]),
      ...(n.jornada?.dias.some(x=>x.pessoas>0)?[coluna("Pessoas estudando","azul",estudo.map(x=>({dia:x.dia,n:x.pessoas}))),coluna("Questões","azul",estudo.map(x=>({dia:x.dia,n:x.respostas})),v=>numero(Math.round(v)))]:[])]};
  },[n]);
  if(d.completos<7)return <Faixa>A semana típica aparece quando houver sete dias completos de cadastros. Por enquanto são {d.completos}.</Faixa>;
  const extremos=(c:typeof d.colunas[number])=>{const v=c.medias.map(m=>m.media),alto=v.indexOf(Math.max(...v)),baixo=v.indexOf(Math.min(...v));return `${c.nome}: mais forte ${no(alto)} (${c.formato(v[alto])}) e mais fraco ${no(baixo)} (${c.formato(v[baixo])}).`};
  const estudam=d.colunas.find(c=>c.nome==="Pessoas estudando"),instantes=ver==="compras"?d.compras:d.cadastros;
  const horas=ver==="estudo"&&permanencia.estado==="pronto"?permanencia.dados.horas:gradeSemanal(instantes).flatMap((l,i)=>l.map((respostas,hora)=>({dia:(i+1)%7,hora,respostas})));
  const porHora=Array.from({length:24},(_,h)=>({h,n:horas.filter(x=>x.hora===h).reduce((t,x)=>t+x.respostas,0)})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,3);
  return <>
    <section className="pn-quadro" aria-label={"O que esperar de hoje, "+diasSemana[d.hoje].toLowerCase()}><dl className="cm-hoje" style={{"--n":d.colunas.length} as React.CSSProperties}>
      {d.colunas.map(c=><div key={c.nome}><dt>{c.nome} {no(d.hoje)}</dt><dd>{c.formato(c.medias[d.hoje].media)}</dd><dd>hoje, até agora: {c.formato(c.hoje)}</dd></div>)}</dl></section>
    <Quadro titulo="A média de cada dia da semana" descricao={[extremos(d.colunas[0]),estudam&&extremos(estudam)].filter(Boolean).join(" ")}>
      <div className="pn-rolagem" tabIndex={0} role="region" aria-label="Média por dia da semana"><table className="cm-semana" style={{minWidth:110+d.colunas.length*76}}><thead><tr><th scope="col">Dia</th>{d.colunas.map(c=><th key={c.nome} scope="col">{c.nome}</th>)}</tr></thead>
        <tbody>{diasSemana.map((dia,i)=><tr key={dia} className={i===d.hoje?"hoje":undefined}><th scope="row">{dia}</th>{d.colunas.map(c=>{const maior=Math.max(...c.medias.map(m=>m.media)),v=c.medias[i].media;return <td key={c.nome} className={maior&&v===maior?"maior":undefined}><div><span aria-hidden="true"><i className={"cm-"+c.cor} style={{width:maior?100*v/maior+"%":0}}/></span><b>{c.formato(v)}</b></div></td>})}</tr>)}</tbody></table></div>
    </Quadro>
    {grade&&<Quadro titulo="Dia da semana e hora" descricao={porHora.length?"Horas mais fortes: "+porHora.map(x=>x.h+"h").join(", ")+". Horário de Brasília.":"Horário de Brasília."} acoes={<Escolha rotulo="O que mostrar na grade" valor={ver} mudar={mudar} opcoes={[["cadastros","Cadastros"],...(d.compras.length?[["compras","Assinaturas"] as const]:[]),...(permanencia.estado==="pronto"?[["estudo","Estudo"] as const]:[])]}/>}>
      <Horarios horas={horas} titulo={{cadastros:"Cadastros",compras:"Assinaturas novas",estudo:"Respostas"}[ver]+" por dia da semana e hora"}/></Quadro>}
  </>;
}
