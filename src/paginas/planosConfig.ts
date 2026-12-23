type Plano = {
  titulo: string;
  icone: string;
  descricao: string;
  totalCentavos: number | null;
  condicoes: string | null;
};

// Prévia pública. Informar valor total e condições juntos. Não habilita cobrança.
export const planos: Plano[] = [
  {
    titulo: "Mensal", icone: "cronograma",
    descricao: "Para organizar o estudo mês a mês e ajustar o ritmo entre os plantões.",
    totalCentavos: null, condicoes: null,
  },
  {
    titulo: "Por edição do TEP", icone: "treinar",
    descricao: "Para quem já escolheu a edição da prova e quer planejar a preparação até lá.",
    totalCentavos: null, condicoes: null,
  },
];

export const recursos = [
  "Questões do TEP, de residência, do Revalida e de concursos, além de simulados",
  "Caderno de erros e revisão espaçada",
  "Cronograma e desempenho por tema",
];
