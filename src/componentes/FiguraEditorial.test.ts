import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {FiguraEditorial} from "./FiguraEditorial";

const figura=(arquivo:string)=>renderToStaticMarkup(createElement(FiguraEditorial,{arquivo,numero:"1",legenda:"Z"}));
it("não pede arquivo inválido nem mesmo no diálogo de ampliação",()=>{
  const html=figura("../z.jpeg");
  expect(html).toContain('role="alert"');
  expect(html).not.toMatch(/<img|<dialog|<button/);
  expect(html).toContain("<figcaption>");
});
it("preserva a figura, o controle de ampliar e a legenda em condições normais",()=>{
  const html=figura("z/a.jpeg");
  expect(html).toContain('aria-label="Ampliar Figura 1"');
  expect(html).toContain("<dialog");
  expect(html).toContain("<figcaption>");
  expect(html).not.toContain("Tentar de novo");
});
