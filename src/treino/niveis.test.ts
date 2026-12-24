import {expect,test} from "vitest";
import {NIVEIS,PEDE,acessoDe,calculadoraDeConta,nivelDe,type Recurso} from "./niveis";

const recursos=Object.keys(PEDE) as Recurso[];
test("visitante: tudo o que pede conta fica fechado; com a conta, tudo abre",()=>{
  for(const r of recursos){
    expect(acessoDe(nivelDe("visitante",true),r)).toBe("fechado");
    expect(acessoDe(nivelDe("ativa",true),r)).toBe("livre");
  }
});
test("com o limite ligado, a conta grátis estuda e o que é do plano fica fechado",()=>{
  const gratis=nivelDe("ativa",true,false);
  expect(recursos.filter(r=>acessoDe(gratis,r,false)==="fechado").sort()).toEqual(["atlasCompleto","cronograma","demaisCalculadoras","resumoInteiro","temas","turma"]);
  // Sem saber ainda se assina: o que é da conta abre, o que é do plano espera. Nada pisca fechado para quem paga.
  for(const r of recursos) expect(acessoDe(nivelDe("ativa",true,null),r,null)).toBe(PEDE[r]==="conta"?"livre":"conferindo");
  for(const r of recursos) expect(acessoDe(nivelDe("visitante",true,false),r,false)).toBe("fechado");
});
test("conta grátis usa curvas e pressão por todos os atalhos, outras calculadoras exigem o plano",()=>{
  for(const id of ["pressao","curvas","peso-para-idade","imc-para-idade","estatura-para-idade"]) expect(calculadoraDeConta(id)).toBe(true);
  for(const id of ["imc","apgar","doses","eletrolitos","curvas-outra"]) expect(calculadoraDeConta(id)).toBe(false);
});
test("enquanto a sessão guardada é conferida, nem livre nem fechado",()=>{
  expect(nivelDe("conferindo",true)).toBeNull();
  for(const r of recursos) expect(acessoDe(null,r)).toBe("conferindo");
});
test("sem servidor de contas, o site inteiro abre",()=>{
  for(const s of ["conferindo","visitante","ativa"] as const) for(const r of recursos) expect(acessoDe(nivelDe(s,false),r)).toBe("livre");
});
test("os níveis são uma escada e todo recurso pede um degrau que existe",()=>{
  expect(NIVEIS).toEqual(["visitante","conta","assinante"]);
  for(const r of recursos) expect(NIVEIS).toContain(PEDE[r]);
});
