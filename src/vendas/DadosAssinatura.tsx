import {Esqueleto} from "../componentes/EsperaTurma";
import {useEffect} from "react";
import {ChevronRight,FileText,LifeBuoy,Medal} from "lucide-react";
import {dia,type Assinatura} from "./cobranca";
import {plano,reais} from "./planos";
import {Gerenciar} from "./Gerenciar";
import type {Compra} from "./usarCompra";
import {guardarVoltar} from "../treino/passagem";
import "./dados-assinatura.css";

export const assinanteAtivo=(a:Assinatura|null,agora=Date.now())=>!!a?.ativa&&!!a.ate&&Date.parse(a.ate)>agora;

export function SeloPlano({assinatura:a}:{assinatura:Assinatura|null}){
  if(!assinanteAtivo(a))return null;
  return <span className="cad-ouro"><Medal size={16} aria-hidden="true"/>Assinante{a?.plano?" · "+plano(a.plano).nome:""}</span>;
}

function Resumo({a,livre}:{a:Assinatura;livre:boolean}){
  if(!assinanteAtivo(a))return <>
    <h2>{a.renova?"Pagamento pendente":livre?"Acesso completo":"Conta gratuita"}</h2>
    <p>{a.renova?"O cartão ainda pode ser cobrado. Você pode cancelar a renovação abaixo.":livre?"Seu acesso está liberado sem uma assinatura paga.":"Você ainda não tem uma assinatura ativa."}</p>
    {!a.renova&&<a className="botao principal" href="#/planos">Ver planos</a>}
  </>;
  const prazo=a.desistirAte,garantia=prazo&&Date.parse(prazo)>Date.now();
  return <>
    <SeloPlano assinatura={a}/>
    <dl className="cad-financas">
      <div><dt>Pagamento</dt><dd>{a.meio==="pix"?"Pix":a.meio==="cartao"?"Cartão":"Não informado"}</dd></div>
      <div><dt>Acesso até</dt><dd>{dia(a.ate!)}</dd></div>
      {a.desistirCentavos!=null&&<div><dt>Última cobrança</dt><dd>{reais(a.desistirCentavos)}</dd></div>}
      <div><dt>Renovação</dt><dd>{a.renova?"Automática no cartão":"Sem cobrança automática"}</dd></div>
    </dl>
    {a.renovar&&<a className="botao principal" href="#/planos">Renovar com Pix</a>}
    {a.renovarDesde&&!a.renovar&&Date.parse(a.renovarDesde)>Date.now()&&<p>Você poderá renovar com Pix a partir de {dia(a.renovarDesde)}.</p>}
    <h3>Garantia e reembolso</h3>
    {garantia?<p>Você pode pedir o reembolso integral até {dia(prazo)}, às {new Date(prazo).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"})} (Brasília). O valor volta pela mesma forma de pagamento.</p>:
      <p>{prazo?"O prazo de 7 dias para pedir a devolução pelo site terminou.":"Para consultar a garantia desta compra, fale com a equipe."}</p>}
    {a.renova&&<p>Cancelar a renovação interrompe as próximas cobranças. Seu acesso continua até o fim do período pago.</p>}
  </>;
}

export function DadosAssinatura({compra,livre}:{compra:Compra;livre:boolean}){
  const {conta,assinatura,conferir}=compra;
  useEffect(()=>{
    const atualizar=()=>{if(!document.hidden)void conferir()};
    document.addEventListener("visibilitychange",atualizar);
    return ()=>document.removeEventListener("visibilitychange",atualizar);
  },[conferir]);
  return <div className="cad-pilha">
    <section className="cad-cartao cad-assinatura">
      <h2>Dados da assinatura</h2>
      {compra.entrando||compra.lendo?<Esqueleto>Consultando o seu plano…</Esqueleto>:!conta?
        <a href="#/conta" className="botao principal" onClick={()=>guardarVoltar({rota:"/minha-pagina/assinatura"})}>Entrar para ver minha assinatura</a>:
        !assinatura?<p role="alert">Não foi possível confirmar seu plano. <button className="botao" onClick={()=>void conferir()}>Tentar novamente</button></p>:
        <Resumo a={assinatura} livre={livre}/>}
      <Gerenciar key={conta} compra={compra}/>
    </section>
    <section className="cad-cartao">
      <h2>Pagamentos e ajuda</h2>
      <ul className="cad-links-lista">
        <li><a href="#/condicoes-assinatura"><FileText size={18}/><span><strong>Condições da assinatura</strong><small>Renovação, cancelamento, garantia e reembolso.</small></span><ChevronRight size={16}/></a></li>
        <li><a href="#/contato?assunto=assinatura"><LifeBuoy size={18}/><span><strong>Falar sobre uma cobrança</strong><small>Peça ajuda com um pagamento ou uma devolução.</small></span><ChevronRight size={16}/></a></li>
      </ul>
    </section>
  </div>;
}

