import {useCallback,useEffect,useState} from "react";
import type {Questao} from "./tipos";

/**
 * Comentários das questões, carregados só quando uma questão é corrigida (não pesam a abertura do acervo).
 * Arquivos: provas/comentarios/indice.json (quantos comentários cada prova tem) e provas/comentarios/<prova>.json
 * (objeto por número da questão). São gerados por `node scripts/comentarios/publicar.mjs`.
 */
export type Comentario = Pick<Questao,"alerta"|"conceito"|"correta"|"incorretas"|"referencias"> & {geradoEm?:string; conferido?:boolean};
type DaProva = Record<string,Comentario>;

const base=()=>import.meta.env.BASE_URL+"provas/comentarios/";
async function baixar<T>(nome:string):Promise<T>{
  const r=await fetch(base()+nome+".json",{cache:"no-cache"});
  if(!r.ok) throw Error(nome);
  return r.json();
}
let indice:Promise<Record<string,number>>|undefined;
const provas=new Map<string,Promise<DaProva>>();

/** O comentário publicado da questão, ou null quando a prova ou a questão ainda não tem. Falha de rede rejeita. */
export async function carregarComentario(q:Pick<Questao,"prova"|"numero">):Promise<Comentario|null>{
  const id=q.prova.id;
  const tem=await (indice??=baixar<Record<string,number>>("indice").catch(e=>{indice=undefined;throw e}));
  if(!tem[id]) return null;
  let pedido=provas.get(id);
  if(!pedido){
    pedido=baixar<DaProva>(id).catch(e=>{provas.delete(id);throw e});
    provas.set(id,pedido);
  }
  return (await pedido)[q.numero] ?? null;
}

/** O que já vem dentro da própria questão (cadernos que trazem o comentário junto). */
export function comentarioDoAcervo(q:Questao):Comentario|null{
  const incorretas={...q.incorretas,...q.porAlternativa};
  const conceito=q.conceito||q.comentario;
  if(!conceito && !q.correta && !q.alerta && !Object.keys(incorretas).length) return null;
  return {alerta:q.alerta,conceito,correta:q.correta,incorretas,referencias:q.referencias};
}

export type EstadoComentario="parado"|"carregando"|"pronto"|"falhou";
/** `ativo` só depois da correção: antes disso nada é pedido ao servidor. */
export function usarComentario(q:Questao,ativo:boolean){
  const [res,definir]=useState<{id:string;estado:EstadoComentario;comentario:Comentario|null}>({id:q.id,estado:"parado",comentario:null});
  const [tentativa,repetir]=useState(0);
  useEffect(()=>{
    if(!ativo) return;
    let vivo=true;
    definir({id:q.id,estado:"carregando",comentario:null});
    carregarComentario(q)
      .then(c=>{if(vivo)definir({id:q.id,estado:"pronto",comentario:c ?? comentarioDoAcervo(q)})})
      .catch(()=>{if(vivo){const local=comentarioDoAcervo(q);definir({id:q.id,estado:local?"pronto":"falhou",comentario:local})}});
    return ()=>{vivo=false};
  },[q.id,ativo,tentativa]);
  const tentar=useCallback(()=>repetir(n=>n+1),[]);
  const atual=res.id===q.id&&ativo?res:{estado:(ativo?"carregando":"parado") as EstadoComentario,comentario:null};
  return {comentario:atual.comentario,estado:atual.estado,tentar};
}
