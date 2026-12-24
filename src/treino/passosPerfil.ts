import {formacao} from "./formacao";
import {nomePendente} from "./nome";

export const campos=["nome","etapa","prova","servico","uf"] as const;
export type Campo=typeof campos[number];
type Meta=Record<string,unknown>;
export function faltantes(usuario:string,meta:Meta){
  const dados=formacao(meta.ped_formacao);
  return campos.filter(c=>c==="nome"?nomePendente(usuario,meta):!dados[c]);
}
export function rotaDePerfil(rota:string[]){
  return !rota[1]&&["","minha-pagina","treinar","provas","cronograma","desempenho","ranking","menu"].includes(rota[0]??"");
}
export function lembrar(visto:{login?:string;em:number}|null,login?:string,agora=Date.now()){
  return !visto||visto.login!==login||!(agora-visto.em<20*3600000);
}
