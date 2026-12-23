import {ETAPAS,PROVAS} from "./minha/perfil";

export const estados="AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
export const etapas=ETAPAS;
export const objetivos=[...PROVAS,"Atualização em pediatria"];
export function formacao(valor:unknown){
  const dados=valor&&typeof valor==="object"?valor as Record<string,unknown>:{};
  const opcao=(campo:unknown,lista:string[])=>typeof campo==="string"&&lista.includes(campo)?campo:"";
  return {
    etapa:opcao(dados.etapa,etapas),
    prova:opcao(dados.prova,objetivos),
    uf:opcao(dados.uf,estados),
    servico:typeof dados.servico==="string"?dados.servico.replace(/\s+/g," ").trim().slice(0,100):""
  };
}

export function dadosFormacao(campos:FormData){
  return formacao({etapa:campos.get("etapa"),prova:campos.get("prova"),uf:campos.get("uf"),servico:campos.get("servico")});
}
