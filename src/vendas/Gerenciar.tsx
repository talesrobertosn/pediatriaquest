import {conferirAcesso} from "../treino/cota";
import {useState} from "react";
import {Janela} from "../treino/sessao/Leitura";
import {plano,reais} from "./planos";
import {dia,explicar} from "./cobranca";
import {servico,type AcaoAssinatura} from "./servico";
import type {Compra} from "./usarCompra";
import "./checkout.css";

/**
 * Cancelar a renovação ou desistir nos 7 dias, sem depender do atendimento (do Orto, "Minha assinatura"). A tela só
 * oferece o que o servidor disse que vale, e só dá por feito o que ele confirmou.
 */
export function Gerenciar({compra}:{compra:Compra}){
  const {conta,assinatura:a}=compra;
  const [acao,abrir]=useState<AcaoAssinatura|null>(null),[enviando,enviar]=useState(false),[erro,falhar]=useState(""),[feito,dizer]=useState("");
  if(!conta||!a) return null;
  const desistir=!!a.ativa&&!!a.desistirAte&&Date.parse(a.desistirAte)>Date.now(),valor=a.desistirCentavos?reais(a.desistirCentavos):a.plano?reais(plano(a.plano).centavos):"o valor pago";
  const fechar=()=>{if(!enviando){abrir(null);falhar("")}};
  async function confirmar(){
    if(!acao||enviando) return;
    enviar(true);falhar("");
    try{
      await servico.gerenciar(acao);
      dizer(acao==="cancelar"?"Renovação cancelada. Nenhuma cobrança nova será feita.":"Devolução pedida e confirmada pelo Mercado Pago. "+(a!.desistirResta?"Seu acesso continua até "+dia(a!.desistirResta)+".":"O acesso pago terminou."));
      abrir(null);
      await compra.conferir();
      if(acao==="desistir")void conferirAcesso();
    }catch(e){falhar(explicar(e))}
    enviar(false);
  }
  return <>
    {feito&&<p className="ck__mensagem" role="status">{feito}</p>}
    {(a.renova||desistir)&&<div className="ck__gerir">
      {a.renova&&<button type="button" className="ck__link" onClick={()=>abrir("cancelar")}>Cancelar a renovação</button>}
      {desistir&&<button type="button" className="ck__link" onClick={()=>abrir("desistir")}>Pedir reembolso</button>}
    </div>}
    {acao&&<Janela titulo={acao==="cancelar"?"Cancelar a renovação?":"Desistir da assinatura?"} fechar={fechar}>
      {acao==="cancelar"?<p>O cartão não será mais cobrado.{a.ate?" O acesso continua até "+dia(a.ate)+".":""}</p>:
        <p>Você recebe {valor} de volta, pela mesma forma de pagamento. {a.desistirResta?"O período que você já tinha continua até "+dia(a.desistirResta):"O acesso pago termina agora"}{a.renova?" e a renovação é cancelada":""}. O prazo para desistir vai até {dia(a.desistirAte!)}.</p>}
      <p>Suas respostas e revisões continuam na conta.</p>
      {erro&&<p className="ck__mensagem" role="alert">{erro}</p>}
      <div className="ck__gerir"><button type="button" className="botao principal" disabled={enviando} onClick={()=>void confirmar()}>{enviando?"Confirmando…":acao==="cancelar"?"Cancelar a renovação":"Pedir reembolso"}</button>
        <button type="button" className="ck__link" disabled={enviando} onClick={fechar}>Voltar</button></div>
    </Janela>}
  </>;
}
