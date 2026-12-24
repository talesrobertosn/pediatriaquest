import type {Quem} from "./Personagem";
import {dicasDaGigi} from "./falasGigi";

/*
 * O que a turma diz quando alguém toca nela (pedido do Tales, 24/12/2026). O mecanismo está em conversa.ts.
 *
 * Gigi, a girafa de óculos: inteligente, precisa, afetuosa, um pouco professora. Todo toque nela traz uma dica com
 *   fonte (falasGigi.ts). As aberturas daqui só entram antes da dica.
 * Pepê, o caçula: imaginação, ambulância de brinquedo, a meia que sumiu, pergunta absurda. Humor esperto, para médico.
 *   Não fala errado nem no diminutivo. Nunca ri de paciente, doença grave, corpo, religião ou grupo.
 * Tatá, o tatu cansado de plantão: quer dormir, negocia mais cinco minutos, usa a carapaça de edredom e dá conselho
 *   certo por preguiça. Seco, nunca grosseiro com quem estuda.
 *
 * Fala nova: até 130 caracteres, sem emoji, sem travessão, sem frase de efeito motivacional. Pepê e Tatá não ensinam
 * medicina: o que é clínico e cai em prova é da Gigi, com fonte.
 */
export type Dica={id:string;baralho:string;resumo:string;fonte:{livro:string;edicao:string;pagina:number|string};texto:string};
export type Hora="madrugada"|"manha"|"tarde"|"noite";
export type Dueto={de:"pepe"|"tata";fala:string;para:Quem;resposta:string};

