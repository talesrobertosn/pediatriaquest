import {useEffect,useState} from "react";
import {separar,type Bloco} from "./leitor/texto";
import type {Indice,FichaLivro,Livro,Resumo} from "./modelo";
import {cortarLivro} from "./porta";

const pedidos=new Map<string,Promise<unknown>>();
export function baixarLeitura<T>(nome:string):Promise<T>{
  const existente=pedidos.get(nome);
  if(existente)return existente as Promise<T>;
  const pedido=fetch(import.meta.env.BASE_URL+"leituras/"+nome,{cache:"no-cache"})
    .then(r=>{if(!r.ok)throw Error(nome);return r.json()})
    .catch(e=>{pedidos.delete(nome);throw e});
  pedidos.set(nome,pedido);
  return pedido;
}

declare const __INDICE_LIVROS__:string;
const nomeIndice=typeof __INDICE_LIVROS__==="string"?__INDICE_LIVROS__:"indice.json";
export const carregarIndice=()=>baixarLeitura<Indice>(nomeIndice);
export const carregarLivros=async()=>(await carregarIndice()).livros;
export function fichaAberta(l:FichaLivro){
  const {abertura}=l;
  return {...l,secoes:l.secoes.slice(0,abertura.partes),quantidadeBlocos:abertura.blocos,previa:abertura.previa};
}

export async function carregarLivro(ficha:FichaLivro,visitante=false):Promise<Livro>{
  const {arquivo,aprofundamento,abertura,...meta}=ficha;
  const dados=await baixarLeitura<Pick<Resumo,"texto"|"referencias">&{dimensoes?:Record<string,[number,number]>}>(arquivo);
  const livro={...meta,texto:dados.texto,referencias:dados.referencias,blocos:separar(dados.texto)};
  for(const {extra} of livro.blocos){
    if(extra?.tipo!=="figura")continue;
    const medidas=dados.dimensoes?.[extra.arquivo];
    if(Array.isArray(medidas)&&medidas.length===2&&medidas.every(n=>Number.isSafeInteger(n)&&n>0))
      [extra.largura,extra.altura]=medidas;
  }
  return visitante?cortarLivro(livro):livro;
}

// A chave impede que uma resposta anterior apareça ao trocar de livro ou de conta.
function usarPedido<T>(chave:string,pedir:()=>Promise<T>,adiar=""){
  const [res,definir]=useState<{chave:string;valor:T|null}>();
  const [vez,repetir]=useState(0);
  useEffect(()=>{
    if(!chave||res?.chave===chave)return;
    let vivo=true;
    const iniciar=()=>pedir().then(valor=>{if(vivo)definir({chave,valor})})
      .catch(()=>{if(vivo)definir({chave,valor:null})});
    const timer=adiar?setTimeout(iniciar,250):undefined;
    if(!adiar)iniciar();
    return ()=>{vivo=false;clearTimeout(timer)};
  },[chave,vez,adiar]);
  return {valor:res?.chave===chave?res.valor:undefined,tentar:()=>{definir(undefined);repetir(n=>n+1)}};
}

export const usarIndiceLivros=()=>usarPedido("indice",carregarLivros);
export const usarLivros=()=>usarIndiceLivros().valor;
export function usarLivro(ficha?:FichaLivro,visitante=false){
  return usarPedido(ficha?ficha.id+":"+ficha.arquivo+":"+visitante:"",()=>carregarLivro(ficha!,visitante));
}

type TextoBusca={texto:string;blocos:Bloco[]};
export async function textosDaBusca(visitante:boolean){
  const {busca,previas}=await carregarIndice();
  const mapa=new Map<string,TextoBusca>();
  if(visitante){
    const lista=await baixarLeitura<Record<string,[string,string,number][]>>(previas);
    for(const [id,itens] of Object.entries(lista)){
      const blocos=itens.map(([id,texto,nivel])=>({id,texto,nivel}));
      mapa.set(id,{texto:blocos.map(b=>b.texto).join("\n\n"),blocos});
    }
  }else{
    const lista=await baixarLeitura<Record<string,string>>(busca);
    for(const [id,texto] of Object.entries(lista))mapa.set(id,{texto,blocos:separar(texto)});
  }
  return mapa;
}
export function usarTextos(busca:string,visitante:boolean){
  return usarPedido(busca.trim()?visitante?"previas":"busca":"",()=>textosDaBusca(visitante),busca.trim());
}
