import {useSyncExternalStore,type RefObject} from "react";
import type {Quem} from "./Personagem";
import type {Dica,Hora} from "./falas";
import {sortear} from "./repertorio";
import {rotaDoEndereco} from "../rota";
import {FUSO_DIA,chaveDoDia,diasEntre} from "../util/dia";

/**
 * A conversa com a turma: quem fala, o quê e com que gesto. Vem do mascote do OrtoQuestões
 * (src/componentes/mascote/Mascote.tsx: fala sorteada, toques seguidos, balão que some), com três diferenças do Ped:
 * um balão só para o site inteiro (Balao.tsx), baralho sem repetição e uma personalidade por bicho (falas.ts).
 * As falas só descem no primeiro toque.
 */
export type Fala={quem:Quem;texto:string;gesto:string;abertura?:string;dica?:Dica;dorme?:boolean;resposta?:{quem:Quem;texto:string}};
export type Balao={fala:Fala;ancora:HTMLElement;vez:number;gesticula:boolean};

type Falas=typeof import("./falas");
type Memoria={baralhos:Partial<Record<Quem,number[]>>;duetos?:number[];ditos:string[];total:number};
export type Contexto={agora:number;ausencia:number;meta:()=>boolean;presente:(quem:Quem)=>boolean;acaso:()=>number};

const CHAVE="ped:turma:falas", VISITA="ped:turma:visita";
/** Toques com menos disso entre um e outro contam como insistência. */
export const JANELA=6000;
export const SONECA=20000;
const AUSENCIA_MINIMA=3;

const gestos:Record<Quem,readonly string[]>={
  gigi:["concorda","pensando","escuta","aceno"],
  pepe:["festa","surpresa","aceno","esconde","concorda"],
  tata:["escuta","pensando","concorda","esconde"]
};

export function embaralhar(tamanho:number,acaso:()=>number,ultimo?:number){
  const cartas=Array.from({length:tamanho},(_,i)=>i);
  for(let i=tamanho-1;i>0;i--){const j=Math.floor(acaso()*(i+1));[cartas[i],cartas[j]]=[cartas[j],cartas[i]]}
  // Baralho novo não abre com a carta que acabou de sair (as cartas saem do fim).
  if(tamanho>1&&cartas[tamanho-1]===ultimo)[cartas[0],cartas[tamanho-1]]=[cartas[tamanho-1],cartas[0]];
  return cartas;
}
export function horaDeBrasilia(agora:number):Hora{
  const h=Number(new Intl.DateTimeFormat("en-US",{timeZone:FUSO_DIA,hour:"2-digit",hourCycle:"h23"}).format(agora));
  return h<5?"madrugada":h<12?"manha":h<18?"tarde":"noite";
}
/** Quanto tempo o balão fica: o bastante para ler com calma, entre 4 e 16 segundos. */
export const tempoDeLeitura=(texto:string)=>Math.min(16000,Math.max(4000,2200+68*texto.length));

function lerMemoria():Memoria{
  try{
    const m=JSON.parse(sessionStorage.getItem(CHAVE)??"");
    if(m&&typeof m.baralhos==="object"&&m.baralhos&&Array.isArray(m.ditos))return {...m,total:Number(m.total)||0};
  }catch{ /* Sem armazenamento, o baralho vale só até recarregar. */ }
  return {baralhos:{},ditos:[],total:0};
}

