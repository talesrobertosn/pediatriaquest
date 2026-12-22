import {expect,it} from "vitest";
import {escalaVolume} from "./escalaVolume";

it("mantém os dois extremos na mesma escala e aceita volume único",()=>{
  expect(escalaVolume("0,24 a 0,96 mL")).toEqual({extremos:[.24,.96],teto:1});
  expect(escalaVolume("1,25 mL")).toEqual({extremos:[1.25],teto:2});
  expect(escalaVolume("0,003 mL")?.teto).toBeCloseTo(.005);
});
it("não desenha uma seringa para dose, vazão ou faixa inválida",()=>{
  for(const s of ["","2 mg","3 mL/h","0 mL","2 a 1 mL"]) expect(escalaVolume(s)).toBeUndefined();
});
