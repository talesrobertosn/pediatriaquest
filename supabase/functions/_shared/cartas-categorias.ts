/** Os tipos de e-mail que cada pessoa liga ou desliga. Fica à parte para a conta não carregar os textos das cartas. */
export type Categoria="estudo"|"conquistas"|"relatorio"|"acesso"|"novidades"
export const CATEGORIAS:Record<Categoria,[string,string]>={
 estudo:["Estudo","Primeiros passos, pausas, cronograma e datas da prova."],
 conquistas:["Marcos","Quando você chega a 100, 250, 500, 1.000 ou 2.000 questões."],
 relatorio:["Resumo do mês","Uma vez por mês, com o que você estudou no mês anterior."],
 acesso:["Avisos do plano","Quando o período pago no Pix está perto do fim ou termina."],
 novidades:["Novidades e convites","Notícias do site e convites para assinar. Só chega se você ligar."]
}
