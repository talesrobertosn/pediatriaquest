import {expect,test} from "vitest";
import {CONFIANCA_PADRAO,SEM_TEXTO,certaDoItem,confirmar,cronometrar,estadoItem,type Estado} from "./motor";
import {confiancaDa} from "../desempenho/calculos";
import {padrao} from "./preferencias";
import type {Questao} from "../tipos";

const prova=(tipo:"objetiva"|"discursiva")=>({id:"tep-2019",nome:"TEP 2019",ano:2019,tipo,total:2,corrigidas:2,fonte:""});
const q:Questao={id:"tep-2019:1",numero:1,area:"Pediatria",tema:"Neonatologia",subtema:"Icterícia",gabarito:"B",letras:"ABCDE",prova:prova("objetiva")};
const caso:Questao={...q,id:"tep-2019-d:1",gabarito:undefined,comentada:true,prova:prova("discursiva")};

test("no treino nenhuma resposta sai sem confiança: sem trocar a marca, vale certeza",()=>{
  expect(CONFIANCA_PADRAO).toBe("seguro");
  expect(confirmar(q,{valor:"B"},"treino",1).confianca).toBe("seguro");
  expect(confirmar(q,{valor:"B",confianca:"chute"},"treino",1).confianca).toBe("chute");
});
test("no simulado a confiança não é perguntada nem gravada, e fica fora da conta",()=>{
  expect(confirmar(q,{valor:"B"},"simulado",1)).not.toHaveProperty("confianca");
  expect(confiancaDa({modo:"simulado"})).toBeNull();
  expect(confiancaDa({modo:"treino"})).toBe("seguro");
});
test("a discursiva vale o que a pessoa disse ao comparar",()=>{
  expect(confirmar(caso,{valor:"texto",avaliacao:"certa"},"treino",1)).toMatchObject({certa:true,confianca:"seguro"});
  expect(confirmar(caso,{valor:"texto",avaliacao:"parcial"},"treino",1)).toMatchObject({certa:true,confianca:"duvida"});
  expect(confirmar(caso,{avaliacao:"errada"},"treino",1)).toMatchObject({certa:false,confianca:"seguro",resposta:SEM_TEXTO});
  expect(certaDoItem(caso,{valor:"texto"})).toBeNull();
  expect(estadoItem(caso,{enviada:true},false,false)).not.toBe("Em branco");
  expect(estadoItem(caso,{enviada:true,avaliacao:"errada"},false,false)).toBe("Erro");
});
test("o tempo com a aba escondida não conta na questão, mas conta no relógio",()=>{
  const e:Estado={pos:0,itens:{},limite:0,fim:false,decorrido:0,inicio:1000,pausada:false,assinatura:"x"};
  const novo=cronometrar(e,q,11000,4000);
  expect(novo.itens[q.id].tempo).toBe(6000);
  expect(novo.decorrido).toBe(10000);
});
test("revisão em ordem nova vem ligada",()=>{expect(padrao.embaralhar).toBe(true)});
