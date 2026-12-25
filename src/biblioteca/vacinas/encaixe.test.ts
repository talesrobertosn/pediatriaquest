import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Regua } from "./Estacoes";
import calendario from "../../../public/vacinas/calendario.json";
import type { Calendario } from "../../../scripts/vacinas/formato.mjs";

const css = readFileSync("src/biblioteca/vacinas/pagina.css", "utf8");

it("a criança anda pela régua sem alargar a página", () => {
  // Uma caixa da largura da régua, deslocada até o fim dela, fazia a página rolar para o lado.
  const html = renderToStaticMarkup(createElement(Regua, { c: calendario as unknown as Calendario, idade: "Adolescente", fonte: "", mudar: () => {} }));
  const figura = html.match(/<div class="vac-figura"[^>]*>/)![0];
  expect(figura).not.toContain("translateX");
  expect(figura).toContain("--fracao:1");
  expect(css).toMatch(/\.vac-figura \{[^}]*width:0/);
});

it("o botão Fechar do detalhe não é espremido por um título comprido", () => {
  expect(css).toMatch(/\.vac dialog header button \{[^}]*flex: none/);
});
