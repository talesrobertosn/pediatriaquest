/**
 * Questão de demonstração da página de vendas. É uma conta de horário, sem conteúdo médico, para mostrar como um
 * comentário funciona sem publicar texto clínico que ainda não passou pela revisão da pediatra.
 */
export const exemplo={
  /** O trecho que decide a questão fica separado para ser destacado depois da resposta. */
  enunciado:["Gigi entra no plantão às 19h de sexta-feira e trabalha 12 horas. ","Depois descansa 11 horas e só então começa a estudar",", por 90 minutos. O jantar é às 20h. A que horas ela termina de estudar no sábado?"],
  certa:"B",
  opcoes:[
    {letra:"A",texto:"18h",porque:"É a hora em que ela começa a estudar. Faltou somar os 90 minutos.",quando:"Seria a resposta se a pergunta fosse quando o estudo começa."},
    {letra:"B",texto:"19h30",porque:"O plantão acaba às 7h. Com 11 horas de descanso, ela começa às 18h. Com mais 90 minutos, termina às 19h30.",quando:""},
    {letra:"C",texto:"8h30",porque:"Soma os 90 minutos logo depois do plantão e esquece o descanso.",quando:"Seria a resposta se ela estudasse assim que saísse do plantão."},
    {letra:"D",texto:"20h",porque:"É a hora do jantar, um dado que não entra na conta.",quando:"Seria a resposta se a pergunta fosse a hora do jantar."}
  ]
} as const;
