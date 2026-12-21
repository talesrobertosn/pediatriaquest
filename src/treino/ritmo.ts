import {RITMO_PADRAO,type RitmoRevisao} from "../estado/planoRevisao";
import {ler} from "./historico";

export const chaveRitmo="ped:ritmo:v1";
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
    limite:Math.min(teto??Infinity,Math.floor(minutos/duracao))
  };
}
export function lerPlano():Plano{
  return normalizar(ler<Partial<Plano>|null>(chaveRitmo,null));
}
