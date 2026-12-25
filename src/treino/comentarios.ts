import {useCallback,useEffect,useState} from "react";
import {baixarLeitura} from "../biblioteca/arquivos";
import type {Questao} from "./tipos";
import {aoMudarEdicoes,aplicarNoComentario,edicaoDoComentario} from "./edicoes";

/**
 * Comentários das questões, carregados só quando uma questão é corrigida (não pesam a abertura do acervo).
 * O Vite divide os arquivos publicados em blocos de números consecutivos.
 */
export type Comentario = Pick<Questao,"provavel"|"alerta"|"conceito"|"correta"|"incorretas"|"referencias"> & {discursiva?:true; respostaModelo?:string; itens?:{pergunta:string;resposta:string}[]; geradoEm?:string; conferido?:boolean};
type DaProva = Record<string,Comentario>;

declare const __INDICE_COMENTARIOS__:string;
const indice=typeof __INDICE_COMENTARIOS__==="string"?__INDICE_COMENTARIOS__:"comentarios.json";
type IndiceComentarios={tamanho:number;lotes:Record<string,Record<number,string>>};

/** Só o bloco da questão corrigida. Questões sem publicação não precisam de arquivo próprio. */
export async function carregarComentario(q:Pick<Questao,"prova"|"numero">):Promise<Comentario|null>{
  const {tamanho,lotes}=await baixarLeitura<IndiceComentarios>(indice);
  const nome=lotes[q.prova.id]?.[Math.floor((q.numero-1)/tamanho)];
  return nome?(await baixarLeitura<DaProva>(nome))[q.numero]??null:null;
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
    // A edição do administrador, quando existe, vale por cima do arquivo. Nunca rejeita.
    const edicao=edicaoDoComentario(q.id);
    carregarComentario(q).then(c=>({c,falhou:false}),()=>({c:null,falhou:true})).then(async({c,falhou})=>{
      const base=c ?? comentarioDoAcervo(q);
      // Sem o arquivo não há por cima do que aplicar: melhor oferecer "tentar de novo" do que meio comentário.
      const comentario=falhou&&!base?null:aplicarNoComentario(base,await edicao);
      if(vivo) definir({id:q.id,estado:comentario||!falhou?"pronto":"falhou",comentario});
    });
    return ()=>{vivo=false};
  },[q.id,ativo,tentativa]);
  useEffect(()=>ativo?aoMudarEdicoes(()=>repetir(n=>n+1)):undefined,[ativo]);
  const tentar=useCallback(()=>repetir(n=>n+1),[]);
  const atual=res.id===q.id&&ativo?res:{estado:(ativo?"carregando":"parado") as EstadoComentario,comentario:null};
  return {comentario:atual.comentario,estado:atual.estado,tentar};
}

/** Discursiva com resposta publicada pela SBP: só nela a tela fala no que a banca espera. */
export const respostaOficial = (c:Pick<Comentario,"referencias">) => JSON.stringify(c.referencias??[]).includes("TEP comentado");