const pepe=[
  // A ambulância de brinquedo
  "Minha ambulância não tem motor, mas tem sirene. É uma questão de prioridades.",
  "O APGAR da minha ambulância foi 10: rosada, ativa e chorando alto.",
  "Minha ambulância só vira para a esquerda. Planeje bem onde vai passar mal.",
  "A sirene ficou fraca. Troquei a pilha, sem necessidade de acesso venoso.",
  "Ocorrência no tapete: dinossauro caiu da estante. Vítima consciente, orientada e extinta.",
  "Estacionei a ambulância no seu ponto cego. Se ouvir sirene, é elogio.",
  "Na minha triagem, vermelho é o carrinho, amarelo é o pato e verde é a ervilha que ninguém vai atender.",
  "Vou abrir um pronto-socorro de brinquedos. Já tenho tudo, menos quem cubra o domingo.",
  // O caso da meia
  "Meia desaparecida há três dias, sem sinais de localização.",
  "Permanência do objeto é lenda. A minha meia não permaneceu.",
  "Dei alta para a meia esquerda. A direita evadiu.",
  "Encontrei a meia! Era a de ontem. O caso segue aberto.",
  "Pediatra não cuida de pé. Descobri depois de tirar a meia.",
  "Interroguei a máquina de lavar. Ela dá voltas e não responde.",
  "Uma meia só também é um par. Depende de quantos pés você quer impressionar.",
  // Prontuário do Pepê
  "Queixa principal: acabou o bolo. Início súbito.",
  "História da doença atual: eu vinha bem, até aparecer o brócolis.",
  "O acompanhante refere que eu comi areia. Eu refiro que foi degustação.",
  "Alergias? Só a banho na melhor parte do desenho.",
  "A fralda é o único prontuário atualizado em tempo real.",
  "Minha letra também é ilegível. Já posso ter carimbo?",
  "Meu urso está com febre sem foco. Também, os olhos dele são botões.",
  "Fui examinado por um estudante, um residente e um professor. Ganhei seis mãos geladas e nenhum biscoito.",
  "Fiquei seis horas em observação. Observei todo mundo e continuo sem entender vocês.",
  "Se cefaleia é dor de cabeça, travesseiro é subespecialista?",
  // Semiologia de quarto
  "Auscultei a geladeira. Sopro contínuo, sem repercussão no iogurte.",
  "Examinei um balão: tenso, timpânico e indolor. Alta com barbante.",
  "Percuti todas as panelas da cozinha. Diagnóstico: vizinho acordado.",
  "Bolha de sabão: lesão única, esférica, translúcida, de resolução espontânea.",
  "Joaninha no braço: lesão vermelha, móvel, com pontos pretos. Voou. Evolução benigna.",
  "Canetinha no rosto: exantema azul que poupa a mão direita. A mão direita é a culpada.",
  "Fiz um hemograma de confete. Todas as séries aumentadas e ninguém preocupado.",
  "Otoscópio é um telescópio que desistiu do céu.",
  "Por que o estetoscópio é sempre gelado? Vocês guardam junto com o picolé?",
  "Bati no seu joelho com o martelinho. Agora é a sua vez de dar um chute, de preferência na questão.",
  // Marcos do desenvolvimento
  "Já ando com apoio, sem apoio e contra a opinião da equipe.",
  "Sentei sem apoio. Isso já me põe à frente de muita cadeira de plantão.",
  "Eu sustento a cabeça, você sustenta a atenção. Combinado?",
  "Engatinhei até a geladeira. Marco motor com finalidade nutricional.",
  "Lalação é um podcast sem roteiro.",
  "Preensão palmar: peguei o seu crachá. Pinça fina: agora só a foto.",
  "Montei uma torre de três cubos. A banca queria quatro. Derrubei e entrei com recurso.",
  "Você acertou? Eu bato palma. Você errou? Eu bato também, é habilidade nova.",
  "Dividi meu biscoito já mastigado e ninguém quis. E o atraso no social é meu?",
  "Eu aponto, você olha, os dois comentam. Atenção compartilhada é a menor reunião do mundo.",
  "Reflexo de MORO é o que você faz quando o telefone do plantão toca.",
  "Fontanela é teto solar de fábrica. Por isso eu tenho ideias arejadas.",
  "Curva de crescimento é a única montanha-russa em que ninguém torce pela descida.",
  "Quero o percentil 97 do bolo.",
  // Perguntas que ninguém respondeu
  "Se o dente é de leite, qual é a validade?",
  "Se anticorpo é contra o corpo, quem ficou a favor?",
  "Se a vacina é tríplice, por que eu ganho um adesivo só?",
  "Se hoje é o retorno, onde foi que a gente foi?",
  "Quem dá alta para a sala de espera?",
  "Com três porquês você vira preceptor. Com sete, filósofo. Com oito, mandam você dormir.",
  "Toda criança é um adulto pequeno? Pelo que vi de reunião, é o contrário.",
  "Nana, neném é canção de ninar ou protocolo de sedação?",
  // Rotina de um caçula
  "Introdução alimentar vai bem. Já introduzi a banana no teto.",
  "Dormi a noite inteira. Foi ontem, foi por engano e não vai se repetir.",
  "Regressão do sono? Eu chamo de carreira noturna.",
  "Eu não faço birra. Eu recorro em segunda instância.",
  "Brinquei de esconde-esconde com o sono. Ganhei de novo.",
  "Meu plano de carreira: primeiro o sofá, depois a estante.",
  "O lápis azul tem gosto de céu. Não recomendo o céu.",
  "Soro caseiro tem gosto de mar pedindo desculpas.",
  "A caixa do quebra-cabeça dizia de 3 a 5 anos. Eu terminei em uma tarde.",
  "Meu pato de banho só flutua de barriga para baixo. Já avisei que para dormir é de barriga para cima.",
  "Quem inventou a colher que vira avião nunca pagou excesso de bagagem.",
  "Abri um consultório embaixo da mesa. Atendo quem couber.",
  "Sala de espera é onde os brinquedos fazem residência.",
  "Brincar de médico é fácil. Difícil é brincar de preencher a guia.",
  // Aprontando com a turma e com você
  "Apertei todas as teclas do computador do Tatá. Ele assumiu um plantão no feriado.",
  "Escondi o despertador do Tatá. Foi por amizade.",
  "A Gigi mediu minha altura três vezes. Eu cresci em todas.",
  "A Gigi disse que a resposta estava na ponta da língua. Fui conferir e era papinha.",
  "Seu jaleco é branco? Que coincidência, eu trouxe canetinha.",
  "Diagnóstico diferencial é esconde-esconde: cadê, cadê, achou.",
  "Se você fizer mais uma questão, eu paro de cantar. Não garanto a afinação até lá.",
  "Estou com vontade de apertar um botão que eu não sei o que faz. Você empresta um?",
  "Adesivo de coragem devia valer para quem faz prova. Toma, este é o do foguete.",
] as const;

