import type {Prova} from "../treino/tipos";

export type Indicadores = { cadastros:number; recentes:number; copias:number; atualizado:string };
export function valido(d:Indicadores){
  return !!d && [d.cadastros,d.recentes,d.copias].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=d.cadastros)
    && typeof d.atualizado==="string" && Number.isFinite(Date.parse(d.atualizado));
}
export const tipos={objetiva:"TEP objetiva",discursiva:"TEP discursiva",externa:"Outras provas",simulado:"Ped Simulados"};
export const texto=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
export const numero=(n:number)=>n.toLocaleString("pt-BR");
export function selecionar(provas:Prova[],busca:string,tipo:string,pendentes:boolean){
  const palavras=texto(busca).split(/\s+/);
  return provas.filter(p=>{
    if(tipo && p.tipo!==tipo)return false;
    if(pendentes && (p.tipo==="discursiva"||p.total===p.corrigidas))return false;
    const chave=texto([p.nome,p.ano,tipos[p.tipo]].join(" "));
    return palavras.every(w=>chave.includes(w));
  });
}
export function contar(provas:Prova[]){
  let total=0,manuais=0,automaticas=0;
  for(const p of provas){
    total+=p.total;
    if(p.tipo==="discursiva")manuais+=p.total;
    else automaticas+=p.corrigidas;
  }
  return {total,manuais,automaticas,pendentes:total-manuais-automaticas};
}
