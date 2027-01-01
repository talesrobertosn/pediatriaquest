import {expect,it} from "vitest";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {TextoEditorial} from "../treino/sessao/TextoEditorial";
// @ts-expect-error Conferidor local em JavaScript
import {qualidade} from "../../scripts/conferir-qualidade.mjs";

it("mantém o sinal de igualdade dentro do destaque e a barra escapada na tabela",()=>{
  const texto="==X = Y== [[Z]]\n\n| A | B |\n|---|---|\n| x\\|y | z |";
  const html=renderToStaticMarkup(createElement(TextoEditorial,{texto}));
  expect(html).toContain('<mark class="te-destaque">X = Y</mark>');
  expect(html).toContain("x|y");
  const r=qualidade([],[{id:"z",titulo:"Z",area:"X",texto:"## A\n\n"+texto,referencias:["Z"]}],{},new Map());
  expect(r.totais.tecnica).toEqual({});
  expect(r.totais.tabelas).toBe(1);
});

it("separa marcação, imagens, links e duplicação sem reproduzir trechos no relatório",()=>{
  const texto="## A\n\n[[X\n\n| A | B |\n| 1 |\n\n![Fonte: interno](figuras/a/x.jpeg)";
  const r=qualidade([],["a","b"].map(id=>({id,titulo:"X",area:"Y",texto,
    referencias:[{livro:"interno",url:"javascript:void(0)"}]})),{},new Map(),()=>false);
  expect(r.totais.tecnica).toMatchObject({"marcação inválida":2,"imagem ausente ou incompatível":2,
    "colunas divergentes":2,"endereço de referência inválido":2});
  expect(r.totais.editorial["texto integral repetido"]).toBe(2);
  expect(JSON.stringify(r)).not.toMatch(/interno|javascript|jpeg/);
});

it("distingue formatos apenas com identificadores e marcadores",()=>{
  const lotes=new Map([["a:1",{conceito:"X",incorretas:{A:"Y"}}],["b:2",{discursiva:true,conceito:"Z"}]]);
  const r=qualidade([{id:"a",tipo:"externa",questoes:[{numero:1,letras:"AB"}]},
    {id:"b",tipo:"discursiva",questoes:[{numero:2}]}],[],{},lotes);
  expect(r.totais.editorial["análises de alternativas ausentes"]).toBe(1);
  expect(r.totais.editorial["itens ou modelo incompletos"]).toBe(1);
  expect(r.registros[0].faltas).toBe(1);
});
