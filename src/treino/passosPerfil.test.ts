import {expect,test} from "vitest";
import {faltantes,lembrar,rotaDePerfil} from "./passosPerfil";
import {objetivos,etapas} from "./formacao";

test("só pergunta o que falta na conta",()=>{
  const ped_formacao={etapa:etapas[0],prova:objetivos[0],servico:"Hospital Escola",uf:"BA"};
  expect(faltantes("a",{ped_formacao,full_name:"Luiza"})).toEqual([]);
  expect(faltantes("a",{perfil_pulados:["nome"],ped_formacao:{...ped_formacao,uf:"XX"}})).toEqual(["uf"]);
  expect(faltantes("a",{ped_formacao:{etapa:etapas[1]}})).toEqual(["nome","prova","servico","uf"]);
});
test("só volta em nova entrada ou depois de 20 horas",()=>{
  const visto={login:"a",em:100};
  expect(lembrar(visto,"a",101)).toBe(false);
  expect(lembrar(visto,"b",101)).toBe(true);
  expect(lembrar(visto,"a",100+20*3600000)).toBe(true);
});
test("não interrompe questões, simulados, casos ou edição da conta",()=>{
  for(const r of ["sessao","questao","simulado-nacional","investiga","flashcards","exantemas","conta","admin"])
    expect(rotaDePerfil([r])).toBe(false);
  expect(rotaDePerfil(["minha-pagina","perfil"])).toBe(false);
  expect(rotaDePerfil([])).toBe(true);
  expect(rotaDePerfil(["minha-pagina"])).toBe(true);
});
