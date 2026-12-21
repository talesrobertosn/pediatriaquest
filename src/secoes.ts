// Mapa do site. "pronto" indica o que já funciona; o resto aparece como "em construção", sem prometer data.

export interface Secao {
  id: string;
  nome: string;
  grupo: "Estudar" | "Plantão" | "Acompanhar" | "Projeto";
  resumo: string;
  pronto: boolean;
  /** O que falta para abrir, em uma frase. */
  falta?: string;
}

export const secoes: Secao[] = [
  { id: "treinar", nome: "Treinar", grupo: "Estudar", resumo: "Questões oficiais comentadas, por prova e por tema.", pronto: false, falta: "As provas ainda estão sendo importadas e conferidas." },
  { id: "resumos", nome: "Resumos", grupo: "Estudar", resumo: "A estante de resumos por grande área.", pronto: false, falta: "Os resumos ainda não foram escritos." },
  { id: "cronograma", nome: "Cronograma", grupo: "Acompanhar", resumo: "Um plano de estudo até o dia da prova.", pronto: false, falta: "Depende do banco de questões e da conta do aluno." },
  { id: "desempenho", nome: "Desempenho", grupo: "Acompanhar", resumo: "Seus acertos por área e sua evolução.", pronto: false, falta: "Depende do banco de questões e da conta do aluno." },
  { id: "calculadoras", nome: "Calculadoras", grupo: "Plantão", resumo: "Escores, regras e contas do dia a dia.", pronto: true },
  { id: "emergencia", nome: "Emergência por peso", grupo: "Plantão", resumo: "Folha de emergência com doses por peso.", pronto: false, falta: "As doses brasileiras precisam ser escritas a partir da fonte e revisadas pela pediatra." },
  { id: "vacinas", nome: "Vacinas", grupo: "Plantão", resumo: "Calendário vacinal por idade.", pronto: false, falta: "O calendário vigente ainda não foi transcrito e revisado." },
  { id: "crescimento", nome: "Curvas de crescimento", grupo: "Plantão", resumo: "Escore Z de peso, estatura e IMC.", pronto: false, falta: "O cálculo está em revisão; a tela vem em seguida." },
  { id: "sobre", nome: "O projeto", grupo: "Projeto", resumo: "O que é o Ped Questões e em que pé está.", pronto: true },
  { id: "creditos", nome: "Créditos", grupo: "Projeto", resumo: "Projetos abertos que servem de base.", pronto: true }
];

export const secaoPorId = (id: string): Secao | undefined => secoes.find((s) => s.id === id);