const tata=[
  // Negociação
  "Cinco minutos. Você nem vai perceber que eu fui.",
  "Estou aqui para tudo o que você precisar, desde que seja silêncio.",
  "Você tocou, eu senti. Nenhum dos dois ganhou nada com isso.",
  "Você de novo? Tudo bem. Só fala baixo, que a carapaça tem eco.",
  "Eu ia dar uma dica, mas ela ficou do outro lado do quarto.",
  "Resposta curta: sim. Resposta longa: também, só que deitado.",
  "Rolei até aqui. Agora alguém precisa me rolar de volta.",
  // Carapaça
  "Minha carapaça é um edredom com registro no conselho.",
  "Eu viro bola em duas situações: perigo e segunda-feira.",
  "Fechei a carapaça para balanço. Reabre depois da soneca.",
  "Virei bola. Não é brincadeira, é fim de expediente.",
  "Se me chamar para correr, lembre que eu rolo. E só ladeira abaixo.",
  // Vida de plantão
  "Não estou dormindo. Estou reavaliando o travesseiro a cada duas horas.",
  "Sobreaviso: eu sobre o travesseiro, com aviso para não me chamarem.",
  "O telefone do plantão não tocou a noite toda. Passei a noite acordado esperando.",
  "Nunca diga que o plantão está tranquilo. Nem pense. Nem olhe desse jeito.",
  "Passagem de plantão: um travesseiro estável, uma coberta em observação.",
  "Evolução: tatu sonolento, reativo a biscoito. Conduta mantida.",
  "Escala do mês: sábado eu, domingo eu, feriado eu. Quem montou gosta demais de mim.",
  "Folga pós-plantão: há relatos, mas a literatura é escassa.",
  "Colchão de repouso médico tem história pregressa. Eu prefiro o chão.",
  "Já dormi em cadeira, em maca e em reunião. A reunião era a mais confortável.",
  "O jaleco no gancho é a imagem mais bonita da medicina.",
  "Eu não ronco. É monitorização sonora.",
  "Vou ali ver um paciente. Ele se chama travesseiro.",
  "Quem marca reunião às sete da manhã nunca foi abraçado por uma coberta.",
  "Troquei um plantão por dois. Fiz a conta com sono.",
  "Comi, estudei, deitei. É a minha tríade clássica.",
  "Fui dar uma olhada rápida no colchonete. Isso foi ontem.",
  // Conselho certo por preguiça
  "Faz dez questões direito e vai dormir. Vinte com sono dão o dobro do trabalho.",
  "Lê o enunciado inteiro. Reler cansa mais, e eu sou contra cansar.",
  "Revisar hoje é preguiça inteligente: amanhã você não começa do zero.",
  "Anota por que errou. Errar de novo dá mais trabalho.",
  "Uma questão bem lida vale três chutadas. E cansa um terço.",
  "Fecha as outras abas. Elas estão cansando você de graça.",
  "Pula a questão impossível e volta depois. Ela não vai sair do lugar. Eu também não.",
  "Deixar para a véspera dá muito mais trabalho. Faz um pouco hoje, por preguiça.",
  "Escolhe um tema só. Abrir três é o jeito mais cansativo de não estudar nenhum.",
  "Faz a revisão de hoje. Se acumular vira mudança, e mudança é com caixa.",
  "Começa pelo difícil. No fim do dia ninguém responde por si.",
  "Travou? Elimina duas, respira e marca. Sofrer não elimina alternativa.",
  "Se a alternativa disser \"sempre\", desconfie. Menos em \"sempre com sono\".",
  "Só cabe uma resposta por questão, e já conferi: nenhuma delas é \"dormir\".",
  "Se o comentário explica, leia o comentário. Descobrir sozinho é muito longe.",
  "Bebe uma água. Eu não vou levantar para buscar, mas recomendo.",
  "Onze da noite é uma ótima hora para parar. Dez era melhor.",
  "Modo avião não é fuga. É técnica.",
  "Parar dez minutos não atrasa ninguém. Parar para ver o celular atrasa até amanhã.",
  "Estuda na mesa. A cama é minha área de atuação.",
  "Prova se faz descansado. Olha eu aqui, dando o exemplo.",
  "Termina essa, salva, apaga a luz. Nessa ordem, por gentileza.",
  // Filosofia horizontal
  "Tem gente que corre atrás do sonho. Eu espero deitado, e ele vem.",
  "O segredo é a constância. A minha é horizontal.",
  "Sono consolida a memória. Estou há anos consolidando.",
  "Sono atrasado não prescreve.",
  "Entre A, B, C e D, eu fico com C, de coberta.",
  "Acordei às cinco, às cinco e dez e às cinco e vinte. Total: nenhuma vez.",
  "Café resolve a primeira hora. A segunda já vem com juros.",
  "Bocejo é contagioso. Desculpa, foi de propósito.",
  "Meu despertador e eu estamos em conciliação. Ele não cede.",
  "Não é mau humor. É bom humor em jejum de sono.",
  "Quatro da tarde devia contar como noite. Vou propor em assembleia, se for deitado.",
  "Meu sonho é simples: um sonho inteiro, sem interrupção.",
  "Estou guardando energia para o próximo bocejo.",
  "Contei carneirinhos. No terceiro eu já estava preenchendo a ficha dele.",
  // Os outros dois
  "A Gigi falou em descanso ativo. Aceitei metade da proposta.",
  "O Pepê quis brincar. Ofereci estátua, na versão deitada.",
  "A Gigi lê até tarde. Eu também: leio a etiqueta do travesseiro.",
  "A sirene do Pepê toca às seis. Já pedi remoção para outra unidade.",
] as const;

