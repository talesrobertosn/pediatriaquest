// Lista única das ferramentas do Ped Questões.

import { curvas } from "./registroCurvas.js";
import { iniciais, seguintes } from "./registroDemais.js";
import { EM_CONFERENCIA } from "./conferencia.js";
import type { Ferramenta } from "./tipos.js";

const todas: Ferramenta[] = [
  ...iniciais, ...curvas, ...seguintes
];

export { EM_CONFERENCIA };

export const ferramentas = todas.filter((f) => !EM_CONFERENCIA.includes(f.id));

export const ferramentaPorId = (id: string): Ferramenta | undefined => ferramentas.find((f) => f.id === id);

// Só para os testes: inclui as que estão fora do site.
export const ferramentasComConferencia = todas;

export type { Ferramenta, Entrada, Resultado, Valores } from "./tipos.js";
