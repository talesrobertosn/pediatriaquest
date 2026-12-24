import {useRef,type ReactNode} from "react";
import {IndicePagina,VoltarAoTopo} from "../componentes/IndicePagina";
import {GRATIS} from "../treino/cota";
import {plano,planos,reais} from "../vendas/planos";
import {condicoes,condicoesProntas,dataDaVersao,proporcional} from "../vendas/termos";
import {endereco} from "./contato";
import "./institucional.css";
import "./condicoes.css";

/** Um item numerado: o número em negrito e o texto logo depois. */
const I=({n,children}:{n:string;children:ReactNode})=><p><strong>{n}.</strong> {children}</p>;

/**
 * Condições da Assinatura, a partir das do Orto Questões (src/paginas/CondicoesAssinatura.tsx, 1bc8b568e). Ficou só o
 * que vale no Ped: sem preço de inauguração, indicações, renovação antecipada do Pix nem botões que ainda não existem.
 * Os valores vêm da tabela da cobrança. Mudou o texto, muda a versão em vendas/termos.ts.
 */
export default function CondicoesAssinatura(){
  const pagina=useRef<HTMLElement>(null);
  const contato=<><a href="#/contato">Contato</a> ou pelo e-mail <a href={"mailto:"+endereco}>{endereco}</a></>;
  const {fornecedor}=condicoes,anual=plano("anual");
  return <article className="pagina estreita institucional condicoes" ref={pagina}>
    <h1>Condições da Assinatura</h1>
    <p>Versão {condicoes.versao}, de {dataDaVersao(condicoes.versao)}.</p>
    {!condicoesProntas&&<p className="faixa-teste">Minuta em revisão. As assinaturas ainda não abriram, e este texto ainda não vale como contrato.</p>}
    <p>Estas Condições tratam da compra dos planos pagos do Ped Questões e completam os <a href="#/termos">Termos de uso</a> e a <a href="#/privacidade">Privacidade</a>. Nada aqui tira os direitos que o Código de Defesa do Consumidor garante a você.</p>

    <section className="institucional-bloco" aria-labelledby="cond-resumo">
      <h2 id="cond-resumo">Resumo em linguagem simples</h2>
      <p>O resumo ajuda na leitura. O que vale são as cláusulas numeradas.</p>
      <ul>
        <li><strong>O valor é cobrado de uma vez</strong>, no começo de cada período. Não é parcelamento.</li>
        <li><strong>O cartão renova sozinho. O Pix não.</strong> No cartão, você pode cancelar a renovação quando quiser.</li>
        <li><strong>Você tem 7 dias para desistir</strong> depois de cada cobrança e receber o valor inteiro de volta.</li>
        <li><strong>Depois dos 7 dias</strong>, cancelar impede a próxima cobrança e mantém o acesso até o fim do período pago.</li>
        <li><strong>Se o site acabar</strong> ou deixar de vender planos, você recebe de volta os dias que faltam.</li>
        <li><strong>A assinatura é pessoal</strong> e não garante aprovação em prova.</li>
      </ul>
    </section>

    <IndicePagina alvo={pagina} titulo="Sumário"/>
    <VoltarAoTopo/>

    <section><h2>1. Quem vende e o que é vendido</h2>
      {fornecedor?<I n="1.1">O fornecedor é {fornecedor.nome}, {fornecedor.documento}, com endereço em {fornecedor.endereco}. O atendimento é pelo {contato}.</I>:
        <I n="1.1"><mark>A completar antes da abertura das vendas: nome, CPF ou CNPJ e endereço do responsável.</mark> O atendimento é pelo {contato}.</I>}
      <I n="1.2">A assinatura dá acesso, durante o período pago, aos recursos anunciados para os planos na data da compra. Não é curso, venda de material nem acesso vitalício, e não transfere direitos sobre o conteúdo.</I>
      <I n="1.3">O Ped Questões é uma ferramenta independente de estudo. A assinatura não garante aprovação no TEP, em residência, no Revalida ou em concurso.</I></section>

    <section><h2>2. Planos, preços e pagamento</h2>
      <div className="condicoes-tabela" tabIndex={0} role="group" aria-label="Tabela de planos"><table>
        <thead><tr><th scope="col">Plano</th><th scope="col">Período</th><th scope="col">Valor do período</th></tr></thead>
        <tbody>{planos.map(p=><tr key={p.id}><th scope="row">{p.nome}</th><td>{p.meses===1?"1 mês":p.meses+" meses"}</td><td>{reais(p.centavos)}</td></tr>)}</tbody>
      </table></div>
      <I n="2.1">O valor é cobrado por inteiro no começo de cada período. O valor por mês mostrado no site serve para comparar os planos.</I>
      <I n="2.2">O pagamento é feito por Pix ou cartão de crédito, pelo Mercado Pago. Os dados do cartão são digitados lá, e o Ped Questões não os recebe.</I>
      <I n="2.3">No Pix, o CPF de quem paga e o e-mail da conta vão para o Mercado Pago gerar o código. O Ped Questões não guarda o CPF.</I></section>

    <section><h2>3. O que a assinatura inclui</h2>
      <I n="3.1">Os três planos liberam os mesmos recursos. A lista é a da página de <a href="#/planos">Planos</a> na data da compra.</I>
      <I n="3.2">Parte do site pode ser usada sem pagar. A conta grátis responde até {GRATIS.questao} questões e estuda até {GRATIS.flashcard} flashcards a cada 24 horas, lê o começo dos resumos e vê o começo da lista de temas que mais caem. A assinatura retira esses limites e libera os resumos inteiros, a lista completa de temas, o cronograma e as respostas da turma.</I>
      <I n="3.3">As questões dos Ped Questões Simulados são escritas pelo Ped Questões e não são oficiais. Comentários e resumos servem ao estudo e devem ser conferidos na bibliografia.</I>
      <I n="3.4">Recursos marcados como prévia ou em teste podem mudar. As calculadoras servem só para estudo e não devem ser usadas com paciente enquanto estiverem em teste.</I></section>

    <section><h2>4. Como a compra acontece</h2>
      <I n="4.1">Antes do pagamento, o site mostra o plano, o valor, a forma de pagamento e se haverá renovação. Você marca que leu e aceita estas Condições e os Termos de uso. Marcar a caixa não gera cobrança.</I>
      <I n="4.2">No cartão, a compra só termina quando você confirma no Mercado Pago. Se o valor ou o período mostrado lá for diferente, não conclua e avise a gente.</I>
      <I n="4.3">No Pix, o código vale até o horário mostrado na tela. Sem pagamento até lá, ele perde a validade e nada é cobrado.</I>
      <I n="4.4">O acesso começa quando o Mercado Pago confirma o pagamento. Com um período pago em vigor, não é possível comprar outro.</I></section>

    <section><h2>5. Renovação</h2>
      <I n="5.1"><strong>Cartão.</strong> A assinatura renova sozinha no fim de cada período, no mesmo plano, até você cancelar. Cada renovação é uma nova cobrança.</I>
      <I n="5.2"><strong>Pix.</strong> É um pagamento único. O acesso termina no fim do período, sem nova cobrança. Para continuar, faça outra compra.</I></section>

    <section><h2>6. Mudança de preço</h2>
      <I n="6.1">Um preço novo vale para novas compras e para renovações futuras. Nunca muda o valor de um período já pago.</I>
      <I n="6.2">Quem assina no cartão é avisado pelo e-mail da conta e no site pelo menos 30 dias antes. O preço novo só vale nas renovações depois desse prazo, e você pode cancelar antes, sem custo.</I></section>

    <section><h2>7. Sete dias para desistir</h2>
      <I n="7.1">Você pode desistir em até 7 dias da contratação e receber o valor inteiro de volta, como garante o artigo 49 do Código de Defesa do Consumidor.</I>
      <I n="7.2">O Ped Questões estende esse prazo a cada cobrança aprovada, inclusive às renovações no cartão. Não é preciso explicar o motivo.</I>
      <I n="7.3">Peça na página de Planos ou pelo {contato}. Vale a data em que você enviou o pedido.</I>
      <I n="7.4">A devolução é pedida ao Mercado Pago sem demora. No Pix, o valor volta para a conta que pagou. No cartão, volta na fatura, no prazo do emissor. Com a devolução, o acesso pago termina e a renovação é cancelada. Suas respostas e revisões continuam na conta.</I></section>

    <section><h2>8. Cancelamento da renovação</h2>
      <I n="8.1">Você pode cancelar a renovação do cartão a qualquer momento, sem multa e sem explicar o motivo, na página de Planos, no Mercado Pago ou pelo {contato}.</I>
      <I n="8.2">Depois dos 7 dias da cláusula 7, o acesso continua até o fim do período pago, sem devolução dos dias restantes, a não ser nos casos das cláusulas 10 e 12 e da lei.</I>
      <I n="8.3">Cancelar não apaga suas respostas, revisões nem o histórico. <strong>Excluir a conta não cancela o cartão:</strong> cancele a renovação antes de excluir.</I></section>

    <section><h2>9. Cobrança recusada ou contestada</h2>
      <I n="9.1">Se a renovação for recusada, o Mercado Pago pode tentar de novo pelas regras dele. Sem aprovação, o acesso pago termina no fim do período já pago. Não cobramos multa, juros nem valores atrasados.</I>
      <I n="9.2">Se você contestar uma cobrança no banco ou no Mercado Pago, o acesso ligado a ela pode ser suspenso até a decisão. Isso não limita seu direito de reclamar.</I></section>

    <section><h2>10. Se o serviço mudar ou acabar</h2>
      <I n="10.1">Podemos acrescentar recursos e mudar a aparência ou a organização do site. Correções e a retirada pontual de questões também podem acontecer.</I>
      <I n="10.2">Esta cláusula garante devolução se o Ped Questões: (a) encerrar o site; (b) deixar de vender planos; (c) tornar gratuito para todos, de forma permanente, o que o plano inclui; ou (d) retirar de vez um recurso essencial do plano, sem outro equivalente.</I>
      <I n="10.3">O aviso será dado pelo e-mail da conta e no site, sempre que possível 30 dias antes. O acesso continua até a data avisada, e nos casos (a), (b) e (c) as renovações param a partir do aviso.</I>
      <I n="10.4">Nos casos (a), (b) e (c), você recebe os dias que faltam sem precisar pedir. No caso (d), você escolhe, em até 30 dias do aviso, entre continuar ou cancelar e receber os dias que faltam.</I>
      <I n="10.5">A conta é feita dia a dia: valor pago, vezes os dias que faltam, dividido pelos dias do período. Exemplo: no plano anual de {reais(anual.centavos)}, faltando 146 de 365 dias, a devolução é de {reais(proporcional(anual.centavos,146,365))}.</I>
      <I n="10.6">A devolução sai em até 30 dias, pela mesma forma de pagamento. Se não for possível, será por Pix para uma conta sua. Estas obrigações passam a quem assumir o Ped Questões.</I></section>

    <section><h2>11. Site fora do ar</h2>
      <I n="11.1">Manutenções e falhas podem deixar o site fora do ar por algum tempo. Se ele ficar inteiramente indisponível por mais de 3 dias seguidos, seu período é estendido pelos mesmos dias, a seu pedido. Os direitos previstos em lei continuam valendo.</I></section>

    <section><h2>12. Uso pessoal</h2>
      <I n="12.1">A assinatura é só sua. Não é permitido dividir a conta, revender o acesso nem copiar o conteúdo em massa.</I>
      <I n="12.2">Se isso acontecer, avisamos antes de suspender, salvo fraude ou risco à segurança. Se a conta for encerrada, a renovação é cancelada e os dias que faltam são devolvidos pela regra da cláusula 10.5.</I></section>

    <section><h2>13. Atendimento</h2>
      <I n="13.1">Dúvidas, reclamações e pedidos são recebidos pelo {contato}. A resposta sai em até 5 dias.</I>
      <I n="13.2">Você também pode procurar o Procon e os outros órgãos de defesa do consumidor quando quiser. Vale a lei brasileira, e você pode usar o foro da sua cidade.</I></section>

    <section><h2>14. Mudanças nestas Condições</h2>
      <I n="14.1">Cada mudança sai em uma nova versão, com a data no topo, e é avisada antes. A compra segue a versão aceita no dia do pagamento. O que reduzir direitos seus só vale na renovação seguinte, e nunca no período já pago.</I></section>

    <p className="condicoes-acoes"><a className="botao principal" href="#/planos">Voltar aos planos</a> <a className="botao" href="#/termos">Termos de uso</a></p>
  </article>;
}
