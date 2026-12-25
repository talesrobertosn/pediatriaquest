import {useEffect,useState} from "react";
import {EM_CONFERENCIA} from "../../nucleo/conferencia";
import type {Ferramenta} from "../../nucleo/tipos";
import {calculadoraDeConta} from "../treino/niveis";

/** Cada grupo de motores desce só quando uma ferramenta dele é aberta. */
const grupos={
  curvas:()=>import("../../nucleo/registroCurvas").then(m=>m.curvas),
  demais:()=>import("../../nucleo/registroDemais").then(m=>[...m.iniciais,...m.seguintes]),
};
type Grupo=keyof typeof grupos;
export const grupoDe=(id:string):Grupo=>calculadoraDeConta(id)?"curvas":"demais";
const prontos:Partial<Record<Grupo,Ferramenta[]>>={};
export async function carregarGrupo(grupo:Grupo){
  return prontos[grupo]??=(await grupos[grupo]()).filter(f=>!EM_CONFERENCIA.includes(f.id));
}

/** undefined enquanto o grupo desce; null quando a ferramenta não existe. A falha vai para RecuperarPagina, como no React.lazy. */
export function usarFerramenta(id:string):Ferramenta|null|undefined{
  const grupo=grupoDe(id),procurado=id==="curvas"?"peso-para-idade":id;
  const [,atualizar]=useState(0),[erro,falhar]=useState<unknown>();
  useEffect(()=>{
    if(prontos[grupo])return;
    let ativo=true;
    carregarGrupo(grupo).then(()=>{if(ativo)atualizar(n=>n+1)},e=>{if(ativo)falhar(e)});
    return ()=>{ativo=false};
  },[grupo]);
  if(erro)throw erro;
  const lista=prontos[grupo];
  return lista?lista.find(f=>f.id===procurado)??null:undefined;
}
