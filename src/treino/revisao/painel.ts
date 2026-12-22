import {dominada,proximoRegistro,type RegistroQuestao} from "../../estado/revisao";
import {distribuirRevisoes,inicioDia,vencimentoDe,type RitmoRevisao} from "../../estado/planoRevisao";
import {chaveDoDia,diaDaSemana,inicioDaChave,somarDias} from "../../util/dia";
import type {Questao,Tentativa} from "../tipos";

/**
 * As contas da página de Revisão, do Orto (src/dados/revisoesPainel.ts e src/estado/metasRevisao.ts). O Orto guarda só as
 * oito últimas respostas de cada questão; o Ped guarda todas, então aqui os números do que já foi feito são exatos.
 * "Revisão" é toda resposta a uma questão que já tinha sido respondida antes.
 */
export type Registros=Record<string,RegistroQuestao>;
export type Mapa=ReadonlyMap<string,Questao>;
export type Niveis=ReadonlyMap<string,number>;
export const ORDENS={recomendada:"Prioridade recomendada",atraso:"Maior atraso",reincidencia:"Erros que voltaram",incidencia:"Frequência nas provas"};
export type Ordem=keyof typeof ORDENS;
export const SITUACOES={todas:"Todas as pendências",vencidas:"Vencidas",erros:"Última resposta errada",certeza:"Erros com certeza",incertas:"Dúvidas e chutes",reincidentes:"Erros que voltaram"};
export type Situacao=keyof typeof SITUACOES;
export type Filtro={areas:string[];prova:string;assunto:string;estado:Situacao};
export const FILTRO:Filtro={areas:[],prova:"",assunto:"",estado:"todas"};
/** No filtro de prova: todos os Ped Simulados de uma vez. */
export const TODOS_SIMULADOS="__simulados";
const DIA=86400000;
export const pct=(certas:number,n:number)=>n?Math.round(100*certas/n):null;
const atrasoDe=(r:RegistroQuestao,agora:number)=>Math.max(0,Math.round((inicioDia(agora)-inicioDia(vencimentoDe(r)??agora))/DIA));
export const vencida=(r:RegistroQuestao,agora:number)=>{const v=vencimentoDe(r);return v!==null&&inicioDia(v)<=inicioDia(agora)};
const comCerteza=(r:RegistroQuestao)=>r.c===false&&(r.confianca??"seguro")==="seguro";

/** Errou, acertou e errou de novo: o que mais pede uma leitura antes de repetir. */
export function reincidente(r:RegistroQuestao){
  const h=(r.historico??[]).filter(e=>e.correta!==null);
  return r.c===false&&h.some((e,i)=>e.correta===true&&h.slice(0,i).some(a=>a.correta===false));
}
export function atende(q:Questao,r:RegistroQuestao,f:Filtro,agora:number){
  if(f.areas.length&&!f.areas.includes(q.tema)) return false;
  if(f.prova&&(f.prova===TODOS_SIMULADOS?q.prova.tipo!=="simulado":q.prova.id!==f.prova)) return false;
  if(f.assunto&&q.subtema!==f.assunto) return false;
  switch(f.estado){
    case "vencidas": return vencida(r,agora);
    case "erros": return r.c===false;
    case "certeza": return comCerteza(r);
    case "incertas": return r.confianca==="duvida"||r.confianca==="chute";
    case "reincidentes": return reincidente(r);
    default: return true;
  }
}
export function ordenar(ids:string[],registros:Registros,niveis:Niveis,ordem:Ordem,agora:number){
  const atraso=(id:string)=>atrasoDe(registros[id],agora), peso=(id:string)=>niveis.get(id)??0;
  const risco=(id:string)=>{const r=registros[id];return 4*Number(r.c===false)+2*Number(reincidente(r))+Number(comCerteza(r))};
  const volta=(id:string)=>Number(reincidente(registros[id]));
  const criterios:Record<Ordem,((id:string)=>number)[]>={
    recomendada:[risco,peso,atraso],atraso:[atraso,risco],reincidencia:[volta,risco,atraso],incidencia:[peso,risco,atraso]};
  return ids.map(id=>({id,notas:criterios[ordem].map(c=>c(id))}))
    .sort((a,b)=>{for(let i=0;i<a.notas.length;i++) if(a.notas[i]!==b.notas[i]) return b.notas[i]-a.notas[i];return a.id.localeCompare(b.id)}).map(x=>x.id);
}
export function motivo(id:string,r:RegistroQuestao,niveis:Niveis,agora:number){
  const atraso=atrasoDe(r,agora);
  return [reincidente(r)?"Erro que voltou a acontecer":r.c===false?comCerteza(r)?"Erro marcado com certeza":"Última resposta errada"
      :r.confianca==="chute"?"Acerto com chute":r.confianca==="duvida"?"Acerto com dúvida":"Confirmar o aprendizado",
    (niveis.get(id)??0)>=3?"Assunto que cai bastante":null,
    atraso?atraso+(atraso===1?" dia":" dias")+" de atraso":null].filter(Boolean).join(" · ");
}

