import {expect,test} from "vitest";
import {entregaMaisRecente} from "./entrega";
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