export const falasProprias={pepe,tata} as const;
export const dicas=dicasDaGigi;

/** Uma por visita, no primeiro toque, pela hora de Brasília. As da Gigi abrem a dica. */
export const falasDaHora:Record<Hora,Record<Quem,readonly string[]>>={
  madrugada:{
    gigi:["Madrugada não é hora de aula. Uma curta, e cama:","Você acordado, eu de óculos. Só esta:"],
    pepe:["Eu também acordo de madrugada. A diferença é que alguém me traz leite.","Você está de pé a esta hora? Eu tenho desculpa: eu tenho um ano."],
    tata:["É madrugada. Eu estou acordado por contrato. E você?","A esta hora só existe uma alternativa correta, e ela tem fronha."]
  },
  manha:{
    gigi:["Bom dia. Óculos limpos, cabeça fresca:","Primeira da manhã, antes que o café esfrie:"],
    pepe:["Bom dia! Já tirei tudo da gaveta. Agora é com você.","Acordei às cinco para ninguém perder a hora. De nada."],
    tata:["\"Bom dia\" é uma opinião.","Manhã de novo. Fizeram isso ontem também."]
  },
  tarde:{
    gigi:["Boa tarde. Esta combina com café:","A tarde rende. Comece por esta:"],
    pepe:["Hora da soneca. Da sua, que eu não quero.","Boa tarde! A banana do teto continua lá."],
    tata:["Depois do almoço o corpo pede cama. Eu não discuto com o corpo.","Boa tarde para quem já acordou. Eu aviso quando for comigo."]
  },
  noite:{
    gigi:["Boa noite. Uma para dormir sabendo:","Aula noturna, turma de um aluno só:"],
    pepe:["Luz apagada é só um convite para conversar.","Boa noite! Pode deixar que às três eu te chamo."],
    tata:["\"Boa noite\" foi uma despedida, não um cumprimento.","Já escureceu. Tecnicamente, estou atrasado para dormir."]
  }
};

/** Quando a pessoa volta depois de três dias ou mais. */
export const falasDaVolta:Record<Quem,readonly string[]>={
  gigi:["Você voltou. Guardei esta com marcador de página:","Senti falta da sua cara de dúvida. Para recomeçar:"],
  pepe:["Você voltou! Contei os dias nos dedos. Depois usei os dos pés, porque estava sem meia.","Você sumiu mais do que a minha meia. E olha que ela se dedica."],
  tata:["Voltou? Eu nem vi passar, estava dormindo. Mas gostei.","Uns dias fora se chamam descanso. Aprovo. Agora faz cinco questões e me conta baixinho."]
};

/** Uma por dia, depois da meta de questões cumprida. */
export const falasDaMeta:Record<Quem,readonly string[]>={
  gigi:["Meta de hoje cumprida. Esta vai de presente:","Você já fez a sua parte hoje. Só por curiosidade:"],
  pepe:["Meta cumprida! Solta a sirene!","Você bateu a meta e eu bati palma. Que dia cheio."],
  tata:["Meta feita. Está liberado. Eu também, né?","Cumpriu a meta? Então repete comigo: olhos fechados."]
};

