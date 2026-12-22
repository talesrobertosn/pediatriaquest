import {expect,test} from "vitest";
import {preparar,valido,vazio,type Rascunho} from "./avisos";

const a:Rascunho={...vazio,texto:" Ver cronograma ",destino:"#/cronograma",rotulo:"Abrir"};
test("prepara apenas os campos do aviso e duração no servidor",()=>{
  expect(preparar(a)).toEqual({mensagem:"Ver cronograma",cor:"destaque",link:"#/cronograma",legenda:"Abrir",dias:7});
  expect(preparar({...a,duracao:"sem"}).dias).toBeNull();
  expect(preparar({...vazio,texto:"Sem link"}).legenda).toBeNull();
});
test("rejeita mensagens vazias, links externos e ações sem rótulo",()=>{
  for(const valores of [{texto:"  x "},{texto:"a".repeat(241)},{texto:"linha\nquebrada"},{destino:"https://example.invalid"},
    {destino:"#/admin"},{destino:null},{destino:"__proto__"},{rotulo:" "},{rotulo:null},{tom:"outro"}]){
    expect(valido({...a,...valores} as Rascunho)).toBe(false);
  }
  expect(()=>preparar({...a,duracao:"2"} as unknown as Rascunho)).toThrow();
});
