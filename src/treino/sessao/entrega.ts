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

// A aba pode receber os dois eventos juntos e encontrar o relógio já retomado.
export function pausaMaisRecente(atual:Estado,salvo:Estado){
  if(atual.fim||salvo.fim||!atual.limite||atual.assinatura!==salvo.assinatura||
     !atual.assinatura.startsWith("simulado:"))return false;
  if(atual.criada!==salvo.criada)return false;
  if(salvo.pausaEm!==atual.pausaEm)return (salvo.pausaEm??0)>(atual.pausaEm??0);
  // Compatibilidade com sessões sem marcador. Não deixar uma cópia antiga desfazer uma pausa.
  return salvo.pausada!==atual.pausada&&salvo.inicio>atual.inicio&&salvo.decorrido>=atual.decorrido;
}