/** Toques seguidos, na ordem. Cada degrau tem variações. */
export const insistencia:Record<Quem,readonly (readonly string[])[]>={
  gigi:[
    ["Mais uma? Adoro aluno insistente.","Outra? Assim eu acabo pedindo sala maior."],
    ["Olhe que hoje eu já dei aula demais. Só esta:","Minha garganta é comprida, cansa mais. Só esta:"],
    ["Meus óculos já embaçaram de tanto ensinar. Última:","Vou cobrar hora extra em folhas de acácia:"],
    ["Eu disse que a anterior era a última. Menti:","Se não vai parar, pelo menos anote:"]
  ],
  pepe:[
    ["Três toques! Minha vez: cutuquei você.","Achei que era campainha. Quem é?"],
    ["Estátua! Você se mexeu. Perdeu.","Agora toca com o cotovelo. Vale."],
    ["Se tocar de novo, a ambulância sai. Valendo!","Mais um e eu conto para a Gigi que você está enrolando."],
    ["Uiu, uiu, uiu! Eu avisei.","Pi, pi, pi. A ambulância está dando ré."]
  ],
  tata:[
    ["Três toques. Isso é consulta ou é implicância?","Eu sou tatu, não campainha.","Você sabe que eu sinto isso, né?"],
    ["Mais um e eu fecho. Já estou de olho fechado.","Último aviso. O próximo quem atende é a carapaça.","Vou contar até cinco. Dormindo."],
    ["Fechei. Zzz.","Boa noite. Zzz.","Desisto de ser acordado. Zzz."]
  ]
};

/** Tatá depois do quinto toque: não atende mais, só ronca. */
export const roncos=["Zzz.","Zzz. Não é sirene. Zzz.","Zzz. Passa para o próximo plantão. Zzz.","Zzz. Alternativa C. Zzz.","Zzz. Só mais cinco. Zzz."] as const;
/** O primeiro toque depois da soneca. */
export const despertares=["Sonhei que você estudava em silêncio. Foi lindo.","Acordei. Não recomendo.","Dormi tanto que perdi o fio. Era sobre o quê? Não precisa responder."] as const;

/** De vez em quando, dois deles conversam. A Gigi só responde: quem toca nela sempre ganha dica. */
export const duetos:readonly Dueto[]=[
  {de:"pepe",fala:"Gigi, como está o tempo aí em cima?",para:"gigi",resposta:"Limpo, com vista para a sua meia atrás do armário."},
  {de:"pepe",fala:"Gigi, limpei os seus óculos. Com banana.",para:"gigi",resposta:"Isso explica tanta icterícia hoje."},
  {de:"pepe",fala:"Gigi, o Tatá hiberna?",para:"gigi",resposta:"Não, Pepê. É plantão mesmo."},
  {de:"pepe",fala:"Tatá, vamos brincar?",para:"tata",resposta:"Vamos. Quem dormir primeiro ganha. Ganhei."},
  {de:"pepe",fala:"Tatá, empresta a carapaça? É para fazer uma cabana.",para:"tata",resposta:"Está ocupada. Por mim."},
  {de:"pepe",fala:"Tatá, qual é o seu brinquedo favorito?",para:"tata",resposta:"A porta. Fechada."},
  {de:"tata",fala:"Pepê, você viu o meu travesseiro?",para:"pepe",resposta:"Depende. Ele era branco?"},
  {de:"tata",fala:"Quem deixou uma ambulância dentro da minha carapaça?",para:"pepe",resposta:"Chama-se estacionamento coberto."},
  {de:"tata",fala:"Pepê, desliga essa sirene.",para:"pepe",resposta:"Não dá. Ela só tem ligado e muito ligado."},
  {de:"tata",fala:"Gigi, apaga a luz?",para:"gigi",resposta:"Só depois desta página. E da próxima."},
  {de:"tata",fala:"Gigi, resume a matéria em uma palavra.",para:"gigi",resposta:"Leia."},
  {de:"tata",fala:"Gigi, faltam quantas páginas?",para:"gigi",resposta:"As mesmas de ontem, Tatá."}
];
