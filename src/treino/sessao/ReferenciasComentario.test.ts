import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {ReferenciasComentario} from "./ReferenciasComentario";
import {TextoEditorial} from "./TextoEditorial";

it("preserva a paginação e abre apenas endereços da web em outra aba",()=>{
  const html=renderToStaticMarkup(createElement(ReferenciasComentario,{lista:[
    {livro:"A",pagina:"p. 8",url:"https://example.org/a"},
    {livro:"B",pagina:12,url:"javascript:void(0)"},
    {livro:"C",pagina:"https://example.org/c"},
    {livro:"D",pagina:"art. 2",url:"https://"},
    "E"
  ]}));
  expect(html).toContain("A. p. 8");
  expect(html).toContain("B. p. 12");
  expect(html).toContain("D. art. 2");
  expect(html).toContain("<li>E</li>");
  expect(html).toContain('href="https://example.org/c"');
  expect(html.match(/target="_blank" rel="noopener noreferrer"/g)).toHaveLength(2);
  expect(html).not.toContain("javascript:");
});

it("preserva fontes em destaques e não repete marcação nos rótulos dos cartões",()=>{
  const texto="==A [[B]]==\n\n| A | B [[C]] | D |\n|---|---|---|\n| 1 | 2 | 3 |";
  const html=renderToStaticMarkup(createElement(TextoEditorial,{texto}));
  expect(html.match(/class="te-curta"/g)).toHaveLength(2);
  expect(html).toContain('class="te-colunas-fontes"');
  expect(html).toContain('data-rotulo="B"');
  expect(html).not.toContain("[[");
});
