import {expect,it} from "vitest";
import {moverSugestao} from "./sugestoes";

it("abre pelo extremo correto e percorre a lista nas duas direções",()=>{
  expect(moverSugestao(-1,10,-1)).toBe(9);
  expect(moverSugestao(-1,10,1)).toBe(0);
  expect(moverSugestao(9,10,1)).toBe(0);
  expect(moverSugestao(0,10,-1)).toBe(9);
});
it("trata lista vazia, resultado único e redução da lista",()=>{
  for(const passo of [1,-1] as const){
    expect(moverSugestao(-1,0,passo)).toBe(-1);
    expect(moverSugestao(-1,1,passo)).toBe(0);
    expect(moverSugestao(9,2,passo)).toBe(passo===1?0:1);
  }
});
