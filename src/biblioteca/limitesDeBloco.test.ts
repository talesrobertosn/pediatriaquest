import {expect,test} from "vitest";
import {separar} from "./leitor/texto";
// @ts-expect-error módulo do Node
import {publicarResumo} from "../../scripts/resumos/publicacao.mjs";
// @ts-expect-error módulo do Node
import {conferirTexto} from "../../scripts/conferir-ligacoes.mjs";

const tabela="!tabela T\n| X | Y |\n|---|---|\n| A | B |";
const inicio="# Z\n\n## A\n\n"+tabela;
const publicar=(texto:string)=>publicarResumo("z",{id:"z",titulo:"Z",area:"X",texto,referencias:["Z"]});

test("o fechamento atrasado não pode absorver um destino no leitor nem passar pela publicação",()=>{
  const texto=inicio+"\n\n### B\n\nX\n!fim";
  const erros:string[]=[];
  conferirTexto(texto,(e:string)=>erros.push(e),()=>{},()=>{});
  expect.soft(erros.length).toBeGreaterThan(0);
  expect.soft(publicar(texto).item).toBeNull();
  expect(separar(texto).filter(b=>b.nivel).map(b=>b.texto)).toEqual(["A","B"]);
});

test("preserva a numeração após tabela fechada, com CRLF e linha vazia",()=>{
  const texto=(inicio+"\n\n!fim  \n### B").replaceAll("\n","\r\n");
  expect(publicar(texto).erros).toEqual([]);
  expect(separar(texto).map(b=>[b.id,b.extra?.tipo??b.nivel])).toEqual([["b0",2],["b1","tabela"],["b2",3]]);
});

test.each(["!figura 1 imagem=x/x.jpeg","!tabela U","!questoes central=z:1"])("uma segunda abertura não engole o destino seguinte (%s)",abertura=>{
  const texto=inicio+"\n"+abertura+"\nX\n!fim\n## B";
  expect(publicar(texto).item).toBeNull();
  expect(separar(texto).filter(b=>b.extra)).toHaveLength(1);
  expect(separar(texto).at(-1)?.nivel).toBe(2);
});
