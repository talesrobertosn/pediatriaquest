import {useState} from "react";
import {LogOut} from "lucide-react";
import {contaDoEstudo} from "./historico";
import {guardarVoltar} from "./passagem";
import {saldoHistorico} from "./sincronia";
import type {configurarConta} from "./configConta";
import type {Tentativa} from "./tipos";

declare const __CONTA_PED__:ReturnType<typeof configurarConta>;

export function perguntaAoSair(pendentes:number){
  if(!pendentes) return "";
  return (pendentes===1?"Uma resposta ainda não foi enviada":pendentes+" respostas ainda não foram enviadas")
    +" para a sua conta. O que falta fica neste navegador e segue quando você entrar de novo. Sair agora?";
}

/**
 * Sair da conta, à vista no topo de Minha página (do Orto, src/paginas/Conta.tsx, rodapé da conta). Só encerra a sessão
 * deste aparelho. A cópia local do treino fica; para apagá-la, existe a saída completa em Aparelhos e sincronização.
 */
export function SairDaConta({historico}:{historico:Tentativa[]}){
  const [ocupado,aguardar]=useState(false);
  const [erro,falhar]=useState("");
  async function sair(){
    const conf=__CONTA_PED__,usuario=contaDoEstudo();
    if(ocupado||!conf) return;
    const pergunta=usuario?perguntaAoSair(saldoHistorico(usuario,historico).pendentes):"";
    if(pergunta&&!window.confirm(pergunta)) return;
    aguardar(true);falhar("");
    try{
      const {iniciar}=await import("./PainelConta");
      const {auth}=iniciar(conf.url,conf.chave),{error}=await auth.signOut({scope:"local"});
      // Sem internet, o aviso ao servidor falha, mas a sessão deste aparelho já foi encerrada.
      if(error&&(await auth.getSession()).data.session) throw error;
      guardarVoltar(null);
      window.location.hash="#/";
    }catch{
      falhar("Não foi possível sair. Confira sua conexão e tente novamente.");
      aguardar(false);
    }
  }
  return <div className="cad-sair">
    <button type="button" disabled={ocupado} aria-label="Sair da conta" onClick={()=>void sair()}>
      <LogOut size={17} aria-hidden="true"/><b>{ocupado?"Saindo…":<>Sair<span> da conta</span></>}</b>
    </button>
    {erro&&<p role="alert">{erro}</p>}
  </div>;
}
