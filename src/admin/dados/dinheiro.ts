import {PRECOS,precoMensal,type IdPlano} from "../../../supabase/functions/_shared/precos";

/** Todo valor do painel anda em centavos inteiros. Os preços vêm só de precos.ts, a mesma fonte da página de planos. */
export {PRECOS};
export type {IdPlano};
export const nomesPlanos:Record<IdPlano,string>={mensal:"Mensal",semestral:"Semestral",anual:"Anual"};
export const planos=Object.keys(PRECOS) as IdPlano[];
export const ehPlano=(v:unknown):v is IdPlano=>typeof v==="string"&&Object.hasOwn(PRECOS,v);

export function reais(centavos:number){
  if(!Number.isFinite(centavos))throw Error("Valor em centavos inválido");
  return (Math.round(centavos)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
}
export function somar(valores:number[]){
  let total=0;
  for(const v of valores){
    total+=v;
    if(!Number.isSafeInteger(v)||!Number.isSafeInteger(total))throw Error("Valor em centavos inválido");
  }
  return total;
}
/** Quanto um conjunto de planos vale por mês, pelo que cada pessoa pagou. Soma em doze avos para não perder centavos. */
export function valorMensal(itens:{plano:IdPlano;centavos:number}[]){
  return Math.round(somar(itens.map(i=>i.centavos*(12/PRECOS[i.plano].meses)))/12);
}
/** Para planilhas em português: "79,80". */
export const decimal=(centavos:number)=>(centavos<0?"-":"")+Math.floor(Math.abs(centavos)/100)+","+String(Math.abs(centavos)%100).padStart(2,"0");
export const tabelaDePrecos=()=>planos.map(id=>({id,nome:nomesPlanos[id],meses:PRECOS[id].meses as number,centavos:PRECOS[id].centavos as number,porMes:precoMensal(id)}));
