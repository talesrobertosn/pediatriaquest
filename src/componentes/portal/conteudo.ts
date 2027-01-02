import type {Questao} from "../../treino/tipos";
import type {Cartao} from "../../flashcards/tipos";

export const normalizar = (t:string)=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

export function indexar(texto:string){
  // Compor acentos antes de recortar pelos índices da busca sem acentos.
  const limpo=texto.normalize("NFC").replace(/^!\S+.*$/gm,"").replace(/\*+|==|\[\[|\]\]/g,"").replace(/\s+/g," ").trim();
  return {limpo,base:normalizar(limpo)};
}

export function trecho(indice:ReturnType<typeof indexar>,termos:string[]){
  if(!termos.length||!termos.every(t=>indice.base.includes(t))) return "";
  const inicio=Math.max(0,indice.base.indexOf(termos[0])-32);
  return (inicio?"…":"")+indice.limpo.slice(inicio,inicio+115)+(indice.limpo.length>inicio+115?"…":"");
}

export function questaoNaBusca(q:Questao){
  return {id:q.id,titulo:q.prova.nome+" · "+q.numero,destino:"/questao/"+encodeURIComponent(q.id),
    indice:indexar(q.enunciado??"")};
}
export function cartaoNaBusca(c:Cartao,subtema:string){
  return {id:c.id,titulo:subtema,destino:"/flashcards/cartoes/"+encodeURIComponent(c.id),
    indice:indexar(c.frente+" · "+c.verso)};
}
export type Entrada=ReturnType<typeof questaoNaBusca>;
