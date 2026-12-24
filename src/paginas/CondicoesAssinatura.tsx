import {GRATIS} from "../treino/cota";
import {plano,planos,reais,vendasAbertas} from "../vendas/planos";
import {condicoes,condicoesProntas,dataDaVersao,proporcional} from "../vendas/termos";
import {Canal,Documento,I,Tabela} from "./Clausulas";

/**
 * Condições da Assinatura, a partir das do Orto Questões (src/paginas/CondicoesAssinatura.tsx, 661bb7009). Saíram as
 * regras que não existem no Ped: preço antigo e programa de indicações. Os valores vêm da tabela da cobrança.
 * Mudou o texto, muda a versão em vendas/termos.ts e o segredo PED_CONDICOES_VERSAO.
 */
export default function CondicoesAssinatura(){
  const {fornecedor}=condicoes,anual=plano("anual"),gestao=<a href="#/planos">Planos</a>;
  return <Documento titulo="Condições da Assinatura"
    versao={<><p>Versão {condicoes.versao}, de {dataDaVersao(condicoes.versao)}.</p>
      {!(condicoesProntas&&vendasAbertas)&&<p className="faixa-teste">{condicoes.aprovadas?"As assinaturas ainda não abriram. Este é o texto que valerá quando abrirem.":"Minuta em revisão. As assinaturas ainda não abriram, e este texto ainda não vale como contrato."}</p>}</>}
    abertura={<p>Estas Condições regem a compra dos planos pagos do Ped Questões e completam os <a href="#/termos">Termos de uso</a> e a <a href="#/privacidade">Privacidade</a>. Elas são apresentadas para aceite separado antes de cada pagamento, e a versão aceita fica registrada. Nada aqui afasta os direitos garantidos pelo Código de Defesa do Consumidor.</p>}
    resumo={<>
      <li><strong>O valor é cobrado de uma vez</strong>, no início de cada período. Não é parcelamento.</li>
      <li><strong>O cartão renova sozinho. O Pix não.</strong> No cartão, você cancela a renovação com um botão. No Pix, o acesso termina no fim do período, e nos 7 dias finais dá para renovar sem perder dias.</li>
      <li><strong>Garantia de 7 dias:</strong> até 7 dias depois de cada cobrança aprovada, inclusive renovações, você pede a devolução integral por um botão, sem justificar.</li>
      <li><strong>Depois dos 7 dias</strong>, cancelar impede a próxima cobrança e mantém o acesso até o fim do período pago, sem devolução dos dias restantes, salvo nos casos destas Condições e da lei.</li>
      <li><strong>Se o site fechar, deixar de vender planos, ficar gratuito para todos ou perder um recurso essencial do plano</strong>, você recebe de volta os dias que faltam, em até 30 dias.</li>
      <li><strong>Preço novo só na renovação</strong>, com aviso de pelo menos 30 dias. Cobrança recusada não gera multa nem juros.</li>
      <li><strong>A assinatura é pessoal</strong> e não garante aprovação em prova.</li></>}>

    <section><h2>1. Fornecedor e objeto</h2>
      {fornecedor?<I n="1.1">O fornecedor é o responsável pelo Ped Questões: {fornecedor.nome}, {fornecedor.documento}, com endereço {fornecedor.endereco}. O atendimento é pelo <Canal/> (Decreto nº 7.962/2013, art. 2º).</I>:
        <I n="1.1"><mark>A completar antes da abertura das vendas: nome, CPF ou CNPJ e endereço do responsável.</mark> O atendimento é pelo <Canal/>.</I>}
      <I n="1.2">A assinatura dá acesso, durante o período pago, aos recursos anunciados para o plano no momento da compra (cláusula 3). Ela também ajuda a manter um projeto independente: a estrutura do site, a inclusão de provas e a escrita e revisão dos comentários.</I>
      <I n="1.3">A assinatura não é compra de curso, de material didático, de licença perpétua nem de acesso vitalício. Não transfere direitos sobre o conteúdo e não garante aprovação no TEP, em residência, no Revalida, em concurso ou em qualquer outra seleção.</I></section>

    <section><h2>2. Planos, preços e meios de pagamento</h2>
      <Tabela nome="Tabela de planos" colunas={["Plano","Período","Valor do período"]} linhas={planos.map(p=>[p.nome,p.meses===1?"1\u00a0mês":p.meses+"\u00a0meses",reais(p.centavos)])}/>
      <I n="2.1">Cada valor é cobrado por inteiro no início do período. O valor por mês mostrado no site serve só para comparação: os planos semestral e anual não são parcelados pelo Ped Questões.</I>
      <I n="2.2">O pagamento é feito pelo Mercado Pago, de duas formas: cartão de crédito, com renovação automática na mesma periodicidade até o cancelamento; ou Pix, como pagamento único do período, sem renovação automática.</I>
      <I n="2.3">Os dados do cartão são digitados no Mercado Pago, e o Ped Questões não os recebe. No Pix, o CPF de quem paga e o e-mail da conta vão para o Mercado Pago gerar o código. O Ped Questões não guarda o CPF.</I></section>

    <section><h2>3. O que a assinatura inclui</h2>
      <I n="3.1">Os três planos liberam os mesmos recursos, nas condições anunciadas na página de {gestao} na data da compra.</I>
      <I n="3.2">Parte do site pode ser usada sem pagar. A conta grátis responde até {GRATIS.questao} questões e estuda até {GRATIS.flashcard} flashcards a cada 24 horas, lê o começo dos resumos e vê o começo da lista de temas que mais caem. A assinatura retira esses limites e libera os resumos inteiros, a lista completa de temas, o cronograma, as respostas da turma e todas as edições do Simulado Nacional, quando ele abrir.</I>
      <I n="3.3">As questões dos Ped Questões Simulados são escritas pelo Ped Questões e não são oficiais. Comentários e resumos servem ao estudo e devem ser conferidos na bibliografia.</I>
      <I n="3.4">Posição, desempenho, cronograma e incidência de temas são ferramentas de estudo calculadas a partir das respostas feitas no site e das provas já aplicadas. Não são avaliação oficial nem previsão de resultado.</I>
      <I n="3.5">Recursos marcados como prévia ou em teste podem mudar. As calculadoras servem só para estudo e não devem ser usadas com paciente enquanto estiverem em teste.</I></section>

    <section><h2>4. Como a contratação acontece</h2>
      <I n="4.1">Antes do pagamento, o site mostra o plano, o valor inteiro do período, a forma de pagamento, se haverá renovação automática e um aceite separado destas Condições e dos Termos de uso, em uma caixa que não vem marcada. O aceite fica registrado com a versão, o plano, o valor, o período e a data.</I>
      <I n="4.2">O aceite não gera cobrança. No cartão, a compra só se conclui quando você confirma no Mercado Pago, que mostra os dados finais. Se o preço, o período ou a próxima cobrança mostrados lá forem diferentes, não conclua e avise a gente.</I>
      <I n="4.3">No Pix, o código vale até o horário mostrado na tela. Se não for pago até lá, perde a validade sem cobrança. O acesso começa quando o Mercado Pago confirma o pagamento, e a confirmação também vai para o e-mail da conta.</I>
      <I n="4.4">Com um período pago em vigor, não é possível comprar outro, exceto na renovação antecipada do Pix (cláusula 5.3).</I></section>

    <section><h2>5. Renovação</h2>
      <I n="5.1"><strong>Cartão.</strong> A assinatura renova sozinha no fim de cada período, no mesmo plano e pelo preço em vigor, até você cancelar a renovação na página de {gestao}. Cada renovação é uma nova cobrança, coberta pela garantia da cláusula 7.</I>
      <I n="5.2"><strong>Pix.</strong> Não há renovação automática nem cobrança futura. O acesso termina sozinho no fim do período pago.</I>
      <I n="5.3"><strong>Renovação antecipada do Pix.</strong> Nos 7 dias finais de um período pago por Pix, você pode pagar o período seguinte por Pix ou passar para o cartão. Os dias restantes continuam valendo, e o período novo começa quando o atual termina, sem perda de nenhum dia. No cartão, a primeira cobrança só acontece nessa data.</I></section>

    <section><h2>6. Reajuste de preço</h2>
      <I n="6.1">O preço pode ser reajustado para novas compras e renovações futuras. Quem já assina no cartão é avisado com pelo menos 30 dias de antecedência, pelo e-mail da conta e no site. O valor novo só vale nas renovações depois desse prazo, e quem não concordar pode cancelar a renovação antes, sem custo.</I>
      <I n="6.2">O reajuste nunca muda o valor de um período já pago. No Pix, vale o preço mostrado no momento da compra.</I></section>

    <section><h2>7. Arrependimento e garantia de 7 dias</h2>
      <I n="7.1"><strong>Direito de arrependimento.</strong> Como a compra é feita pela internet, você pode desistir em até 7 dias da contratação, com devolução integral do valor pago, nos termos do artigo 49 do Código de Defesa do Consumidor.</I>
      <I n="7.2"><strong>Garantia do Ped Questões.</strong> Além do mínimo legal, a mesma devolução integral vale por 7 dias depois de <strong>cada</strong> cobrança aprovada, inclusive as renovações no cartão e no Pix, sem necessidade de justificativa.</I>
      <I n="7.3"><strong>Como pedir.</strong> Pelo botão “Desistir e receber de volta”, na página de {gestao}, ou pelo <Canal/>. Se o Mercado Pago não confirmar o pedido automático, ele é atendido pela equipe, valendo a data em que você pediu.</I>
      <I n="7.4"><strong>Devolução.</strong> O pedido é enviado ao Mercado Pago sem demora. No cartão, o valor volta na fatura, conforme os prazos do emissor. No Pix, volta para a conta de origem do pagamento. Com a devolução, o período correspondente termina e a renovação é cancelada. Se havia outro período pago em andamento, ele continua até o fim. Respostas, revisões e dados de estudo ficam preservados.</I></section>

    <section><h2>8. Cancelamento</h2>
      <I n="8.1">Você pode cancelar a renovação a qualquer momento, sem justificativa e sem multa, na página de {gestao}, no Mercado Pago ou pelo <Canal/>. O cancelamento impede novas cobranças daquela assinatura.</I>
      <I n="8.2">Fora do prazo de 7 dias da cláusula 7, o acesso continua até o fim do período já pago, e não há devolução dos meses restantes, salvo nas hipóteses das cláusulas 11, 12 e 14 e nos direitos previstos em lei. Por exemplo, quem cancela o semestral depois de três meses mantém o acesso até o fim dos seis meses pagos.</I>
      <I n="8.3">Cancelar não apaga respostas, revisões nem o histórico de estudo. <strong>Para excluir a conta, cancele antes a renovação do cartão.</strong></I></section>

    <section><h2>9. Cobrança recusada</h2>
      <I n="9.1">Se a renovação no cartão for recusada, o Mercado Pago pode tentar de novo conforme as regras dele. Se o pagamento não for aprovado, o acesso pago termina e a conta volta a ser grátis, com os dados preservados.</I>
      <I n="9.2">O Ped Questões não cobra multa, juros nem valores retroativos por cobrança recusada e não inclui o seu nome em cadastros de inadimplentes por esse motivo. Para voltar a ter o acesso pago, basta assinar de novo.</I></section>

    <section><h2>10. Contestação de pagamento</h2>
      <I n="10.1">O caminho mais rápido para desistir da compra é a garantia de 7 dias ou o atendimento. Se você contestar a cobrança no emissor do cartão ou no Mercado Pago, o acesso ligado a ela pode ficar suspenso até a decisão. Se a contestação for aceita, a conta volta a ser grátis, com os dados preservados.</I>
      <I n="10.2">Contestações repetidas e de má-fé de períodos já usados podem levar às medidas da cláusula 15 dos Termos de uso, sem prejuízo do seu direito de reclamar pelos meios legais.</I></section>

    <section><h2>11. Mudanças nos recursos do plano</h2>
      <I n="11.1">Recursos podem ser acrescentados ao plano sem custo para quem já assina. Mudanças de aparência, nome, organização ou funcionamento que preservem a utilidade do recurso não são redução.</I>
      <I n="11.2">A retirada ou redução de recurso do plano é informada com antecedência razoável, pelo e-mail da conta e no site. Se for substancial, vale a cláusula 12, com direito de optar pela devolução dos dias que faltam.</I></section>

    <section><h2>12. Fim do serviço ou da venda de planos</h2>
      <I n="12.1"><strong>Hipóteses.</strong> Esta cláusula vale se o Ped Questões, por decisão própria ou por fatores externos de qualquer natureza: (a) encerrar definitivamente o site; (b) encerrar definitivamente a venda de planos; (c) tornar gratuito para todos, de forma permanente, o que integra o plano pago; ou (d) retirar de forma permanente um recurso essencial do plano, ou reduzir substancialmente os recursos pagos, sem oferecer substituto equivalente.</I>
      <I n="12.2"><strong>O que não entra aqui.</strong> (a) Indisponibilidades temporárias, tratadas na cláusula 13; (b) liberações temporárias, promoções e ampliação do acesso grátis que mantenham recursos exclusivos do plano; (c) inclusão, correção, reorganização ou retirada pontual de questões, comentários ou provas; (d) mudanças que preservem a utilidade do recurso; e (e) ajustes em recursos em teste, salvo se anunciados como parte do plano no momento da compra.</I>
      <I n="12.3"><strong>Aviso.</strong> Os assinantes são avisados pelo e-mail da conta e no site, sempre que possível com pelo menos 30 dias de antecedência, com a data em que a mudança passa a valer e a forma da devolução.</I>
      <I n="12.4"><strong>Acesso até a data.</strong> O acesso contratado é mantido até a data avisada. Nas hipóteses (a), (b) e (c), novas cobranças e renovações param a partir do aviso, e a cópia dos dados de estudo fica disponível durante todo o período.</I>
      <I n="12.5"><strong>Devolução.</strong> Nas hipóteses (a), (b) e (c), quem tem período pago em vigor recebe o valor dos dias que faltam, sem precisar pedir. Na hipótese (d), você escolhe, em até 30 dias do aviso, entre manter a assinatura até o fim do período ou cancelar e receber os dias que faltam, contados da escolha.</I>
      <I n="12.6"><strong>Cálculo.</strong> A conta é feita dia a dia: valor pago pelo período, vezes os dias que faltam, dividido pelo total de dias do período. Exemplo: no plano anual de {reais(anual.centavos)}, faltando 146 de 365 dias, a devolução é de {reais(proporcional(anual.centavos,146,365))}. Um período já pago e ainda não iniciado, como o da renovação antecipada do Pix, é devolvido por inteiro.</I>
      <I n="12.7"><strong>Prazo e meio.</strong> A devolução sai em até 30 dias da data avisada, ou da sua escolha na hipótese (d), pelo mesmo meio de pagamento. Se isso não for possível, será por Pix para uma conta sua, e o prazo passa a contar de quando você informar a conta.</I>
      <I n="12.8"><strong>Sucessão.</strong> Estas obrigações valem também se o site passar a outro responsável ou se o fim decorrer de impossibilidade do responsável, inclusive por morte ou incapacidade. Nesses casos, são cumpridas por quem o suceder ou representar, e as cobranças automáticas são interrompidas.</I></section>

    <section><h2>13. Indisponibilidade temporária</h2>
      <I n="13.1">Manutenções e falhas técnicas podem deixar o site fora do ar por algum tempo, sem gerar, por si só, devolução ou indenização. Se ele ficar inteiramente indisponível por mais de 3 dias seguidos por falha do Ped Questões ou de seus fornecedores, seu período é estendido pelo mesmo número de dias, a seu pedido, sem prejuízo dos direitos previstos em lei.</I></section>

    <section><h2>14. Uso pessoal e suspensão por violação</h2>
      <I n="14.1">A assinatura é pessoal e intransferível. Compartilhar a conta, revender ou ceder o acesso e extrair o conteúdo em massa violam os <a href="#/termos">Termos de uso</a> (cláusula 9).</I>
      <I n="14.2">Nesses casos, valem as medidas da cláusula 15 dos Termos, com aviso prévio, salvo urgência de segurança ou fraude. Se a conta de um assinante for encerrada, a renovação é cancelada e os dias que faltam são devolvidos pelas cláusulas 12.6 e 12.7, sem prejuízo da reparação dos danos comprovados, na forma da lei.</I></section>

    <section><h2>15. Atendimento e solução amigável</h2>
      <I n="15.1">A situação da assinatura e as datas ficam na página de {gestao}. Dúvidas, reclamações e pedidos são recebidos pelo <Canal/>, com resposta em até 5 dias, conforme o Decreto nº 7.962/2013.</I>
      <I n="15.2">Buscamos primeiro uma solução amigável pelo atendimento. Isso não impede você de procurar, a qualquer tempo, o Procon e os outros órgãos de defesa do consumidor. Lei aplicável e foro seguem a cláusula 21 dos Termos de uso, com o foro da sua cidade.</I></section>

    <section><h2>16. Alterações destas Condições</h2>
      <I n="16.1">Cada alteração é publicada em nova versão, identificada no topo desta página, e avisada com antecedência razoável. O que reduzir direitos seus não vale para período já pago, só a partir da renovação seguinte, salvo concordância expressa ou exigência legal. Cada compra fica ligada à versão aceita no momento do pagamento.</I></section>

    <section><h2>17. Ao aceitar, você declara que</h2>
      <I n="17.1">Leu estas Condições e os Termos de uso; entende que a assinatura libera os recursos do plano durante o período pago e não garante aprovação; sabe que as questões dos simulados não são oficiais e que o conteúdo deve ser conferido na bibliografia; e concorda com o valor e o período escolhidos, com renovação automática no cartão ou pagamento único, sem renovação automática, no Pix.</I></section>

    <p className="condicoes-acoes"><a className="botao principal" href="#/planos">Voltar aos planos</a> <a className="botao" href="#/termos">Termos de uso</a></p>
  </Documento>;
}
