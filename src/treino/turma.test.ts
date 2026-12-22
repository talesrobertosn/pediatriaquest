import {expect,test} from "vitest";
import {lerMaisErradas} from "./turma";

test("só aceita porcentagem exibida abaixo de 50% com pelo menos três pessoas",()=>{
  expect(lerMaisErradas(null).size).toBe(0);
  const linhas=[[2,0],[3,0],[3,1],[4,2],[200,99],[100,49],[5,-1],[4,"1"]];
  expect([...lerMaisErradas(linhas.map(([respondentes,acertos],i)=>({id:String(i),respondentes,acertos})))])
    .toEqual([["1",0],["2",33],["5",49]]);
});
