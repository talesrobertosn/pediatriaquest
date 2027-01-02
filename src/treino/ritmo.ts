import {RITMO_PADRAO,type RitmoRevisao} from "../estado/planoRevisao";
import {gravar,ler} from "./historico";

export const chaveRitmo="ped:ritmo:v1";
/** Sábado mais próximo de 19 de novembro de 2027. É só a sugestão inicial: a SBP ainda não publicou o edital do TEP de 2027. */
export const DATA_PROVAVEL_TEP="2027-11-20";
export type Plano=RitmoRevisao & {novas:number; minutos:number; dataProva:string; retaFinal:number; teto:number|null};
export const limites=[5,10,15,20,30,40,50,100];
export const metas=[0,5,10,15,20,30,40,50];
export const tempos=[15,20,30,45,60,90,120,150,180,240];
export const duracao=1.5;
export function dataValida(d:unknown):d is string{
  if(typeof d!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const data=new Date(d+"T00:00:00Z");
  return Number.isFinite(data.getTime())&&data.toISOString().slice(0,10)===d;
}
export function normalizar(p:Partial<Plano>|null):Plano{
  const folgas=[...new Set(Array.isArray(p?.folgas)?p.folgas.filter(d=>Number.isInteger(d)&&d>=0&&d<=6):[])];
  const tetoSalvo=p?.teto===undefined?p?.limite:p.teto;
  const teto=tetoSalvo===null || (tetoSalvo!==undefined && limites.includes(tetoSalvo))?tetoSalvo:RITMO_PADRAO.limite;
  const minutos=p?.minutos && tempos.includes(p.minutos)?p.minutos:60;
  return {
    folgas:folgas.length===7?[]:folgas,
    novas:p?.novas!==undefined && metas.includes(p.novas)?p.novas:10,
    minutos,teto,dataProva:dataValida(p?.dataProva)?p.dataProva:"",
    retaFinal:p?.retaFinal!==undefined && [0,3,7,14].includes(p.retaFinal)?p.retaFinal:0,
    limite:Math.min(teto??Infinity,Math.floor(minutos/duracao)),
    ...(p?.modo==="leve"?{modo:"leve" as const}:{}),
    ...(dataValida(p?.retomadaEm)?{retomadaEm:p.retomadaEm}:{})
  };
}
/**
 * O cronograma foi montado? O ritmo escolhido na Revisão e a data posta na Minha página usam a mesma gaveta, mas sozinhos
 * não são um cronograma: quem só mexeu neles ainda encontra as quatro perguntas.
 */
export function planoMontado(){
  const p=ler<Partial<Plano>|null>(chaveRitmo,null);
  return Array.isArray(p?.folgas)&&(p.minutos!==undefined||p.limite!==undefined);
}
/** Muda só o que é da revisão. O resto do plano fica como está, e nada é marcado como cronograma montado. */
export function salvarRitmoRevisao(r:{teto:number|null;folgas:number[];modo?:"leve";retomadaEm?:string}){
  const lido=ler<Partial<Plano>|null>(chaveRitmo,null);
  const {limite:_l,modo:_m,retomadaEm:_r,...resto}=lido&&typeof lido==="object"&&!Array.isArray(lido)?lido:{};
  const novo:Partial<Plano>={...resto,teto:r.teto,...(resto.folgas||r.folgas.length?{folgas:r.folgas}:{}),
    ...(r.modo?{modo:r.modo}:{}),...(r.retomadaEm?{retomadaEm:r.retomadaEm}:{})};
  // Quem já tinha o limite calculado (cronograma montado) continua com ele certo.
  if(resto.minutos!==undefined || (_l!==undefined && Array.isArray(resto.folgas))) novo.limite=normalizar(novo).limite;
  return gravar(chaveRitmo,novo);
}
export function lerPlano():Plano{
  return normalizar(ler<Partial<Plano>|null>(chaveRitmo,null));
}

/** Também confere ao voltar de suspensão, quando o navegador pode ter adiado o evento storage. */
export function observarRitmo(conferir:()=>void){
  function mudou(e:StorageEvent){if(e.key===null || e.key===chaveRitmo) conferir()}
  function voltou(){if(!document.hidden) conferir()}
  window.addEventListener("storage",mudou);
  window.addEventListener("focus",voltou);
  window.addEventListener("pageshow",voltou);
  document.addEventListener("visibilitychange",voltou);
  return ()=>{
    window.removeEventListener("storage",mudou);
    window.removeEventListener("focus",voltou);
    window.removeEventListener("pageshow",voltou);
    document.removeEventListener("visibilitychange",voltou);
  };
}
