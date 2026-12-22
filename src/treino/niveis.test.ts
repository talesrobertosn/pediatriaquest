import {expect,test} from "vitest";
import {NIVEIS,PEDE,acessoDe,nivelDe,type Recurso} from "./niveis";

const recursos=Object.keys(PEDE) as Recurso[];
test("visitante: tudo o que pede conta fica fechado; com a conta, tudo abre",()=>{
  for(const r of recursos){
    expect(acessoDe(nivelDe("visitante",true),r)).toBe("fechado");
    expect(acessoDe(nivelDe("ativa",true),r)).toBe("livre");
  }
});
test("enquanto a sessão guardada é conferida, nem livre nem fechado",()=>{
  expect(nivelDe("conferindo",true)).toBeNull();
  for(const r of recursos) expect(acessoDe(null,r)).toBe("conferindo");
});
test("sem servidor de contas, o site inteiro abre",()=>{
  for(const s of ["conferindo","visitante","ativa"] as const) for(const r of recursos) expect(acessoDe(nivelDe(s,false),r)).toBe("livre");
});
test("os níveis são uma escada e todo recurso pede um degrau que existe",()=>{
  expect(NIVEIS.slice(0,2)).toEqual(["visitante","conta"]);
  for(const r of recursos) expect(NIVEIS).toContain(PEDE[r]);
});
