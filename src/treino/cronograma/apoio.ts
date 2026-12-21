import {useEffect,useState,type CSSProperties} from "react";
import {diaCivil,diaDaSemana} from "../../util/dia";
import {gravar,ler} from "../historico";
import {duracao} from "../ritmo";
import type {Roteiro} from "../plano/painel";
import type {Questao} from "../tipos";

/** Preferências só desta tela. O plano em si continua em ped:ritmo:v1, no mesmo formato de sempre. */
export const chavePainel="ped:cronograma:v1";
export type Painel={inicio?:string;vista?:"semana"|"mes";tour?:boolean;leitura?:string};
export function lerPainel():Painel{
  const p=ler<Painel|null>(chavePainel,null);
  return p && typeof p==="object" && !Array.isArray(p)?p:{};
}
export const gravarPainel=(p:Painel)=>gravar(chavePainel,p);

const cores:Record<string,string>={
  "Infectologia":"#E0654F","Crescimento e nutrição":"#3DA35D","Respiratório":"#3B9BD9","Outros temas":"#8D7B68",
  "Neonatologia":"#F2A93B","Neurologia":"#8E6BD1","Hemato-oncologia":"#C7425E","Cardiologia":"#E5527B",
  "Emergências":"#F07F3C","Gastroenterologia":"#B58A2E","Adolescência":"#2BB3A3","Nefrologia":"#4F7FD6",
  "Sem classificação":"#9AA0A6","Endocrinologia":"#A65FB8","Imunizações":"#5BB5C9","Ética e proteção da criança":"#5F7FA8"
};
export const corDoTema=(tema:string)=>cores[tema]??"#9AA0A6";
export const tinta=(tema:string)=>({"--cg-area":corDoTema(tema)}) as CSSProperties;

export const SEM3=["dom","seg","ter","qua","qui","sex","sáb"];
export const SEMANA=["domingo","segunda","terça","quarta","quinta","sexta","sábado"];
export const plural=(n:number,um:string,varios:string)=>n+" "+(n===1?um:varios);
export const juntar=(nomes:string[])=>nomes.length<=1?nomes.join(""):nomes.slice(0,-1).join(", ")+" e "+nomes[nomes.length-1];
export const curta=(chave:string)=>chave.slice(8)+"/"+chave.slice(5,7);
export const longa=(chave:string,ano=false)=>diaCivil(chave).toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",...(ano?{year:"numeric"}:{})});
export const porExtenso=(chave:string)=>diaCivil(chave).toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"});
export const diaSemana=(chave:string)=>SEMANA[diaDaSemana(chave)];
export function tempo(minutos:number){
  const m=Math.max(1,Math.round(minutos));
  return m<60?m+" min":Math.floor(m/60)+"h"+(m%60?String(m%60).padStart(2,"0"):"");
}
export const minutosDe=(questoes:number)=>questoes*duracao;

/** Os assuntos mais frequentes de um tema dentro de uma lista de questões (sem os rótulos genéricos). */
export function assuntosDe(ids:string[],porId:Map<string,Questao>,tema:string,n=3){
  const conta=new Map<string,number>();
  for(const id of ids){
    const q=porId.get(id);
    if(!q || q.tema!==tema || /^(Sem subtema|Prova de )/.test(q.subtema)) continue;
    conta.set(q.subtema,(conta.get(q.subtema)??0)+1);
  }
  return [...conta].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([nome])=>nome);
}
export const temasDoDia=(temas:Map<string,number>)=>[...temas].sort((a,b)=>b[1]-a[1]).map(([nome,n])=>({nome,n}));

export type Resumo={id:string;titulo:string;tema:string;minutos:number};
const apelidos:Record<string,string>={"Hemato-onco":"Hemato-oncologia","Emergência":"Emergências",Neuro:"Neurologia",Gastro:"Gastroenterologia",
  Cardio:"Cardiologia",Nefro:"Nefrologia","Endócrino":"Endocrinologia"};
let cache:Resumo[]|undefined;
/** A lista de resumos da biblioteca (o mesmo arquivo da tela Resumos), só com o que o cronograma usa. */
export function useResumos(){
  const [lista,definir]=useState<Resumo[]|null>(cache??null);
  useEffect(()=>{
    if(cache) return;
    const c=new AbortController();
    fetch(import.meta.env.BASE_URL+"biblioteca-tep.json",{signal:c.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json()})
      .then((itens:{id:string;titulo:string;area:string;texto:string}[])=>{
        cache=itens.map(r=>({id:r.id,titulo:r.titulo,tema:apelidos[r.area]??r.area,minutos:Math.max(2,Math.round(r.texto.split(/\s+/).length/180))}));
        definir(cache);
      }).catch(()=>{if(!c.signal.aborted) definir([])});
    return ()=>c.abort();
  },[]);
  return lista;
}
/** Os resumos dos temas do dia, na ordem de quantas questões do dia cada tema tem; os não lidos primeiro dentro do tema. */
export function resumosDoDia(resumos:Resumo[]|null,temas:Map<string,number>,lidos:string[],n=3){
  if(!resumos) return [];
  const porTema=new Map<string,number>();
  return resumos.filter(r=>temas.has(r.tema)).map(r=>({resumo:r,questoes:temas.get(r.tema)!,lido:lidos.includes(r.id)}))
    .sort((a,b)=>b.questoes-a.questoes||Number(a.lido)-Number(b.lido))
    .filter(r=>{const k=(porTema.get(r.resumo.tema)??0)+1;porTema.set(r.resumo.tema,k);return k<=2}).slice(0,n);
}
export const lerLidos=()=>{const l=ler<string[]>("ped:livros:lidos",[]);return Array.isArray(l)?l:[]};

/** O plano como arquivo de calendário: um compromisso por dia com questões, no horário escolhido (horário de Brasília). */
export function gerarIcs(p:Roteiro,hora:number,agora:number){
  const carimbo=new Date(agora).toISOString().replace(/[-:]|\.\d+/g,"");
  const linhas=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Ped Questoes//Cronograma//PT-BR","CALSCALE:GREGORIAN"];
  for(const d of p.dias.slice(0,180)){
    const n=d.novas.length+d.revisar.length;
    if(!n) continue;
    const data=d.data.replace(/-/g,""),h=String(hora).padStart(2,"0");
    // O horário vai em UTC (Brasília + 3h), que todo aplicativo de calendário entende sem tabela de fusos.
    const utc=String(hora+3).padStart(2,"0");
    linhas.push("BEGIN:VEVENT","UID:ped-"+data+"-"+h+"@pedquestoes.com.br","DTSTAMP:"+carimbo,
      "DTSTART:"+data+"T"+utc+"0000Z","DURATION:PT"+Math.max(10,Math.ceil(minutosDe(n)))+"M",
      "SUMMARY:Ped Questões: "+plural(n,"questão","questões"),
      "DESCRIPTION:"+juntar(temasDoDia(d.temas).slice(0,4).map(t=>t.nome)).replace(/,/g,"\\,")+". O plano se ajusta conforme você responde.",
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:Hora de estudar","TRIGGER:PT0M","END:VALARM","END:VEVENT");
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n");
}
