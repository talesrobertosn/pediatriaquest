import { expect, it } from "vitest";
import type { Entrada } from "./tipos";
import { semEscondidos } from "./validar";

const entradas: Entrada[] = [
  { id: "faixa", rotulo: "Faixa", tipo: "opcao", opcoes: [{ id: "rn", rotulo: "RN" }, { id: "crianca", rotulo: "Criança" }] },
  { id: "ig", rotulo: "Idade gestacional", tipo: "numero", visivel: (v) => v.faixa === "rn" },
  { id: "detalhe", rotulo: "Detalhe", tipo: "numero", visivel: (v) => v.ig === 30 },
];

it("apaga o valor do campo que saiu da tela, para ele não voltar escondido no resultado", () => {
  const rn = semEscondidos(entradas, { faixa: "rn", ig: 30 });
  expect(rn).toEqual({ faixa: "rn", ig: 30 });
  const crianca = semEscondidos(entradas, { ...rn, faixa: "crianca" });
  expect(crianca).toEqual({ faixa: "crianca" });
  expect(semEscondidos(entradas, { ...crianca, faixa: "rn" })).toEqual({ faixa: "rn" });
});

it("apaga também o campo que dependia de outro escondido", () => {
  expect(semEscondidos(entradas, { faixa: "crianca", ig: 30, detalhe: 1 })).toEqual({ faixa: "crianca" });
});
