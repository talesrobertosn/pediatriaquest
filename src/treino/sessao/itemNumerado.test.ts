import { expect, test } from "vitest";
import { jaNumerado } from "./Comentario";

test("não repete o número quando a pergunta já traz o do caderno", () => {
  for (const p of ["A) Qual é a hipótese?", "1.2) Qual conduta?", "ITEM I) Qual é o tratamento?", "CASO 1: hipótese", "3.2, segunda pergunta) Cite 2 alterações"]) expect(jaNumerado(p), p).toBe(true);
  for (const p of ["Pega: quais duas orientações-chave?", "Que medidas imediatas são imprescindíveis?", "Qual a dose (em mg)?"]) expect(jaNumerado(p), p).toBe(false);
});