/** O cérebro da turma, sem tela: recebe o toque e devolve a fala. */
export function criarConversa(falas:Falas,memoria:Memoria,guardar:(m:Memoria)=>void=()=>{}){
  const toques:Partial<Record<Quem,{vezes:number;em:number}>>={};
  const gesto:Partial<Record<Quem,string>>={};
  const ultimas:Partial<Record<Quem,number>>={};
  let dormeAte=0;

  const tirar=(monte:number[]|undefined,tamanho:number,acaso:()=>number,ultimo?:number)=>{
    const restantes=(Array.isArray(monte)?monte:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<tamanho);
    return restantes.length?restantes:embaralhar(tamanho,acaso,ultimo);
  };
  const um=(lista:readonly string[],acaso:()=>number)=>lista[Math.floor(acaso()*lista.length)];

  return function conversar(quem:Quem,c:Contexto):Fala{
    const {agora,acaso}=c;
    const antes=toques[quem];
    const vezes=antes&&agora-antes.em<JANELA?antes.vezes+1:1;
    toques[quem]={vezes,em:agora};
    const pose=gesto[quem]=sortear(gestos[quem],gesto[quem]??"",acaso());
    const fim=(f:Omit<Fala,"quem"|"gesto">&{gesto?:string}):Fala=>{memoria.total++;guardar(memoria);return {quem,gesto:pose,...f}};
    const inedito=(chave:string)=>{if(memoria.ditos.includes(chave))return false;memoria.ditos.push(chave);return true};

    // Tatá fechou a carapaça: até acordar, só ronca.
    if(quem==="tata"&&dormeAte){
      if(agora<dormeAte)return fim({texto:um(falas.roncos,acaso),gesto:"soneca",dorme:true});
      dormeAte=0;toques.tata={vezes:1,em:agora};
      return fim({texto:um(falas.despertares,acaso),gesto:"surpresa"});
    }

    const degraus=falas.insistencia[quem];
    const degrau=vezes-3;
    let abertura:string|undefined;
    if(degrau>=0){
      // Pepê recomeça a brincadeira do zero; Gigi fica no último degrau, porque nunca nega uma dica.
      if(quem==="tata"&&degrau===degraus.length-1){
        dormeAte=agora+SONECA;
        return fim({texto:um(degraus[degrau],acaso),gesto:"soneca",dorme:true});
      }
      const texto=um(degraus[Math.min(degrau,degraus.length-1)],acaso);
      if(quem==="pepe"&&degrau===degraus.length-1)delete toques.pepe;
      if(quem!=="gigi")return fim({texto,gesto:quem==="tata"?"esconde":pose});
      abertura=texto;
    }else{
      const dia=chaveDoDia(agora);
      abertura=c.ausencia>=AUSENCIA_MINIMA&&inedito("volta-"+quem)?um(falas.falasDaVolta[quem],acaso):
        !memoria.ditos.includes("meta-"+quem+dia)&&c.meta()&&inedito("meta-"+quem+dia)?um(falas.falasDaMeta[quem],acaso):
        inedito("hora-"+quem)?um(falas.falasDaHora[horaDeBrasilia(agora)][quem],acaso):undefined;
      if(abertura&&quem!=="gigi")return fim({texto:abertura});
      // De cinco em cinco falas, puxa conversa com quem estiver por perto.
      if(quem!=="gigi"&&memoria.total%5===4){
        const daVez=(i:number)=>falas.duetos[i].de===quem&&c.presente(falas.duetos[i].para);
        const monte=tirar(memoria.duetos,falas.duetos.length,acaso);
        const i=monte.find(daVez);
        if(i!==undefined){
          memoria.duetos=monte.filter(x=>x!==i);
          const d=falas.duetos[i];
          return fim({texto:d.fala,resposta:{quem:d.para,texto:d.resposta}});
        }
      }
    }

    const lista:readonly (string|Dica)[]=quem==="gigi"?falas.dicas:falas.falasProprias[quem];
    const monte=tirar(memoria.baralhos[quem],lista.length,acaso,ultimas[quem]);
    const i=ultimas[quem]=monte.pop()!;
    memoria.baralhos[quem]=monte;
    const carta=lista[i];
    return typeof carta==="string"?fim({texto:carta}):fim({texto:carta.texto,abertura,dica:carta});
  };
}

/* A parte que mora na página: um balão por vez para o site inteiro. */

let atual:Balao|null=null, vez=0, pedido=0;
let descanso=0;
let cerebro:Promise<{conversar:ReturnType<typeof criarConversa>;meta:()=>boolean}>|undefined;
const ouvintes=new Set<()=>void>();
const assinar=(f:()=>void)=>{ouvintes.add(f);return ()=>{ouvintes.delete(f)}};
const publicar=(b:Balao|null)=>{atual=b;ouvintes.forEach(f=>f())};

