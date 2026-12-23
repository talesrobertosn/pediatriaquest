import type {Questao} from "./tipos";

/** Só compara itens externos completos sem figura. Fotos diferentes podem mudar a resposta. */
export function equivalencias(questoes:Iterable<Questao>){
  const primeiras=new Map<string,string>(), grupos=new Map<string,string>();
  const limpar=(s:string)=>s.normalize("NFC").trim().toLowerCase().replace(/\s+/g," ");
  for(const q of questoes){
    if(q.equivalente){grupos.set(q.id,q.equivalente);continue}
    if(q.prova.tipo!=="externa"||q.imagem||q.figuras?.length||!q.enunciado?.trim()||
      !q.alternativas||q.alternativas.length<2||q.alternativas.some(a=>!a.trim()))continue;
    const chave=JSON.stringify([limpar(q.enunciado),q.alternativas.map(limpar).sort()]);
    const primeira=primeiras.get(chave);
    if(primeira){
      grupos.set(primeira,primeira);
      grupos.set(q.id,primeira);
    }else primeiras.set(chave,q.id);
  }
  return grupos;
}
