import type {Contexto,Tipo,Versao} from "./cartas.ts"

/**
 * Os textos das cartas do Ped, a partir de _shared/cartas-versoes.ts do Orto, reescritos para Pediatria.
 * Regras: assunto de até 55 letras, sem emoji nem exclamação; no máximo um link; nenhum dado que o banco não tenha;
 * sem supor gênero, resultado de prova ou motivo da pausa; sem cobrança, urgência ou preço.
 */
const prova=(c:Contexto)=>c.falta!==null&&c.falta>1?`Faltam ${c.falta} dias para a sua prova.`:null
const acerto=(c:Contexto)=>c.acerto!==null?`No total, você acertou ${c.acerto}% das que têm gabarito.`:null
const ate=(c:Contexto)=>c.questoes?`Até aqui foram ${c.questoes}.`:null
const plano=(c:Contexto)=>c.p.acesso?.plano?"plano "+c.p.acesso.plano:"plano"
const renovar=(c:Contexto)=>c.vendas&&c.link("Ver como renovar","planos")
const guardado="Suas respostas, favoritas e anotações continuam guardadas na sua conta."

export const TEXTOS:Record<Tipo,Versao[]>={
 boas_vindas:[
  {id:"v1",assunto:()=>"Boas-vindas ao Ped Questões",corpo:c=>[
   "Sua conta está criada. O Ped Questões reúne questões de provas oficiais de Pediatria: TEP, residência, Revalida, concursos e título em Neonatologia.",
   "Um bom começo é responder cinco questões de um tema que você já atende. O que você errar entra na Revisão e volta depois, sem precisar anotar.",
   c.link("Responder as primeiras questões","treinar"),
   "Se tiver alguma dúvida sobre o site, responda este e-mail."]},
  {id:"v2",assunto:()=>"Por onde começar no Ped Questões",corpo:c=>[
   "Sua conta já está pronta. Três caminhos ajudam a escolher por onde entrar:",
   "• Questões: por prova ou por tema, com o que você errou guardado para rever.\n• Temas que mais caem: a lista dos assuntos mais cobrados.\n• Flashcards: revisão curta, para quando não dá tempo de uma questão inteira.",
   c.link("Ver os temas que mais caem","temas"),
   "Dúvidas ou problemas no site podem vir por aqui, é só responder."]},
  {id:"v3",assunto:()=>"Sua conta no Ped Questões está pronta",corpo:c=>[
   "Para conhecer o site, vale mais uma sessão curta do que olhar todas as páginas.",
   "Escolha a prova que você vai fazer, responda cinco questões e leia o comentário quando houver. Depois disso, o Desempenho e a Revisão já têm com o que trabalhar.",
   c.link("Escolher uma prova","treinar"),
   "Este endereço recebe respostas. Se algo não funcionar, conte para nós."]}],
 primeiras_10:[
  {id:"v1",assunto:()=>"Suas primeiras questões estão feitas",corpo:c=>[
   `Você já respondeu ${c.questoes} no Ped Questões. A partir daqui a Revisão começa a ser útil: o que você errou volta nos próximos dias.`,
   "Uma dica para as próximas: leia o comentário também quando acertar em dúvida. É comum a alternativa certa vir pelo motivo errado.",
   prova(c),c.link("Abrir a Revisão","revisao")]},
  {id:"v2",assunto:()=>"O que fazer depois das primeiras questões",corpo:c=>[
   `Com ${c.questoes} respondidas, já dá para escolher um rumo.`,
   "Se você tem prova marcada, comece pelos temas mais cobrados. Se está estudando sem data, siga pelo que aparece no seu serviço nesta semana: bronquiolite, icterícia, febre sem foco.",
   c.link("Ver os temas que mais caem","temas")]},
  {id:"v3",assunto:()=>"Um jeito de manter o ritmo",corpo:c=>[
   `Suas primeiras ${c.questoes} já estão no Desempenho.`,
   "Para manter o ritmo, um número pequeno e fixo costuma funcionar melhor do que um dia de maratona: dez questões, sempre no mesmo horário.",
   "Quando faltar tempo, faça só a Revisão do dia.",c.link("Continuar treinando","treinar")]}],
 nunca_comecou:[
  {id:"v1",assunto:()=>"Um começo de dez minutos",corpo:c=>[
   "Sua conta no Ped Questões ainda não tem nenhuma resposta guardada.",
   "Se quiser experimentar, reserve dez minutos: cinco questões de um tema que você conhece bem, pelo celular mesmo. É o bastante para saber se o site serve para você.",
   c.link("Responder cinco questões","treinar")]},
  {id:"v2",assunto:()=>"Comece pelo que mais cai",corpo:c=>[
   "Quando o tempo é curto, escolher o tema costuma atrasar mais do que estudar.",
   "A página Temas que mais caem mostra os assuntos mais cobrados e abre as questões de cada um. Escolha o primeiro que fizer sentido e responda algumas.",
   prova(c),c.link("Ver os temas que mais caem","temas")]},
  {id:"v3",assunto:()=>"Sua conta continua disponível",corpo:c=>[
   "Você criou a conta no Ped Questões e ainda não respondeu nenhuma questão com ela aberta.",
   "Se já estudou por aqui em outro aparelho, entre na conta nele também: as respostas passam a ficar guardadas e aparecem em todos.",
   "Se ainda não começou, três questões bastam para ver como funciona.",c.link("Abrir as questões","treinar")]},
  {id:"v4",assunto:()=>"Uma questão por vez",corpo:c=>[
   "Uma questão bem lida cabe em dois ou três minutos: enunciado, escolha e comentário.",
   "Entre um atendimento e outro, isso já é estudo. O site guarda onde você parou e separa o que vale rever.",
   c.link("Responder uma questão","treinar"),
   "Se alguma coisa impediu você de começar, responda este e-mail. Ajuda a melhorar o site."]}],
 comecou_parou:[
  {id:"v1",assunto:()=>"Seu treino está onde você deixou",corpo:c=>[
   `Faz ${c.dias(c.parada!)} desde a sua última sessão no Ped Questões. ${guardado}`,
   "Para retomar, não precisa refazer nada. A Revisão mostra primeiro o que você errou.",c.link("Retomar pela Revisão","revisao")]},
  {id:"v2",assunto:()=>"Dez questões para retomar",corpo:c=>[
   "Retomar fica mais fácil com um tamanho definido. Dez questões de um tema só levam cerca de vinte minutos.",
   prova(c),c.link("Escolher um tema","treinar"),
   "Se o site não ajudou como você esperava, conte o que faltou. É só responder."]},
  {id:"v3",assunto:()=>"Outro caminho para estudar no site",corpo:c=>[
   "Se responder questões não combinou com a sua semana, os flashcards são mais curtos e funcionam bem no celular.",
   "As respostas que você já deu continuam guardadas e as duas coisas andam juntas.",c.link("Abrir os flashcards","flashcards")]},
  {id:"v4",assunto:()=>"Um tema para esta semana",corpo:c=>[
   `Faz ${c.dias(c.parada!)} desde a sua última sessão. Se quiser voltar, escolha um tema só para esta semana e deixe o resto para depois.`,
   "Um bom critério é o que mais aparece nas provas.",c.link("Ver os temas que mais caem","temas")]}],
 pausa_3:[
  {id:"v1",assunto:()=>"Sua Revisão já tem o que rever",corpo:c=>[
   `Faz ${c.dias(c.parada!)} desde a sua última sessão. Nesse intervalo, a Revisão separou questões que você já respondeu e que vale ver de novo.`,
   "Uma passada curta mantém o que você já estudou.",c.link("Fazer a Revisão","revisao")]},
  {id:"v2",assunto:()=>"Uma sessão curta para hoje",corpo:c=>[
   `${ate(c)} Para continuar, dez questões já bastam por hoje.`,prova(c),
   "Se o plantão tomou a semana, comece pelas que você errou.",c.link("Abrir o Caderno de erros","erros")]},
  {id:"v3",assunto:()=>"De volta ao estudo, aos poucos",corpo:c=>[
   "Depois de alguns dias sem estudar, a primeira sessão rende mais com assunto conhecido.",
   "Comece pela Revisão, que traz o que você já viu, e só depois abra um tema novo.",acerto(c),c.link("Começar pela Revisão","revisao")]}],
 parado_7:[
  {id:"v1",assunto:()=>"Seu estudo continua guardado",corpo:c=>[
   `Sua última sessão foi há ${c.dias(c.parada!)}. ${guardado}`,ate(c),
   "Não é preciso recuperar os dias que passaram. Dez questões da Revisão já colocam você de volta no assunto.",c.link("Abrir a Revisão","revisao")]},
  {id:"v2",assunto:()=>"Um plano pequeno para voltar",corpo:c=>[
   "Uma sugestão para a primeira semana de volta: dez questões por dia, só de temas que você já viu.",
   "Na segunda semana, entre um tema novo. O ritmo volta antes da quantidade.",prova(c),c.link("Voltar a treinar","treinar")]},
  {id:"v3",so:c=>c.falta!==null&&c.falta>30,assunto:c=>`Faltam ${c.falta} dias para a sua prova`,corpo:c=>[
   `Pela data que está no seu cronograma, faltam ${c.falta} dias para a prova. Ainda dá para cobrir bastante coisa.`,
   "Se a data mudou, ajuste no cronograma. Se continua a mesma, comece pelos temas mais cobrados.",c.link("Ver os temas que mais caem","temas")]},
  {id:"v4",assunto:()=>"O que você errou ainda pode render",corpo:c=>[
   `Faz ${c.dias(c.parada!)} desde a sua última sessão. Se tiver pouco tempo, o Caderno de erros é o caminho mais direto: são as suas dúvidas, já separadas.`,
   "Responda de novo sem olhar o comentário e veja o que mudou.",c.link("Abrir o Caderno de erros","erros")]}],
 voltou:[
  {id:"v1",assunto:()=>"Bom ver você de volta ao estudo",corpo:c=>[
   "Você voltou a responder questões depois de um intervalo. O que já tinha feito continua guardado, sem precisar recomeçar.",ate(c),
   "Nos próximos dias, alterne: um pouco da Revisão, um pouco de tema novo.",c.link("Ver a Revisão de hoje","revisao")]},
  {id:"v2",assunto:()=>"Para o ritmo se firmar de novo",corpo:c=>[
   "Os primeiros dias depois de uma pausa pedem sessões curtas. Dez questões por dia, por uma semana, é um bom alvo.",prova(c),
   "O Caderno de erros mostra o que ainda gera dúvida.",c.link("Abrir o Caderno de erros","erros")]},
  {id:"v3",assunto:()=>"Uma ideia para esta semana",corpo:c=>[
   "Agora que você retomou o estudo, vale conferir no Desempenho quais temas ficaram para trás.",
   "Escolha um e fique nele até o fim da semana.",c.link("Abrir o Desempenho","desempenho")]}],
 marco:[
  {id:"v1",assunto:c=>`Você passou de ${c.n(+c.ref)} questões`,corpo:c=>[
   `Você passou de ${c.n(+c.ref)} questões diferentes respondidas no Ped Questões. Parabéns pela constância.`,acerto(c),
   +c.ref<=250?"Com esse tanto, o Desempenho já mostra diferenças entre os temas. É um bom momento para ver onde insistir."
    :"Nesse ponto, rever costuma render mais do que somar questões novas. Separe parte da semana para os seus erros.",
   +c.ref<=250?c.link("Ver o Desempenho","desempenho"):c.link("Abrir o Caderno de erros","erros")]},
  {id:"v2",assunto:c=>`${c.n(+c.ref)} questões respondidas`,corpo:c=>[
   `${c.n(+c.ref)} questões diferentes: cada uma foi um enunciado lido, uma decisão e uma conferência. Parabéns.`,
   "Para aproveitar o que já foi feito, passe pela Revisão antes de abrir um tema novo.",c.link("Fazer a Revisão","revisao")]},
  {id:"v3",assunto:c=>`Um marco no seu estudo: ${c.n(+c.ref)} questões`,corpo:c=>[
   `Suas respostas chegaram a ${c.n(+c.ref)} questões diferentes. A página de Conquistas reúne os emblemas que você já ganhou.`,acerto(c),
   "Se quiser comparar o ritmo com o de outras pessoas, a participação no ranking é opcional e usa o apelido que você escolher.",c.link("Ver as Conquistas","conquistas")]}],
 cronograma_pronto:[
  {id:"v1",assunto:()=>"Seu cronograma está montado",corpo:c=>[
   "Seu cronograma está salvo na conta e mostra o que estudar em cada dia.",prova(c),
   "Se uma semana apertar, ajuste os dias de folga. O plano se reorganiza com o tempo que você tem.",c.link("Abrir o cronograma","cronograma")]},
  {id:"v2",assunto:()=>"Como usar o cronograma no dia a dia",corpo:c=>[
   "Com o cronograma montado, três hábitos ajudam:",
   "• Abrir a lista do dia antes de escolher qualquer outra coisa.\n• Fazer a Revisão quando sobrar tempo, em vez de adiantar o dia seguinte.\n• Mudar as folgas quando a escala de plantão mudar.",
   c.link("Ver a lista de hoje","cronograma")]},
  {id:"v3",assunto:()=>"O plano serve para tirar decisões",corpo:c=>[
   "O melhor do cronograma é não precisar decidir o que estudar depois de um dia cheio: a lista já está lá.",prova(c),
   "Ele pode ser refeito quando você quiser, sem perder as respostas já dadas.",c.link("Abrir o cronograma","cronograma")]}],
 reta_final:[
  {id:"v1",assunto:c=>`Faltam ${c.falta} dias para a sua prova`,corpo:c=>[
   `Faltam ${c.falta} dias. Nesta fase, vale trocar parte das questões novas pela revisão do que você errou.`,
   "Responda sem consultar e só depois abra o comentário, inclusive das alternativas que você descartou.",c.link("Abrir o Caderno de erros","erros")]},
  {id:"v2",assunto:()=>"Rever o raciocínio antes da prova",corpo:c=>[
   prova(c),"Além dos erros, olhe para os acertos que vieram com dúvida. Tente explicar a escolha antes de ler o comentário e compare.",
   "Uma dúvida resolvida agora é uma a menos no dia.",c.link("Fazer a Revisão","revisao")]},
  {id:"v3",assunto:()=>"Treinar o tempo de prova",corpo:c=>[
   prova(c),"Além do conteúdo, treine o tempo. Faça uma prova anterior inteira, com hora marcada, e anote em que tipo de questão você demora mais.",
   c.link("Escolher uma prova anterior","treinar/provas")]},
  {id:"v4",assunto:()=>"Um recorte para os próximos dias",corpo:c=>[
   prova(c),"Se o tempo está curto, escolha poucos temas entre os mais cobrados e feche um por vez: dez questões, os comentários e uma volta nos erros no dia seguinte.",
   c.link("Ver os temas que mais caem","temas")]}],
 vespera:[
  {id:"v1",assunto:()=>"Sua prova é amanhã",corpo:()=>[
   "Pela data do seu cronograma, a prova é amanhã. Hoje não é dia de matéria nova.",
   "Se quiser rever alguma coisa, fique nos seus próprios destaques por pouco tempo. Depois, separe documento e caneta, confira o local e durma cedo.","Boa prova."]},
  {id:"v2",assunto:()=>"Para a véspera da prova",corpo:c=>[
   "Amanhã é dia de prova. A sensação de que falta estudar alguma coisa é comum na véspera e quase nunca diz a verdade.",ate(c),
   "Na hora, se uma questão travar, marque, siga em frente e volte no fim.","Boa prova."]},
  {id:"v3",assunto:()=>"Hoje, o melhor estudo é descansar",corpo:()=>[
   "Sua prova está marcada para amanhã. O que você estudou até aqui já está com você, e uma noite de sono ajuda mais do que outro capítulo.",
   "Confira o horário, o endereço e o documento. O resto fica para amanhã.","Boa prova."]}],
 depois_prova:[
  {id:"v1",assunto:()=>"Como foi a prova?",corpo:()=>[
   "Pela data do seu cronograma, a sua prova já passou.",
   "Se quiser contar, gostaríamos de saber quais temas apareceram e o que fez falta na preparação. É só responder este e-mail, sem esperar o resultado."]},
  {id:"v2",assunto:()=>"O que você achou da prova?",corpo:()=>[
   "A data de prova que está no seu cronograma já passou. O que você achou do nível das questões e do tempo?",
   "Seu relato ajuda a decidir o que melhorar no site. Pode responder por aqui, quando puder."]},
  {id:"v3",assunto:()=>"Uma pergunta depois da prova",corpo:c=>[
   "Se a prova aconteceu na data do seu cronograma, esta é uma boa hora para anotar o que você lembrar dela.",
   guardado,"Se vier outra prova pela frente, é só trocar a data no cronograma.",c.link("Abrir o cronograma","cronograma")]}],
 pix_3:[
  {id:"v1",assunto:c=>"Seu acesso vai até "+c.fim,corpo:c=>[
   `O seu ${plano(c)}, pago no Pix, vai até ${c.fim}. O Pix não renova sozinho, por isso o aviso.`,
   c.vendas&&"Se quiser continuar, dá para renovar agora sem perder os dias que faltam: o período novo começa quando este termina.",
   "Se preferir não renovar, suas respostas continuam guardadas na conta.",renovar(c)]},
  {id:"v2",assunto:()=>"O período do seu Pix está perto do fim",corpo:c=>[
   `O período que você pagou no Pix termina em ${c.fim}.`,
   c.vendas&&"A renovação é opcional e pode ser feita antes da data: os dias restantes continuam valendo.",
   "Nada do que você estudou se perde quando o período termina.",renovar(c)]}],
 pix_hoje:[
  {id:"v1",assunto:()=>"Seu acesso vai até hoje",corpo:c=>[
   `Hoje, ${c.fim}, termina o período do seu ${plano(c)} pago no Pix.`,
   c.vendas&&"Renovando hoje, o acesso segue sem intervalo. Se renovar depois, o período começa no dia do pagamento.",
   "Suas respostas e anotações continuam guardadas de qualquer forma.",renovar(c)]},
  {id:"v2",assunto:()=>"Último dia do período pago no Pix",corpo:c=>[
   `O acesso que você pagou no Pix vai até hoje, ${c.fim}.`,
   "O Pix não faz cobrança automática: se você não renovar, nada será cobrado e a conta continua aberta, com o seu histórico.",renovar(c)]}],
 acesso_terminou:[
  {id:"v1",assunto:()=>"Seu histórico continua na sua conta",corpo:c=>[
   `O período do seu ${plano(c)} terminou em ${c.fim}. ${guardado}`,ate(c),
   "Agradecemos pelo tempo que você estudou com a gente. A conta continua aberta.",
   c.convida?c.link("Ver os planos","planos"):c.link("Abrir minha conta","minha-pagina")]},
  {id:"v2",assunto:()=>"O que continua com você no Ped Questões",corpo:c=>[
   `O seu acesso de assinante terminou em ${c.fim}. O Caderno de erros, as favoritas e o Desempenho continuam na sua conta.`,
   "Se alguma coisa no site não funcionou como você esperava, responda contando. Isso ajuda a corrigir.",
   c.convida?c.link("Ver os planos","planos"):c.link("Abrir o Desempenho","desempenho")]},
  {id:"v3",assunto:()=>"Agradecemos por ter estudado com a gente",corpo:c=>[
   `O período pago terminou em ${c.fim} e nenhuma cobrança nova será feita.`,ate(c),
   "Você pode continuar usando a conta, com tudo o que já respondeu.",
   c.convida?c.link("Ver os planos","planos"):c.link("Continuar treinando","treinar")]}],
 relatorio:[
  {id:"v1",assunto:c=>"Seu estudo em "+c.mes,corpo:c=>[
   `Em ${c.mes} você respondeu ${c.n(c.p.mes.respostas)} questões, em ${c.dias(c.p.mes.dias)} de estudo${c.acertoMes!==null?`, com ${c.acertoMes}% de acerto`:""}.`,
   c.p.mes.antes>=10&&c.p.mes.respostas>c.p.mes.antes&&`Foram mais do que no mês anterior, quando você respondeu ${c.n(c.p.mes.antes)}.`,
   "O Desempenho mostra a divisão por tema e ajuda a escolher o que entra neste mês.",c.link("Ver o Desempenho","desempenho")]},
  {id:"v2",assunto:c=>"Resumo de "+c.mes+" no Ped Questões",corpo:c=>[
   `Seu resumo de ${c.mes}:`,
   [`• ${c.n(c.p.mes.respostas)} respostas`,`• ${c.dias(c.p.mes.dias)} com estudo`,c.acertoMes!==null&&`• ${c.acertoMes}% de acerto`].filter(Boolean).join("\n"),
   "Para este mês, uma ideia: escolha um dos temas em que você mais errou e volte a ele uma vez por semana.",c.link("Abrir o Caderno de erros","erros")]},
  {id:"v3",assunto:c=>"Como foi "+c.mes+" para o seu estudo",corpo:c=>[
   `Você estudou em ${c.dias(c.p.mes.dias)} de ${c.mes} e respondeu ${c.n(c.p.mes.respostas)} questões.`,
   c.acertoMes!==null&&`Nas que têm gabarito, o acerto foi de ${c.acertoMes}%.`,prova(c),
   "Uma passada na Revisão ajuda a começar o mês com o que já foi visto.",c.link("Fazer a Revisão","revisao")]}],
 simulado_lembrete:[
  {id:"v1",assunto:()=>"Sua inscrição no Simulado Nacional",corpo:c=>[
   `Você se inscreveu em "${c.p.simulado!.titulo}". ${quando(c)}`,
   "Reserve um horário sem interrupções e, se puder, faça de uma vez, como no dia da prova.",c.link("Abrir o Simulado Nacional","simulado-nacional")]},
  {id:"v2",assunto:()=>"Um horário para o Simulado Nacional",corpo:c=>[
   `Um lembrete do simulado em que você se inscreveu, "${c.p.simulado!.titulo}". ${quando(c)}`,
   "Marque na escala da semana, com hora para começar. Prova feita inteira mostra melhor onde o tempo aperta.",c.link("Ver o simulado","simulado-nacional")]}],
 simulado_resultado:[
  {id:"v1",assunto:()=>"O Simulado Nacional fechou",corpo:c=>[
   `A edição "${c.p.simulado!.titulo}" fechou. Agradecemos por ter participado.`,resultado(c),
   "O melhor uso agora é a correção: leia primeiro as questões em que você teve dúvida, mesmo as que acertou.",c.link("Ver a correção","simulado-nacional")]},
  {id:"v2",assunto:()=>"Depois do simulado, a correção",corpo:c=>[
   `"${c.p.simulado!.titulo}" terminou e a sua prova está corrigida.`,resultado(c),
   "Separe cinco questões por dia para rever. Em poucos dias a prova inteira vira estudo.",c.link("Abrir o simulado","simulado-nacional")]}],
 convite:[
  {id:"v1",assunto:()=>"O que a assinatura acrescenta",corpo:c=>[
   `Você já respondeu ${c.questoes} no Ped Questões e pediu para receber novidades, por isso este convite.`,
   "A assinatura acrescenta os resumos inteiros, a lista completa dos temas que mais caem, o cronograma até a prova e questões sem limite.",
   "Se o que você usa hoje já atende, não precisa mudar nada.",c.link("Comparar os planos","planos")]},
  {id:"v2",assunto:()=>"Um convite do Ped Questões",corpo:c=>[
   `Até aqui foram ${c.questoes}. Se quiser ir além delas, a assinatura junta questões, resumos e cronograma no mesmo plano de estudo.`,prova(c),
   "A página de Planos mostra o que muda em relação à conta grátis. Depois de assinar, você tem 7 dias para desistir e receber de volta.",c.link("Ver os planos","planos")]}]
}
function quando(c:Contexto){
 const s=c.p.simulado!,d=(x:string)=>new Date(x).toLocaleString("pt-BR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"})
 return Date.parse(s.abre)>c.agora.getTime()?`Ele abre em ${d(s.abre)} e fecha em ${d(s.fecha)}, no horário de Brasília.`:`Ele fecha em ${d(s.fecha)}, no horário de Brasília.`
}
function resultado(c:Contexto){
 const {acertos,total}=c.p.simulado!
 return acertos!==null&&total&&acertos/total>=.5?`Você acertou ${acertos} de ${total}.`:null
}