/** Em questão, simulado, jogo, pagamento ou qualquer janela aberta, a turma fica quieta. */
export const emSilencio=()=>/^#?\/*(sessao|questao|planos|admin)\b/.test(rotaDoEndereco())||
  !!document.querySelector("dialog[open],.ped-sessao:not(.rs),.sn-tempo,.iv-jogo,.fl-cartao,[data-sossego=true]");

function acordarFalas(){
  return cerebro??=Promise.all([import("./falas"),import("../estado/streak"),import("../treino/historico")]).then(([falas,streak,historico])=>({
    conversar:criarConversa(falas,lerMemoria(),m=>{try{sessionStorage.setItem(CHAVE,JSON.stringify(m))}catch{ /* Segue sem guardar. */ }}),
    meta:()=>{try{return streak.calcularStreak(historico.registros(historico.lerDados())).metaHojeAtingida}catch{return false}}
  })).catch(erro=>{cerebro=undefined;throw erro});
}
/** Adianta as falas quando o dedo ou o ponteiro chega perto. */
export const prepararFalas=()=>{void acordarFalas().catch(()=>{})};

let ausencia:number|undefined;
/** Dias desde a última visita, lidos uma vez por aba. O dia de hoje fica no lugar do anterior. */
export function registrarVisita(agora=Date.now()){
  if(ausencia!==undefined)return ausencia;
  ausencia=0;
  try{
    const hoje=chaveDoDia(agora),anterior=localStorage.getItem(VISITA);
    if(anterior&&/^\d{4}-\d\d-\d\d$/.test(anterior))ausencia=Math.max(0,diasEntre(anterior,hoje));
    localStorage.setItem(VISITA,hoje);
  }catch{ /* Sem armazenamento, ninguém repara na ausência. */ }
  return ausencia;
}

function mostrar(fala:Fala,ancora:HTMLElement){
  clearTimeout(descanso);
  publicar({fala,ancora,vez:++vez,gesticula:true});
  if(!fala.dorme)descanso=window.setTimeout(()=>{if(atual)publicar({...atual,gesticula:false})},2400);
}
const vizinho=(ancora:HTMLElement,quem:Quem)=>ancora.closest(".quarto-turma,.passeio")
  ?.querySelector<HTMLElement>(`.ator-${quem},.caminhante[data-quem=${quem}]`)??null;

/** Alguém tocou num mascote. */
export async function tocarNaTurma(quem:Quem,ancora:HTMLElement){
  if(emSilencio())return;
  const meu=++pedido;
  try{
    const {conversar,meta}=await acordarFalas();
    if(meu!==pedido||!ancora.isConnected||emSilencio())return;
    mostrar(conversar(quem,{agora:Date.now(),ausencia:registrarVisita(),meta,presente:q=>!!vizinho(ancora,q),acaso:Math.random}),ancora);
  }catch{ /* Sem rede no primeiro toque, a turma só não responde. */ }
}
export function fecharBalao(){pedido++;clearTimeout(descanso);if(atual)publicar(null)}
/** O tempo do balão acabou: ou o outro responde, ou ele some. */
export function encerrarFala(){
  const b=atual;
  const r=b?.fala.resposta,outro=r&&vizinho(b!.ancora,r.quem);
  if(r&&outro&&!emSilencio())mostrar({quem:r.quem,texto:r.texto,gesto:r.quem==="tata"?"escuta":"concorda"},outro);
  else fecharBalao();
}

export const useBalao=()=>useSyncExternalStore(assinar,()=>atual);
/** O gesto que este mascote deve fazer agora, ou nada. */
export const useGesto=(ref:RefObject<HTMLElement>)=>useSyncExternalStore(assinar,()=>
  atual?.gesticula&&atual.ancora===ref.current?atual.fala.gesto:"");
/** Enquanto fala, o mascote não sai andando. */
export const useFalando=(ref:RefObject<HTMLElement>)=>useSyncExternalStore(assinar,()=>!!atual&&atual.ancora===ref.current);
