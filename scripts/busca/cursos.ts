import {maisDeQuestoes} from "../../src/totalQuestoes.ts";

/**
 * Páginas para quem procura "curso" ou "aula" (Tales, 24/12/2026), no modelo de curso-ortopedia-r1 e
 * curso-preparatorio-teot do Orto (scripts/gerar_paginas_destino.py). Cada uma responde a uma busca diferente.
 * O Ped não tem videoaula nem turma com calendário, e a página diz isso logo no começo. Nenhum curso é citado ou comparado.
 */
type Ajuda={a:(caminho:string,rotulo:string)=>string;app:(rota:string,rotulo:string)=>string;tema:(s:string)=>string;
  lista:(itens:string[],classe?:string)=>string;tabela:(titulos:string[],linhas:string[][])=>string;
  /** Os assuntos que mais aparecem no grupo de provas, já em lista numerada. */
  caiu:(grupo:"tep"|"r1"|"r4",quantos:number)=>string;
  /** Todos os resumos, separados por área. */
  resumos:()=>string};
type Curso={caminho:string;nome:string;titulo:string;descricao:string;h1:string;corpo:(h:Ajuda)=>string;perguntas:[string,string][]};

const NAO_E_AULA="<p class=\"aviso\"><strong>O que o Ped Questões é.</strong> Uma plataforma de estudo por questões, resumos e revisão. Não tem videoaula nem turma com calendário. Você pode estudar só por aqui, com os livros ao lado, ou usar junto com o curso que já faz.</p>";
const SBP='<a href="https://www.sbp.com.br/concursos-de-titulos/" rel="noopener">página de títulos da SBP</a>';
const passos=(l:string[])=>`<ol class="lista-busca">${l.map(x=>`<li>${x}</li>`).join("")}</ol>`;

