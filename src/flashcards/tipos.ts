/** Formato dos baralhos (public/flashcards/<area>/<subtema>.json). As regras estão em scripts/flashcards/publicacao.mjs. */
export type Fonte = { livro: string; edicao?: string; capitulo: string; pagina: string | number };
export type FiguraCartao = {
  /** Caminho dentro de public/, sempre em figuras/. */
  arquivo: string;
  /** Começa por "Fonte:", como nos comentários. Só aparece depois da resposta. */
  legenda: string;
  /** Onde a figura aparece primeiro. Sem o campo, no verso. */
  lado?: "frente" | "verso";
};
export type Cartao = {
  /** Estável para sempre: o progresso do aluno é guardado por ele. */
  id: string;
  frente: string;
  verso: string;

  resumo?: string;
  /** Questões de origem, no formato "tep-2017-31". */
  questoes?: string[];
  figura?: FiguraCartao;
} & ({fonte:Fonte; assunto?:never} | (import("./pessoais").Pessoal & {fonte?:never}));
export type Baralho = { area: string; subtema: string; cartoes: Cartao[] };

/** Uma linha de public/flashcards/indice.json: o bastante para contar sem baixar os cartões. */
export type ItemIndice = {
  area: string; subtema: string;
  /** "respiratorio/asma": o caminho do arquivo sem ".json" e também o do endereço de estudo. */
  caminho: string;
  /** Questões do TEP classificadas neste subtema. Os cartões novos seguem esta ordem, do mais cobrado ao menos. */
  cobrado: number;
  ids: string[];
  pessoais?: import("./pessoais").Pessoal[];
};
export type Indice = { versao: 1; baralhos: ItemIndice[] };
