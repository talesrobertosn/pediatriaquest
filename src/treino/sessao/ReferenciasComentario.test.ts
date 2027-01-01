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

it("mantém o nome e o local ao abrir endereços no final de página ou capítulo",()=>{
  const html=renderToStaticMarkup(createElement(ReferenciasComentario,{lista:[
    {livro:"A",edicao:"E",capitulo:"C",pagina:"P https://example.org/a"},
    {livro:"B",capitulo:"C https://example.org/b",pagina:"9"},
    {livro:"D",url:"https://example.org/d",pagina:"P https://example.org/e"},
    {livro:"F",pagina:"P https://u@example.org/f"},
    {livro:"G",pagina:"P www.example.org/g"},
    {livro:"H",capitulo:"C https://example.org/h X"}
  ]}));
  expect(html).toContain('href="https://example.org/a"');
  expect(html).toContain('href="https://example.org/b"');
  expect(html).toContain("A. E. C. P (abre em nova aba)");
  expect(html).toContain("B. C. p. 9 (abre em nova aba)");
  expect(html).toContain("p. 9");
  expect(html).toContain('href="https://example.org/d"');
  expect(html.match(/target="_blank" rel="noopener noreferrer"/g)).toHaveLength(3);
});
