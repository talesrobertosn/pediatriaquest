import {expect,it} from "vitest";
import {montar} from "./modelo";
import {variacoes} from "../treino/sessao/Variacoes";
// @ts-expect-error Utilitário local em JavaScript.
import {conferirCiclo,medirComentario} from "../../scripts/conferir-ciclo.mjs";
import {medirLeitura} from "../../scripts/resumos/leitura.mjs";

it("preserva a conta da Biblioteca sem contar espaços nas pontas",()=>{
  expect(medirLeitura("  ")).toEqual({palavras:0,minutos:0});
  expect(medirLeitura("x ".repeat(200))).toEqual({palavras:200,minutos:1});
  expect(medirLeitura("x ".repeat(201))).toEqual({palavras:201,minutos:2});
});
it("soma os campos sem a bibliografia e distingue obras e etiquetas",()=>{
  const r={livro:"A",edicao:"1",capitulo:"2",pagina:3};
  const c=medirComentario({conceito:"[[A]] [[B]]",correta:"x",incorretas:{a:"x".repeat(3988)},referencias:[r,r,{livro:"B"}]});
  expect(c).toMatchObject({caracteres:4000,faixa:"dentro",obras:2,comLocal:1,etiquetas:2});
  expect(medirComentario({conceito:"x".repeat(8001),referencias:[r]})).toMatchObject({faixa:"acima",obras:1});
});
it("indexa apenas vínculos explícitos e elimina a repetição por origem",()=>{
  const item={id:"z",numero:1,prova:{tipo:"simulado" as const,nome:"Z"},baseadaEm:["a","a","b"]};
  const acervo=[item,{...item,id:"y",baseadaEm:["b"]}];
  expect(variacoes(acervo,"a")).toEqual([item]);
  expect(variacoes(acervo,"b")).toHaveLength(2);
  expect(variacoes(acervo,"c")).toEqual([]);
});
it("mede o par uma vez e distingue vínculo geral, seção exata e órfãos",()=>{
  const livros=montar([{id:"l",titulo:"A",area:"A",texto:"## B\n\n[[X]]",questoes:["a","b","c"],
    ligacoes:[{secao:"B",questoes:["a","b","z"]}],referencias:["X"]}]);
  const itens=[{id:"a",subtema:"A"},{id:"b",subtema:"A",simulada:true,baseadaEm:["a","a","x"]},
    {id:"c",subtema:"A"},{id:"d",subtema:"D"}];
  const r=conferirCiclo(itens,new Map([["c",medirComentario({conceito:"x"})]]),livros);
  expect(r.fila.map((t:{oficiais:number})=>t.oficiais)).toEqual([2,1]);
  expect(r.fila[0]).toMatchObject({comVariacao:1,idaEVolta:2,comResumo:3});
  expect(r.totais).toMatchObject({pares:1,paresNaMesmaSecao:1});
  expect(r.pendencias.map((p:{tipo:string})=>p.tipo)).toEqual(expect.arrayContaining(["origem inválida","seção sem item","sem seção exata"]));
});

it("separa ausência de vínculo, seções distintas e falha na ida ao bloco",()=>{
  const livros=montar([{id:"l",titulo:"A",area:"A",texto:"## B\n\nx\n\n## C\n\ny",
    questoes:["a","b","c"],ligacoes:[{secao:"B",questoes:["a"]},{secao:"C",questoes:["b"]}]}]);
  const itens=[{id:"a",subtema:"A"},{id:"b",subtema:"A",simulada:true,baseadaEm:["a"]},
    {id:"c",subtema:"A",simulada:true,baseadaEm:["a"]}];
  const r=conferirCiclo(itens,new Map(),livros);
  expect(r.porSituacao).toEqual({"seções distintas na mesma versão":1,"simulada sem seção":1});
  expect(r.fila[0]).toMatchObject({semSecao:1,falhaNavegacao:0,idaEVolta:2});
  livros[0].blocos[0].id="outro";
  expect(conferirCiclo(itens,new Map(),livros).totais.falhasNavegacao).toBe(1);
});
