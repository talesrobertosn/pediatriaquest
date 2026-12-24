import {condicoes,dataDaVersao,versaoTermos} from "../vendas/termos";
import {GRATIS,LIMITES,LIVRE_ATE} from "../treino/cota";
import {Canal,Documento,I} from "./Clausulas";

/**
 * Termos de uso, a partir dos do Orto Questões (src/paginas/Termos.tsx, 661bb7009), só com o que existe no Ped. A
 * cláusula 17 aponta para a página de Privacidade. Mudança relevante exige nova versaoTermos (vendas/termos.ts).
 */
export default function Termos(){
  const responsavel=condicoes.fornecedor?.nome;
  return <Documento titulo="Termos de uso" versao={<><p>Versão {versaoTermos}, de {dataDaVersao(versaoTermos)}.</p>{!condicoes.aprovadas&&<p className="faixa-teste">Texto em revisão</p>}</>}
    abertura={<p>Estes Termos regem o acesso, o cadastro e o uso do Ped Questões. O tratamento dos seus dados está na página de <a href="#/privacidade">Privacidade</a>, e a compra de planos segue também as <a href="#/condicoes-assinatura">Condições da Assinatura</a>. As duas fazem parte destes Termos.</p>}
    resumo={<>
      <li><strong>O que é:</strong> uma ferramenta de estudo para provas de Pediatria. Não é curso, não dá certificado, não tem vínculo com a SBP nem com bancas e não garante aprovação.</li>
      <li><strong>O conteúdo pode ter erros.</strong> Parte dele é escrita com apoio de inteligência artificial a partir da bibliografia. Confira na fonte e nunca use o site para decidir a conduta de um paciente. Se achar um erro, relate na própria questão.</li>
      <li><strong>A conta é só sua:</strong> não compartilhe, não revenda o acesso e não copie o acervo.</li>
      <li><strong>Os planos são opcionais.</strong> As regras de compra, devolução e cancelamento estão nas Condições da Assinatura.</li>
      <li><strong>O ranking é opcional:</strong> a opção vem marcada no cadastro. Você pode desmarcar ou sair em Minha página.</li>
      <li><strong>Algum problema?</strong> Fale com a gente. A resposta sai em até 5 dias, e seus direitos de consumidor continuam garantidos.</li></>}>

    <section><h2>1. Quem somos e como estes Termos se aplicam</h2>
      <I n="1.1">O Ped Questões (“site” ou “nós”), em pedquestoes.com.br, é um projeto independente mantido por {responsavel?responsavel+", pessoa física, responsável pelo site":"uma pessoa física, identificada nas Condições da Assinatura antes da abertura das vendas"} e, para a lei de proteção de dados, controlador dos dados pessoais tratados nele. O atendimento é pelo <Canal/>.</I>
      <I n="1.2">Estes Termos formam um contrato entre o Ped Questões e cada pessoa que usa o site. Para quem cria uma conta, valem com a concordância dada no cadastro, que mostra o link para este texto. Para quem só visita páginas públicas, valem as regras de uso, de propriedade intelectual e de privacidade.</I>
      <I n="1.3">Em assuntos de compra, as Condições da Assinatura prevalecem sobre estes Termos. Em caso de dúvida entre os documentos, prevalece a interpretação mais favorável ao consumidor.</I>
      <I n="1.4">O texto em vigor fica sempre disponível, sem login, pelo link “Termos de uso” no rodapé.</I>
      <I n="1.5">Se você não concordar com estes Termos, não crie uma conta. Quem já tem conta pode encerrá-la a qualquer momento, como diz a cláusula 15.</I></section>

    <section><h2>2. Definições</h2>
      <I n="2.1">“Conta”: o cadastro individual, ligado a um e-mail ou a uma conta Google, que permite registrar e sincronizar o estudo.</I>
      <I n="2.2">“Acervo”: questões, enunciados, alternativas, gabaritos, imagens, comentários, resumos, flashcards e demais materiais do site.</I>
      <I n="2.3">“Provas”: exames citados no acervo, como o Título de Especialista em Pediatria (TEP), o Título de Especialista em Neonatologia, a residência com pré-requisito em Pediatria (R4), o acesso direto (R1), o Revalida e concursos para pediatra.</I>
      <I n="2.4">“Conteúdo com apoio de IA”: comentários, resumos, flashcards e questões autorais escritos no todo ou em parte com apoio de inteligência artificial generativa.</I>
      <I n="2.5">“Conteúdo do usuário”: o que você registra ou envia, como respostas, anotações, flashcards próprios, relatos de erro, avaliações de comentários, apelido e mensagens ao suporte.</I>
      <I n="2.6">“Recurso em teste”: o que aparece no site como prévia ou em teste.</I></section>

    <section><h2>3. O que é o Ped Questões</h2>
      <I n="3.1">É uma ferramenta de apoio ao estudo teórico, com questões, comentários, resumos, revisão, flashcards, simulados, cronograma e estatísticas de desempenho, destinada a médicos residentes, pediatras, outros profissionais de saúde e estudantes da área.</I>
      <I n="3.2">Não é curso, instituição de ensino, mentoria ou preceptoria. O uso não gera certificado, carga horária, pontuação para título de especialista nem validação acadêmica ou profissional.</I>
      <I n="3.3">O Ped Questões não tem vínculo com a Sociedade Brasileira de Pediatria (SBP), com bancas examinadoras, serviços de residência ou instituições de ensino. Nenhuma delas elaborou, revisou, aprovou, patrocina ou endossa o site. Nomes, siglas e marcas são citados só para indicar a qual prova um conteúdo se refere.</I>
      <I n="3.4">Percentual de acerto, posição em ranking ou simulado, cronograma e incidência de temas são ferramentas de estudo. Não são avaliação oficial nem previsão de resultado.</I></section>

    <section><h2>4. Limites do conteúdo e uso clínico</h2>
      <I n="4.1"><strong>Sem garantia de aprovação.</strong> O resultado em provas depende de muitos fatores. O site não promete aprovação, nota mínima ou classificação, nem afirma que o acervo basta, sozinho, para a preparação.</I>
      <I n="4.2"><strong>Apoio, não substituto.</strong> O conteúdo não substitui a bibliografia da prova, os editais, a formação médica, a residência, os protocolos do seu serviço nem o julgamento clínico. Para inscrição, programa, datas e critérios de correção, valem as informações oficiais das bancas.</I>
      <I n="4.3"><strong>Inteligência artificial e possibilidade de erro.</strong> O conteúdo com apoio de IA parte das obras indicadas em cada comentário ou resumo. Mesmo assim, pode trazer afirmações incorretas, desatualizadas ou incompletas. A citação de uma obra indica a base consultada, e não que cada frase esteja literalmente nela. Há também divergências legítimas entre autores, edições e serviços.</I>
      <I n="4.4"><strong>Revisão e relato.</strong> O acervo é corrigido aos poucos. A indicação de que um texto passou por revisão médica individual só aparece quando essa revisão existiu. Erros podem ser relatados na própria questão, na avaliação do comentário ou pelo <Canal/>.</I>
      <I n="4.5"><strong>Doses, calculadoras e vacinas.</strong> Doses, escores, curvas, calendários e resultados de calculadoras existem só para estudo. As calculadoras não são produto para saúde nem sistema de apoio à decisão clínica, podem conter erros e não passaram, uma a uma, por revisão médica. Não use nenhum desses recursos para diagnosticar, prescrever, vacinar ou decidir a conduta de uma criança. Quem calcula deve refazer a conta, conferir na fonte, na bula e no protocolo do serviço e analisar cada caso. A decisão clínica e a responsabilidade profissional por ela são do médico que atende. O aceite pedido antes do uso confirma que você leu este aviso.</I>
      <I n="4.6"><strong>Sem relação médico-paciente.</strong> O site não presta assistência, teleconsulta, diagnóstico ou prescrição. Quem tiver dúvida sobre a própria saúde ou a de uma criança deve procurar atendimento médico.</I></section>

    <section><h2>5. Origem do acervo e citação de fontes</h2>
      <I n="5.1"><strong>Provas já aplicadas.</strong> O acervo reúne questões de edições anteriores, com indicação da prova e, quando conhecidos, do ano e do gabarito da banca, para estudo e crítica. A titularidade desse material continua com as bancas e instituições, e os planos pagos não mudam isso.</I>
      <I n="5.2"><strong>Ped Questões Simulados.</strong> São questões escritas pelo Ped Questões a partir da bibliografia e do formato conhecido das provas. Não são oficiais, não foram feitas nem endossadas por banca e não reproduzem material sigiloso. Isso está indicado na tela.</I>
      <I n="5.3"><strong>Gabaritos.</strong> Pode haver erro de digitalização, figura ausente ou diferença para o gabarito definitivo, inclusive por anulação posterior. Quando a banca não divulgou o gabarito, a resposta aparece como provável ou provisória. Quando o comentário diverge do gabarito oficial, o site mantém a letra da banca e explica a divergência.</I>
      <I n="5.4"><strong>Citação de fontes.</strong> Obras citadas orientam o estudo e permitem a conferência. Trechos e figuras reproduzidos são pontuais, com indicação da fonte e na medida justificada pelo estudo, pela crítica ou pela explicação, nos termos do artigo 46 da Lei nº 9.610/1998.</I>
      <I n="5.5"><strong>Titular de direitos.</strong> Quem for titular de direitos sobre um conteúdo pode pedir a correção ou a retirada pelo <Canal/>, indicando a página e o direito. O pedido é analisado de boa-fé e em prazo razoável, e o conteúdo pode sair do ar durante a análise. Os créditos estão em <a href="#/creditos">Direitos autorais e fontes</a>.</I>
      <I n="5.6"><strong>Acervo dinâmico.</strong> Questões, gabaritos, comentários e outros materiais podem ser incluídos, corrigidos, reclassificados ou retirados. Nem o uso grátis nem a assinatura garantem a permanência de uma questão ou prova específica, ressalvada a cláusula 14.</I></section>

    <section><h2>6. Conta de usuário</h2>
      <I n="6.1">Criar a conta é grátis. Responder questões e guardar o estudo exige conta. As páginas informativas e estes textos podem ser lidos sem ela.</I>
      <I n="6.2">Ao se cadastrar, você declara que: (a) tem capacidade civil para contratar ou, se for menor de 18 anos, está assistido ou representado por seu responsável legal, que também aceita estes Termos e responde pela compra de planos; (b) as informações são verdadeiras; e (c) terá uma única conta, pessoal e intransferível.</I>
      <I n="6.3">Você é responsável por guardar sua senha e o acesso à conta Google usada no cadastro, e pelo que for feito na sua conta, salvo falha de segurança do site. Avise logo se notar uso não autorizado.</I>
      <I n="6.4">Para proteger a conta, ela fica aberta em um aparelho por vez. Ao entrar em outro aparelho ou navegador, a sessão anterior é encerrada, sem perda do progresso já sincronizado.</I></section>

    <section><h2>7. Acesso grátis e assinatura</h2>
      <I n="7.1">A conta grátis não exige cartão nem pagamento.{LIMITES?" Ela responde até "+GRATIS.questao+" questões e estuda até "+GRATIS.flashcard+" flashcards a cada 24 horas. As contas criadas antes da abertura das assinaturas seguem sem esse limite até "+LIVRE_ATE.texto+".":" Hoje ela não tem limite de questões. Quando as assinaturas abrirem, terá um limite a cada 24 horas, avisado antes a quem já tem conta."} A página de <a href="#/planos">Planos</a> mostra o que cada tipo de conta abre. Nenhuma mudança no acesso grátis reduz um período já pago.</I>
      <I n="7.2">A assinatura é opcional. Planos, preços, renovação, garantia de 7 dias, cancelamento e devolução estão nas <a href="#/condicoes-assinatura">Condições da Assinatura</a>, aceitas à parte antes de cada compra.</I>
      <I n="7.3">O site pode liberar recursos do plano a todos por um tempo, fazer promoções e dar cortesias. Isso não cria direito permanente para quem não assina e não reduz o que foi contratado por quem assina.</I></section>

    <section><h2>8. Propriedade intelectual e licença de uso</h2>
      <I n="8.1">O código próprio, o desenho das páginas, as ilustrações, os personagens, a marca “Ped Questões”, os textos originais e a organização do acervo pertencem ao Ped Questões ou a seu responsável e são protegidos pelas Leis nº 9.610/1998 e nº 9.279/1996, no que couber. Códigos e dados de terceiros seguem as licenças indicadas em <a href="#/creditos">Direitos autorais e fontes</a>.</I>
      <I n="8.2">Enquanto estes Termos forem cumpridos, você tem uma licença pessoal, limitada, não exclusiva e intransferível para usar o site e o acervo no seu próprio estudo, sem finalidade comercial. Para o assinante, ela abrange os recursos do plano pelo período pago.</I>
      <I n="8.3">Você pode citar uma questão ou um trecho curto em conversa de estudo, com a fonte, desde que isso não sirva para reproduzir ou substituir o acervo.</I></section>

    <section><h2>9. Regras de conduta e usos proibidos</h2>
      <I n="9.1">Use o site de boa-fé, para estudo próprio, respeitando a lei, estes Termos e as outras pessoas.</I>
      <I n="9.2">Sem autorização prévia e por escrito, é proibido: (a) compartilhar a conta ou usar conta alheia; (b) revender, alugar ou ceder o acesso; (c) copiar, publicar, distribuir ou vender parte relevante do acervo, inclusive por prints sistemáticos; (d) usar robôs, raspagem ou outro meio para coletar o acervo em massa ou contornar limites; (e) usar o acervo para criar banco de questões, curso ou produto para terceiros; (f) usar o conteúdo para treinar, ajustar ou avaliar sistemas de inteligência artificial; (g) tentar acessar dados de outras pessoas, áreas restritas ou a infraestrutura; (h) manipular ranking ou simulados, inclusive com contas falsas; (i) enviar conteúdo ilícito, ofensivo ou discriminatório; (j) passar-se por outra pessoa, instituição ou banca; e (k) remover avisos de autoria ou origem. O código aberto indicado nos créditos segue a licença própria.</I>
      <I n="9.3"><strong>Dados de pacientes.</strong> Não escreva nome, foto, exame ou qualquer dado que identifique um paciente em anotações, flashcards, relatos de erro ou mensagens ao suporte.</I>
      <I n="9.4">O descumprimento pode levar às medidas da cláusula 15, sem prejuízo da reparação dos danos, na forma da lei.</I></section>

    <section><h2>10. Ranking e áreas compartilhadas</h2>
      <I n="10.1"><strong>Ranking.</strong> A participação é opcional. O cadastro oferece participação com o primeiro nome, com um número se necessário. A opção vem marcada e pode ser desmarcada. A partir de cinco questões diferentes, você pode aparecer na lista. Para trocar o apelido, sair ou voltar, use <a href="#/minha-pagina/ranking">Minha página</a>. A turma vê o apelido escolhido, o total de questões diferentes respondidas e a posição, além dos emblemas e dos dias seguidos de estudo se você escolher mostrar. Quem não tem conta vê só as iniciais do apelido, o total e a posição. Nunca aparecem e-mail, respostas dadas ou percentual de acerto.</I>
      <I n="10.2"><strong>Apelidos.</strong> O apelido não pode ser ofensivo, discriminatório, enganoso, trazer dados de outra pessoa ou se passar por alguém. O Ped Questões pode recusar ou retirar apelidos que violem esta regra e tirar do ranking contas que o manipulem.</I>
      <I n="10.3"><strong>Como a turma respondeu.</strong> Essas estatísticas são exibidas só de forma agregada, a partir de 3 pessoas, sem identificar ninguém.</I></section>

    <section><h2>11. Conteúdo enviado por você</h2>
      <I n="11.1">Você continua titular do que escreve e responde por isso.</I>
      <I n="11.2"><strong>Conteúdo privado.</strong> Respostas, anotações, favoritas, flashcards próprios, cronograma e progresso não são exibidos a outros usuários, exceto nas formas da cláusula 10.</I>
      <I n="11.3"><strong>Relatos, avaliações e sugestões</strong> são usados para corrigir o acervo e melhorar o site, sem exibição pública. Você autoriza esse uso gratuito, sem que isso gere remuneração ou obrigação de adotar a sugestão.</I></section>

    <section><h2>12. Recursos em teste</h2>
      <I n="12.1">Recursos marcados como prévia ou em teste podem conter falhas, mudar de regra ou aparência, ser suspensos ou deixar de existir. Isso não altera preços nem limites em vigor. Se um recurso em teste tiver sido anunciado como parte do plano no momento da compra, sua retirada segue as Condições da Assinatura.</I></section>

    <section><h2>13. Disponibilidade e mudanças no serviço</h2>
      <I n="13.1">Trabalhamos para manter o site disponível, mas ele pode ficar fora do ar por manutenção, falha própria ou de fornecedores, ataques, falhas da internet ou ordem de autoridade. Para o assinante, vale a extensão do período prevista nas Condições da Assinatura.</I>
      <I n="13.2">O site pode criar, alterar, reorganizar ou retirar recursos. Mudanças que afetem o plano pago seguem as Condições da Assinatura e a cláusula 14.</I>
      <I n="13.3">Você pode baixar uma cópia dos seus dados de estudo em <a href="#/minha-pagina/dados">Minha página</a>.</I></section>

    <section><h2>14. Fim do serviço ou da venda de planos</h2>
      <I n="14.1">O Ped Questões pode encerrar o site, parar de vender planos, tornar todo o conteúdo gratuito ou retirar recurso essencial do plano pago. Você é avisado pelo e-mail da conta e no site, com pelo menos 30 dias de antecedência sempre que possível.</I>
      <I n="14.2">O assinante com período em vigor recebe de volta os dias que faltam, calculados dia a dia, como diz a cláusula 12 das <a href="#/condicoes-assinatura">Condições da Assinatura</a>.</I></section>

    <section><h2>15. Suspensão e encerramento da conta</h2>
      <I n="15.1"><strong>Por você.</strong> A conta pode ser excluída a qualquer momento em <a href="#/minha-pagina/dados">Minha página</a> ou pelo <a href="#/contato?assunto=exclusao-conta">pedido de exclusão</a>. Com uma assinatura no cartão que ainda renova, cancele antes a renovação na página de Planos.</I>
      <I n="15.2"><strong>Pelo Ped Questões.</strong> Podemos advertir, suspender ou encerrar uma conta em caso de fraude, risco à segurança, dados falsos ou descumprimento destes Termos, em especial da cláusula 9. A medida é proporcional ao fato e, salvo urgência de segurança ou fraude, vem depois de aviso por e-mail, com pelo menos 5 dias para você explicar ou corrigir.</I>
      <I n="15.3"><strong>Para o assinante.</strong> Se a conta for encerrada por descumprimento, a renovação é cancelada e os dias que faltam são devolvidos na forma das Condições da Assinatura, sem prejuízo da reparação dos danos comprovados, na forma da lei.</I></section>

    <section><h2>16. Responsabilidades e seus limites</h2>
      <I n="16.1">O Ped Questões responde, nos termos da lei, pelos danos que causar. Nada nestes Termos exclui ou reduz direitos que o Código de Defesa do Consumidor (Lei nº 8.078/1990) ou outra lei garanta e que não possam ser afastados por contrato.</I>
      <I n="16.2">Pela natureza educacional do site, não respondemos por: (a) decisões clínicas, acadêmicas ou profissionais tomadas com base no conteúdo, contra as ressalvas destes Termos; (b) resultado em provas, concursos ou seleções; (c) danos por culpa exclusiva do usuário ou de terceiros, como senha compartilhada; e (d) falhas de serviços que não fazem parte do site, como a internet, o aparelho ou o banco emissor do cartão.</I>
      <I n="16.3">Quando a contratação for feita por pessoa jurídica, ou fora de relação de consumo, a responsabilidade total do Ped Questões fica limitada ao valor pago nos 12 meses anteriores ao fato, ressalvados os casos de dolo.</I>
      <I n="16.4">O usuário responde, na forma da lei, pelos danos que causar ao violar estes Termos, a lei ou direitos de terceiros.</I>
      <I n="16.5">Nenhuma das partes responde por descumprimento causado por caso fortuito ou força maior (artigo 393 do Código Civil), mantida a devolução dos dias que faltam prevista na cláusula 14.</I></section>

    <section><h2>17. Privacidade e proteção de dados</h2>
      <I n="17.1">O tratamento dos seus dados segue a Lei nº 13.709/2018 (LGPD) e está descrito na página de <a href="#/privacidade">Privacidade</a>.</I></section>

    <section><h2>18. Comunicações e avisos</h2>
      <I n="18.1">Falamos com você pelo e-mail da conta ou por avisos no site. Mantenha o e-mail atualizado e confira também o spam. Para falar com a gente, use o <Canal/>.</I></section>

    <section><h2>19. Alterações destes Termos</h2>
      <I n="19.1">Estes Termos podem mudar para acompanhar o site, a lei ou as práticas do projeto. Cada versão traz data e número próprios. Mudanças relevantes são avisadas com antecedência razoável, por e-mail ou no site.</I>
      <I n="19.2">O que reduzir direitos do assinante ou aumentar seus deveres não vale para o período já pago, só a partir da renovação seguinte, salvo concordância expressa ou exigência legal.</I>
      <I n="19.3">Quem não concordar com a nova versão pode encerrar a conta e cancelar a renovação, sem custo, mantidas as regras de devolução.</I></section>

    <section><h2>20. Atendimento e solução amigável</h2>
      <I n="20.1">Dúvidas, reclamações e pedidos são recebidos pelo <Canal/>, com resposta em até 5 dias, como prevê o Decreto nº 7.962/2013.</I>
      <I n="20.2">Buscamos primeiro uma solução amigável. Isso não é condição para nenhum direito seu: você pode procurar, a qualquer tempo, o Procon e os outros órgãos de defesa do consumidor.</I></section>

    <section><h2>21. Lei aplicável e foro</h2>
      <I n="21.1">Estes Termos seguem as leis brasileiras, em especial o Código de Defesa do Consumidor, o Código Civil, o Marco Civil da Internet (Lei nº 12.965/2014), a LGPD e o Decreto nº 7.962/2013.</I>
      <I n="21.2">Para o consumidor, vale o foro do seu domicílio, sem prejuízo de outro que a lei permita. Fora das relações de consumo, vale o foro do domicílio do responsável pelo Ped Questões.</I></section>

    <section><h2>22. Disposições gerais</h2>
      <I n="22.1">Tolerar o descumprimento de uma cláusula não significa abrir mão dela. Se alguma for considerada inválida, as demais continuam valendo.</I>
      <I n="22.2">Você não pode ceder sua conta nem os direitos destes Termos. O Ped Questões pode passar a outro responsável, com aviso prévio, e ele assume todas as obrigações, inclusive as da cláusula 14.</I></section>

    <p className="condicoes-acoes"><a className="botao principal" href="#/treinar">Voltar a estudar</a> <a className="botao" href="#/privacidade">Privacidade</a> <a className="botao" href="#/condicoes-assinatura">Condições da Assinatura</a></p>
  </Documento>;
}
