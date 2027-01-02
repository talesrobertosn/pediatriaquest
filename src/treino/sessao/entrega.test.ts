import {expect,test} from "vitest";
import {entregaMaisRecente,pausaMaisRecente} from "./entrega";
import type {Estado} from "./motor";

const base:Estado={assinatura:"simulado:A|B",itens:{A:{valor:"A"}},pos:0,limite:0,decorrido:0,inicio:1,pausada:false,fim:false};
test("a segunda aba reconhece a entrega sem substituir uma sessão já concluída",()=>{
  const fim={...base,fim:true};
  expect(entregaMaisRecente(base,fim)).toBe(true);
  expect(entregaMaisRecente(fim,base)).toBe(false);
  expect(entregaMaisRecente(base,{...fim,assinatura:"simulado:B|C"})).toBe(false);
});
test("só uma confirmação nova substitui o rascunho da outra aba",()=>{
  const enviada={...base,itens:{A:{valor:"B",enviada:true}}};
  expect(entregaMaisRecente(base,enviada)).toBe(true);
  expect(entregaMaisRecente(enviada,enviada)).toBe(false);
  expect(entregaMaisRecente(base,{...base,pos:1})).toBe(false);
  expect(entregaMaisRecente(base,null)).toBe(false);
});

const relogio:Estado={...base,itens:{},limite:60000,criada:1};
const pausa={...relogio,inicio:20001,decorrido:20000,pos:1,pausada:true,pausaEm:20001};
const volta={...pausa,inicio:40001,pausada:false,pausaEm:40001};

test("acolhe pausa e retomada inclusive depois de duas mudanças durante a suspensão",()=>{
  expect(pausaMaisRecente(relogio,pausa)).toBe(true);
  expect(pausaMaisRecente(pausa,volta)).toBe(true);
  expect(pausaMaisRecente(relogio,volta)).toBe(true);
  expect(pausaMaisRecente(volta,pausa)).toBe(false);
  expect(pausaMaisRecente(pausa,relogio)).toBe(false);
});
test("a pausa não mistura sessões nem reabre uma entrega",()=>{
  expect(pausaMaisRecente(relogio,{...pausa,criada:2})).toBe(false);
  expect(pausaMaisRecente(relogio,{...pausa,assinatura:"simulado:Z"})).toBe(false);
  expect(pausaMaisRecente({...relogio,fim:true},volta)).toBe(false);
  expect(pausaMaisRecente({...relogio,limite:0},pausa)).toBe(false);
  expect(pausaMaisRecente(relogio,{...relogio,pos:1})).toBe(false);
});
test("reconhece a pausa legada sem substituir um relógio mais recente",()=>{
  const antiga={...pausa,pausaEm:undefined};
  expect(pausaMaisRecente(relogio,antiga)).toBe(true);
  expect(pausaMaisRecente(antiga,relogio)).toBe(false);
  expect(pausaMaisRecente(antiga,{...volta,pausaEm:undefined})).toBe(true);
});
