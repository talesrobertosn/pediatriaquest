import {normal,slug,type FichaLivro as Livro} from "./modelo";

const limpar=(titulo:string)=>titulo.replace(/\*\*|==/g,"").trim();

export function questoesDaSecao(livro:Pick<Livro,"ligacoes">,titulo:string){
  const nome=normal(limpar(titulo));
  return [...new Set((livro.ligacoes??[]).filter(l=>normal(l.secao)===nome).flatMap(l=>l.questoes))];
}

export function destinoDoCartao(livros:Livro[],referencia?:string){
  if(!referencia)return;
  const [tema,secao]=referencia.split("#");
  if(!tema||!secao)return;
  const candidatos=livros.filter(l=>[l.id,l.titulo,...l.subtemas??[]].some(t=>slug(t)===slug(tema)));
  for(const livro of candidatos.sort((a,b)=>Number(b.id===tema)-Number(a.id===tema))){
    const alvo=livro.secoes.find(s=>slug(limpar(s.titulo))===slug(secao));
    if(alvo)return {livro,bloco:alvo.id};
  }
}
