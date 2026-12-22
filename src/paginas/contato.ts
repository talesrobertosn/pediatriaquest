export const endereco="contato@pedquestoes.com.br";

export function mensagem(assunto:string,corpo:string){
  const titulo=assunto.replace(/[\r\n]+/g," ").trim();
  if(!titulo||!corpo.trim())return null;
  return "mailto:"+endereco+"?subject="+encodeURIComponent(titulo)+"&body="+encodeURIComponent(corpo.trim().replace(/\r?\n/g,"\r\n"));
}
