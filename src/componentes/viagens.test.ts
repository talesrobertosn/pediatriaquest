import { expect, it } from "vitest";
import { viagem } from "./viagens";

it("mostra os quatro lugares a cada oito horas e respeita a prévia", () => {
  const t = Date.UTC(2026, 11, 24, 3);
  const lugares = ["rio", "aquario", "quarto", "observatorio"];
  const vistos = lugares.map((nome,i) => {
    const inicio = t + i*7200000;
    const bloco = viagem(inicio);
    expect(viagem(inicio, "?cenario="+nome).cenario).toBe(nome);
    expect(viagem(bloco.proxima-1)).toEqual(bloco);
    expect(viagem(bloco.proxima).cenario).not.toBe(bloco.cenario);
    return bloco.cenario;
  });
  expect(vistos.sort()).toEqual(lugares.sort());
});
