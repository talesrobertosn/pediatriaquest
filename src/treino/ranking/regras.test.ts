import {describe,expect,it} from "vitest";
import type {Linha,Ranking} from "./api";
import {iniciais,movimento,proximaMeta,subidas} from "./regras";

const linha=(posicao:number,total:number,mais:Partial<Linha>={}):Linha=>({posicao,apelido:"Pessoa "+posicao,total,voce:false,desde:"2026-12-22",dia:0,semana:0,...mais});
const r=(lista:Linha[],voce:Partial<Ranking["voce"]>={}):Ranking=>({minimo:5,gente:3,participantes:lista.length,lista,voce:{apelido:"Eu",posicao:null,geral:0,semana:0,...voce}});

describe("regras do ranking",()=>{
  it("diz quanto falta para passar quem está acima",()=>{
    expect(proximaMeta(r([linha(1,40),linha(2,31,{voce:true}),linha(3,9)]),"geral")).toMatchObject({tipo:"passar",faltam:10,posicao:1});
    expect(proximaMeta(r([linha(1,40),linha(2,40,{voce:true})]),"geral")).toMatchObject({faltam:1});
    expect(proximaMeta(r([linha(1,40,{voce:true}),linha(2,31)]),"geral")).toEqual({tipo:"lider",vantagem:9});
    expect(proximaMeta(r([linha(1,40)]),"geral")).toBeNull();
  });
  it("depois do 100º, a meta é a última vaga da lista",()=>{
    const cem=Array.from({length:100},(_,i)=>linha(i+1,300-i));
    expect(proximaMeta(r(cem,{posicao:130,geral:180,linha:linha(130,180,{voce:true})}),"geral")).toMatchObject({tipo:"entrar",faltam:22,posicao:100});
  });
  it("descreve o movimento em palavras e cala sem dia anterior",()=>{
    expect(movimento(linha(1,9,{desde:null,dia:null}))).toBeNull();
    expect(movimento({posicao:1,apelido:"A",total:9,voce:false})).toBeNull();
    expect(movimento(linha(1,9,{novo:true,desde:null}))?.tipo).toBe("novo");
    expect(movimento(linha(2,9,{dia:3,semana:1}))).toEqual({tipo:"subiu",quantas:3,forte:true,frase:"Subiu 3 posições desde 22/12, subiu 1 posição na semana"});
    expect(movimento(linha(2,9,{dia:-1}))).toMatchObject({tipo:"desceu",forte:false,frase:"Desceu 1 posição desde 22/12"});
  });
  it("escolhe até três que mais subiram, o dia antes da semana",()=>{
    const s=subidas([linha(1,9,{dia:1}),linha(2,8,{semana:6}),linha(3,7,{dia:4}),linha(4,6,{semana:2}),linha(5,5,{dia:2})]);
    expect(s.map(x=>[x.linha.posicao,x.salto,x.quando,x.de])).toEqual([[3,4,"no dia",7],[5,2,"no dia",7],[1,1,"no dia",2]]);
    expect(subidas([linha(1,9,{dia:-1})])).toEqual([]);
  });
  it("faz iniciais do apelido e do que já vem abreviado",()=>{
    expect(["Ana P.","joão","Zeca Alves Lima","A. P."].map(iniciais)).toEqual(["AP","J","ZL","AP"]);
  });
});
