// Lista única das ferramentas do Ped Questões.

import { contas } from "./contas.js";
import { crescimento } from "./crescimento.js";
import { escores } from "./escores.js";
import type { Ferramenta } from "./tipos.js";

export const ferramentas: Ferramenta[] = [...escores, ...contas, ...crescimento];

export const ferramentaPorId = (id: string): Ferramenta | undefined => ferramentas.find((f) => f.id === id);

export type { Ferramenta, Entrada, Resultado, Valores } from "./tipos.js";
