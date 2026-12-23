import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {calcularStreak} from "../estado/streak";
import {casaBusca} from "./cadernos/Comuns";
import {lerTurma} from "./turma";
import {linhasDaFolha} from "./sessao/FolhaRespostas";
import {MetaSemanal} from "./desempenho/MetaSemanal";
import {progressoSemanal,validarMeta} from "./desempenho/semana";
import {csvDesempenho} from "./desempenho/exportar";
import type {Questao,Tentativa} from "./tipos";

const q:Questao={id:"teste:9",numero:9,gabarito:"B",alternativas:["a","b","c"],area:"Área",tema:'=1;"teste"',subtema:"Tema",
  prova:{id:"teste",nome:"Teste",ano:2026,tipo:"objetiva",total:1,corrigidas:1,fonte:""}};
const segunda=Date.parse("2026-12-28T03:00:00Z");
const tentativa=(data:number):Tentativa=>({id:q.id,resposta:"privada",data,certa:true,modo:"simulado",segundos:45});

test("a folha segue a sessão sem gabarito e respeita letras externas e respostas escritas",()=>{
  expect(linhasDaFolha([q,{...q,prova:{...q.prova,tipo:"externa"},alternativas:undefined,letras:"ABCDE"},
    {...q,prova:{...q.prova,tipo:"discursiva"}}])).toEqual([
      {numero:1,letras:"ABC"},{numero:2,letras:"ABCDE"},{numero:3,letras:""}]);
});

test("a turma precisa de três primeiras respostas com letra mesmo com mais respondentes",()=>{
  const base={respondentes:5,acertos:2,letras:{B:2,A:1}};
  expect(lerTurma({...base,com_letra:2},"ABC","B")?.porLetra).toBeNull();
  expect(lerTurma({...base,com_letra:3},"ABC","B")?.porLetra).toEqual({A:33,B:67,C:0});
});

test("a semana começa na segunda de Brasília e atravessa o ano sem contar dias futuros",()=>{
  const lista=[segunda-1,segunda,segunda+1,Date.parse("2027-01-03T15:00Z")].map(tentativa);
  expect(progressoSemanal(lista,"2026-12-28")).toEqual({segunda:"2026-12-28",domingo:"2027-01-03",feitas:2});
  expect(progressoSemanal(lista,"2027-01-03").feitas).toBe(3);
  expect(progressoSemanal(lista,"2027-01-04").feitas).toBe(0);
  expect([0,-1,1.5,Infinity,null,"10",10].map(validarMeta)).toEqual([null,null,null,null,null,null,10]);
  const html=renderToStaticMarkup(createElement(MetaSemanal,{chave:"teste",tentativas:[],hoje:"2026-12-28"}));
  expect(html).toContain("Definir meta");
  expect(html).toContain("28/12 a 03/01");
});

test("a sequência mantém o corte diário mesmo quando a semana muda",()=>{
  const registros=Object.fromEntries(Array.from({length:10},(_,i)=>[i,{q:i<5?segunda-1:segunda}]));
  expect(calcularStreak(registros,segunda+1)).toMatchObject({atual:2,hojeContagem:5});
});

test("CSV respeita o período, protege fórmulas e não inclui texto privado",()=>{
  const csv=csvDesempenho([tentativa(segunda-1),tentativa(segunda),{...tentativa(segunda+1),certa:null}],new Map([[q.id,q]]),segunda);
  expect(csv.split("\r\n")).toHaveLength(3);
  expect(csv).toContain('28/12/2026');
  expect(csv).toContain('"\'=1;""teste"""');
  expect(csv).toContain("Sem nota");
  expect(csv).toContain("Acerto");
  expect(csv).not.toContain("privada");
});

test("o caderno encontra uma questão pelo texto da anotação, mesmo sem acento",()=>{
  expect(casaBusca(q,"Rever amanhã","amanha teste")).toBe(true);
  expect(casaBusca(q,undefined,"amanha teste")).toBe(false);
});

test("a exportação do painel identifica respostas estimadas sem transformá-las em acertos",()=>{
  const estimativas=[{...q,provavel:"B",gabarito:null},{...q,prova:{...q.prova,ano:2021}},{...q,prova:{...q.prova,preliminar:true}}];
  const csv=csvDesempenho(estimativas.map((_,i)=>({...tentativa(segunda+i),id:String(i)})),
    new Map(estimativas.map((item,i)=>[String(i),item])),segunda);
  expect(csv.match(/Sem nota/g)).toHaveLength(3);
  expect(csv).not.toContain("Acerto");
  for(const origem of ["Resposta provável","Chave provisória","Gabarito preliminar da banca"])expect(csv).toContain(origem);
});
