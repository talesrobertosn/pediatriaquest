/** Se uma espera termina e outra começa logo em seguida, para quem olha é a mesma. */
const EMENDA=500;
let inicio=0, fim=-Infinity, abertas=0;
export const comecarEspera={
  agora(hoje=Date.now()){
    return abertas>0||hoje-fim<EMENDA?inicio:hoje;
  },
  entrar(comeco:number){
    abertas++;inicio=comeco;
    return ()=>{abertas--;fim=Date.now()};
  },
};

/** Endereços em que o que abre é uma questão: ali ninguém se mexe. */
export const emSessao=([pagina,id]:string[])=>pagina==="sessao"||pagina==="questao"||
  pagina==="treinar"&&!!id&&id!=="provas"&&id!=="historico";

const frases:Record<string,[titulo:string,frase:string]>={
  treinar:["Abrindo o treino","Um filtro que você usa sempre pode ser salvo com nome."],
  provas:["Abrindo as provas","Dá para refazer só as questões que você errou em cada caderno."],
  cronograma:["Abrindo o cronograma","Pouco por dia, todos os dias, rende mais que um domingo inteiro."],
  "minha-pagina":["Abrindo a sua página","A sessão que ficou pela metade espera por você aqui."],
  desempenho:["Abrindo o desempenho","Olhe primeiro o tema com menor acerto: é onde a próxima hora rende mais."],
  temas:["Abrindo os temas","Comece pelo que mais cai e deixe o detalhe raro para depois."],
  conquistas:["Abrindo as conquistas","Constância conta mais que maratona."],
  favoritas:["Abrindo as favoritas","Suas favoritas também viram sessão de treino."],
  erros:["Abrindo o caderno de erros","Refazer um erro dias depois mostra se o conceito ficou."],
  revisao:["Abrindo a revisão","Rever no dia certo custa menos que reaprender depois."],
  resumos:["Abrindo a biblioteca","Ler o resumo logo depois de errar ajuda a fixar o porquê."],
  flashcards:["Abrindo os flashcards","Tente responder antes de virar o cartão."],
  planos:["Abrindo os planos","Você pode comparar tudo antes de decidir."],
  ranking:["Abrindo o ranking","Constância conta mais que maratona."],
  calculadoras:["Abrindo as calculadoras","Confira sempre a unidade antes de ler o resultado."],
  vacinas:["Abrindo o calendário de vacinas","Pela idade, você vê o que já devia estar em dia."],
  exantemas:["Abrindo o manual de exantemas","Observe onde a lesão começou e para onde ela foi."],
  investiga:["Abrindo os casos clínicos","Leia a história inteira antes de escolher a hipótese."],
  atlas:["Abrindo o atlas","Gire a peça com o dedo ou com o mouse."],
  conta:["Abrindo o acesso","Com a conta, o seu estudo acompanha você em outro aparelho."],
  "simulado-nacional":["Abrindo o simulado","Separe o tempo inteiro da prova: o relógio não pausa."],
};
export function fraseDaRota([pagina=""]:string[]){
  const [titulo,frase]=frases[pagina.split("?")[0]]??["Abrindo a página"];
  return {titulo,frase};
}
