import type {Categoria} from "../../src/treino/categorias.ts";

type Objetivo={grupo:Categoria|"tep";caminho:string;nome:string;nivel:string;titulo:string;descricao:string;h1:string;texto:string[];perguntas:[string,string][];rota:string;acao:string};
const EDITAL="Datas, etapas, requisitos e bibliografia mudam a cada edição. Confira sempre o edital do ano.";

/** As portas de entrada pela busca. {provas} é trocado pelo número de cadernos. Quantidade de questões, só a do acervo inteiro. */
export const objetivos:Objetivo[]=[
  {grupo:"tep",caminho:"tep/",nome:"TEP, título de especialista em Pediatria",nivel:"Residente no fim da formação e pediatra",
    titulo:"TEP: provas anteriores e questões comentadas de pediatria",descricao:"Prepare-se para o TEP com {provas} anteriores, comentários com citação dos livros, resumos, simulados e os temas que mais caem.",
    h1:"TEP: provas anteriores e questões comentadas",rota:"treinar?prova=objetiva",acao:"Treinar com o TEP",
    texto:["O TEP é a prova da Sociedade Brasileira de Pediatria para o Título de Especialista em Pediatria. O acervo reúne provas objetivas e casos discursivos de edições anteriores.",EDITAL],
    perguntas:[["Quais assuntos mais caem no TEP?", "A lista desta página segue a ordem do que mais apareceu nas edições do acervo. Cada assunto abre uma página com questões e, quando existe, o resumo."], ["As questões do TEP têm comentário?", "A maior parte das objetivas já tem comentário, com citação dos livros. As que ainda não têm mostram o gabarito da banca."], ["O TEP tem prova discursiva?", "Várias edições do acervo têm casos discursivos além das questões objetivas. Confira no edital do ano como será a sua prova."]]},
  {grupo:"r4",caminho:"residencia-r4-pediatria/",nome:"Residência R4 em pediatria",nivel:"Quem já fez ou está terminando a residência em Pediatria",
    titulo:"R4 de pediatria (R+): provas anteriores com gabarito",descricao:"R4 ou R+ em pediatria: {provas} com pré-requisito em Pediatria, por especialidade. Neonatologia, UTI, cardiologia, endocrinologia e outras.",
    h1:"R4 de pediatria: provas com pré-requisito",rota:"treinar?prova=externa&categoria=r4",acao:"Treinar para o R4",
    texto:["O R4, que muitos cursos chamam de R+, é a etapa de quem já tem residência em Pediatria e quer uma especialidade, como neonatologia, medicina intensiva, cardiologia, endocrinologia ou neurologia pediátrica. A prova costuma cobrar a pediatria geral.",EDITAL],
    perguntas:[["Quem pode fazer a prova de R4 em pediatria?", "Em geral, quem concluiu ou está concluindo a residência em Pediatria. O pré-requisito aceito está no edital de cada programa."], ["O que cai na prova de R4?", "Boa parte dos cadernos cobra pediatria geral, e alguns têm questões da especialidade. Veja nesta página os assuntos que mais aparecem e as provas de cada especialidade."], ["Dá para treinar só uma especialidade?", "Sim. Escolha a especialidade na tabela e treine com os cadernos dela."]]},
  {grupo:"r1",caminho:"residencia-r1-pediatria/",nome:"Residência R1, acesso direto",nivel:"Interno e médico recém-formado",
    titulo:"Pediatria para residência R1: questões de acesso direto",descricao:"Questões de pediatria das provas de acesso direto para a residência R1, com gabarito, separadas por instituição, ano e assunto.",
    h1:"Pediatria para a residência R1",rota:"treinar?prova=externa&categoria=r1",acao:"Treinar para o R1",
    texto:["Nas provas de acesso direto, a pediatria divide o caderno com as outras grandes áreas. Aqui ficam só as questões de pediatria, para você estudar a matéria inteira de uma vez.",EDITAL],
    perguntas:[["Qual a diferença entre R1 e R4?", "O R1 é a entrada na residência por acesso direto, logo depois da graduação. O R4 de pediatria exige a residência em Pediatria."], ["As outras matérias também estão aqui?", "Não. O acervo guarda só as questões de pediatria dos cadernos de acesso direto."]]},
  {grupo:"revalida",caminho:"revalida-pediatria/",nome:"Revalida e Enamed",nivel:"Estudante de medicina e médico formado no exterior",
    titulo:"Pediatria no Revalida e no Enamed: questões e gabarito",descricao:"Questões de pediatria do Revalida e do Enamed em {provas} anteriores, com gabarito e os assuntos que mais aparecem.",
    h1:"Pediatria no Revalida e no Enamed",rota:"treinar?prova=externa&categoria=revalida",acao:"Treinar para o Revalida",
    texto:["O Revalida avalia quem se formou fora do Brasil. O Enamed avalia a formação médica. Separamos só as questões de pediatria dos dois.",EDITAL],
    perguntas:[["Quais questões do Revalida estão aqui?", "Só as de pediatria, tiradas das provas objetivas de edições anteriores."], ["O que mais cai de pediatria no Revalida?", "A lista desta página mostra os assuntos que mais aparecem nas edições do acervo."]]},
  {grupo:"concurso",caminho:"concurso-pediatra/",nome:"Concursos para pediatra",nivel:"Médico e pediatra em busca de cargo público",
    titulo:"Concurso para pediatra: provas anteriores com gabarito",descricao:"Questões de concursos para pediatra em {provas} de prefeituras, estados e hospitais públicos, com gabarito e assunto de cada questão.",
    h1:"Concursos para pediatra: provas anteriores",rota:"treinar?prova=externa&categoria=concurso",acao:"Treinar para concursos",
    texto:["Provas de prefeituras, estados e hospitais para os cargos de pediatra e de especialista pediátrico. Entram as questões de pediatria e da especialidade.",EDITAL],
    perguntas:[["As questões de português e legislação entram?", "O acervo é de pediatria. O foco são as questões da especialidade."], ["Tem prova de concurso para especialista pediátrico?", "Sim. Há cadernos para neonatologista, neuropediatra, intensivista pediátrico e outros cargos."]]},
  {grupo:"ten",caminho:"titulo-em-neonatologia/",nome:"Título em Neonatologia",nivel:"Pediatra com formação em neonatologia",
    titulo:"Título em Neonatologia: provas anteriores com gabarito",descricao:"Provas anteriores do título em Neonatologia da SBP: {provas} com gabarito e os assuntos cobrados.",
    h1:"Título de especialista em Neonatologia",rota:"treinar?prova=externa&categoria=ten",acao:"Treinar neonatologia",
    texto:["Provas da Sociedade Brasileira de Pediatria para o título em Neonatologia.",EDITAL],
    perguntas:[["O título em Neonatologia é o mesmo que o TEP?", "Não. O TEP é o título de especialista em Pediatria. O título em Neonatologia tem prova própria."], ["Onde encontro mais questões de neonatologia?", "As provas de R4 de neonatologia também estão no acervo, na página da residência R4."]]},
  {grupo:"outras",caminho:"residencia-cirurgia-e-psiquiatria-pediatrica/",nome:"Cirurgia pediátrica, psiquiatria infantil e outras vias",nivel:"Médico com outro pré-requisito ou em ano adicional",
    titulo:"Cirurgia pediátrica e psiquiatria infantil: provas de residência",descricao:"Questões de residência em cirurgia pediátrica, psiquiatria da infância e anos adicionais, em {provas} com gabarito.",
    h1:"Cirurgia pediátrica, psiquiatria infantil e outras vias",rota:"treinar?prova=externa&categoria=outras",acao:"Treinar estas provas",
    texto:["Programas que atendem crianças e têm outra via de entrada ou são ano adicional.",EDITAL],
    perguntas:[["Por que estas provas ficam separadas do R4?", "Porque o pré-requisito pode ser outro, como cirurgia ou psiquiatria, ou porque o programa é um ano adicional. O edital informa a exigência."]]},
];
