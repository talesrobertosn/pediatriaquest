import {inicioDe} from "./calculos";
import {inicioDaChave,somarDias} from "../../util/dia";
import type {Tentativa} from "../tipos";

export function progressoSemanal(tentativas:Tentativa[],hoje:string){
  const segunda=inicioDe(hoje,"semana");
  const inicio=inicioDaChave(segunda),fim=inicioDaChave(somarDias(hoje,1));
  return {segunda,domingo:somarDias(segunda,6),
    feitas:tentativas.filter(t=>t.data>=inicio&&t.data<fim).length};
}

export function validarMeta(valor:unknown):number|null{
  return typeof valor==="number"&&Number.isSafeInteger(valor)&&valor>0?valor:null;
}
