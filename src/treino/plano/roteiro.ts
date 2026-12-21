import {planoRevisao} from "../../estado/planoRevisao";
import {chaveDoDia,diaDaSemana,inicioDaChave,somarDias} from "../../util/dia";
import {registros} from "../historico";
import {duracao,type Plano} from "../ritmo";
import type {Dados,Questao} from "../tipos";

type Tema={nome:string;total:number;vistas:number;erros:number;duvidas:number;fila:string[];peso:number;indice:number};
export const elegivel=(q:Questao)=>q.prova.tipo==="objetiva"&&q.prova.id.startsWith("tep-")&&q.prova.ano<=2019&&!!q.gabarito;
export function filaPorTema(questoes:Questao[],r:ReturnType<typeof registros>){
  const grupos=new Map<string,Tema>();
  for(const q of questoes){
    const t:Tema=grupos.get(q.tema)??{nome:q.tema,total:0,vistas:0,erros:0,duvidas:0,fila:[],peso:0,indice:0};
    const resp=r[q.id];
    t.total++;
    if(!resp) t.fila.push(q.id);
    else {
      t.vistas++;
      if(resp.c===false) t.erros++;
      else if(resp.confianca==="duvida"||resp.confianca==="chute") t.duvidas++;
    }
    grupos.set(q.tema,t);
  }
  const temas=[...grupos.values()];
  for(const t of temas){
    // Suavização para não transformar um erro isolado em prioridade absoluta.
    const lacuna=(t.erros+0.5*t.duvidas+1)/(t.vistas+3);
    t.peso=Math.sqrt(t.total)*(1+3*lacuna+t.fila.length/t.total);
  }
  // Distribuição proporcional com desempate estável, sem repetir uma questão.
  const fila:string[]=[];
  for(;;){
    let proximo:Tema|undefined,melhor=-1;
    for(const t of temas){
      if(t.indice>=t.fila.length) continue;
      const prioridade=t.peso/(t.indice+1);
      if(prioridade>melhor){melhor=prioridade;proximo=t}
    }
    if(!proximo) break;
    fila.push(proximo.fila[proximo.indice++]);
  }
  return {fila,grupos};
}

export function roteiro(questoes:Questao[],dados:Dados,plano:Plano,agora:number){
  const hoje=chaveDoDia(agora),inicio=inicioDaChave(hoje);
  const ate=plano.dataProva?Math.round((Date.parse(plano.dataProva)-Date.parse(hoje))/86400000):null;
  const horizonte=ate===null?400:Math.max(0,Math.min(ate,730));
  const segunda=somarDias(hoje,-((diaDaSemana(hoje)+6)%7));
  const banco=questoes.filter(elegivel);
  const ids=new Set(banco.map(q=>q.id));
  const porId=new Map(questoes.map(q=>[q.id,q.tema]));
  const r=registros(dados);
  const {fila,grupos}=filaPorTema(banco,r);
  const primeiras=new Set<string>();
  let novasHoje=0,novasSemana=0,revSemana=0,usadas=0;
  for(const t of dados.historico){
    if(t.data>agora || !porId.has(t.id)) continue;
    const nova=!primeiras.has(t.id);
    primeiras.add(t.id);
    if(t.data>=inicioDaChave(segunda)){
      if(nova&&ids.has(t.id)) novasSemana++;
      if(!nova)revSemana++;
    }
    if(t.data>=inicio){
      if(nova&&ids.has(t.id)) novasHoje++;
      usadas++;
    }
  }
  const agenda=planoRevisao(questoes,r,horizonte,plano,agora);
  const capacidade=Math.floor(plano.minutos/duracao);
  let sobra:string[]=[];
  const dias=Array.from({length:horizonte},(_,i)=>{
    const data=somarDias(hoje,i);
    const folga=plano.folgas.includes(diaDaSemana(data));
    const final=ate!==null&&ate-i<=plano.retaFinal;
    const livres=folga?0:Math.max(0,capacidade-(i===0?usadas:0));
    const pendentes=agenda.get(data);
    const filaDia=[...sobra,...(pendentes?.ids.filter(id=>porId.has(id))??[])];
    const revisar=filaDia.slice(0,Math.min(livres,plano.limite??Infinity));
    sobra=filaDia.slice(revisar.length);
    const vagas=final?0:Math.max(0,Math.min(livres-revisar.length,plano.novas-(i===0?novasHoje:0)));
    return {data,folga,final,revisar,vagas,novas:[] as string[],temas:new Map<string,number>()};
  });
  // Distribuir até a véspera, recuperando vagas em dias com poucas revisões.
  let cota=plano.novas;
  if(ate!==null){
    let min=0,max=plano.novas;
    while(min<max){
      const meio=Math.floor((min+max)/2);
      const cabe=dias.reduce((s,d,i)=>s+Math.min(d.vagas,Math.max(0,meio-(i===0?novasHoje:0))),0);
      if(cabe>=fila.length) max=meio;
      else min=meio+1;
    }
    cota=min;
  }
  let cursor=0;
  for(const [i,d] of dias.entries()){
    const n=Math.min(d.vagas,Math.max(0,cota-(i===0?novasHoje:0)));
    d.novas=fila.slice(cursor,cursor+n);cursor+=d.novas.length;
    for(const id of [...d.revisar,...d.novas]){
      const tema=porId.get(id)!;
      d.temas.set(tema,(d.temas.get(tema)??0)+1);
    }
  }
  const domingo=somarDias(segunda,6);
  const semana=dias.filter(d=>d.data<=domingo);
  const metaNovas=novasSemana+semana.reduce((s,d)=>s+d.novas.length,0);
  const metaRev=revSemana+semana.reduce((s,d)=>s+d.revisar.length,0);
  return {dias,hoje,segunda,domingo,ate,metaNovas,metaRev,novasSemana,revSemana,novasHoje,usadas,
    grupos,porId,total:banco.length,pendentes:fila.length,fora:fila.length-cursor,cota};
}
