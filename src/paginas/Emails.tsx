import {useState} from "react";
import {lerConsulta,trocarConsulta} from "../rota";
import {CATEGORIAS,lerPedidoSair,sairDosEmails} from "../treino/emails";
import "./institucional.css";

/**
 * O destino do link "Não quero mais receber" (do Orto, #/emails). Abrir a página não muda nada: programas de e-mail
 * visitam os links sozinhos. Só o botão desliga, e funciona sem entrar na conta.
 */
export default function Emails(){
  const [pedido]=useState(()=>lerPedidoSair(lerConsulta())),[tudo,marcar]=useState(false);
  const [estado,mudar]=useState<"pronto"|"saindo"|"ok"|"invalido"|"falha">("pronto");
  const preferencias=<a href="#/minha-pagina/preferencias">Minha página, em Preferências</a>;
  async function sair(){
    if(!pedido||pedido==="invalido")return;
    mudar("saindo");
    const r=await sairDosEmails(pedido,tudo);
    mudar(r);
    // O link assinado não fica no endereço depois de usado.
    if(r==="ok")trocarConsulta("");
  }
  return <article className="pagina estreita institucional">
    <h1>E-mails do site</h1>
    <section className="institucional-bloco">
      {!pedido?<><h2>Escolha o que você recebe</h2><p>Os tipos de e-mail ficam em {preferencias}. Entre na conta para mudar.</p></>:
      estado==="ok"?<div role="status"><h2>Pronto</h2><p>{tudo?"Você não vai mais receber as cartas do Ped Questões.":`Você não vai mais receber e-mails do tipo ${CATEGORIAS[(pedido as {c:keyof typeof CATEGORIAS}).c][0]}.`} Se mudar de ideia, é só ligar de novo em {preferencias}.</p></div>:
      pedido==="invalido"||estado==="invalido"?<div role="alert"><h2>Este link não funciona mais</h2><p>Ele pode ter sido cortado pelo programa de e-mail. Você pode mudar a escolha em {preferencias} ou pedir pelo <a href="#/contato">Contato</a>.</p></div>:
      <><h2>Parar de receber: {CATEGORIAS[pedido.c][0]}</h2><p>{CATEGORIAS[pedido.c][1]}</p>
        <p>Confirmações de compra, cancelamento, senha e respostas do suporte continuam chegando.</p>
        <label><input type="checkbox" checked={tudo} disabled={estado==="saindo"} onChange={e=>marcar(e.target.checked)} style={{display:"inline-block",verticalAlign:"middle",width:20,height:20,minHeight:0,margin:"0 6px 0 0"}}/> Desligar todos os tipos, não só este</label>
        <button type="button" className="botao principal" disabled={estado==="saindo"} onClick={()=>void sair()}>{estado==="saindo"?"Aguarde…":"Não quero mais receber"}</button>
        {estado==="falha"&&<p role="alert">Não foi possível concluir. Tente de novo ou peça pelo <a href="#/contato">Contato</a>.</p>}</>}
    </section>
  </article>;
}
