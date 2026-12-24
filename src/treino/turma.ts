import {useEffect,useState} from "react";
import {contaPed} from "./imagens";
import {contaDoEstudo} from "./historico";
import {usarAcesso} from "./niveis";
import {usarSituacao} from "./situacaoConta";
import type {Questao} from "./tipos";

/**
 * Como a turma respondeu uma questão (do Orto, src/dados/turma.ts e src/componentes/ComoATurma.tsx): a primeira
 * resposta de cada pessoa, contada no servidor (migração turma_ped). Sem servidor, sem dados ou com pouca gente, a tela
 * não mostra porcentagem nenhuma.
 */
export const MINIMO_TURMA=3;
type Bruta={respondentes:number;acertos?:number;com_letra?:number;letras?:Record<string,number>|null};
export type Turma={
  respondentes:number;
  /** Quantos por cento acertaram de primeira. Nulo com menos de 3 pessoas. */
  acerto:number|null;
  /** Porcentagem por letra da banca. Nulo com menos de 3 pessoas com a letra registrada. */
  porLetra:Record<string,number>|null;
  /** A errada mais marcada, quando chega a 20%. */
  pegadinha:string|null;
};
const numero=(n:unknown):n is number=>Number.isSafeInteger(n)&&(n as number)>=0;
const pct=(parte:number,todo:number)=>todo>0?Math.round(100*parte/todo):0;

export function lerTurma(b:unknown,letras:string,gabarito?:string|null):Turma|null{
  const d=b as Bruta|null;
  if(!d||typeof d!=="object"||!numero(d.respondentes)||!gabarito) return null;
  if(d.respondentes<MINIMO_TURMA||!numero(d.acertos)||d.acertos>d.respondentes) return {respondentes:d.respondentes,acerto:null,porLetra:null,pegadinha:null};
  const comLetra=d.com_letra??0;
  const porLetra=d.letras&&comLetra>=MINIMO_TURMA?Object.fromEntries([...letras].map(l=>[l,pct(numero(d.letras![l])?d.letras![l]:0,comLetra)])):null;
  const pior=porLetra?Object.entries(porLetra).filter(([l])=>l!==gabarito).sort((x,y)=>y[1]-x[1])[0]:undefined;
  return {respondentes:d.respondentes,acerto:pct(d.acertos,d.respondentes),porLetra,pegadinha:pior&&pior[1]>=20?pior[0]:null};
}

const guardadas=new Map<string,{em:number;dados:unknown}>();
let semServidor=false;
async function consultar(id:string){
  const salva=guardadas.get(id);
  if(salva&&Date.now()-salva.em<10*60000) return salva.dados;
  const conta=contaPed();
  if(!conta||semServidor) return null;
  const {data,error}=await (await import("./PainelConta")).iniciar(conta.url,conta.chave).rpc("ped_turma_da_questao",{item:id});
  // A migração ainda não foi aplicada: não pergunta de novo nesta visita.
  if(error?.code==="PGRST202") semServidor=true;
  if(error) return null;
  guardadas.set(id,{em:Date.now(),dados:data});
  return data;
}
/** `ativo` só depois da correção: antes disso a porcentagem entregaria a resposta. */
export function usarTurma(q:Questao,letras:string,ativo:boolean):Turma|null{
  const [res,definir]=useState<{id:string;dados:unknown}|null>(null);
  const livre=usarAcesso("turma")==="livre";
  const pedir=usarSituacao()==="ativa"&&livre&&ativo&&!!q.gabarito&&q.prova.tipo!=="discursiva";
  useEffect(()=>{
    if(!pedir||!contaDoEstudo()) return;
    let vivo=true;
    consultar(q.id).then(dados=>{if(vivo) definir({id:q.id,dados})},()=>{});
    return ()=>{vivo=false};
  },[q.id,pedir]);
  return pedir&&res?.id===q.id?lerTurma(res.dados,letras,q.gabarito):null;
}

/** Mesmo corte do Orto e de ped_turma_acervo, sobre a porcentagem exibida. */
export const LIMITE_TURMA_ERRA=50;
export function lerMaisErradas(dados:unknown){
  const mapa=new Map<string,number>();
  if(Array.isArray(dados)) for(const linha of dados){
    if(typeof linha?.id!=="string"||!numero(linha.respondentes)||linha.respondentes<MINIMO_TURMA||
      !numero(linha.acertos)) continue;
    const acerto=pct(linha.acertos,linha.respondentes);
    if(acerto<LIMITE_TURMA_ERRA) mapa.set(linha.id,acerto);
  }
  return mapa;
}

/** Indefinido enquanto confere a conta ou carrega um filtro aberto por link. */
export function usarMaisErradas(){
  const situacao=usarSituacao(),acesso=usarAcesso("turma");
  const [mapa,definir]=useState<Map<string,number>>();
  useEffect(()=>{
    definir(undefined);
    const conta=contaPed();
    if(!conta||situacao!=="ativa"||acesso!=="livre") return;
    let vivo=true;
    const {url,chave}=conta;
    const controle=new AbortController();
    const prazo=setTimeout(()=>controle.abort(),10000);
    async function carregar(){
      const cliente=(await import("./PainelConta")).iniciar(url,chave);
      const {data,error}=await cliente.rpc("ped_turma_acervo").abortSignal(controle.signal);
      return lerMaisErradas(error?null:data);
    }
    carregar().then(m=>{if(vivo) definir(m)},()=>{if(vivo) definir(new Map())}).finally(()=>clearTimeout(prazo));
    return ()=>{vivo=false;clearTimeout(prazo);controle.abort()};
  },[situacao,acesso]);
  return situacao==="visitante"||acesso==="fechado"?null:mapa;
}
