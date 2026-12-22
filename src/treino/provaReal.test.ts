import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {Barras,ResumoReal} from "./Percentuais";
import {expect,test} from "vitest";
import {aposResposta,comparar,dadosReais,faixa,percentual} from "./provaReal";
import {filtrar,indexar,padrao} from "./filtros/motor";
import {daConsulta,paraConsulta} from "./filtros/consulta";
import type {Questao} from "./tipos";

const q={id:"tep-2012:34",gabarito:"D",prova:{tipo:"objetiva",nome:"TEP"},tema:"",subtema:"",area:""} as Questao;
const banco={"2012-34":{A:2.13,B:2.6,C:1.53,D:24.2,E:69.54}};

test("faixas usam valores antes do arredondamento",()=>{
  expect([0,39.99,40,74.99,75,100].map(faixa)).toEqual(["dificil","dificil","media","media","facil","facil"]);
  expect([0,.99,1,24.49,69.5].map(percentual)).toEqual(["menos de 1%","menos de 1%","1%","24%","70%"]);
});

test("mesmo com o banco em memória, só aparece na correção de uma resposta",()=>{
  expect(aposResposta(q,banco,false)).toBeNull();
  expect(aposResposta(q,banco,false,"D")).toBeNull();
  expect(aposResposta(q,banco,true)).toBeNull();
  expect(aposResposta(q,banco,true,"A")).toMatchObject({maioria:"E",acerto:24.2});
  expect(aposResposta(q,null,true,"A")).toBeNull();
});

test("não atribui maioria no empate com a certa nem entre erradas",()=>{
  expect(dadosReais(q,{"2012-34":{D:50,A:50}})?.maioria).toBeNull();
  expect(dadosReais(q,{"2012-34":{D:20,A:40,B:40}})).toMatchObject({maioria:null,destaques:["A","B"]});
});

test("filtro compartilhado exclui questões sem dados e de outras provas",()=>{
  const base=indexar([q,{...q,id:"tep-2012:35"},{...q,id:"discursiva-2012:34"},{...q,gabarito:null}],
    {historico:[],favoritas:[],notas:{}},null,banco);
  const f=daConsulta(new URLSearchParams(paraConsulta({...padrao,real:"dificil"})))!;
  expect(f.real).toBe("dificil");
  expect(filtrar(base,f).map(l=>l.q)).toEqual([q]);
  expect(filtrar(base,padrao)).toHaveLength(4);
});

test("a comparação exige dez com dados e usa o mesmo conjunto nas duas médias",()=>{
  const linhas=Array.from({length:10},(_,i)=>({q:{...q,id:"tep-2012:"+i},certa:i<4}));
  const dados=Object.fromEntries(linhas.map((_,i)=>["2012-"+i,{D:i*10}]));
  linhas.push({q,certa:true});
  expect(comparar(linhas.slice(1),dados)).toBeNull();
  expect(comparar(linhas,dados)).toEqual({pessoal:40,media:45});
});

test("a revisão troca a letra exibida e mantém as duas fontes separadas",()=>{
  const real=dadosReais(q,banco)!;
  const resumo=renderToStaticMarkup(createElement(ResumoReal,{real,ano:2012,ordem:"EABCD"}));
  expect(resumo).toContain("A maioria marcou A.");
  const linhas=renderToStaticMarkup(createElement(Barras,{real,letra:"E",certa:false,turma:15}));
  expect(linhas).toMatch(/Na prova real.*70%.*No Ped Questões.*15%/);
});
