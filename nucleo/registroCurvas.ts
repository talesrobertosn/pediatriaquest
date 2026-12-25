// As ferramentas que dependem das tabelas de crescimento e de pressão. Separadas das demais porque as tabelas pesam:
// quem abre um escore não as baixa, e quem abre uma curva não baixa os escores (src/calculadoras/sobDemanda.ts).
import { crescimento } from "./crescimento.js";
import { pressao } from "./pressao.js";
import type { Ferramenta } from "./tipos.js";

export const curvas: Ferramenta[] = [...crescimento, pressao];
