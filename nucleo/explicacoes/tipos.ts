// Bloco "Entenda" de cada calculadora: aula curta escrita a partir dos livros da Biblioteca.
// Regra: só entra o que foi lido na página citada. Nada de memória, nada de dose nova.
// `conferido` nasce falso e só a pediatra muda. Enquanto for falso, a tela avisa.

export interface Referencia {
  /** Apelido curto, usado nos parágrafos (ex.: "tratado6-v1-hidratacao"). */
  id: string;
  livro: string;
  edicao: string;
  capitulo: string;
  /** Páginas do arquivo PDF da Biblioteca (não a numeração impressa), como "1234-1236". */
  paginasPdf: string;
}

export interface Paragrafo {
  texto: string;
  /** Ids das referências que sustentam o parágrafo. Parágrafo clínico sem referência não passa no teste. */
  refs: string[];
}

export interface Secao {
  /** Frase natural, não rótulo de molde. */
  titulo: string;
  paragrafos: Paragrafo[];
}

export interface Divergencia {
  /** Id da referência que diverge do motor. */
  ref: string;
  /** Frase pronta para a tela, começando por "O livro ... usa ...". */
  texto: string;
}

export interface Explicacao {
  ferramenta: string;
  /** "em-preparo": não se achou fonte na Biblioteca; a tela mostra o motivo e nenhum texto clínico. */
  estado: "escrito" | "em-preparo";
  conferido: boolean;
  secoes: Secao[];
  referencias: Referencia[];
  divergencias: Divergencia[];
  /** Obrigatório quando o estado é "em-preparo". */
  motivoPreparo?: string;
}

export const AVISO_NAO_CONFERIDO = "Texto ainda não conferido pela pediatra.";

export const emPreparo = (ferramenta: string, motivoPreparo: string): Explicacao => ({
  ferramenta,
  estado: "em-preparo",
  conferido: false,
  secoes: [],
  referencias: [],
  divergencias: [],
  motivoPreparo
});
