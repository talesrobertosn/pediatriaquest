import {chaveDados,gravar,ler} from "../historico";

/** Erros com certeza que a pessoa já marcou como vistos: a data da resposta vista. Um erro novo na mesma questão volta a contar. */
const chave=()=>chaveDados.replace("ped:estudo:v1","ped:certeza-vista:v1");
export const lerVistos=()=>ler<Record<string,number>>(chave(),{});
export function marcarVistos(historico:Map<string,{em:number}[]>,ids:string[]){
  const vistos={...lerVistos()};
  for(const id of ids) vistos[id]=Math.max(0,...(historico.get(id)??[]).map(e=>e.em));
  gravar(chave(),vistos);
  return vistos;
}