export type Evento={id:string;em:number;correta:boolean|null;intervalo:number};
/** Uma revisão por resposta repetida, com os dias desde a resposta anterior. */
export function eventosDe(historico:Tentativa[],agora=Infinity):Evento[]{
  const ultima=new Map<string,number>(), eventos:Evento[]=[];
  for(const t of [...historico].sort((a,b)=>a.data-b.data)){
    if(t.data>agora) continue;
    const antes=ultima.get(t.id);
    if(antes!==undefined) eventos.push({id:t.id,em:t.data,correta:t.certa,intervalo:(t.data-antes)/DIA});
    ultima.set(t.id,t.data);
  }
  return eventos;
}
export type DiaFeito={dia:string;feitas:number;unicas:number;acerto:number|null;ids:string[]};
export function porDia(eventos:Evento[]){
  const mapa=new Map<string,Evento[]>();
  for(const e of eventos){const k=chaveDoDia(e.em);mapa.set(k,[...(mapa.get(k)??[]),e])}
  return new Map([...mapa].map(([dia,es]):[string,DiaFeito]=>{
    const contadas=es.filter(e=>e.correta!==null);
    return [dia,{dia,feitas:es.length,unicas:new Set(es.map(e=>e.id)).size,acerto:pct(contadas.filter(e=>e.correta).length,contadas.length),ids:es.map(e=>e.id)}];
  }));
}
export function serie(eventos:Evento[],dias:number,agora:number):DiaFeito[]{
  const feitos=porDia(eventos), hoje=chaveDoDia(agora);
  return Array.from({length:dias},(_,i)=>{const dia=somarDias(hoje,i-dias+1);return feitos.get(dia)??{dia,feitas:0,unicas:0,acerto:null,ids:[]}});
}
export function resumoPeriodo(eventos:Evento[],dias:number,agora:number){
  const inicio=(n:number)=>inicioDaChave(somarDias(chaveDoDia(agora),n));
  const resumir=(de:number,ate:number)=>{
    const lista=eventos.filter(e=>e.em>=de&&e.em<ate), contadas=lista.filter(e=>e.correta!==null);
    return {respostas:lista.length,unicas:new Set(lista.map(e=>e.id)).size,acerto:pct(contadas.filter(e=>e.correta).length,contadas.length),
      n:contadas.length,dias:new Set(lista.map(e=>chaveDoDia(e.em))).size};
  };
  return {atual:resumir(inicio(1-dias),inicio(1)),anterior:resumir(inicio(1-2*dias),inicio(1-dias))};
}
export function retencao(eventos:Evento[]){
  return ([["Menos de 1 dia",0,1],["1 a 6 dias",1,7],["7 a 29 dias",7,30],["30 dias ou mais",30,Infinity]] as [string,number,number][]).map(([nome,de,ate])=>{
    const es=eventos.filter(e=>e.intervalo>=de&&e.intervalo<ate&&e.correta!==null);
    return {nome,n:es.length,acerto:pct(es.filter(e=>e.correta).length,es.length)};
  });
}
export function estagios(registros:Registros){
  const n=[0,0,0,0];
  for(const r of Object.values(registros)) if(r.c!==null) n[dominada(r)?3:!(r.sequencia??0)?0:(r.sequencia??0)<=2?1:2]++;
  return ["Recomeçando","Primeiros intervalos","Intervalos longos","Ciclo completo"].map((nome,i)=>({nome,n:n[i]}));
}
export function atrasos(registros:Registros,agora:number){
  const n=[0,0,0,0];
  for(const r of Object.values(registros)) if(vencida(r,agora)){const d=atrasoDe(r,agora);n[d===0?0:d<=7?1:d<=30?2:3]++}
  return ["Vencem hoje","1 a 7 dias","8 a 30 dias","Mais de 30 dias"].map((nome,i)=>({nome,n:n[i]}));
}
/** Quantas questões entraram no ciclo de revisão e quantas o terminaram, por dia. */
export function movimento(historico:Tentativa[],dias:number,agora:number){
  const hoje=chaveDoDia(agora), saida=Array.from({length:dias},(_,i)=>({dia:somarDias(hoje,i-dias+1),entradas:0,concluidas:0}));
  const mapa=new Map(saida.map(d=>[d.dia,d])), atual:Registros={};
  for(const t of [...historico].sort((a,b)=>a.data-b.data)){
    const antes=!!atual[t.id]&&vencimentoDe(atual[t.id])!==null;
    atual[t.id]=proximoRegistro(atual[t.id],t.certa,t.data,t.confianca,t.resposta);
    const depois=vencimentoDe(atual[t.id])!==null, d=mapa.get(chaveDoDia(t.data));
    if(d&&!antes&&depois) d.entradas++;
    if(d&&antes&&!depois&&t.certa) d.concluidas++;
  }
  return saida;
}
/** Revisões feitas com três dias ou mais de atraso. */
export function resgatadas(historico:Tentativa[]){
  const atual:Registros={};let n=0;
  for(const t of [...historico].sort((a,b)=>a.data-b.data)){
    const v=atual[t.id]?vencimentoDe(atual[t.id]):null;
    if(v!==null&&t.data-v>=3*DIA) n++;
    atual[t.id]=proximoRegistro(atual[t.id],t.certa,t.data,t.confianca,t.resposta);
  }
  return n;
}
/** Quando a fila vencida acaba neste ritmo. O teto nunca cria espaço nos dias de folga, e novos erros não entram na conta. */
export function resgate(registros:Registros,ritmo:RitmoRevisao,prova:string,agora:number){
  const hoje=inicioDia(agora), vencidas=new Set(Object.keys(registros).filter(id=>vencida(registros[id],agora)));
  const limite=prova?inicioDaChave(prova):Infinity;
  let fim:number|null=null,antes=0,agendadas=0,dias=0;
  for(const [dia,itens] of distribuirRevisoes(registros,ritmo,400,agora)) for(const {id} of itens) if(vencidas.has(id)){
    agendadas++;fim=Math.max(fim??hoje,dia);if(dia<limite) antes++;
  }
  if(prova&&limite>hoje) for(let k=chaveDoDia(agora);k<prova;k=somarDias(k,1)) if(!ritmo.folgas.includes(diaDaSemana(k))) dias++;
  return {fim,vencidas:vencidas.size,depoisDaProva:prova?vencidas.size-antes:0,foraDaJanela:vencidas.size-agendadas,necessario:dias?Math.ceil(vencidas.size/dias):null};
}
export const SEGUNDOS_PADRAO=40;
/** Tempo por revisão medido nas revisões da pessoa; 40 segundos enquanto houver menos de cinco. */
export function segundosPorRevisao(historico:Tentativa[]){
  const vistos=new Set<string>(), tempos:number[]=[];
  for(const t of historico){if(vistos.has(t.id)&&t.segundos>0) tempos.push(Math.min(600,t.segundos));vistos.add(t.id)}
  const recentes=tempos.slice(-200);
  return recentes.length<5?SEGUNDOS_PADRAO:Math.max(10,Math.min(180,Math.round(recentes.reduce((a,b)=>a+b,0)/recentes.length)));
}
export const DIA_CONTA=10;
/**
 * Dias seguidos revisando. O dia conta com dez revisões ou com a meta do dia cumprida; folga não soma nem quebra.
 * Hoje ainda sem contar não zera a sequência de ontem.
 */
export function sequencia(feitos:ReadonlyMap<string,{feitas:number}>,diasMeta:string[],folgas:number[],agora:number){
  const contam=new Set(diasMeta);
  for(const [k,d] of feitos) if(d.feitas>=DIA_CONTA) contam.add(k);
  const folga=(k:string)=>folgas.length<7&&folgas.includes(diaDaSemana(k));
  const hoje=chaveDoDia(agora), hojeConta=contam.has(hoje);
  let atual=0;
  for(let k=hojeConta?hoje:somarDias(hoje,-1),i=0;i<2000;i++,k=somarDias(k,-1)){if(contam.has(k)) atual++;else if(!folga(k)) break}
  let maior=0,corrente=0,anterior="";
  for(const dia of [...contam].sort()){
    let seguido=!!anterior;
    for(let x=anterior?somarDias(anterior,1):dia;seguido&&x<dia;x=somarDias(x,1)) if(!folga(x)) seguido=false;
    corrente=seguido?corrente+1:1;maior=Math.max(maior,corrente);anterior=dia;
  }
  return {atual,maior:Math.max(maior,atual),hojeConta};
}
