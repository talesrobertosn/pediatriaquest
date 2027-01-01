/** Restauração síncrona. Somente chaves calculadas pelo aplicativo entram no lote. */
export function gravarCopia(dados:ReadonlyMap<string,unknown>){
  const gravadas:{chave:string;antes:string|null;depois:string}[]=[];
  try{
    for(const [chave,valor] of dados){
      const antes=localStorage.getItem(chave),depois=JSON.stringify(valor);
      if(antes===depois)continue;
      localStorage.setItem(chave,depois);
      gravadas.push({chave,antes,depois});
    }
    return true;
  }catch{
    let incompleta=false;
    for(const {chave,antes,depois} of gravadas.reverse()){
      try{
        // Não substituir uma edição feita em outra aba depois da nossa gravação.
        if(localStorage.getItem(chave)!==depois){incompleta=true;continue}
        if(antes===null)localStorage.removeItem(chave);
        else localStorage.setItem(chave,antes);
      }catch{incompleta=true}
    }
    if(incompleta)throw new ReversaoIncompleta();
    return false;
  }
}
export class ReversaoIncompleta extends Error{}
