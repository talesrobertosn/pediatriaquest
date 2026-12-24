import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {cliente} from "../questoes/administrador";
import {lerFonte,type CartasPainel,type Fontes as Dados,type IdFonte,type Leitura} from "./fontes";

type Mesa={versao:number;ler:<K extends IdFonte>(id:K)=>Promise<Leitura<Dados[K]>>};
const Contexto=createContext<Mesa|null>(null);

/** Guarda cada leitura até o próximo Atualizar: trocar de tela não consulta o servidor de novo. */
export function criarMesa(versao:number,aoRestringir:()=>void):Mesa{
  const guardadas=new Map<IdFonte,Promise<Leitura<unknown>>>();
  return {versao,ler<K extends IdFonte>(id:K){
    let leitura=guardadas.get(id) as Promise<Leitura<Dados[K]>>|undefined;
    if(!leitura){
      leitura=lerFonte(id,async(funcao,argumentos)=>(await cliente()).rpc(funcao,argumentos));
      guardadas.set(id,leitura);
      void leitura.then(r=>{
        if(r.estado==="restrito")aoRestringir();
        // Uma queda de rede não pode ficar guardada: a próxima tela tenta de novo.
        if(r.estado==="falha")guardadas.delete(id);
      });
    }
    return leitura;
  }};
}
export const Fontes=({mesa,children}:{mesa:Mesa;children:ReactNode})=><Contexto.Provider value={mesa}>{children}</Contexto.Provider>;
export const usarMesa=()=>useContext(Contexto)!;

export type Vista<T>=Leitura<T>|{estado:"carregando"};
export function usarFonte<K extends IdFonte>(id:K):Vista<Dados[K]>{
  const mesa=usarMesa();
  const [vista,mostrar]=useState<Vista<Dados[K]>>({estado:"carregando"});
  useEffect(()=>{
    let ativo=true;
    void mesa.ler(id).then(r=>{if(ativo)mostrar(r)});
    return ()=>{ativo=false};
  },[mesa,id]);
  return vista;
}

export type ComandoCartas="estado"|"ligar"|"desligar"|"convites_ligar"|"convites_desligar"|"pausar"|"retomar"|"repetir";
/** Os botões da central de cartas. Cada um devolve o estado novo, com o mesmo contrato da leitura. */
export const comandarCartas=(acao:ComandoCartas):Promise<Leitura<CartasPainel>>=>lerFonte("cartas",async f=>(await cliente()).rpc(f,{acao}));
/** Preparar e iniciar passam pela função "cartas": é o servidor que decide quem pode receber. */
export async function chamarCartas<T>(corpo:Record<string,unknown>):Promise<{dados:T}|{erro:string}>{
  try{
    const {data,error}=await (await cliente()).functions.invoke("cartas",{body:corpo});
    if(!error)return {dados:data as T};
    const r=(error as {context?:unknown}).context;
    if(!(r instanceof Response))return {erro:"rede"};
    const dito=await r.json().catch(()=>null) as {erro?:unknown}|null;
    return {erro:typeof dito?.erro==="string"?dito.erro:r.status===404?"ausente":"falha"};
  }catch{return {erro:"rede"}}
}
