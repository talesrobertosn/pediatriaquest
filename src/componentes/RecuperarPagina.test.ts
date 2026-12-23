import { expect, it } from "vitest";
import { RecuperarPagina } from "./RecuperarPagina";

it.each([
  "Unable to preload CSS for /assets/Filtros-antigo.css",
  "Failed to fetch dynamically imported module: /assets/Treinar.js",
  "error loading dynamically imported module: /assets/Treinar.js",
  "Importing a module script failed.",
])("oferece recuperação manual para %s", mensagem => {
  expect(RecuperarPagina.getDerivedStateFromError(new Error(mensagem))).toEqual({ falhou: true });
});

it("propaga falhas de API e de renderização sem sugerir atualização", () => {
  for (const erro of [new TypeError("Failed to fetch"), new Error("Acervo incompleto"), new Error("render")]) {
    expect(() => RecuperarPagina.getDerivedStateFromError(erro)).toThrow(erro);
  }
});
