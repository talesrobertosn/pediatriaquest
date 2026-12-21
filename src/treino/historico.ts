import type {Dados,Modo,Tentativa} from "./tipos";
import {proximoRegistro,type RegistroQuestao} from "../estado/revisao";

export function registros(dados:Dados) {
  const mapa:Record<string,RegistroQuestao> = {};
  for(const t of dados.historico) {
    mapa[t.id] = proximoRegistro(mapa[t.id],t.certa,t.data,t.confianca,t.resposta);
  }
  return mapa;
}

export type Rodada = {chave:string; ids:string[]; modo:Modo; inicio:number; titulo:string};
export const chaveDados = "ped:estudo:v1";
export const chaveSessoes = "ped:rodadas:v1";

export function ler<T>(chave:string,padrao:T):T {
  try {return JSON.parse(localStorage.getItem(chave) ?? "null") ?? padrao}
  catch {return padrao}
}
export function gravar(chave:string,valor:unknown){
  try {
    localStorage.setItem(chave,JSON.stringify(valor));
    if(typeof window!=="undefined" && (chave==="ped:perfil:v1" || chave==="ped:conquistas:v1"))
      window.dispatchEvent(new Event("ped:perfil-alterado"));
    return true;
  }
  catch {return false}
}
export function lerDados():Dados {
  return ler(chaveDados,{historico:[],favoritas:[],notas:{}});
}
export function rodadas():Rodada[] {return ler(chaveSessoes,[])}
export function progresso(r:Rodada) {
  return ler("ped-sessao:"+r.chave,{pos:0,fim:false});
}
export function acrescentar(d:Dados,novas:Tentativa[]):Dados {
  const unicas = new Map<string,Tentativa>();
  for(const t of [...d.historico,...novas]) unicas.set(t.id+"/"+t.data,t);
  return {...d,historico:[...unicas.values()].sort((a,b)=>a.data-b.data)};
}
