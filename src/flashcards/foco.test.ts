import { expect, it, vi } from "vitest";
import { focoDaMesa } from "./foco";

const cartao = () => ({ focus: vi.fn() }) as unknown as HTMLElement;

it("foca o cartão que já está na tela", () => {
  const foco = focoDaMesa(), mesa = cartao();
  foco.ref(mesa);
  expect(mesa.focus).not.toHaveBeenCalled();
  foco.focar();
  expect(mesa.focus).toHaveBeenCalledTimes(1);
});

it("ao desfazer na tela final, espera o cartão voltar e então o foca", () => {
  const foco = focoDaMesa(), mesa = cartao();
  foco.ref(null);
  foco.focar();
  foco.ref(mesa);
  expect(mesa.focus).toHaveBeenCalledTimes(1);
  foco.ref(null);
  foco.ref(mesa);
  expect(mesa.focus).toHaveBeenCalledTimes(1);
});
