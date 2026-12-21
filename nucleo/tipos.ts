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
}

export interface Linha {
  rotulo: string;
  valor: string;
  unidade?: string;
}

export interface Resultado {
  ok: boolean;
  /** Erros por campo, quando ok é falso. A chave "geral" vale para o conjunto. */
  erros: Record<string, string>;
  linhas: Linha[];
  interpretacao?: string;
  criterios?: string[];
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