export const cursos:Curso[]=[
  {caminho:"curso-de-pediatria/",nome:"Curso de pediatria: como escolher",
    titulo:"Curso de pediatria online: como escolher para a sua prova",
    descricao:"Curso de pediatria para residência, R1, R4 ou prova de título (TEP): o que cada fase pede, o que perguntar antes de pagar e como treinar com questões.",
    h1:"Curso de pediatria: como escolher para a sua fase",
    corpo:h=>`<p>Quem busca um curso de pediatria pode estar em momentos bem diferentes: o interno que vai prestar residência, o residente que acabou de entrar, quem quer uma especialidade pediátrica e quem vai fazer a prova de título. O melhor curso muda em cada caso.</p>`
      +NAO_E_AULA
      +"<h2>Comece pela sua fase</h2>"+h.tabela(["Você está em","O que precisa","Veja"],[
        ["Internato ou recém-formado","Pediatria das provas de acesso direto",h.a("curso-residencia-pediatria/","Curso para residência em pediatria")],
        ["Primeiro ano de residência","Base de plantão e hábito de estudo",h.a("curso-pediatria-r1/","Curso de pediatria para o R1")],
        ["R1, R2 ou R3, pensando no título","Preparação ao longo da residência",h.a("tep-seriado/","TEP seriado")],
        ["Fim da residência ou pediatra sem título","Preparação para a prova de título",h.a("curso-preparatorio-tep/","Curso preparatório para o TEP")],
        ["Pediatra que quer uma especialidade","Provas de R4, também chamadas de R+",h.a("residencia-r4-pediatria/","R4 de pediatria")]])
      +"<h2>O que perguntar antes de pagar um curso</h2>"+h.lista([
        "<strong>Para qual prova ele foi feito?</strong> Acesso direto, R4 e título cobram a pediatria de formas diferentes.",
        "<strong>Segue o edital e a bibliografia do ano?</strong> Compare o programa do curso com o edital vigente.",
        "<strong>Cabe na sua escala?</strong> Some as horas de aula da semana e veja o que sobra para questões e revisão.",
        "<strong>As questões são de provas reais?</strong> Procure a banca, o ano e o gabarito oficial em cada uma.",
        "<strong>Por quanto tempo vale o acesso?</strong> Confira também o cancelamento e a devolução.",
        "<strong>Dá para experimentar?</strong> Estude um tema pelo material e resolva questões dele sem consulta.",
        "<strong>Promete aprovação?</strong> Nenhum material garante resultado."])
      +"<h2>Aula, livro, questão ou revisão?</h2>"+h.tabela(["Recurso","Para que serve","O que não resolve sozinho"],[
        ["Aulas","Organizar a teoria de um tema novo.","Mostrar se você acerta na prova."],
        ["Livros e consensos","São a fonte.","Dizer o que priorizar com pouco tempo."],
        [h.a("banco-de-questoes-de-pediatria/","Banco de questões"),"Treinar a decisão e achar as lacunas.","Ensinar um tema do zero sem leitura."],
        [h.a("resumos/","Resumos"),"Ler o essencial de um assunto antes de treinar.","Substituir o livro na dúvida difícil."],
        [h.a("flashcards-de-pediatria/","Flashcards"),"Guardar marcos, critérios e valores.","Treinar o raciocínio do caso clínico."]])
      +`<h2>O que há no Ped Questões</h2><p>São ${maisDeQuestoes} de pediatria, com resumos, flashcards, simulados, calculadoras, caderno de erros e cronograma até a prova.</p>`+h.app("treinar","Experimentar agora")+h.app("planos","Ver os planos"),
    perguntas:[["O Ped Questões é um curso de pediatria?","Não no formato de aulas com turma. É uma plataforma de estudo por questões, resumos e revisão, que funciona sozinha ou junto com um curso."],
      ["Dá para estudar pediatria sem curso?","Há quem se prepare com livros, provas anteriores e um cronograma. Quem tem dificuldade de organizar a teoria costuma aproveitar melhor as aulas. Nos dois casos, é preciso treinar com questões."],
      ["Posso usar de graça?","Sim. A conta grátis libera questões e flashcards todos os dias, com um limite. A página de planos mostra o que muda na assinatura."]]},

  {caminho:"curso-pediatria-r1/",nome:"Curso de pediatria para o R1",
    titulo:"Curso de pediatria R1: como estudar no primeiro ano",
    descricao:"Entrou no R1 de pediatria? Um roteiro para estudar entre plantões: por onde começar, uma semana possível e questões, resumos e revisão por tema.",
    h1:"Curso de pediatria para o R1: um roteiro para o primeiro ano",
    corpo:h=>`<p>Este roteiro é para quem começou, ou vai começar, a residência em Pediatria. Se você ainda vai prestar a prova para entrar, veja ${h.a("curso-residencia-pediatria/","o curso para residência em pediatria")}.</p>`
      +NAO_E_AULA
      +"<h2>O que o R1 precisa resolver primeiro</h2>"+h.lista([
        "<strong>Uma rotina curta.</strong> Um bloco pequeno que sobrevive à semana de plantão rende mais do que um plano que para no terceiro dia.",
        "<strong>A base do plantão.</strong> Alojamento conjunto, sala de parto, enfermaria e pronto-socorro cobram temas diferentes desde o começo.",
        "<strong>Um jeito de medir.</strong> Questões por assunto mostram o que você já consegue usar."])
      +"<h2>Por onde começar, conforme o estágio</h2>"+h.tabela(["Estágio","Assuntos para treinar"],[
        ["Sala de parto e alojamento conjunto",["Reanimação neonatal","Icterícia neonatal","Aleitamento materno","Triagem neonatal"].map(h.tema).join(", ")],
        ["Pronto-socorro",["Bronquiolite","Asma","Diarreia e desidratação","Convulsões e epilepsias","Choque e sepse"].map(h.tema).join(", ")],
        ["Enfermaria",["Pneumonia","Infecção urinária","Meningites","Síndromes glomerulares"].map(h.tema).join(", ")],
        ["Ambulatório",["Vacinação e imunobiológicos","Crescimento e baixa estatura","Desenvolvimento neuropsicomotor","Anemia ferropriva"].map(h.tema).join(", ")]])
      +"<h2>Uma semana possível</h2>"+h.tabela(["Dia","O que fazer"],[
        ["Plantão","Um bloco curto de questões do estágio ou só os flashcards do dia."],
        ["Dia comum","O resumo de um tema e um bloco de questões dele."],
        ["Folga","Um bloco maior e misturado, com assuntos fora do estágio."],
        ["Fim da semana","Refazer as questões erradas sem olhar o gabarito."]])
      +"<p>É um exemplo. O tamanho dos blocos depende da sua escala.</p>"
      +h.app("treinar","Treinar por assunto")+h.app("resumos","Abrir os resumos")
      +`<h2>O título já conta no R1</h2><p>A SBP tem uma avaliação seriada para residentes, com uma prova em cada ano da residência. Quem quer seguir por essa via precisa começar no R1. ${h.a("tep-seriado/","Veja como funciona o TEP seriado")}.</p>`
      +"<h2>Erros comuns no primeiro ano</h2>"+h.lista(["Estudar só o estágio do mês e deixar o resto para o R3.","Fazer muitas questões e não voltar às que errou.","Olhar só a porcentagem de acerto, sem ver em quais temas ela cai.","Guardar as provas anteriores para o fim da residência."]),
    perguntas:[["Vale fazer questões já no R1?","Vale, em blocos pequenos e por assunto. No começo, o objetivo é descobrir o que estudar e fixar o que você viu na semana."],
      ["R1 de pediatria e prova de R1 são a mesma coisa?","As pessoas usam o mesmo nome para duas coisas: a prova de acesso direto, para entrar na residência, e o primeiro ano da residência. Esta página trata do primeiro ano."],
      ["Quanto tempo por dia dá para estudar?","Depende do serviço. Um bloco curto em dia de plantão e um maior na folga costumam funcionar melhor do que uma meta fixa."]]},

  {caminho:"curso-residencia-pediatria/",nome:"Curso para residência em pediatria",
    titulo:"Curso para residência em pediatria: da prova ao R3",
    descricao:"Curso de residência em pediatria: como estudar para a prova de acesso direto e o que priorizar no R1, no R2 e no R3, com questões e gabarito.",
    h1:"Curso para residência em pediatria: da prova de acesso ao R3",
    corpo:h=>`<p>A busca por um curso de residência em pediatria costuma ter dois sentidos: passar na prova para entrar ou estudar bem durante os três anos. Esta página cobre os dois.</p>`
      +NAO_E_AULA
      +`<h2>Para passar na prova de residência</h2><p>Na prova de acesso direto, a pediatria divide o caderno com as outras grandes áreas. O Ped Questões separa só a pediatria dessas provas, com o gabarito da banca. Para clínica, cirurgia, ginecologia e preventiva você vai precisar de outro material.</p>`
      +passos([`Faça um bloco de questões das provas de ${h.a("residencia-r1-pediatria/","acesso direto")} para descobrir o seu ponto de partida.`,
        "Escolha os assuntos com mais erros e leia o resumo de cada um.","Treine o mesmo assunto de novo, em outro dia.","Perto da prova, responda cadernos inteiros da instituição que você vai prestar."])
      +"<h3>Assuntos de pediatria que mais aparecem no acesso direto</h3>"+h.caiu("r1",12)
      +h.app("treinar?prova=externa&categoria=r1","Treinar para o R1")
      +"<h2>Durante a residência, ano a ano</h2>"+h.tabela(["Ano","Prioridade","Por onde ir"],[
        ["R1","Criar o hábito e estudar junto com o estágio.",h.a("curso-pediatria-r1/","Roteiro do R1")],
        ["R2","Cobrir as áreas que o serviço mostra pouco e manter a revisão.",h.a("questoes/","Questões por tema")],
        ["R3","Provas inteiras, com tempo marcado, para o título ou para o R4.",h.a("curso-preparatorio-tep/","Preparatório para o TEP")+" e "+h.a("residencia-r4-pediatria/","provas de R4")]])
      +`<p>Quem faz a ${h.a("tep-seriado/","avaliação seriada do TEP")} tem uma prova em cada um desses anos.</p>`,
    perguntas:[["O acervo tem as outras matérias da prova de residência?","Não. Das provas de acesso direto entram só as questões de pediatria."],
      ["Quanto dura a residência em Pediatria?","O programa atual tem três anos: R1, R2 e R3. Depois dele, quem quer uma área de atuação presta a prova de R4."],
      ["As questões de residência são comentadas?","As do TEP já têm comentário na maior parte. As das outras bancas trazem o gabarito oficial, e os comentários ainda estão sendo escritos."]]},

  {caminho:"curso-preparatorio-tep/",nome:"Curso preparatório para o TEP",
    titulo:"Curso de pediatria para a prova de título (TEP)",
    descricao:"Curso preparatório para o TEP, a prova de título em Pediatria: o que avaliar, como montar a preparação e como treinar com provas anteriores.",
    h1:"Curso de pediatria para a prova de título (TEP)",
    corpo:h=>`<p>O TEP é o exame da Sociedade Brasileira de Pediatria para o Título de Especialista em Pediatria. Em 2026, o edital previu uma prova teórica e uma teórico-prática, no mesmo dia e pela internet. O formato e os requisitos mudam: confira o edital do ano na ${SBP}.</p>`
      +NAO_E_AULA
      +"<h2>Uma preparação em quatro etapas</h2>"+passos([
        `<strong>Diagnóstico.</strong> Responda uma ${h.a("tep/","prova anterior do TEP")} inteira e veja em que áreas você erra.`,
        `<strong>Base.</strong> Estude na ordem ${h.a("temas/","dos temas que mais caem")}: resumo, questões do tema e leitura do comentário.`,
        "<strong>Revisão.</strong> Volte às questões erradas em outro dia e mantenha os flashcards em dia.",
        `<strong>Reta final.</strong> Faça provas e ${h.a("simulado-tep/","simulados")} com tempo marcado e revise só o que ainda falha.`])
      +h.app("treinar?prova=objetiva","Treinar com o TEP")+h.app("cronograma","Montar o cronograma")
      +"<h2>Os assuntos que mais apareceram no TEP</h2>"+h.caiu("tep",15)
      +"<h2>Se você vai fazer um curso preparatório</h2>"+h.lista([
        "Confira se ele é para o título. Preparação para acesso direto e para R4 tem outro foco.",
        "Veja se a bibliografia é a do edital do ano.","Use as provas anteriores do mesmo tema logo depois de cada aula.",
        "Reserve um dia da semana para misturar assuntos: a prova não avisa o tema antes da questão."])
      +"<h2>Guias para continuar</h2>"+h.lista([h.a("blog/como-estudar-para-o-tep-por-questoes/","Como estudar para o TEP por questões"),h.a("blog/cronograma-de-estudos-para-o-tep/","Cronograma para o TEP em semanas de plantão"),h.a("blog/caderno-de-erros-tep/","Como revisar o caderno de erros"),h.a("tep-seriado/","TEP seriado, para quem está na residência")]),
    perguntas:[["Qual é o melhor curso para o TEP?","Não existe um que sirva para todos, e o Ped Questões não compara cursos. Prefira o que segue o edital do ano, cabe na sua escala e deixa tempo para treinar e revisar."],
      ["Banco de questões substitui o curso preparatório?","Depende de como você aprende. As questões mostram o que falta e treinam a prova. Um tema novo pede leitura ou aula antes."],
      ["O Ped Questões tem vínculo com a SBP?","Não. As provas anteriores são oficiais, com o gabarito da banca. Os simulados são questões próprias e aparecem identificados."]]},

  {caminho:"tep-seriado/",nome:"TEP seriado",
    titulo:"TEP seriado: como funciona no R1, no R2 e no R3",
    descricao:"TEP seriado, a avaliação da SBP para residentes de Pediatria: uma prova por ano, no R1, R2 e R3, pontuação mínima e como estudar em cada etapa.",
    h1:"TEP seriado: a avaliação no R1, no R2 e no R3",
    corpo:h=>`<p>O TEP seriado é o caminho para o Título de Especialista em Pediatria feito durante a residência, com uma avaliação por ano. Nos editais de 2026, a SBP chama as etapas do R1 e do R2 de Teste de Progresso para o Título de Especialista em Pediatria.</p>`
      +"<h2>As regras no edital de 2026 para o R1</h2>"+h.lista([
        "<strong>Quem pode fazer:</strong> médicos inscritos em residência de Pediatria reconhecida pela CNRM/MEC, com duração de três anos.",
        "<strong>Etapas:</strong> três avaliações, no R1, no R2 e no R3.",
        "<strong>Mínimo por etapa:</strong> 50 pontos. Quem fica abaixo ou falta a uma delas não segue para a próxima.",
        "<strong>Mínimo na soma:</strong> 180 pontos nas três avaliações.",
        "<strong>Quem é eliminado:</strong> pode fazer o exame tradicional ao terminar a residência, conforme os requisitos do edital.",
        "<strong>Prova do R1 em 2026:</strong> teórica, pela internet."])
      +`<p>Fonte: <a href="https://www.sbp.com.br/wp-content/uploads/2026/03/TESTE-DE-PROGRESSO-TEP-R1.pdf" rel="noopener">edital do Teste de Progresso, Ciclo 12, R1, 2026</a>. As regras podem mudar a cada ciclo. Confira o edital do seu ano na ${SBP}.</p>`
      +"<h2>Como estudar em cada etapa</h2>"+h.tabela(["Etapa","Sugestão de estudo"],[
        ["R1","Os temas do estágio, em blocos curtos, e os assuntos que mais caem no TEP."],
        ["R2","As áreas que ficaram de fora no primeiro ano e a revisão dos erros antigos."],
        ["R3","Provas inteiras com tempo marcado, simulados e revisão do que ainda falha."]])
      +`<p>Essa divisão é uma sugestão nossa. O programa oficial está no edital. O acervo do Ped Questões tem as provas do TEP tradicional, que servem para treinar os mesmos assuntos.</p>`
      +h.app("treinar?prova=objetiva","Treinar com provas do TEP")
      +"<h2>Para começar pelos assuntos mais cobrados</h2>"+h.caiu("tep",12)
      +"<h2>Veja também</h2>"+h.lista([h.a("curso-pediatria-r1/","Roteiro de estudo para o R1"),h.a("curso-preparatorio-tep/","Curso de pediatria para a prova de título")]),
    perguntas:[["Posso entrar no TEP seriado no R2?","Pelo edital de 2026, quem não participa de uma das avaliações é eliminado. Por isso o caminho começa no R1. Confira o edital do seu ciclo."],
      ["O TEP seriado dá o mesmo título?","Sim. O edital trata do Título de Especialista em Pediatria concedido pela SBP e pela AMB."],
      ["O Ped Questões tem provas do TEP seriado?","O acervo reúne as provas do TEP tradicional. As páginas de cada prova mostram o ano e o gabarito."]]},

  {caminho:"aulas-de-pediatria/",nome:"Aulas de pediatria para residência",
    titulo:"Aulas de pediatria para residência: estude por tema",
    descricao:"Procura aula de pediatria para a residência ou o TEP? Resumos por assunto, questões com gabarito e um jeito de aproveitar melhor cada aula.",
    h1:"Aulas de pediatria para a residência: estude cada tema de forma ativa",
    corpo:h=>`<p>Uma aula ajuda a entender um assunto novo. Para lembrar dele na prova, é preciso responder questões e voltar ao que errou. Aqui você encontra os temas em texto, com as questões de cada um.</p>`
      +NAO_E_AULA
      +"<h2>Como aproveitar uma aula</h2>"+passos([
        "<strong>Antes:</strong> faça poucas questões do tema, sem consulta. Você descobre o que precisa ouvir com atenção.",
        "<strong>Durante:</strong> anote só o que mudaria a sua resposta.",
        "<strong>No mesmo dia:</strong> responda questões do assunto e leia por que cada alternativa está errada.",
        "<strong>Na semana seguinte:</strong> refaça as que errou."])
      +"<h2>Todos os temas para estudar</h2><p>Cada resumo tem uma parte aberta a visitantes. A leitura completa faz parte da assinatura.</p>"+h.resumos()
      +h.app("treinar","Treinar questões")+h.app("flashcards","Abrir os flashcards"),
    perguntas:[["O Ped Questões tem videoaulas?","Hoje não. O estudo é por resumos, questões, flashcards e simulados."],
      ["O que estudar primeiro?","Se a prova está longe, comece pelo tema do seu estágio. Se está perto, siga a ordem dos assuntos que mais caem e dê preferência aos que você mais erra."],
      ["Posso usar com as aulas do meu curso?","Sim. Depois de cada aula, filtre as questões pelo mesmo assunto."]]},

  {caminho:"o-que-e-o-ped-questoes/",nome:"O que é o Ped Questões",
    titulo:"O que é o Ped Questões (PedQuestões)",
    descricao:"Ped Questões, PedQuestões ou pedquestoes: a plataforma de estudo de pediatria com questões do TEP, da residência e de concursos. Conheça.",
    h1:"O que é o Ped Questões",
    corpo:h=>`<p>O Ped Questões, também escrito PedQuestões ou pedquestoes, é uma plataforma brasileira de estudo de pediatria. O endereço oficial é <strong>pedquestoes.com.br</strong>. Ela é feita pela mesma casa do <a href="https://ortoquestoes.com.br/" rel="noopener">Orto Questões</a>.</p>`
      +`<p>O acervo tem ${maisDeQuestoes}: provas do ${h.a("tep/","TEP")}, da ${h.a("residencia-r4-pediatria/","residência R4")} e ${h.a("residencia-r1-pediatria/","R1")}, do ${h.a("revalida-pediatria/","Revalida e do Enamed")}, de ${h.a("concurso-pediatra/","concursos para pediatra")} e simulados próprios.</p>`
      +h.app("","Entrar no Ped Questões")
      +"<h2>O que você encontra</h2>"+h.lista([h.a("banco-de-questoes-de-pediatria/","Banco de questões de pediatria"),h.a("provas-anteriores/","Provas anteriores com gabarito"),h.a("resumos/","Resumos por assunto"),h.a("flashcards-de-pediatria/","Flashcards com revisão"),h.a("simulado-tep/","Simulados para o TEP"),h.a("calculadoras-pediatricas/","Calculadoras pediátricas"),h.a("vacinas/","Calendário vacinal"),h.a("curso-de-pediatria/","Guia para escolher um curso de pediatria")])
      +"<h2>De onde vem o conteúdo</h2><p>As provas são transcritas dos cadernos publicados e o gabarito é o da banca. Os comentários e resumos citam os livros usados, são escritos com apoio de inteligência artificial e ainda não passaram pela revisão de uma pediatra. Se algo parecer errado, avise pela página de contato e confira na fonte.</p>",
    perguntas:[["É Ped Questões ou PedQuestões?","O nome é Ped Questões, separado. Muita gente escreve junto, como no endereço pedquestoes.com.br. É o mesmo site."],
      ["O Ped Questões é gratuito?","A conta é grátis e permite estudar todos os dias, com um limite de questões e flashcards. A assinatura tira os limites e abre o cronograma e os resumos completos."],
      ["Para quem ele foi feito?","Para estudantes de medicina, residentes e pediatras que vão fazer prova de residência, título, Revalida ou concurso."]]},
];
