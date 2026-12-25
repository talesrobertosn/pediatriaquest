// Validação de campos e arredondamento das calculadoras de fonte própria.

import { numero } from "./tipos.js";
import type { Entrada, Valores } from "./tipos.js";

export const visiveis = (entradas: Entrada[], valores: Valores): Entrada[] =>
  entradas.filter((e) => !e.visivel || e.visivel(valores));

/**
 * Valores só dos campos que estão na tela. O campo que sai dela volta vazio; se o valor antigo ficasse guardado,
 * entraria na conta sem o aluno ver. Repete porque um campo pode depender de outro que acabou de sair.
 */
export const semEscondidos = (entradas: Entrada[], valores: Valores): Valores => {
  const naTela = new Set(visiveis(entradas, valores).map((e) => e.id));
  const ficam = Object.fromEntries(Object.entries(valores).filter(([id]) => naTela.has(id)));
  return Object.keys(ficam).length === Object.keys(valores).length ? valores : semEscondidos(entradas, ficam);
};

/** Erros por campo. Campo escondido não é cobrado nem conferido. */
export const validar = (entradas: Entrada[], valores: Valores): Record<string, string> => {
  const erros: Record<string, string> = {};
  for (const e of visiveis(entradas, valores)) {
    const v = valores[e.id];
    if (v === undefined || v === "") {
      if (!e.opcional) erros[e.id] = "Preencha este campo.";
    } else if (e.tipo === "numero") {
      if (typeof v !== "number" || !Number.isFinite(v)) erros[e.id] = "Informe um número válido.";
      else if (e.inteiro && !Number.isInteger(v)) erros[e.id] = "Informe um número inteiro.";
      else if ((e.min !== undefined && v < e.min) || (e.max !== undefined && v > e.max))
        erros[e.id] = `Confira este valor. A calculadora aceita de ${numero(e.min ?? 0)} a ${numero(e.max ?? Infinity)}${e.unidade ? " " + e.unidade : ""}.`;
    } else if (e.tipo === "simnao" ? typeof v !== "boolean" : !e.opcoes?.some((o) => o.id === v)) {
      erros[e.id] = "Escolha uma opção.";
    }
  }
  return erros;
};

// A folga corrige o resíduo binário (1,2 x 12 vira 14,399999...) sem mudar o resultado.
const FOLGA = 1e-9;
const casasDe = (v: number): number => (v < 1 ? 3 : 2);

/** Ao mais próximo: 2 casas a partir de 1 e 3 casas abaixo de 1, para não distorcer dose pequena. */
export const arredondar = (v: number, casas = casasDe(v)): number => Math.round(v * 10 ** casas + FOLGA) / 10 ** casas;

/** Sempre para baixo. Usado em dose máxima, que não pode ser ultrapassada por arredondamento. */
export const arredondarParaBaixo = (v: number, casas = casasDe(v)): number => Math.floor(v * 10 ** casas + FOLGA) / 10 ** casas;

export const escrever = (v: number): string => numero(arredondar(v), 3);

export const escreverFaixa = (min: number, max: number): string => {
  const [a, b] = [escrever(min), escrever(max)];
  return a === b ? a : `${a} a ${b}`;
};
