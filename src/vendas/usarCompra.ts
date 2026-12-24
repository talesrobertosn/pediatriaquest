import {useCallback,useEffect,useRef,useState} from "react";
import {contaDoEstudo} from "../treino/historico";
import {usarMeta,usarSituacao} from "../treino/situacaoConta";
import {conferirAcesso} from "../treino/cota";
import type {Assinatura,EstadoPix,Pix} from "./cobranca";
import type {Plano} from "./planos";
import {servico} from "./servico";

export type PixAberto={pix:Pix;plano:Plano;estado:EstadoPix};
const INTERVALO=10000;

/**
 * A assinatura da conta aberta e o Pix à espera. Quem diz que o pagamento caiu é sempre o servidor: voltar do Mercado
 * Pago ou fechar a janela não muda nada aqui. Ao sair ou trocar de conta, tudo some. Nada é guardado no aparelho.
 */
export function usarCompra(){
  const situacao=usarSituacao();
  usarMeta(); // trocar de conta sem sair também passa por aqui
  const conta=situacao==="ativa"?contaDoEstudo():null;
  const [lida,ler]=useState<{conta:string;valor:Assinatura|null}|null>(null);
  const [aberto,abrir]=useState<(PixAberto&{conta:string})|null>(null);
  const atual=useRef(conta);
  atual.current=conta;

  const conferir=useCallback(async():Promise<Assinatura|null>=>{
    const dono=atual.current;
    if(!dono) return null;
    const valor=await servico.assinatura().catch(()=>null);
    if(atual.current!==dono) return null;
    // Pagamento confirmado: o resto do site abre sem recarregar.
    if(valor?.ativa) void conferirAcesso();
    // Uma falha de rede não apaga o que já se sabia desta conta.
    ler(antes=>valor||antes?.conta!==dono?{conta:dono,valor}:antes);
    return valor;
  },[]);
  useEffect(()=>{abrir(null);if(conta) void conferir()},[conta,conferir]);

  const doDono=aberto&&aberto.conta===conta?aberto:null;
  const pedido=doDono?.pix.pedido,esperando=doDono?.estado==="pending";
  const consultarPix=useCallback(async()=>{
    const dono=atual.current;
    if(!pedido||!dono) return;
    const estado=await servico.consultarPix(pedido);
    if(atual.current!==dono) return;
    if(estado==="approved") await conferir();
    if(atual.current===dono) abrir(a=>a?.pix.pedido===pedido?{...a,estado}:a);
    return estado;
  },[pedido,conferir]);
  useEffect(()=>{
    if(!esperando) return;
    let ocupado=false;
    const ver=()=>{
      if(ocupado||document.hidden) return;
      ocupado=true;
      // Sem resposta, o código continua na tela e a próxima consulta tenta de novo.
      void consultarPix().catch(()=>{}).finally(()=>{ocupado=false});
    };
    const relogio=setInterval(ver,INTERVALO);
    // No celular, quem volta do aplicativo do banco não espera o próximo intervalo.
    document.addEventListener("visibilitychange",ver);
    return ()=>{clearInterval(relogio);document.removeEventListener("visibilitychange",ver)};
  },[esperando,consultarPix]);

  return {
    conta,
    entrando:situacao==="conferindo",
    /** null enquanto não se sabe; falhou quando o servidor não respondeu. */
    assinatura:lida&&lida.conta===conta?lida.valor:null,
    lendo:!!conta&&lida?.conta!==conta,
    falhou:!!conta&&lida?.conta===conta&&!lida.valor,
    conferir,
    pix:doDono as PixAberto|null,
    guardarPix:(pix:Pix,plano:Plano,dono:string)=>{if(atual.current===dono) abrir({pix,plano,estado:"pending",conta:dono})},
    esquecerPix:()=>abrir(null),
    consultarPix
  };
}
export type Compra=ReturnType<typeof usarCompra>;
