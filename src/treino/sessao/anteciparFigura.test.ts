import {expect,test} from "vitest";
import {podeAntecipar} from "./anteciparFigura";

const caminho="figuras/2010-o43-prova-01.png";
test("antecipa somente uma figura local do acervo",()=>{
  expect(podeAntecipar(caminho)).toBe(true);
  expect(podeAntecipar(caminho.replace("png","webp"))).toBe(true);
  for(const invalido of ["../"+caminho,"https://example.invalid/"+caminho,caminho+"?id=teste","figuras/prova.pdf"]){
    expect(podeAntecipar(invalido)).toBe(false);
  }
});
test("poupa a conexão quando o navegador indica economia ou 2G",()=>{
  expect(podeAntecipar(caminho,{saveData:true})).toBe(false);
  expect(podeAntecipar(caminho,{effectiveType:"2g"})).toBe(false);
  expect(podeAntecipar(caminho,{effectiveType:"slow-2g"})).toBe(false);
  expect(podeAntecipar(caminho,{effectiveType:"3g"})).toBe(true);
});
