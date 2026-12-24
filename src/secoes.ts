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
  { id: "minha-pagina", nome: "Minha página", grupo: "Acompanhar", resumo: "Retome seus treinos e acompanhe a meta do dia.", pronto: true },
  { id: "conquistas", nome: "Conquistas", grupo: "Acompanhar", resumo: "Sua sequência e os emblemas conquistados.", pronto: true },
  { id: "ranking", nome: "Ranking", grupo: "Acompanhar", resumo: "Quem mais respondeu questões na turma, no geral e na semana.", pronto: true },
  { id: "treinar", nome: "Treinar", grupo: "Estudar", resumo: "Questões do TEP, de residência, do Revalida e de concursos.", pronto: true },
  { id: "simulado-nacional", nome: "Simulado Nacional", grupo: "Estudar", resumo: "Prova com tempo marcado e comparação com a turma do TEP.", pronto: true },
  { id: "resumos", nome: "Resumos", grupo: "Estudar", resumo: "Biblioteca do TEP por área.", pronto: true },
  { id: "exantemas", nome: "Manual de exantemas", grupo: "Estudar", resumo: "Monte o quadro e compare doenças.", pronto: true },
  { id: "vacinas", nome: "Vacinas", grupo: "Estudar", resumo: "Calendário vacinal por idade.", pronto: true },
  { id: "cronograma", nome: "Cronograma", grupo: "Acompanhar", resumo: "Metas diárias, folgas e revisões da semana.", pronto: true },
  { id: "desempenho", nome: "Desempenho", grupo: "Acompanhar", resumo: "Seus acertos por área e sua evolução.", pronto: true },
  { id: "revisao", nome: "Revisão", grupo: "Estudar", resumo: "Questões para rever hoje de acordo com a sua confiança.", pronto: true },
  { id: "flashcards", nome: "Flashcards", grupo: "Estudar", resumo: "Cartões de pergunta e resposta que voltam no dia certo.", pronto: true },
  { id: "favoritas", nome: "Favoritas", grupo: "Estudar", resumo: "As questões que você marcou para guardar.", pronto: true },
  { id: "erros", nome: "Caderno de erros", grupo: "Acompanhar", resumo: "Volte aos pontos em que teve dificuldade.", pronto: true },
  { id: "temas", nome: "Temas que mais caem", grupo: "Acompanhar", resumo: "Explore os assuntos das questões classificadas.", pronto: true },
  { id: "calculadoras", nome: "Calculadoras", grupo: "Plantão", resumo: "Escores, regras e contas do dia a dia.", pronto: true },
  { id: "emergencia", nome: "Emergência por peso", grupo: "Plantão", resumo: "Folha de emergência com doses por peso.", pronto: false, falta: "As doses brasileiras precisam ser escritas a partir da fonte e revisadas pela pediatra." },
  { id: "sobre", nome: "O projeto", grupo: "Projeto", resumo: "O que é o Ped Questões e em que pé está.", pronto: true },
  { id: "creditos", nome: "Direitos autorais e fontes", grupo: "Projeto", resumo: "Projetos abertos que servem de base.", pronto: true }
];

export const secaoPorId = (id: string): Secao | undefined => secoes.find((s) => s.id === id);
