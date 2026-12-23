import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {HistoricoDaQuestao} from "./Resultado";
import {SEM_TEXTO} from "./motor";
import type {Questao,Tentativa} from "../tipos";

const q:Questao={id:"discursiva:1",numero:1,tema:"Tema",subtema:"Assunto",area:"Área",
  prova:{id:"discursiva",nome:"Caderno",tipo:"discursiva",ano:2024,total:1,corrigidas:0,fonte:""}};
const t:Tentativa={id:q.id,data:1000,modo:"treino",resposta:"rascunho particular",certa:true,confianca:"duvida",segundos:30};
const tela=(historico:Tentativa[])=>renderToStaticMarkup(createElement(HistoricoDaQuestao,{q,dados:{historico,notas:{},favoritas:[]}}));

test("o histórico não expõe o texto antes de abrir uma resposta discursiva",()=>{
  const html=tela([t,{...t,data:2000,resposta:SEM_TEXTO,certa:false},{...t,id:"outra"}]);
  expect(html).not.toContain(t.resposta);
  expect(html.match(/Reler minha resposta/g)).toHaveLength(1);
  expect(html).toContain("Sem resposta escrita");
  expect(html.indexOf("errou")).toBeLessThan(html.indexOf("parcial"));
  expect(html).not.toContain("dúvida");
});

test("permite alcançar as respostas mais antigas e não mistura outras questões",()=>{
  expect(tela([{...t,id:"outra"}])).toBe("");
  const html=tela(Array.from({length:9},(_,i)=>({...t,data:t.data+i})));
  expect(html.match(/Reler minha resposta/g)).toHaveLength(8);
  expect(html).toContain("Mostrar tentativas anteriores");
});
