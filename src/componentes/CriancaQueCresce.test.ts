import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { faseDaCrianca, fases } from "../arte/criancas/vacinas";
import { CriancaQueCresce } from "./CriancaQueCresce";

it("mantém a ilustração até o próximo marco, inclusive nas faixas de vários anos", () => {
  expect([-1,0,1,2,5,6,11,12,23,24,47,48,60,107,108,120,143,144,216].map(faseDaCrianca))
    .toEqual([0,0,0,2,2,6,6,12,12,24,24,48,48,48,108,108,108,144,144]);
});

it("marca apenas a figura da idade informada e deixa a leitura para a régua", () => {
  for (const fase of fases) {
    const html = renderToStaticMarkup(createElement(CriancaQueCresce, { idadeMeses: fase.meses }));
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/data-atual="true"/g)).toHaveLength(1);
    expect(html).toContain('data-atual="true"><img src="' + fase.imagem + '"');
  }
});
