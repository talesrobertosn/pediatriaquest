import {LIMITES} from "../treino/cota";
import {useState} from "react";
import {endereco,mensagem} from "./contato";
import "./institucional.css";

function Contato(){
  const [aviso,avisar]=useState("");
  return <>
    <h1>Contato</h1>
    <p className="lide">Escreva para <a href={"mailto:"+endereco}>{endereco}</a>.</p>
    <p className="faixa-teste">Este endereço ainda está em preparação. As mensagens podem não chegar.</p>
    <form className="institucional-bloco" onSubmit={e=>{
      e.preventDefault();
      const dados=new FormData(e.currentTarget);
      const link=mensagem(String(dados.get("assunto")),String(dados.get("mensagem")));
      if(!link)return avisar("Preencha o assunto e a mensagem.");
      avisar("Conclua o envio no aplicativo de e-mail. Se ele não abrir, copie o endereço e a mensagem.");
      window.location.href=link;
    }}>
      <h2>Preparar mensagem</h2>
      <p>O formulário abre seu aplicativo de e-mail. Você revisa o texto e decide quando enviar. Evite senhas e dados de pacientes.</p>
      <label>Assunto<input name="assunto" required maxLength={120}/></label>
      <label>Mensagem<textarea name="mensagem" required maxLength={1500} rows={5}/></label>
      <button className="botao principal">Abrir aplicativo de e-mail</button>
      <p role="status">{aviso}</p>
    </form>
  </>;
}

function Termos(){
  return <>
    <section><h2>Estudo de Pediatria</h2>
      <p>Use as questões, resumos e simulados para estudar. O Ped Questões é um projeto independente. O desempenho nos treinos não garante aprovação no TEP.</p>
      <p>O conteúdo está em revisão. Confira as fontes antes de tomar decisões clínicas. As calculadoras em teste servem apenas para estudo.</p></section>
    <section><h2>Cuidados com a conta</h2>
      <p>Use sua própria conta e mantenha sua senha em segredo. Ao entrar em outro aparelho, você encerra a sessão anterior. Não inclua dados de pacientes nas notas nem nos relatos de erro.</p></section>
    <section><h2>Planos pagos</h2>
      {LIMITES&&<p>A conta grátis tem um limite de questões e de flashcards a cada 24 horas. A página de <a href="#/planos">Planos</a> mostra o que cada tipo de conta abre.</p>}
      <p>A compra, a renovação, o cancelamento e a devolução seguem as <a href="#/condicoes-assinatura">Condições da Assinatura</a>, aceitas à parte antes de cada compra.</p></section>
    <section><h2>Uso do material</h2>
      <p>Respeite os direitos de cada autor. Antes de republicar ou distribuir material, confira as permissões em <a href="#/creditos">Direitos autorais e fontes</a>. Não tente acessar dados de outras pessoas.</p>
      <p>Encontrou um erro? Use Relatar erro na questão ou fale conosco pelo <a href="#/contato">Contato</a>.</p></section>
  </>;
}

function Privacidade(){
  return <>
    <section><h2>O que guardamos e por quê</h2>
      <p>Usamos seu e-mail, nome quando informado e registros de sessão para identificar sua conta e controlar o acesso. O Supabase cuida do acesso e do armazenamento na nuvem. Se você escolher entrar pelo Google, recebemos dados do seu perfil para identificar você.</p>
      <p>Respostas, tempo de estudo, favoritas, anotações e metas ajudam a retomar o treino, calcular o desempenho e planejar revisões. O navegador guarda cópias locais e preferências. As respostas são sincronizadas e a cópia na nuvem pode incluir notas, favoritas, perfil e plano.</p>
      <p>Usamos resultados para estatísticas da turma e classificações de simulados. O ranking entre alunos é opcional: a turma vê o apelido e o total de questões de quem escolhe participar, e sair apaga os dois da lista. A equipe pode consultar o progresso e analisar avaliações e relatos para corrigir problemas.</p></section>
    <section><h2>Se você assinar um plano</h2>
      <p>O pagamento é feito pelo Mercado Pago. Enviamos a ele o e-mail da sua conta, o plano e o valor e, no Pix, o CPF de quem paga. Não guardamos esse CPF nem recebemos os dados do cartão.</p>
      <p>Guardamos o plano, o valor, as datas, a situação e o número do pagamento para liberar o acesso, atender você e cumprir obrigações legais. Ao excluir a conta, esses registros deixam de estar ligados a ela.</p></section>
    <section><h2>Por quanto tempo</h2>
      <p>Enquanto a conta existir, mantemos o cadastro e o progresso. A exclusão remove esses dados da base ativa. Podemos conservar informações quando houver obrigação legal. Ainda estamos definindo os prazos para registros técnicos e cópias de segurança.</p>
      <p>Os dados locais podem ficar no aparelho mesmo depois de sair ou excluir a conta. Para removê-los, limpe os dados do site no navegador. Isso também apaga estudos de outras pessoas nesse navegador.</p></section>
    <section><h2>Seus direitos pela LGPD</h2>
      <p>Em <a href="#/minha-pagina">Minha página</a>, você pode corrigir seu nome, baixar dados de estudo e solicitar a exclusão digitando EXCLUIR.</p>
      <p>Se a exclusão estiver indisponível, use <a href="#/contato">Contato</a> para pedir a exclusão pelo e-mail cadastrado. Você também pode pedir acesso, correção e informações sobre compartilhamento. Não envie sua senha.</p></section>
  </>;
}

export default function Institucional({pagina}:{pagina:"termos"|"privacidade"|"contato"}){
  return <article className="pagina estreita institucional">
    {pagina==="contato"?<Contato/>:<>
      <h1>{pagina==="termos"?"Termos de uso":"Privacidade"}</h1>
      <p className="faixa-teste">Texto em revisão</p>
      {pagina==="termos"?<Termos/>:<Privacidade/>}
    </>}
  </article>;
}
