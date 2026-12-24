import {valido,type Indicadores} from "./indicadores";

export type Acesso={estado:"carregando"|"restrito"|"indisponivel"}|{estado:"aberto";dados:Indicadores};
type Sessao={user:{id:string}}|null;
/** Só o pedaço do cliente do Supabase que decide o acesso. */
export type Porteiro={
  auth:{onAuthStateChange(aviso:(evento:string,sessao:Sessao)=>void):{data:{subscription:{unsubscribe():void}}}};
  rpc(funcao:"ped_painel"):PromiseLike<{data:unknown;error:{code?:string}|null}>;
};

/**
 * Quem decide é sempre o servidor: nada do painel aparece antes de ped_painel responder, e 42501 fecha o que estava aberto.
 * `conferir` repete a pergunta sem fechar o painel e responde se deu certo.
 */
export function vigiarAcesso(cliente:Porteiro,mostrar:(a:Acesso)=>void){
  let sequencia=0,conta:string|undefined,aberto:string|undefined,encerrado=false;
  let espera:ReturnType<typeof setTimeout>|undefined;
  async function perguntar(){
    const atual=++sequencia,quem=conta;
    // O Auth avisa de novo ao renovar o acesso e ao voltar para a aba. Na mesma conta, confere sem fechar o painel:
    // desmontar aqui apagaria o que está sendo escrito no editor.
    const mesma=!!quem&&aberto===quem;
    try{
      const {data,error}=await cliente.rpc("ped_painel");
      if(encerrado||atual!==sequencia)return false;
      if(error?.code==="42501"){aberto=undefined;mostrar({estado:"restrito"});return false}
      if(error||!valido(data as Indicadores)){if(!mesma)mostrar({estado:"indisponivel"});return false}
      aberto=quem;mostrar({estado:"aberto",dados:data as Indicadores});
      return true;
    }catch{
      if(!encerrado&&atual===sequencia&&!mesma)mostrar({estado:"indisponivel"});
      return false;
    }
  }
  const {data}=cliente.auth.onAuthStateChange((_,sessao)=>{
    sequencia++;
    clearTimeout(espera);
    conta=sessao?.user.id;
    if(!sessao){aberto=undefined;mostrar({estado:"restrito"});return}
    if(aberto!==conta){aberto=undefined;mostrar({estado:"carregando"})}
    // Consultar fora do callback do Auth para não bloquear a troca de sessão.
    espera=setTimeout(()=>void perguntar(),0);
  });
  return {
    conferir:async()=>{
      if(!conta)return false;
      clearTimeout(espera);
      return perguntar();
    },
    encerrar(){encerrado=true;sequencia++;clearTimeout(espera);data.subscription.unsubscribe()}
  };
}
