/**
 * O começo do ranking que a página de vendas mostra. A ordem e as barras vêm da contagem das objetivas do TEP (a mesma
 * de Temas que mais caem) e o teste confere com o acervo. Sem quantidades nem porcentagens: só o lugar.
 */
export const areasQueCaem=[{nome:"Infectologia",barra:100},{nome:"Respiratório",barra:85},{nome:"Crescimento e nutrição",barra:80}];
export const assuntosQueCaem=["Vacinação e imunobiológicos","Ética e bioética","Aleitamento materno"];

/** Trecho real do resumo de puberdade. O teste avisa se ele mudar na biblioteca. */
export const trecho={
  id:"puberdade",fonte:"Adolescência · Puberdade",
  texto:"A ideia que organiza tudo é uma fila: cada sexo tem um primeiro sinal, os eventos vêm numa ordem, e há uma idade-limite para o começo. Quase toda questão pede que você localize o adolescente nessa fila e diga se ele está no tempo.",
  naProva:"antes de ler as alternativas, anote sexo, idade, mama ou testículo e velocidade de crescimento."
};
