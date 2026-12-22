type Mapa = Record<string, string | null>;
export type Dose = {
  idade: string; rotulo: string; porFonte: Mapa; paginas?: Mapa; diverge: boolean; nota?: string;
};
export type Vacina = {
  id: string; nome: string; protege: string; doses: Dose[];
  tipo?: string; via?: string; resumo?: string; resumoLigado?: string; naProva?: string[];
  contraindicacoes?: string | Mapa; eventosAdversos?: string | Mapa; situacoesEspeciais?: string | Mapa;
};
export type Calendario = {
  atualizadoEm: string; aviso?: string; idades: string[]; vacinas: Vacina[];
  fontes: {id: string; nome: string; url?: string; pagina?: string}[];
};
export function validar(dados: unknown): Calendario;
