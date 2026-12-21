import {expect,test} from "vitest";
import {buscar,separar} from "./texto";
import {criarAncora,resolverAncora} from "./ancoras";

test("separa subtítulos sem duplicar o título nem partir tabelas",()=>{
  const b=separar("# Livro\r\n\r\nAbertura\n## Primeiro\nLinha\n\n| A | B |\n|---|---|\n| x | y |");
  expect(b.map(x=>x.nivel)).toEqual([0,2,0,0]);
  expect(b[3].texto.split("\n")).toHaveLength(3);
});
test("localiza termos sem exigir acentos e preserva o original",()=>{
  const mapa=new Map([["b0","Índice e índice"]]);
  expect(buscar(mapa,"indice").map(x=>x.exato)).toEqual(["Índice","índice"]);
  expect(buscar(mapa," ")).toHaveLength(0);
});
test("grifos acompanham deslocamentos e preservam o conteúdo removido",()=>{
  const mapa=new Map([["b0","um dois três"]]);
  const a=criarAncora("livro",1,["b0"],mapa,{bloco:"b0",offset:3},{bloco:"b0",offset:7})!;
  const outros=new Map([["b0","um"],["b1","dois três"]]);
  const r=resolverAncora(a,[...outros.keys()],outros);
  expect(r.estado).toBe("movida");
  expect(r.trechos[0]).toMatchObject({bloco:"b1",inicio:0,exato:"dois"});
  expect(resolverAncora(a,[],new Map())).toMatchObject({estado:"orfa",trechos:a.trechos});
});
