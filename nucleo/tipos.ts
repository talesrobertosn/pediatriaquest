// Modelo único de ferramenta do Ped Questões.
// Toda calculadora, escore ou regra aparece para a tela neste formato, venha de onde vier o motor.

export type Valor = number | string | boolean;
export type Valores = Record<string, Valor | undefined>;

export interface Opcao {
  id: string;
  rotulo: string;
  pontos?: number;
}

export interface Entrada {
  id: string;
  rotulo: string;
  tipo: "numero" | "escolha" | "simnao";
  unidade?: string;
  min?: number;
  max?: number;
  inteiro?: boolean;
  opcional?: boolean;
  ajuda?: string;
  opcoes?: Opcao[];
  /** Quando existe, o campo só aparece (e só é cobrado) se a resposta for verdadeira. */
  visivel?: (valores: Valores) => boolean;
}

export interface Linha {
  rotulo: string;
  valor: string;
  unidade?: string;
}

/** Item de uma seção longa do resultado, por exemplo uma droga com a dose. */
export interface Item {
  nome: string;
  /** Ausente quando a dose não foi calculada; o motivo vai em alertas. */
  valor?: string;
  volume?: string;
  fonte: string;
  notas: string[];
  alertas: string[];
  /** Outras fontes e detalhes, em texto recolhido. */
  outras: string[];
}

export interface Secao {
  titulo: string;
  texto?: string;
  fonte?: string;
  lista?: string[];
  itens?: Item[];
}

export interface Resultado {
  ok: boolean;
  /** Erros por campo, quando ok é falso. A chave "geral" vale para o conjunto. */
  erros: Record<string, string>;
  linhas: Linha[];
  interpretacao?: string;
  criterios?: string[];
  /** Alertas de segurança, mostrados em destaque. */
  alertas?: string[];
  /** Conteúdo longo, mostrado abaixo do formulário. */
  secoes?: Secao[];
  avisos: string[];
}

export interface Origem {
  projeto: string;
  pasta: string;
  licenca: string;
  idOriginal: string;
}

export interface Ferramenta {
  id: string;
  nome: string;
  grupo: string;
  publico: string;
  descricao: string;
  entradas: Entrada[];
  metodo?: string;
  cuidado: string;
  /** Preenchido quando a tabela não está nos livros da biblioteca. A tela avisa e dá o endereço. */
  fonteExterna?: { texto: string; url: string };
  origem: Origem;
  /** "pendente" até a pediatra revisar contra a fonte. Só "aprovada" pode aparecer para o aluno. */
  revisao: "pendente" | "aprovada";
  calcular(valores: Valores): Resultado;
}

export const AVISO_PADRAO =
  "Ferramenta de apoio ao estudo e ao plantão. Não substitui a avaliação clínica nem o protocolo do serviço.";

export const erro = (erros: Record<string, string>): Resultado => ({
  ok: false,
  erros,
  linhas: [],
  avisos: []
});

/** Número no padrão brasileiro, com vírgula decimal. */
export const numero = (valor: number, casas = 2): string =>
  valor.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
