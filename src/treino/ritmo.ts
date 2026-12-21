import {RITMO_PADRAO,type RitmoRevisao} from "../estado/planoRevisao";
import {ler} from "./historico";

export const chaveRitmo="ped:ritmo:v1";
export type Plano=RitmoRevisao & {novas:number};
export const limites=[5,10,15,20,30,40,50,100];
export const metas=[0,5,10,15,20,30,40,50];
export function lerPlano():Plano{
  const p=ler<Partial<Plano>|null>(chaveRitmo,null);
  const folgas=[...new Set(Array.isArray(p?.folgas)?p.folgas.filter(d=>Number.isInteger(d)&&d>=0&&d<=6):[])];
  return {
    folgas:folgas.length===7?[]:folgas,
    novas:p?.novas!==undefined && metas.includes(p.novas)?p.novas:10,
    limite:p?.limite===null || (p?.limite!==undefined && limites.includes(p.limite))?p.limite:RITMO_PADRAO.limite
  };
}
