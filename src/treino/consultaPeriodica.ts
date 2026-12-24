// Só em memória. Uma troca de conta nunca reutiliza o resultado de outra.
export function consultaPeriodica<T>(intervalo:number,aceitar:(v:T)=>boolean){
  const cache=new Map<string,{ate:number;pedido:Promise<T>}>();
  return {
    limpar:()=>cache.clear(),
    ler(chave:string,buscar:()=>Promise<T>){
      const atual=cache.get(chave);
      if(atual&&atual.ate>Date.now())return atual.pedido;
      const pedido=buscar();
      cache.set(chave,{ate:Date.now()+intervalo,pedido});
      function retirar(){if(cache.get(chave)?.pedido===pedido)cache.delete(chave)}
      pedido.then(v=>{if(!aceitar(v))retirar()},retirar);
      return pedido;
    }
  };
}
