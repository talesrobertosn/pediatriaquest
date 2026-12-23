// O pré-carregamento e o React.lazy precisam compartilhar a mesma promessa.
// Assim, uma falha no CSS também chega ao limite de erro da página.
export function compartilharModulo<T>(importar:()=>Promise<T>){
  let pedido:Promise<T>|undefined;
  return ()=>pedido??=importar();
}

export function moduloTreino(pagina:string,id?:string){
  if(pagina==="treinar"){
    if(!id)return "filtros";
    if(id==="historico"||id==="provas")return;
    return "sessao";
  }
  if(pagina==="questao"||pagina==="sessao")return "sessao";
}
