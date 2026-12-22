import type {Estado} from "./motor";

// Aceitar a entrega já registrada por outra aba, inclusive ao voltar de suspensão.
export function entregaMaisRecente(atual:Estado,salvo:Estado|null){
  if(!salvo||salvo.assinatura!==atual.assinatura||!salvo.itens||atual.fim)return false;
  if(salvo.fim)return true;
  return Object.keys(salvo.itens).some(id=>salvo.itens[id]?.enviada&&!atual.itens[id]?.enviada);
}

export function entregarUmaVez(chave:string,executar:()=>void){
  if(!navigator.locks){executar();return}
  return navigator.locks.request("ped:entrega:"+chave,executar);
}
