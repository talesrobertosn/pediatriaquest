import {condicoes,dataDaVersao,versaoTermos} from "../vendas/termos";
import {Canal,Documento,I,Tabela} from "./Clausulas";

/**
 * Privacidade, a partir da cláusula 17 dos Termos do Orto Questões. Descreve só o que o Ped trata de verdade: não há
 * histórico geral de navegação, cookie de anúncio, data de nascimento, telefone nem cidade. Coleta nova muda este texto.
 */
export default function Privacidade(){
  return <Documento titulo="Privacidade" versao={<><p>Versão {versaoTermos}, de {dataDaVersao(versaoTermos)}.</p>{!condicoes.aprovadas&&<p className="faixa-teste">Texto em revisão</p>}</>}
    abertura={<p>Esta é a política de privacidade do Ped Questões. Ela segue a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, LGPD) e faz parte dos <a href="#/termos">Termos de uso</a>.</p>}
    resumo={<>
      <li><strong>Usamos o necessário</strong> para a conta, o estudo, o suporte e a assinatura. Não vendemos dados.</li>
      <li><strong>Não usamos cookies de anúncio</strong>. Ao abrir Planos com a conta conectada, a equipe vê o total de visitas e a data e hora da última abertura.</li>
      <li><strong>O pagamento é no Mercado Pago.</strong> Não guardamos CPF nem recebemos os dados do cartão.</li>
      <li><strong>Você pode</strong> corrigir, baixar e excluir seus dados em Minha página.</li>
      <li><strong>Nunca envie dados de pacientes</strong>, nem em anotações, relatos ou mensagens.</li></>}>

    <section><h2>1. Quem cuida dos dados</h2>
      <I n="1.1">O controlador é o responsável pelo Ped Questões{condicoes.fornecedor?", "+condicoes.fornecedor.nome:", identificado nas Condições da Assinatura antes da abertura das vendas"}. Por ser um projeto de pequeno porte, ele mesmo atende os titulares e a Autoridade Nacional de Proteção de Dados (ANPD), pelo <Canal/>.</I></section>

    <section><h2>2. Dados que tratamos</h2>
      <Tabela nome="Dados tratados" colunas={["Categoria","Dados"]} linhas={[
        ["Cadastro e perfil","E-mail; senha, guardada só de forma protegida pelo serviço de acesso; nome e sobrenome; e, se você informar, etapa, objetivo, instituição e UF. Ao entrar pelo Google, recebemos o nome, o e-mail e os dados básicos do seu perfil."],
        ["Estudo","Respostas, tempo, revisões, favoritas, anotações, metas, sessões, cronograma, conquistas, simulados e flashcards, inclusive os que você cria."],
        ["Interesse nos planos","Total de aberturas da página de planos e horário da última visita da conta. Aberturas em menos de 30 segundos contam uma vez."],
        ["Participação","Apelido, total de questões e posição por dia de quem entra no ranking, e os emblemas e dias seguidos de quem escolhe mostrar; relatos de erro; avaliações de comentários."],
        ["Acesso","Datas de cadastro e de acesso, a sessão em uso e registros técnicos do serviço de acesso, como endereço de rede e navegador."],
        ["Assinatura","Plano, valor, forma de pagamento, datas, situação e números das cobranças, e o aceite das Condições com versão e data."],
        ["Mensagens","Registro dos e-mails enviados, com tipo, assunto, data e situação. As suas escolhas de quais e-mails receber. No suporte, a sua mensagem, o e-mail de resposta, as imagens, a página, o navegador e o tamanho da tela."]]}/>
      <I n="2.1">Não pedimos data de nascimento, telefone, cidade nem localização. O CPF só é pedido no Pix, vai para o Mercado Pago gerar o código e não é guardado por nós.</I></section>

    <section><h2>3. Para quê e com que base legal</h2>
      <Tabela nome="Finalidades e bases legais" colunas={["Para quê","Base legal (LGPD, art. 7º)"]} linhas={[
        ["Manter a conta, sincronizar o estudo e calcular desempenho, revisão, cronograma e simulados","Execução do contrato (inciso V)"],
        ["Vender, cobrar, renovar, cancelar e devolver assinaturas","Execução do contrato (inciso V)"],
        ["Guardar aceites, pagamentos, devoluções e avisos","Obrigação legal (inciso II) e exercício regular de direitos (inciso VI)"],
        ["Segurança, uma sessão por vez, prevenção de fraude e suporte","Execução do contrato (inciso V) e legítimo interesse (inciso IX)"],
        ["Enviar cartas de estudo, que você pode desligar","Legítimo interesse (inciso IX)"],
        ["Enviar novidades e convites","Consentimento (inciso I), dado nas preferências de e-mail"],
        ["Acompanhar o interesse nos planos no painel administrativo","Legítimo interesse (inciso IX)"],
        ["Mostrar seu primeiro nome ou apelido e seu total no ranking e, se você ligar, seus emblemas e dias seguidos","Consentimento (inciso I), dado ao entrar no ranking e ao escolher o que mostrar"],
        ["Estatísticas agregadas da turma e melhoria do conteúdo e do site","Legítimo interesse (inciso IX)"]]}/>
      <I n="3.1">Não usamos seus dados para decisões automatizadas sobre preço, acesso ou cobrança, e não montamos perfil para anúncios.</I></section>

    <section><h2>4. E-mails</h2>
      <I n="4.1">Os e-mails de serviço são necessários: confirmação de cadastro, link de acesso, pagamento, renovação, cancelamento, devolução, segurança, mudanças nos Termos e respostas aos seus pedidos.</I>
      <I n="4.2">Podemos mandar também cartas de estudo: lembretes para retomar, marcos, resumo do mês, data da prova e fim do período pago no Pix. Elas usam o que está na sua conta, como respostas, cronograma e assinatura. Você desliga cada tipo em <a href="#/minha-pagina">Minha página</a> ou pelo link no fim do e-mail, sem precisar entrar na conta. Novidades e convites para assinar só vão para quem escolher receber.</I>
      <I n="4.3">Os e-mails não levam rastreador nem trazem CPF ou dados de cartão. Mensagens do Mercado Pago seguem as regras dele.</I></section>

    <section><h2>5. Com quem compartilhamos</h2>
      <I n="5.1">Só com quem faz o site funcionar, na medida necessária: Supabase (acesso e banco de dados), GitHub (hospedagem das páginas), Mercado Pago (pagamentos), Resend (envio de e-mails) e Google (para quem entra com a conta Google e no recebimento das mensagens pela equipe). E com autoridades, quando houver obrigação legal ou ordem competente.</I>
      <I n="5.2">No pagamento, enviamos ao Mercado Pago o e-mail da conta, o plano e o valor e, no Pix, o CPF de quem paga. Ele trata esses dados também pelas próprias regras.</I>
      <I n="5.3">O banco de dados restringe cada conta ao próprio titular, exceto o que aparece no ranking e nas estatísticas agregadas. A administração vê dados de conta, estudo e assinatura para dar suporte, cuidar da segurança e corrigir o conteúdo.</I>
      <I n="5.4">Alguns desses fornecedores podem guardar dados fora do Brasil. A transferência segue o artigo 33 da LGPD, para cumprir o contrato com você, com as garantias previstas na regulamentação da ANPD.</I></section>

    <section><h2>6. Por quanto tempo</h2>
      <I n="6.1">Cadastro, estudo e preferências ficam enquanto a conta existir. A exclusão apaga esses dados do banco em uso. As cópias de segurança do fornecedor são substituídas no prazo técnico dele.</I>
      <I n="6.2">Registros de pagamento, devolução e aceite são mantidos pelo prazo legal, em regra até 5 anos depois do fim da relação. Ao excluir a conta, eles, os relatos de erro e o registro de e-mails deixam de estar ligados a ela no nosso banco.</I>
      <I n="6.3">As mensagens do suporte ficam na caixa de e-mail da equipe enquanto forem úteis ao atendimento e à defesa de direitos. Você pode pedir que sejam apagadas.</I></section>

    <section><h2>7. Seus direitos</h2>
      <I n="7.1">A LGPD garante a você: confirmação do tratamento, acesso, correção, anonimização, bloqueio ou eliminação do que for excessivo, portabilidade, informação sobre compartilhamento, revogação do consentimento e oposição ao uso baseado em legítimo interesse.</I>
      <I n="7.2">Em <a href="#/minha-pagina">Minha página</a>, você corrige o perfil, baixa seus dados e exclui a conta digitando EXCLUIR. Em <a href="#/minha-pagina/ranking">Ranking e privacidade</a>, você pode trocar o apelido, sair ou voltar. A opção de participar com o primeiro nome vem marcada no cadastro e pode ser desmarcada. Os demais pedidos são recebidos pelo <a href="#/contato?assunto=exclusao-conta">Contato</a> e respondidos em até 15 dias, e podemos pedir a confirmação de que a conta é sua. Você também pode recorrer à ANPD.</I></section>

    <section><h2>8. Segurança</h2>
      <I n="8.1">Usamos conexão criptografada, acesso restrito por conta, senhas guardadas só pelo serviço de acesso e painel administrativo com login. Nenhum sistema é totalmente imune a falhas. Se houver incidente com risco ou dano relevante, avisamos as pessoas afetadas e a ANPD, na forma do artigo 48 da LGPD.</I></section>

    <section><h2>9. O que fica no seu navegador</h2>
      <I n="9.1">O site guarda no navegador a sessão, as preferências de leitura e uma cópia do estudo, para funcionar e sincronizar. Isso não depende de consentimento, porque sem isso ele não funciona.</I>
      <I n="9.2">Esses dados podem continuar no aparelho depois de sair ou excluir a conta. Para apagar, limpe os dados do site no navegador. Isso também apaga estudos de outras pessoas nesse navegador.</I></section>

    <section><h2>10. Crianças e adolescentes</h2>
      <I n="10.1">O conteúdo é sobre Pediatria, mas o site é feito para profissionais e estudantes da saúde, e não para crianças. Dados de adolescentes só devem ser informados com a participação do responsável legal.</I></section>

    <p className="condicoes-acoes"><a className="botao principal" href="#/minha-pagina/dados">Ver meus dados</a> <a className="botao" href="#/termos">Termos de uso</a></p>
  </Documento>;
}
