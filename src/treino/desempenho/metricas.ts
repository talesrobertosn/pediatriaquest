import type { Questao, Tentativa } from "../tipos";

import { chaveDoDia as dia, somarDias as somar } from "../../util/dia";
import { dominada, revisarHoje, type RegistroQuestao } from "../../estado/revisao";
export const curto = (data:string) => data.slice(8) + "/" + data.slice(5,7);
export const taxa = (n:number, d:number) => d ? Math.round(100*n/d)+"%" : "Sem dados";
export const tempo = (seg:number) => seg >= 3600 ? Math.floor(seg/3600)+" h "+Math.floor(seg%3600/60)+" min" :
  seg >= 60 ? Math.floor(seg/60)+" min" : Math.round(seg)+" s";

export type Estado = {
  q:Questao; ultima?:Tentativa; ultimaCorrigida?:Tentativa; devida:boolean; dominada:boolean; erros:number; proxima?:string;
};
export function analisar(questoes:Questao[], historico:Tentativa[], registros:Record<string,RegistroQuestao>, agora:number) {
  const mapa = new Map<string,Estado>(questoes.map(q=>[q.id,{q,devida:false,dominada:false,erros:0}]));
  const tentativas = historico.filter(t=>mapa.has(t.id) && Number.isFinite(t.data) && Math.abs(t.data)<8.64e15)
    .sort((a,b)=>a.data-b.data);
  for (const t of tentativas) {
    const e=mapa.get(t.id)!;
    e.ultima=t;
    if(t.certa===null) continue;
    e.ultimaCorrigida=t;
    if(!t.certa) e.erros++;
  }
  for (const e of mapa.values()) {
    const r=registros[e.q.id];
    e.dominada=dominada(r); e.devida=revisarHoje(r,agora);
    if(r?.proximaRevisao!=null) e.proxima=dia(r.proximaRevisao);
  }
  return {itens:Array.from(mapa.values()), mapa, tentativas};
}

export function resumo(ts:Tentativa[]) {
  const corrigidas=ts.filter(t=>t.certa!==null);
  const certas=corrigidas.filter(t=>t.certa).length;
  const segundos=ts.reduce((s,t)=>s+(Number.isFinite(t.segundos)?Math.max(t.segundos,0):0),0);
  return {certas, total:corrigidas.length, tentativas:ts.length, distintas:new Set(ts.map(t=>t.id)).size, segundos};
}
export function atividade(ts:Tentativa[],hoje:string) {
  const dias=new Map<string,Tentativa[]>();
  for(const t of ts) {
    const chave=dia(t.data);
    if(!dias.has(chave)) dias.set(chave,[]);
    dias.get(chave)!.push(t);
  }
  const ultimos=Array.from({length:28},(_,i)=>{
    const data=somar(hoje,i-27);
    return {data,...resumo(dias.get(data)??[])};
  });
  return {dias:dias.size,ultimos};
}
export function agrupar(itens:Estado[], nome:(q:Questao)=>string) {
  const grupos=new Map<string,Estado[]>();
  for (const e of itens) {
    const k=nome(e.q)||"Sem classificação";
    if(!grupos.has(k)) grupos.set(k,[]);
    grupos.get(k)!.push(e);
  }
  return Array.from(grupos,([nome,itens])=>({nome,itens})).sort((a,b)=>b.itens.length-a.itens.length||a.nome.localeCompare(b.nome,"pt-BR"));
}
export function priorizar(itens:Estado[]) {
  const ordem=(e:Estado)=>!e.ultima?0:e.ultimaCorrigida?.certa===false?1:2;
  return [...itens].sort((a,b)=>ordem(a)-ordem(b)||(a.ultima?.data??0)-(b.ultima?.data??0));
}
export const ordenarRevisao=(a:Estado,b:Estado)=>(a.proxima??"").localeCompare(b.proxima??"")||b.erros-a.erros;
