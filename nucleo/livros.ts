// Livros brasileiros usados nas calculadoras de fonte própria, e a forma de citá-los na tela.

export const livros = {
  usp: "Pronto-Socorro, Instituto da Criança HCFMUSP, 4ª ed., 2023",
  soperj: "Urgências e emergências pediátricas, SOPERJ, 2023",
  sbp1: "Tratado de Pediatria SBP, 6ª ed., 2025, vol. 1",
  sbp2: "Tratado de Pediatria SBP, 6ª ed., 2025, vol. 2"
} as const;

const curtos: Record<Livro, string> = { usp: "USP 2023", soperj: "SOPERJ 2023", sbp1: "Tratado SBP 2025, v. 1", sbp2: "Tratado SBP 2025, v. 2" };

export type Livro = keyof typeof livros;
export interface Fonte { livro: Livro; local: string; pagina: number }

export const f = (livro: Livro, local: string, pagina: number): Fonte => ({ livro, local, pagina });

/** Citação completa, para a lista de fontes. A página é a posição no arquivo digital. */
export const citar = (x: Fonte): string => `${livros[x.livro]}, ${x.local}, p. ${x.pagina} da edição digital.`;

/** Citação curta, ao lado de cada número. */
export const citarCurto = (x: Fonte): string => `${curtos[x.livro]}, p. ${x.pagina}`;

export const origemPropria = (id: string) => ({ projeto: "Ped Questões", pasta: "nucleo", licenca: "código próprio", idOriginal: id });
